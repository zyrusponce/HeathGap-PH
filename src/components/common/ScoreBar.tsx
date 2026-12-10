import clsx from 'clsx'

interface ScoreBarProps {
  value: number
  color?: string
  className?: string
  height?: 'sm' | 'md' | 'lg'
  label?: string
}

const heightClasses = {
  sm: 'h-1.5',
  md: 'h-2',
  lg: 'h-2.5',
}

export function ScoreBar({
  value,
  color = '#18505F',
  className,
  height = 'md',
  label,
}: ScoreBarProps) {
  const bounded = Math.min(100, Math.max(0, value))

  return (
    <div
      className={clsx('w-full overflow-hidden rounded-full bg-soft', heightClasses[height], className)}
      role="img"
      aria-label={label ?? `${bounded.toFixed(1)} out of 100`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${bounded}%`, backgroundColor: color }}
      />
    </div>
  )
}
