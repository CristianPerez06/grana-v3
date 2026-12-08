import { Stack } from 'expo-router'

// Every create/edit screen of the app (spec `mobile-app-shell`, "Cada pantalla
// nativa se presenta según lo que la persona hace en ella"). The parent stack
// presents this whole group as a modal over the tabs — see `(app)/_layout.tsx` —
// so a screen added here rises from the bottom with nothing else to declare.
// Each screen renders its own PageHeader, so the native header stays hidden.
export default function FormsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
