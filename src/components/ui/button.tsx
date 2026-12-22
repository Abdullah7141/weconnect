import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
const styles = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-60',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white hover:brightness-110',
        outline: 'border border-line bg-surface hover:bg-[var(--soft)]',
        ghost: 'hover:bg-[var(--soft)]',
      },
      size: { default: 'h-11 px-5 text-sm', lg: 'h-[52px] px-6 text-base', icon: 'size-11' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)
export function Button({
  asChild,
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof styles> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(styles({ variant, size }), className)} {...props} />
}
