import { es } from '@grana/i18n-messages'

/**
 * The two sign-in emails. Always Spanish: Neon's `send.otp` call carries no
 * locale, and before the account is confirmed Grana keeps nothing about the
 * person (spec `sign-in-emails`). The copy still lives in the catalogs so a
 * second language only needs a lookup here.
 *
 * Email clients ignore CSS variables and most `<style>` blocks, so the layout
 * is a table with inline styles and the colours are literal hex — the same
 * values as the light-theme design tokens (`page`, `card`, `border`, `navy`, `text-muted`, `emerald*`).
 * No links, ever: the code is typed into the app.
 */

export type SignInEmailKind = 'signup' | 'recovery'

export type RenderedEmail = { subject: string; html: string; text: string }

const copy = es.auth.emails

const COLORS = {
  page: '#F6F7F9',
  card: '#FFFFFF',
  border: '#E6EAEF',
  ink: '#0B1A2B',
  muted: '#6B7683',
  codeBg: '#ECFDF5',
  codeBorder: '#10B981',
  codeInk: '#059669',
}

const FONT = "'Plus Jakarta Sans', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function renderSignInEmail(kind: SignInEmailKind, code: string): RenderedEmail {
  const { subject, title, body } = copy[kind]
  const safeCode = escapeHtml(code)

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:12px;">
<tr><td style="padding:32px 28px;font-family:${FONT};color:${COLORS.ink};">
<p style="margin:0 0 24px;font-size:20px;font-weight:800;letter-spacing:-0.3px;color:${COLORS.ink};">Grana</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:${COLORS.ink};">${escapeHtml(title)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:${COLORS.ink};">${escapeHtml(body)}</p>
<p style="margin:0 0 20px;"><span style="display:inline-block;padding:10px 20px;background:${COLORS.codeBg};border:1px solid ${COLORS.codeBorder};border-radius:8px;color:${COLORS.codeInk};font-size:28px;font-weight:700;letter-spacing:6px;font-family:${FONT};">${safeCode}</span></p>
<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(copy.expiry)}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(copy.ignore)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const text = `${title}\n\n${body}\n\n${code}\n\n${copy.expiry}\n${copy.ignore}\n`

  return { subject, html, text }
}
