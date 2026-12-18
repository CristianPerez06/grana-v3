import { Children } from 'react'
import { Pressable, Text } from 'react-native'
import type { ButtonProps, ButtonSize, ButtonVariant } from '@grana/ui-contracts'
import { boxShadow } from '@grana/ui-tokens/tokens'
import { colors } from '../../lib/colors'
import { Spinner } from './Spinner'

type MobileButtonProps = ButtonProps & {
  /**
   * Legacy label prop. Pre-contract call-sites pass the button label as
   * `title="..."`; new call-sites should use `children`. Both work, with
   * `children` taking precedence when present. P2 task: migrate the
   * remaining ~14 call-sites and drop this prop.
   */
  title?: string
}

// `link` is in the contract because the web Button has it. The mobile
// implementation maps it to `ghost` for now; if/when a real `<Text>`-style
// link appears in mobile, replace this fallback.
//
// Every variant carries a 1px border, transparent except on the secondary, so
// the secondary's border does not make it taller than a primary beside it. The
// border colour lives here and not in the base: two border colours in one
// class string would leave the winner to the stylesheet's order.
//
// There is no hover on a phone, so the answer comes on press (spec
// `ui-foundations`): the primary deepens, the secondary and the ghost take the
// translucent state layer, the destructive deepens its red.
const containerVariant: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-emerald active:bg-emerald-deep',
  secondary: 'border-border bg-card active:bg-state-pressed',
  ghost: 'border-transparent bg-transparent active:bg-state-pressed',
  destructive: 'border-transparent bg-terracotta-soft active:bg-terracotta/25',
  link: 'border-transparent bg-transparent',
}

// The filled variants lift off the page with the same shadows as the web,
// through `style`: NativeWind keeps only the first layer of a shadow, and the
// primary's has two (a drop and a highlight along the top edge).
const variantShadow: Partial<Record<ButtonVariant, string>> = {
  primary: boxShadow['button-primary'],
  secondary: boxShadow['button-secondary'],
}

const textVariant: Record<ButtonVariant, string> = {
  primary: 'text-white',
  secondary: 'text-text',
  ghost: 'text-text-muted',
  destructive: 'text-negative',
  link: 'text-primary underline',
}

const containerSize: Record<ButtonSize, string> = {
  '2xs': 'h-5 px-2',
  xs: 'h-7 px-2.5',
  sm: 'h-11 px-3',
  // The two padded sizes give back the border's pixel, so no button grows.
  md: 'py-[9px] px-4',
  lg: 'py-[11px] px-5',
  icon: 'h-9 w-9 p-0 rounded-full',
}

// Text classes in the caller's `className` style the label, as on the web, where
// the label inherits them from the button: on a phone a `Text` inherits nothing
// from the `Pressable` around it. Size, weight, tracking and leading only; a
// colour stays the variant's.
const TEXT_CLASS = /^(text-(xs|sm|base|lg|\d?xl|\[\d[^\]]*\])|font-|tracking-|leading-)/

const textSize: Record<ButtonSize, string> = {
  '2xs': 'text-[11px]',
  xs: 'text-[13px]',
  sm: 'text-sm',
  md: 'text-sm',
  lg: 'text-base',
  icon: 'text-sm',
}

export function Button({
  title,
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className,
}: MobileButtonProps) {
  const isDisabled = disabled || loading
  // The contract's `className` reaches the Pressable, except its text classes,
  // which go to the label. NativeWind has no merge like the web's `cn`: two
  // values of one property in one class string would leave the winner to the
  // stylesheet. So a value of the caller's replaces the default instead of
  // joining it: a width (`w-auto`, `flex-1`, `flex-[1.4]`) the full width, a
  // radius the `rounded-xl`, a text size or a weight the size's own.
  const own = (className ?? '').split(/\s+/).filter(Boolean)
  const ownText = own.filter((c) => TEXT_CLASS.test(c))
  const ownBox = own.filter((c) => !TEXT_CLASS.test(c))
  const ownWidth = ownBox.some((c) => /^(w-|flex-(1|auto|initial|\[))/.test(c))
  const ownRadius = ownBox.some((c) => /^rounded-/.test(c))
  const ownTextSize = ownText.some((c) => c.startsWith('text-'))
  const ownWeight = ownText.some((c) => c.startsWith('font-'))
  const textClass = `${ownWeight ? '' : 'font-semibold'} ${textVariant[variant]} ${
    ownTextSize ? '' : textSize[size]
  } ${ownText.join(' ')}`
  // A string becomes the styled label. An icon, or any other node, goes in as
  // it is, beside it: `<Button><Plus />{t('add')}</Button>`, as on the web.
  const content = Children.map(children ?? title, (child) =>
    typeof child === 'string' || typeof child === 'number' ? (
      <Text className={textClass}>{child}</Text>
    ) : (
      child
    ),
  )
  // Disabled: dimmed and flat.
  const shadow = isDisabled ? undefined : variantShadow[variant]
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      // Los dos compactos miden menos que el mínimo que se puede tocar con el
      // pulgar, y `hitSlop` les devuelve los 44px sin agrandar lo que se ve. Web
      // hace lo mismo con un `::after`, que es la divergencia que el repo admite.
      //
      // EL NÚMERO SALE DE LA ALTURA, no es uno solo: `xs` mide 28 (h-7) y le
      // faltan 8 por lado; `2xs` mide 20 (h-5) y le faltan 12. `2xs` nació
      // colgado de la misma rama que `xs` y heredó el 8, así que prometía 44 y
      // daba 36 — y el contrato dice 44. Web no tuvo el problema porque su
      // `::after` declara la altura final (`h-11`) en vez del sobrante.
      hitSlop={size === 'xs' ? 8 : size === '2xs' ? 12 : undefined}
      // `2xs` se mide por su contenido; todo lo demás ocupa el ancho. Es la
      // acción que convive con un chip de estado adentro de una fila, y a ancho
      // completo se ve como una barra gris atravesando la tarjeta. El gemelo
      // web hace lo mismo con `w-auto`.
      className={`${size === '2xs' || ownWidth ? '' : 'w-full'} flex-row items-center justify-center gap-2 ${
        ownRadius ? '' : 'rounded-xl'
      } border ${containerVariant[variant]} ${containerSize[size]} ${isDisabled ? 'opacity-50' : ''} ${ownBox.join(' ')}`}
      style={shadow ? { boxShadow: shadow } : undefined}
    >
      {/* While it works, the spinner sits beside the label, as on the web: a
          form's «Guardando…» stays readable. */}
      {loading && (
        <Spinner size="sm" color={variant === 'primary' ? colors.white : colors.positive} />
      )}
      {content}
    </Pressable>
  )
}
