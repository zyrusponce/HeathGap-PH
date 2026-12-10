import clsx from 'clsx'

const LOGO_SRC = '/healthgap-logo.png'
const ICON_SRC = '/healthgap-icon.png'

/**
 * Transparent PNG brand lockup (map-pin canopy, pulse line, medical cross and
 * wordmark). `size` is the rendered height in pixels; the artwork is a 6.4:1
 * mark, so the width follows automatically.
 */
export function BrandMark({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <img
      src={LOGO_SRC}
      alt="HealthGap"
      draggable={false}
      style={{ height: size }}
      className={clsx('w-auto max-w-full shrink-0 select-none object-contain', className)}
    />
  )
}

/** Icon-only mark, used where the wordmark would not fit (collapsed rail). */
export function BrandIcon({ className, size = 26 }: { className?: string; size?: number }) {
  return (
    <img
      src={ICON_SRC}
      alt="HealthGap"
      draggable={false}
      style={{ height: size, width: size }}
      className={clsx('shrink-0 select-none object-contain', className)}
    />
  )
}

export function BrandLockup({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) {
    return (
      <div className="flex justify-center">
        <BrandIcon />
      </div>
    )
  }
  return <BrandMark />
}
