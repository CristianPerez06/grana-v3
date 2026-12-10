// `app/_layout.tsx` imports `../global.css` for its side effect: NativeWind's
// Metro transformer turns it into styles. TypeScript 7 checks side-effect
// imports by default (`noUncheckedSideEffectImports`), so the stylesheet needs a
// declaration. Web gets the same one from Next's own types.
declare module '*.css'

declare const process: {
  env: {
    EXPO_PUBLIC_SUPABASE_URL?: string
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string
    EXPO_PUBLIC_RECEIPT_SCAN_URL?: string
    EXPO_PUBLIC_RECEIPT_SCAN_KEY?: string
  }
}
