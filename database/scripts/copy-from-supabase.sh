#!/usr/bin/env bash
# =============================================================================
# copy-from-supabase.sh — copy every person and their data from Supabase into
# an empty Neon branch, then compare the two.
#
# Comments in English per AGENTS.md. The procedure around it, in Spanish, is
# database/scripts/cutover-from-supabase.md.
#
# Usage:
#   SOURCE_DB_URL='<Supabase session pooler>' \
#   TARGET_DB_URL='<Neon branch, direct connection>' \
#   database/scripts/copy-from-supabase.sh
#
# The connection strings come from the environment and are never written to a
# file. PSQL may point at a psql of version 17 or later (default: `psql`).
#
# What it does, in order:
#   1. Refuses unless the target has the schema and no people
#      (run reset-people.sql first), the columns of every table match, and
#      every table of `public` is either catalog or listed below.
#   2. Reads the people and their rows out of Supabase into a private temporary
#      folder, removed on exit.
#   3. Loads them into Neon in ONE transaction, with Grana's own triggers off:
#      the rows are already valid, and some triggers would rewrite them. If
#      anything fails, nothing is loaded.
#   4. Runs verify-copy.sql on both and diffs the outputs. Exit 0 only if they
#      match, no copied account has a password, and no trigger is left off.
#
# People are preloaded with their Supabase id, email and name, the email
# already confirmed, and NO password: each one sets it once through
# «olvidé mi contraseña» (design of change move-to-neon, test 1.3).
# =============================================================================

set -euo pipefail

: "${SOURCE_DB_URL:?Set SOURCE_DB_URL to the Supabase connection string}"
: "${TARGET_DB_URL:?Set TARGET_DB_URL to the Neon branch connection string}"
PSQL="${PSQL:-psql}"
HERE="$(cd "$(dirname "$0")" && pwd)"

src() { "$PSQL" "$SOURCE_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
dst() { "$PSQL" "$TARGET_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

# Tables whose rows a person or household owns, in an order where every
# foreign key points at a table loaded before it (self-references are checked
# at the end of each table's load, so they need no order).
PEOPLE_TABLES=(
  household
  institutions
  categories
  subcategories
  accounts
  account_currencies
  card_periods
  transactions
  recurrences
  recurrence_instances
  recurrence_pauses
  recurrence_schedule_versions
  recurrence_suggestion_dismissals
  period_payments
  period_payment_charges
  profiles
  user_guidance_events
  household_invite
  household_member
  settlement
  shared_expense_split
  availability_reserve
  savings_purpose
  savings_purpose_allocation
)
# The catalog comes from 0002_seed_catalog.sql. Three catalog tables also hold
# people's own rows; only those rows are copied (see row_filter).
CATALOG_ONLY_TABLES=(currencies card_networks)

row_filter() {
  case "$1" in
    institutions) echo "WHERE user_id IS NOT NULL" ;;
    categories | subcategories) echo "WHERE user_id IS NOT NULL OR household_id IS NOT NULL" ;;
    *) echo "" ;;
  esac
}

say() { printf '\n== %s\n' "$*"; }

# ── 1. Preconditions ─────────────────────────────────────────────────────────
say "Checking the target"
people_on_target="$(dst -Atc 'SELECT count(*) FROM neon_auth."user"')"
if [ "$people_on_target" != "0" ]; then
  echo "The target already has $people_on_target people. Run reset-people.sql on it first." >&2
  exit 1
fi
if [ "$(dst -Atc "SELECT count(*) FROM public.currencies")" = "0" ]; then
  echo "The target has no catalog. Apply database/migrations in order first." >&2
  exit 1
fi

listed="$(printf '%s\n' "${PEOPLE_TABLES[@]}" "${CATALOG_ONLY_TABLES[@]}" | sort)"
for side in source target; do
  if [ "$side" = source ]; then run=src; else run=dst; fi
  actual="$($run -Atc "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")"
  if [ "$actual" != "$listed" ]; then
    echo "The tables of public on the $side are not the ones this script knows:" >&2
    diff <(echo "$listed") <(echo "$actual") >&2 || true
    exit 1
  fi
done

columns_query="SELECT table_name || ':' || string_agg(column_name || ' ' || data_type, ', ' ORDER BY column_name)
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public')
  GROUP BY table_name ORDER BY 1"
if ! diff <(src -Atc "$columns_query") <(dst -Atc "$columns_query") >&2; then
  echo "The columns differ between Supabase and Neon (above). A migration is missing on one side." >&2
  exit 1
fi
echo "Target is empty, and both sides have the same tables and columns."

# ── 2. Read out of Supabase ──────────────────────────────────────────────────
WORK="$(mktemp -d)"
chmod 700 "$WORK"
trap 'rm -rf "$WORK"' EXIT

say "Reading from Supabase"
# psql reads a \copy to the end of its line, so the query is built first and
# passed on one line.
people_query="SELECT u.id, coalesce(nullif(trim(p.full_name), ''), nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), ''), lower(u.email), u.email_confirmed_at IS NOT NULL, u.created_at, coalesce(u.updated_at, u.created_at) FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id WHERE u.deleted_at IS NULL AND NOT u.is_anonymous"
src -c "\\copy ($people_query) TO '$WORK/people.csv' WITH (FORMAT csv)"
echo "people: $(wc -l < "$WORK/people.csv" | tr -d ' ')"

# Column lists come from the target, and are read by name on the source, so
# the order of columns in each database does not matter.
# (Kept in files: macOS ships bash 3, which has no associative arrays.)
for t in "${PEOPLE_TABLES[@]}"; do
  dst -Atc "SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '$t'" > "$WORK/$t.cols"
  src -c "\\copy (SELECT $(cat "$WORK/$t.cols") FROM public.$t $(row_filter "$t")) TO '$WORK/$t.csv' WITH (FORMAT csv)"
  echo "$t: $(wc -l < "$WORK/$t.csv" | tr -d ' ')"
done

# ── 3. Load into Neon, all or nothing ────────────────────────────────────────
say "Loading into Neon"
{
  echo 'BEGIN;'
  for t in "${PEOPLE_TABLES[@]}"; do echo "ALTER TABLE public.$t DISABLE TRIGGER USER;"; done
  echo "\\copy neon_auth.\"user\" (id, name, email, \"emailVerified\", \"createdAt\", \"updatedAt\") FROM '$WORK/people.csv' WITH (FORMAT csv)"
  for t in "${PEOPLE_TABLES[@]}"; do
    echo "\\copy public.$t ($(cat "$WORK/$t.cols")) FROM '$WORK/$t.csv' WITH (FORMAT csv)"
  done
  for t in "${PEOPLE_TABLES[@]}"; do echo "ALTER TABLE public.$t ENABLE TRIGGER USER;"; done
  echo 'COMMIT;'
} > "$WORK/load.sql"
dst -f "$WORK/load.sql"
echo "Loaded."

# ── 4. Compare ───────────────────────────────────────────────────────────────
say "Comparing Supabase with Neon"
src -f "$HERE/verify-copy.sql" > "$WORK/source.txt"
dst -f "$HERE/verify-copy.sql" > "$WORK/target.txt"

ok=true
if diff <(cat "$WORK/source.txt") <(grep -v '^neon-only|' "$WORK/target.txt"); then
  echo "Identical: $(grep -c '^table|' "$WORK/source.txt") tables, $(grep -c '^balance|' "$WORK/source.txt") balances, $(grep '^people|' "$WORK/source.txt" | cut -d'|' -f2) people."
else
  echo "Supabase (<) and Neon (>) differ, above." >&2
  ok=false
fi
grep '^neon-only|' "$WORK/target.txt"
if grep -q '^neon-only|.*|[1-9][0-9]*$' "$WORK/target.txt"; then
  echo "A Neon-side check is not zero, above." >&2
  ok=false
fi

$ok
