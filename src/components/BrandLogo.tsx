type BrandLogoProps = {
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
  forceDark?: boolean
  className?: string
}

const MARK_HEIGHT: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-6',
  md: 'h-6 sm:h-8',
  lg: 'h-9 sm:h-10',
}

const TEXT_SIZE: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'text-[17px]',
  md: 'text-[17px] min-[380px]:text-[19px] sm:text-[20px]',
  lg: 'text-[21px] sm:text-[24px]',
}

export function BrandLogo({
  size = 'md',
  showText = true,
  forceDark = false,
  className = '',
}: BrandLogoProps) {
  const markCls = `${MARK_HEIGHT[size]} w-auto shrink-0 object-contain`

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 sm:gap-2 ${className}`}>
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
            className={`${markCls} brand-logo-light`}
          />
          <img
            src="/brand/logo-dark.png"
            alt=""
            aria-hidden="true"
            className={`${markCls} brand-logo-dark`}
          />
        </>
      )}

      {showText && (
        <span
          className={`leading-none font-normal tracking-[-0.02em] whitespace-nowrap ${TEXT_SIZE[size]}`}
        >
          <span className={forceDark ? 'text-white' : 'brand-wordmark-aayah'}>
            aayah
          </span>
          <span className={forceDark ? 'text-[#5D8BFF]' : 'brand-wordmark-play'}>
            play
          </span>
        </span>
      )}
    </span>
  )
}
