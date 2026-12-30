import { BrandLogo } from '@/components/BrandLogo'

type BrandLoaderProps = {
  label?: string
  fullScreen?: boolean
}

export function BrandLoader({
  label = 'Loading…',
  fullScreen = true,
}: BrandLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        fullScreen
          ? 'flex min-h-screen w-full flex-col items-center justify-center gap-5 bg-[#FAF9F6] px-4 text-[#101828]'
          : 'mx-auto flex w-full max-w-2xl flex-col items-center justify-center gap-4 rounded-2xl border border-[#E4E7EC] bg-white px-6 py-12 text-[#101828]'
      }
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full border-2 border-[#196CFF]/20 bg-white shadow-sm"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#196CFF]"
          aria-hidden="true"
        />
        <img
          src="/brand/logo-light.png"
          alt="aayahplay loading"
          className="brand-logo-light relative z-10 h-14 w-auto animate-pulse object-contain"
        />
        <img
          src="/brand/logo-dark.png"
          alt=""
          aria-hidden="true"
          className="brand-logo-dark relative z-10 h-14 w-auto animate-pulse object-contain"
        />
      </div>

      <div className="flex flex-col items-center gap-1.5 text-center">
        <BrandLogo size="md" showText className="pointer-events-none" />
        {label && (
          <p className="text-xs font-medium text-[#667085]">
            {label}
          </p>
        )}
      </div>
    </div>
  )
}
