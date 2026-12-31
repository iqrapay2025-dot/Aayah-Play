'use client'

import { useEffect, useState } from 'react'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { RevealOnScroll } from '@/components/RevealOnScroll'

const WHATSAPP_NUMBER = '2348155956187'

function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

const PACKAGES = [
  {
    id: 'single',
    title: 'Single Session Sponsor',
    badge: null as string | null,
    desc: 'Ideal for community bookstores, local masjids, and event nights.',
    highlighted: false,
    features: [
      'Logo on the live waiting room & winners flyer',
      '1 featured host shoutout before Round 1',
    ],
    cta: 'Inquire on WhatsApp',
    message:
      'Assalamu Alaikum! I am interested in the Single Session Sponsor package for aayahplay. Here are my details:\nName / Brand: \nPreferred Date / Event: ',
  },
  {
    id: 'week',
    title: 'Ramadan Week Sponsor',
    badge: 'Most Popular',
    desc: 'Full-week visibility across 6 daily sets plus Saturday night’s live session.',
    highlighted: true,
    features: [
      'All weekly branding & daily quiz credit',
      'Live leaderboard footer placement',
      'Shareable weekly winners PNG flyer',
    ],
    cta: 'Inquire on WhatsApp',
    message:
      'Assalamu Alaikum! I am interested in the Ramadan Week Sponsor package for the aayahplay Ramadan Quiz League.\nName / Brand: \nPreferred Week (1–4): ',
  },
  {
    id: 'season',
    title: 'Full Ramadan Season Partner',
    badge: null as string | null,
    desc: 'Flagship title partnership across the entire Ramadan Quiz League.',
    highlighted: false,
    features: [
      'Title sponsor across all 4 weeks + Grand Final',
      'Custom category shoutout & prize co-branding',
      'Post-season reach & participation impact report',
    ],
    cta: 'Inquire on WhatsApp',
    message:
      'Assalamu Alaikum! I am interested in becoming the Full Ramadan Season Partner for the aayahplay Ramadan Quiz League.\nName / Organization: \nWebsite / Contact: ',
  },
]

const DEFAULT_NGN_RATE = 1550
const PRESET_USD_AMOUNTS = [10, 25, 50] as const
type SelectedOption = (typeof PRESET_USD_AMOUNTS)[number] | 'custom'
type CurrencyMode = 'NGN' | 'USD'

function formatNgnPreset(usd: number, rate: number): string {
  const rounded = Math.round((usd * rate) / 500) * 500
  return `₦${rounded.toLocaleString('en-NG')}`
}

function formatUsd(amount: number): string {
  if (Number.isInteger(amount)) return `$${amount.toLocaleString('en-US')}`
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-1 h-4 w-4 shrink-0 text-[#00A88F]"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

export function SponsorClient() {
  const [currency, setCurrency] = useState<CurrencyMode>('NGN')
  const [ngnRate, setNgnRate] = useState<number>(DEFAULT_NGN_RATE)
  const [selectedOption, setSelectedOption] = useState<SelectedOption>(25)
  const [customInput, setCustomInput] = useState('')

  useEffect(() => {
    let alive = true
    fetch('https://open.er-api.com/v6/latest/USD')
      .then(res => (res.ok ? res.json() : null))
      .then((json: { rates?: { NGN?: number } } | null) => {
        const fetched = json?.rates?.NGN
        if (alive && typeof fetched === 'number' && fetched >= 800 && fetched <= 5000) {
          setNgnRate(Math.round(fetched))
        }
      })
      .catch(() => {
        // Keep DEFAULT_NGN_RATE fallback silently
      })
    return () => {
      alive = false
    }
  }, [])

  const parsedCustom = Number(customInput.replace(/,/g, '').trim())
  const hasValidCustom = Number.isFinite(parsedCustom) && parsedCustom > 0

  const customConvertedLabel = !hasValidCustom
    ? ''
    : currency === 'NGN'
      ? `≈ ${formatUsd(parsedCustom / ngnRate)}`
      : `≈ ₦${Math.round(parsedCustom * ngnRate).toLocaleString('en-NG')}`

  const donationSummary = (() => {
    if (selectedOption === 'custom') {
      if (!hasValidCustom) return 'a custom donation'
      if (currency === 'NGN') {
        const ngnStr = `₦${Math.round(parsedCustom).toLocaleString('en-NG')}`
        return `a donation of ${ngnStr} (≈ ${formatUsd(parsedCustom / ngnRate)})`
      }
      const usdStr = formatUsd(parsedCustom)
      return `a donation of ${usdStr} (≈ ₦${Math.round(parsedCustom * ngnRate).toLocaleString('en-NG')})`
    }
    const ngnStr = formatNgnPreset(selectedOption, ngnRate)
    const usdStr = `$${selectedOption}`
    return currency === 'NGN'
      ? `a donation of ${ngnStr} (≈ ${usdStr})`
      : `a donation of ${usdStr} (≈ ${ngnStr})`
  })()

  const supportMessage = `Assalamu Alaikum! I would like to support aayahplay with ${donationSummary} to help keep live Quran & Islamic quizzes free for classrooms and families. Please share how I can send my contribution.`

  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8">
        <div className="stage-enter space-y-12 sm:space-y-14">
          {/* Dark Navy Hero Banner with 4px 4-Color Accent Bar */}
          <section className="overflow-hidden rounded-2xl bg-[#101828]">
            <div className="flex h-1 w-full" aria-hidden="true">
              <div className="flex-1 bg-[#3B66F5]" />
              <div className="flex-1 bg-[#E85D75]" />
              <div className="flex-1 bg-[#00A88F]" />
              <div className="flex-1 bg-[#F4A62A]" />
            </div>

            <div className="px-4 py-8 sm:px-10 sm:py-16">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold tracking-[0.1em] whitespace-nowrap text-white uppercase sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs sm:tracking-[0.12em]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00A88F]" aria-hidden="true" />
                Partner with aayahplay
              </span>

              <h1 className="mt-4 max-w-3xl text-2xl font-extrabold tracking-[-0.04em] text-white min-[380px]:text-3xl sm:text-5xl">
                Sponsor live Islamic learning across communities
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D0D5DD] sm:mt-4 sm:text-base">
                Reach 200–1,000 live players per session across our weekly Ramadan league and community rooms—with zero app required and tasteful, distraction-free placement.
              </p>

              <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <a
                  href="#packages"
                  className="btn-slide inline-flex w-full items-center justify-center rounded-full bg-[#196CFF] px-5 py-3 text-xs font-bold whitespace-nowrap text-white hover:bg-[#155EEF] sm:w-auto sm:px-6 sm:text-sm"
                >
                  View Packages
                </a>
                <a
                  href={buildWhatsAppUrl(
                    'Assalamu Alaikum! I would like to discuss sponsoring aayahplay or the upcoming Ramadan Quiz League.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-slide inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-xs font-bold whitespace-nowrap text-white hover:bg-white/20 sm:w-auto sm:px-6 sm:text-sm"
                >
                  <span>Chat on WhatsApp</span>
                  <span aria-hidden="true" className="btn-arrow">→</span>
                </a>
              </div>
              <p className="mt-4 text-xs font-medium text-[#D0D5DD] sm:text-sm">
                Prefer email?{' '}
                <a
                  href="mailto:aayahplay@gmail.com?subject=aayahplay%20Sponsorship%20Inquiry"
                  className="font-bold text-[#93C5FD] underline-offset-4 hover:underline"
                >
                  aayahplay@gmail.com
                </a>
              </p>
            </div>
          </section>

          {/* Sponsorship Packages: 3-Column Pricing-Style Cards */}
          <section id="packages" className="scroll-mt-24 space-y-6">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                Sponsorship Packages
              </h2>
              <p className="max-w-2xl text-sm text-[#475467] sm:text-base">
                Choose a single live night, a full Ramadan week, or title partnership across the entire season.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
              {PACKAGES.map((pkg, idx) => (
                <RevealOnScroll key={pkg.id} delayMs={idx * 70} className="flex">
                  <article
                    className={`card-hover flex flex-1 flex-col justify-between gap-6 rounded-2xl bg-white p-5 sm:p-8 ${
                      pkg.highlighted
                        ? 'border-2 border-[#196CFF] shadow-[0_20px_50px_-34px_rgba(25,108,255,0.28)]'
                        : 'border border-[#E4E7EC]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="space-y-2">
                        {pkg.badge && (
                          <span className="inline-flex items-center rounded-full bg-[#EEF4FF] px-3 py-0.5 text-xs font-bold text-[#196CFF]">
                            {pkg.badge}
                          </span>
                        )}
                        <h3 className="text-xl font-extrabold tracking-[-0.02em] text-[#101828]">
                          {pkg.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-[#475467]">
                          {pkg.desc}
                        </p>
                      </div>

                      <div className="space-y-2.5 border-t border-[#E4E7EC] pt-4">
                        {pkg.features.map(item => (
                          <div key={item} className="flex items-start gap-2.5 text-sm font-medium text-[#475467]">
                            <CheckIcon />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <a
                      href={buildWhatsAppUrl(pkg.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn-slide inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
                        pkg.highlighted
                          ? 'bg-[#196CFF] text-white hover:bg-[#155EEF]'
                          : 'border border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF]'
                      }`}
                    >
                      <span>{pkg.cta}</span>
                      <span aria-hidden="true" className="btn-arrow">→</span>
                    </a>
                  </article>
                </RevealOnScroll>
              ))}
            </div>
          </section>

          {/* Support Aayah Play Card */}
          <RevealOnScroll>
            <section
              id="support"
              aria-labelledby="support-heading"
              className="flex flex-col gap-5 rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:gap-6 sm:p-8"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="max-w-xl space-y-2">
                  <h2
                    id="support-heading"
                    className="text-xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-2xl"
                  >
                    Support aayahplay
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475467] sm:text-base">
                    Help keep core live quizzes free for classrooms, halaqahs, and families.
                  </p>
                </div>

                {/* Currency Switch + Live Rate Note */}
                <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end sm:gap-1.5">
                  <div
                    role="group"
                    aria-label="Preferred display currency"
                    className="inline-flex rounded-full border border-[#E4E7EC] bg-[#FAF9F6] p-1"
                  >
                    {(['NGN', 'USD'] as const).map(mode => {
                      const active = currency === mode
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCurrency(mode)}
                          className={`rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 ${
                            active
                              ? 'bg-[#196CFF] text-white'
                              : 'text-[#475467] hover:text-[#101828]'
                          }`}
                        >
                          {mode === 'NGN' ? 'NGN ₦' : 'USD $'}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] font-medium whitespace-nowrap text-[#667085] tabular-nums">
                    1 USD ≈ ₦{ngnRate.toLocaleString('en-NG')}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                <div
                  className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
                  role="group"
                  aria-label="Contribution amounts"
                >
                  {PRESET_USD_AMOUNTS.map(usd => {
                    const active = selectedOption === usd
                    const ngnLabel = formatNgnPreset(usd, ngnRate)
                    const primary = currency === 'NGN' ? ngnLabel : `$${usd}`
                    const secondary = currency === 'NGN' ? `≈ $${usd}` : `≈ ${ngnLabel}`
                    return (
                      <button
                        key={usd}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedOption(usd)}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-2.5 text-center transition-colors sm:min-w-[104px] sm:px-4 ${
                          active
                            ? 'border-2 border-[#196CFF] bg-[#EEF4FF] text-[#196CFF]'
                            : 'border border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#196CFF]'
                        }`}
                      >
                        <span className="text-sm leading-tight font-extrabold tabular-nums">
                          {primary}
                        </span>
                        <span
                          className={`mt-0.5 text-[11px] leading-tight font-semibold tabular-nums ${
                            active ? 'text-[#196CFF]/80' : 'text-[#667085]'
                          }`}
                        >
                          {secondary}
                        </span>
                      </button>
                    )
                  })}

                  <button
                    type="button"
                    aria-pressed={selectedOption === 'custom'}
                    onClick={() => setSelectedOption('custom')}
                    className={`flex flex-col items-center justify-center rounded-2xl px-3 py-2.5 text-center transition-colors sm:min-w-[96px] sm:px-4 ${
                      selectedOption === 'custom'
                        ? 'border-2 border-[#196CFF] bg-[#EEF4FF] text-[#196CFF]'
                        : 'border border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#196CFF]'
                    }`}
                  >
                    <span className="text-sm leading-tight font-extrabold">Custom</span>
                    <span
                      className={`mt-0.5 text-[11px] leading-tight font-semibold ${
                        selectedOption === 'custom' ? 'text-[#196CFF]/80' : 'text-[#667085]'
                      }`}
                    >
                      {currency === 'NGN' ? '₦ or $' : '$ or ₦'}
                    </span>
                  </button>
                </div>

                <a
                  href={buildWhatsAppUrl(supportMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-slide inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#1D2939] px-5 py-3 text-xs font-bold whitespace-nowrap text-white hover:bg-[#101828] sm:w-auto sm:px-6 sm:text-sm"
                >
                  <span>Support the Platform</span>
                  <span aria-hidden="true" className="btn-arrow">→</span>
                </a>
              </div>

              {selectedOption === 'custom' && (
                <div className="flex flex-col gap-2 rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 items-center gap-2.5">
                    <label htmlFor="custom-support-amount" className="sr-only">
                      Custom donation amount in {currency}
                    </label>
                    <span className="text-sm font-extrabold text-[#101828]">
                      {currency === 'NGN' ? '₦' : '$'}
                    </span>
                    <input
                      id="custom-support-amount"
                      type="text"
                      inputMode="decimal"
                      value={customInput}
                      onChange={e =>
                        setCustomInput(e.target.value.replace(/[^0-9.]/g, ''))
                      }
                      placeholder={currency === 'NGN' ? 'Enter amount, e.g. 5000' : 'Enter amount, e.g. 15'}
                      className="min-w-0 flex-1 rounded-full border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-bold text-[#101828] tabular-nums focus:border-[#196CFF] focus:outline-none"
                    />
                  </div>
                  {customConvertedLabel ? (
                    <span className="shrink-0 rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#196CFF] tabular-nums">
                      {customConvertedLabel}
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-[#667085]">
                      Live conversion updates automatically
                    </span>
                  )}
                </div>
              )}
            </section>
          </RevealOnScroll>
        </div>
      </main>

      <Footer />
    </div>
  )
}
