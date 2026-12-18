import { View, Text, type ViewProps, type TextProps } from 'react-native'
import { boxShadow } from '@grana/ui-tokens/tokens'
import type {
  CardContentProps,
  CardDescriptionProps,
  CardFooterProps,
  CardHeaderProps,
  CardProps,
  CardTitleProps,
} from '@grana/ui-contracts'

type ViewCardProps<P> = P & Omit<ViewProps, 'className' | 'children'>
type TextCardProps<P> = P & Omit<TextProps, 'className' | 'children'>

export function Card({ className, children, style, ...props }: ViewCardProps<CardProps>) {
  // A radius of the caller's replaces the card's own, as on the web, where `cn`
  // keeps the last one. NativeWind has no such merge: two radii in one class
  // string would leave the winner to the stylesheet.
  const ownRadius = /(^|\s)rounded-/.test(className ?? '')
  return (
    <View
      className={`${ownRadius ? '' : 'rounded-2xl'} border border-border bg-card ${className ?? ''}`}
      // The shadow goes through `style`, never a class: NativeWind keeps only
      // the first layer of a shadow, and its small shadow is another value. This
      // is the token's own CSS text, both layers, the same one the web draws
      // (spec `ui-foundations`). A caller's `style` still wins.
      style={[{ boxShadow: boxShadow.sm }, style]}
      {...props}
    >
      {children}
    </View>
  )
}

export function CardHeader({
  className,
  children,
  ...props
}: ViewCardProps<CardHeaderProps>) {
  return (
    <View className={`flex-col gap-1.5 p-6 ${className ?? ''}`} {...props}>
      {children}
    </View>
  )
}

export function CardTitle({
  className,
  children,
  ...props
}: TextCardProps<CardTitleProps>) {
  return (
    <Text
      className={`text-lg font-semibold leading-none tracking-tight text-text ${className ?? ''}`}
      {...props}
    >
      {children}
    </Text>
  )
}

export function CardDescription({
  className,
  children,
  ...props
}: TextCardProps<CardDescriptionProps>) {
  return (
    <Text className={`text-sm text-text-muted ${className ?? ''}`} {...props}>
      {children}
    </Text>
  )
}

export function CardContent({
  className,
  children,
  ...props
}: ViewCardProps<CardContentProps>) {
  return (
    <View className={`p-6 pt-0 ${className ?? ''}`} {...props}>
      {children}
    </View>
  )
}

export function CardFooter({
  className,
  children,
  ...props
}: ViewCardProps<CardFooterProps>) {
  return (
    <View className={`flex-row items-center p-6 pt-0 ${className ?? ''}`} {...props}>
      {children}
    </View>
  )
}
