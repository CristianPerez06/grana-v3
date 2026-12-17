import { Text, View } from 'react-native'
import type { SettingsSectionProps } from '@grana/ui-contracts'
import { Card } from '../ui/Card'

export function SettingsSection({ title, children, className }: SettingsSectionProps) {
  return (
    <View className={`flex-col gap-3 ${className ?? ''}`}>
      <Text className="text-xs font-medium uppercase tracking-wider text-text-soft">
        {title}
      </Text>
      <Card className="p-4">
        {children}
      </Card>
    </View>
  )
}
