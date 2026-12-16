/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.tsx', './components/**/*.tsx'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: require('@grana/ui-tokens/tokens').colors,
      // Same radii as web, in px (see the codegen in @grana/ui-tokens): Tailwind's
      // defaults measure less and NativeWind's 14px rem shrinks them further.
      borderRadius: require('@grana/ui-tokens/tokens').borderRadius,
      fontFamily: {
        sans: [
          'PlusJakartaSans_400Regular',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}
