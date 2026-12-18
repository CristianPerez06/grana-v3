import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import type { ButtonProps as ContractButtonProps } from '@grana/ui-contracts'
import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

// The hand comes from the global cursor rule in `app/globals.css`, and a
// disabled button shows the arrow (`disabled:cursor-default`). It does NOT turn
// off pointer events: that would also hide a disabled button's tooltip and
// pass its clicks to whatever is behind it.
//
// Every hover and pressed state goes behind `not-disabled:`, so a disabled
// button does not react to the mouse. `enabled:` would not do: it never matches
// a `<Button asChild><Link>`, since an `<a>` is never `:enabled`.
//
// `not-disabled:` also weighs more than a plain `hover:`. A screen that gives a
// button its own hover colour has to write it with the same prefix
// (`not-disabled:hover:bg-…`): then `cn` drops the variant's class instead of
// keeping both, and the screen's colour wins.
//
// Every variant carries a 1px border, transparent except on the secondary, so
// two variants of one size measure the same. The padding-based sizes give that
// pixel back (`py-[9px]`, `py-[11px]`), so no button grew when the border came in.
const buttonVariants = cva(
  'flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-lg)] border border-transparent text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-default disabled:opacity-50 disabled:shadow-none',
  {
    variants: {
      variant: {
        // Filled: a minimal shadow and a highlight along the top edge, so it
        // lifts off the page; under the mouse the green deepens and the shadow
        // grows, tinted green.
        primary:
          'bg-emerald text-white shadow-button-primary not-disabled:hover:bg-emerald-deep not-disabled:hover:shadow-button-primary-hover not-disabled:active:bg-emerald-deep',
        // White with a border and a soft shadow: a grey fill would vanish on
        // the grey page. Hover uses the almost-white `card-hover`, not the
        // translucent state layer, which would sink it below the page.
        secondary:
          'border-border bg-card text-text shadow-button-secondary not-disabled:hover:bg-card-hover not-disabled:hover:shadow-button-secondary-hover not-disabled:active:bg-state-pressed',
        // No fill and no shadow: the translucent state layer shows on hover and
        // on press, the same on a white card and on the grey page.
        ghost:
          'bg-transparent text-text-muted not-disabled:hover:bg-state-hover not-disabled:hover:text-text not-disabled:active:bg-state-pressed',
        // Flat, in the soft red; it only deepens under the mouse.
        destructive:
          'bg-negative/10 text-negative not-disabled:hover:bg-negative/17 not-disabled:active:bg-negative/25',
        link: 'h-auto border-0 px-0 text-primary underline-offset-4 not-disabled:hover:underline',
      },
      size: {
        // Corto de verdad (28px), con el área de toque de 44px devuelta por un
        // `::after` invisible — el mismo recurso que ya usan el header del
        // dashboard y la tarjeta de ahorro.
        // Altura de píldora de estado, y ANCHO DE SU CONTENIDO: `2xs` es la
        // acción que convive con un chip dentro de una fila, así que ocupar el
        // ancho entero —lo que hacen todos los demás tamaños— la convierte en
        // una barra. `w-auto` gana sobre el `w-full` de la base porque `cn`
        // resuelve el conflicto a favor de la última.
        //
        // Mismo `::after` que `xs`: lo que se achica es lo que se ve, no el
        // área que se puede tocar.
        '2xs':
          "relative h-5 w-auto rounded-md px-2 text-[11px] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']",
        xs: "relative h-7 px-2.5 text-[13px] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']",
        sm: 'h-11 px-3 text-sm',
        md: 'py-[9px] px-4 text-sm',
        lg: 'py-[11px] px-5 text-base',
        icon: 'h-9 w-9 p-0 rounded-full',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type ButtonProps = ContractButtonProps &
  Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'children' | 'className' | 'disabled'
  > & {
    asChild?: boolean
  }

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      disabled,
      children,
      onPress,
      onClick,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        onClick={onPress ?? onClick}
        {...props}
      >
        {loading ? (
          <>
            <Spinner size="sm" className="text-current" />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
