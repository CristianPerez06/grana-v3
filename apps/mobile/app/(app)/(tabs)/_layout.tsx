import { useState } from 'react'
import { Modal, Pressable, View } from 'react-native'
import { Tabs } from 'expo-router'
import { AppMenu } from '../../../components/layout/AppMenu'
import { TabBar } from '../../../components/layout/TabBar'

// The tab layer of the authenticated app: the fixed slots (the «+» in the middle
// is drawn by `TabBar`, not a route) and the sections the menu reaches
// (`href: null`). Create/edit screens are NOT here — they live
// in `(forms)`, presented over this whole layer by the parent stack, so the tab
// bar never has to be hidden under them.
export default function TabsLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <>
      <Modal
        visible={menuOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="flex-1" onPress={() => setMenuOpen(false)} />
          <AppMenu onClose={() => setMenuOpen(false)} />
        </View>
      </Modal>

      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => (
          <TabBar
            {...props}
            onMenuPress={() => setMenuOpen(true)}
            menuActive={menuOpen}
          />
        )}
      >
        <Tabs.Screen name="dashboard" />
        <Tabs.Screen name="activity" />
        <Tabs.Screen name="home" />
        <Tabs.Screen name="menu" />
        <Tabs.Screen name="savings" options={{ href: null }} />
        <Tabs.Screen name="cards" options={{ href: null }} />
        <Tabs.Screen name="accounts" options={{ href: null }} />
        <Tabs.Screen name="settings" options={{ href: null }} />
      </Tabs>
    </>
  )
}
