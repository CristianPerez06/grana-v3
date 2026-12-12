"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { MovementList } from "@/lib/transactions/components/movement-list";
import { MovementListSkeleton } from "@/lib/transactions/components/movement-list-skeleton";
import { Button } from "@/components/ui/button";
import { formatDateISO, getTodayAR } from "@/lib/date";
import { createClient } from "@/lib/backend/client";
import { getMonthCategoryLines, hasAnyTransaction } from "@/lib/transactions/queries";
import { useActivityFeed } from "@/lib/transactions/use-activity-feed";
import { getRecurrenceLinkedTransactionIds } from "@/lib/recurrences/queries";
import { QUERY_KEYS } from "@/lib/transactions/query-keys";
import { useMovementDrawer } from "@/lib/transactions/movement-drawer-context";
import { useTransactionsFilters } from "@/lib/transactions/filters-context";
import { useActivityArrival } from "@/lib/transactions/arrival-context";
import { getHousehold } from "@grana/shared";
import {
  activityFrom,
  adaptFiltersForQuery,
  clearEmptyState,
  emptyVariant,
  isPureCategoryDrill,
  wholeMonth,
} from "@grana/transactions";

/**
 * Client container for `<MovementList>` plus the infinite scroll and the
 * empty-state variant resolution. Reads filters from React state, queries the
 * paginated list + linked recurrence ids + has-any-ever signal, and renders
 * the list with empty-state callbacks wired to the filter reducer.
 */
export function MovementListContainer() {
  const { filters, showShared, apply } = useTransactionsFilters();
  const drawer = useMovementDrawer();
  const tError = useTranslations("error");
  const t = useTranslations("transactions");

  const adapted = useMemo(
    () => adaptFiltersForQuery(filters, { showShared }),
    [filters, showShared],
  );

  // Drilled reconciliation view: in the PURE drill state (a category selected —
  // via the donut or the filter bar — with no other content filter or search
  // active), the list shows the movements that COMPOSE that category's donut
  // weight (devengado lens — cuota children by due month, the user's part of
  // shared, received reimbursements netting), NOT the general CAJA feed.
  // Per-currency, like the donut it drills into. As soon as the user layers on
  // another filter (account, type, amount, search) they've left the drill, so we
  // fall back to the general feed that honours ALL filters. Currency and
  // subcategory are part of the drill, so they don't break it.
  // The drill reconciles with the donut over ONE month: the dates must cover a
  // whole calendar month, which is also the month the devengado list reads.
  // The rule is the shared `isPureCategoryDrill`, the same native reads.
  const drillMonth = useMemo(() => wholeMonth(filters), [filters]);
  const pureCategoryDrill = useMemo(() => isPureCategoryDrill(filters), [filters]);
  const overviewCurrency: "ARS" | "USD" =
    filters.currency === "USD" ? "USD" : "ARS";

  const pageQ = useActivityFeed(adapted, { enabled: !pureCategoryDrill });

  const linesQ = useQuery({
    queryKey: QUERY_KEYS.categoryLines(
      drillMonth ?? "",
      filters.categoryId ?? "",
      overviewCurrency,
      filters.subcategoryId,
    ),
    queryFn: () =>
      getMonthCategoryLines(
        createClient(),
        drillMonth as string,
        filters.categoryId as string,
        overviewCurrency,
        filters.subcategoryId ?? undefined,
      ),
    enabled: pureCategoryDrill,
  });

  const activeQ = pureCategoryDrill ? linesQ : pageQ;
  const movements = useMemo(
    () =>
      pureCategoryDrill
        ? (linesQ.data?.movements ?? [])
        : (pageQ.data?.pages.flatMap((page) => page.movements) ?? []),
    [pureCategoryDrill, linesQ.data, pageQ.data],
  );
  // The reconciliation list returns every composing row (a category-month is
  // small), so it never paginates.
  const hasMore = !pureCategoryDrill && pageQ.hasNextPage;
  const loadingMore = !pureCategoryDrill && pageQ.isFetchingNextPage;
  const moreFailed = !pureCategoryDrill && pageQ.isFetchNextPageError;
  const { fetchNextPage } = pageQ;

  const movementIds = useMemo(() => movements.map((m) => m.id), [movements]);

  const linkedQ = useQuery({
    queryKey: QUERY_KEYS.transactionsLinkedRecurrenceIds(movementIds),
    queryFn: () => getRecurrenceLinkedTransactionIds(createClient(), movementIds),
    enabled: movementIds.length > 0,
  });

  // "Cuota n de N" chips for the drilled installment children, keyed by row id.
  const installmentChips = useMemo(() => {
    if (!pureCategoryDrill || !linesQ.data) return undefined;
    const chips = new Map<string, string>();
    for (const [id, { n, total }] of linesQ.data.installments) {
      chips.set(id, t("installment_pair", { n, total }));
    }
    return chips;
  }, [pureCategoryDrill, linesQ.data, t]);

  // hasAny is only needed for the "none" empty variant: with no filters and no
  // search the list is the whole history, so empty means a first-time user.
  // Cached for the session, so this is effectively free after first hit.
  const hasAnyQ = useQuery({
    queryKey: QUERY_KEYS.transactionsHasAny,
    queryFn: () => hasAnyTransaction(createClient()),
  });

  // Who is looking, so shared rows can say who paid. Same key as the drawer's
  // loader, so it is already cached. Members are ordered caller-first.
  const householdQ = useQuery({
    queryKey: QUERY_KEYS.householdDetail,
    queryFn: () => getHousehold(createClient()),
  });
  const members = householdQ.data?.members ?? [];
  const sharedViewer = {
    currentUserId: members[0]?.userId ?? null,
    otherName: members[1]?.fullName || null,
  };
  const arrival = useActivityArrival();

  // Infinite scroll: an invisible marker at the end of the list asks for the
  // next page when it comes within ~600px of the viewport. The observer is
  // rebuilt after each page lands, so a marker that is STILL in view (a short
  // page) asks again. A failed page stops here until «Reintentar».
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loadingMore || moreFailed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage();
      },
      { rootMargin: "0px 0px 600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, moreFailed, fetchNextPage, movements.length]);

  if (activeQ.isPending) return <MovementListSkeleton />;
  // Only when NOTHING loaded: a later page that fails keeps the rows already on
  // screen and offers «Reintentar» at the end (an infinite query reports that
  // failure as its error too, with the loaded pages still in `data`).
  if (!activeQ.data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center text-sm text-text-muted">
        <p>{t("route.feed_error")}</p>
        <Button variant="secondary" onPress={() => void activeQ.refetch()}>
          {tError("retry_action")}
        </Button>
      </div>
    );
  }
  // The dates are a filter like any other: there is no empty-month variant.
  const variant = emptyVariant(filters);
  const showAccount = false; // sin filter-options aquí; el container de filtros decide

  // Empty-state messaging for the 'none' variant: the welcome (first time ever).
  let emptyTitle: string | undefined;
  let emptyBody: string | undefined;
  let emptyCta: string | undefined;
  if (variant === "none" && movements.length === 0 && hasAnyQ.data === false) {
    emptyTitle = t("empty.welcome.title");
    emptyBody = t("empty.welcome.body");
    emptyCta = t("empty.welcome.cta");
  }

  const recurrenceLinkedIds = linkedQ.data ? new Set(linkedQ.data) : undefined;

  const list = (
    <MovementList
      movements={movements}
      perspective={{ kind: "global" }}
      todayISO={formatDateISO(getTodayAR())}
      showAccount={showAccount}
      recurrenceLinkedIds={recurrenceLinkedIds}
      installmentChips={installmentChips}
      globalFrom={activityFrom(arrival)}
      sharedViewer={sharedViewer}
      emptyState={{
        variant,
        query: filters.query,
        // Open the drawer when available; rendered disabled while the
        // app-shell loader still resolves (drawer === null).
        onAdd: drawer ? () => drawer.openCreate() : undefined,
        // Shared with native: filters go with the search; a search alone goes by itself.
        onClear:
          variant === "none"
            ? undefined
            : () => apply(clearEmptyState(filters)),
        title: emptyTitle,
        body: emptyBody,
        cta: emptyCta,
      }}
    />
  );

  // Same ledger-surface wrapper as the cards/period-movements pane: when there
  // are rows, the list sits on a single bordered card so date groups + rows
  // read as one ledger. Empty/loading falls through bare so its own dashed
  // empty-state surface owns the visual.
  return (
    <div id="movement-list" className="scroll-mt-6 flex flex-col gap-6">
      {movements.length === 0 ? (
        list
      ) : (
        <div className="overflow-hidden pt-2 rounded-2xl border border-border bg-card">
          {list}
        </div>
      )}

      {loadingMore && (
        <div className="overflow-hidden pt-2 rounded-2xl border border-border bg-card">
          <MovementListSkeleton />
        </div>
      )}

      {moreFailed && (
        <div className="flex flex-col items-center gap-3 text-center text-sm text-text-muted">
          <p>{t("route.more_error")}</p>
          <Button variant="secondary" onPress={() => void fetchNextPage()}>
            {tError("retry_action")}
          </Button>
        </div>
      )}

      {hasMore && <div ref={sentinelRef} aria-hidden="true" />}
    </div>
  );
}
