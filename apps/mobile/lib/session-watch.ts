import type { SessionState } from '@grana/backend'

/**
 * How often an open phone asks whether its session still stands (spec `auth`).
 *
 * The time within which a password changed elsewhere reaches sign-in here. One
 * small request each time, and only while the app is in front.
 */
export const CHECK_EVERY_MS = 5 * 60 * 1000

/**
 * The slice of `AppState` this module needs. Typed structurally so the module
 * never imports `react-native`, which ships as Flow and does not parse under the
 * Node test harness.
 */
type AppStateLike = {
  addEventListener: (type: 'change', listener: (state: string) => void) => unknown
}

/** What the watch needs: a way to ask, and a way to end the session here. */
type SessionWatchTarget = {
  confirm: () => Promise<SessionState>
  endHere: () => Promise<void>
}

let registered = false

/**
 * Notices a session ended from another device.
 *
 * The sign-in service does not tell a phone that its session was ended
 * elsewhere, so the phone asks — once when the app opens, on every return to
 * the front, and every `CHECK_EVERY_MS` while it stays there.
 *
 * Only a definite answer acts: `gone` (the service answered, and there is no
 * session) ends it here, and the root layout takes the person to sign-in and
 * forgets their data, the way it does for any sign-out. `unknown` — no
 * connection, or the service failing — does nothing, so nobody is signed out
 * for want of signal.
 *
 * The timer exists only while the app is in front, and a return restarts it, so
 * a return never asks twice in a row. Registered once, beside the client.
 */
export function registerSessionWatch(appState: AppStateLike, target: SessionWatchTarget) {
  if (registered) return
  registered = true

  let timer: ReturnType<typeof setInterval> | null = null
  const check = () =>
    void target.confirm().then((state) => {
      if (state === 'gone') return target.endHere()
    })
  const stop = () => {
    if (timer !== null) clearInterval(timer)
    timer = null
  }
  const start = () => {
    stop()
    check()
    timer = setInterval(check, CHECK_EVERY_MS)
  }

  // The app is in front when this runs; no `change` event says so.
  start()
  appState.addEventListener('change', (state) => {
    if (state === 'active') start()
    else stop()
  })
}

/** Test seam: forget the one-time registration. */
export function resetSessionWatchForTests() {
  registered = false
}
