import Link from 'next/link'

type PartnerItem = {
  name: string
  lightSrc: string
  darkSrc: string
  heightClass: string
}

const PARTNERS: PartnerItem[] = [
  {
    name: 'Global United Sisters',
    lightSrc: '/partners/global-united-sisters-light.png',
    darkSrc: '/partners/global-united-sisters-dark.png',
    heightClass: 'h-8 sm:h-9',
  },
  {
    name: 'BaytTaalim',
    lightSrc: '/partners/bayttaalim-light.png',
    darkSrc: '/partners/bayttaalim-dark.png',
    heightClass: 'h-7 sm:h-8',
  },
  {
    name: 'ASDAC',
    lightSrc: '/partners/asdac-light.png',
    darkSrc: '/partners/asdac-dark.png',
    heightClass: 'h-9 sm:h-10',
  },
  {
    name: 'HerDeen',
    lightSrc: '/partners/herdeen-light.png',
    darkSrc: '/partners/herdeen-dark.png',
    heightClass: 'h-8 sm:h-9',
  },
  {
    name: 'MSSN UNILORIN',
    lightSrc: '/partners/mssn-unilorin-light.png',
    darkSrc: '/partners/mssn-unilorin-dark.png',
    heightClass: 'h-8 sm:h-9',
  },
]

function PartnerRow({ clone = false }: { clone?: boolean }) {
  // Repeat partners twice per half so ultrawide monitors always stay seamlessly filled
  const items = [...PARTNERS, ...PARTNERS]
  return (
    <div
      className={`flex shrink-0 items-center ${clone ? 'partners-marquee-clone' : ''}`}
      aria-hidden={clone || undefined}
    >
      {items.map((partner, idx) => (
        <div key={`${partner.name}-${idx}`} className="flex shrink-0 items-center">
          <div className="flex items-center justify-center px-7 py-1 opacity-90 transition-opacity duration-200 hover:opacity-100 sm:px-10">
            <img
              src={partner.lightSrc}
              alt={clone ? '' : partner.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`brand-logo-light ${partner.heightClass} w-auto select-none object-contain`}
            />
            <img
              src={partner.darkSrc}
              alt={clone ? '' : partner.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`brand-logo-dark ${partner.heightClass} w-auto select-none object-contain`}
            />
          </div>
          <span
            aria-hidden="true"
            className="h-7 w-px shrink-0 bg-[#E4E7EC]"
          />
        </div>
      ))}
    </div>
  )
}

export function PartnersMarquee() {
  return (
    <section
      aria-label="In partnership with"
      className="border-t border-[#E4E7EC] bg-white py-7 sm:py-8"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:justify-between">
          <p className="text-[11px] font-bold tracking-[0.16em] text-[#667085] uppercase">
            In partnership with
          </p>
          <Link
            href="/sponsor"
            className="text-xs font-semibold text-[#196CFF] transition-opacity hover:opacity-80"
          >
            Become a partner →
          </Link>
        </div>

        <div className="partners-marquee-viewport partners-marquee-mask mt-5">
          <div className="partners-marquee-track">
            <PartnerRow />
            <PartnerRow clone />
          </div>
        </div>
      </div>
    </section>
  )
}
