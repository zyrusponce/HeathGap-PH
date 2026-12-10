import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'teal' | 'danger'
export type ButtonSize = 'sm' | 'md'

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'border border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark',
  secondary:
    'border border-line bg-surface text-ink hover:border-slate-400 hover:bg-soft',
  ghost: 'border border-transparent bg-transparent text-body hover:bg-soft hover:text-ink',
  outline:
    'border border-brand/40 bg-surface text-brand hover:border-brand hover:bg-brand-soft',
  teal: 'border border-teal bg-teal text-white hover:border-[#0b5d56] hover:bg-[#0b5d56]',
  danger:
    'border border-[#B91C1C] bg-[#B91C1C] text-white hover:border-[#991B1B] hover:bg-[#991B1B]',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-8 gap-1.5 px-2.5 py-1.5 text-xs',
  md: 'min-h-10 gap-2 px-3.5 py-2 text-sm',
}

export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}): string {
  return clsx(
    'inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
    className,
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  children: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
    </button>
  )
}
