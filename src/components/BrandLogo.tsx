type BrandLogoProps = {
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
  forceDark?: boolean
  className?: string
}

const MARK_HEIGHT: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-6',
  md: 'h-8',
  lg: 'h-10',
}

const TEXT_SIZE: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'text-[17px]',
  md: 'text-[20px]',
  lg: 'text-[24px]',
}

export function BrandLogo({
  size = 'md',
  showText = true,
  forceDark = false,
  className = '',
}: BrandLogoProps) {
  const markCls = `${MARK_HEIGHT[size]} w-auto shrink-0 object-contain`

  return (
    <span className={`inline-flex shrink-0 items-center gap-2 ${className}`}>
      {forceDark ? (
        <img
          src="/brand/logo-dark.png"
          alt="aayahplay logo"
          className={markCls}
        />
      ) : (
        <>
          <img
            src="/brand/logo-light.png"
            alt="aayahplay logo"
            className={`${markCls} dark:hidden`}
          />
          <img
            src="/brand/logo-dark.png"
            alt=""
            aria-hidden="true"
            className={`hidden ${markCls} dark:block`}
          />
        </>
      )}

      {showText && (
        <span
          className={`leading-none font-normal tracking-[-0.02em] whitespace-nowrap ${TEXT_SIZE[size]}`}
        >
          <span className={forceDark ? 'text-white' : 'text-[#101828] dark:text-[#F8FAFC]'}>
            aayah
          </span>
          <span className={forceDark ? 'text-[#5D8BFF]' : 'text-[#196CFF] dark:text-[#5D8BFF]'}>
            play
          </span>
        </span>
      )}
    </span>
  )
}
