'use client'

import React from 'react'

/**
 * Splits any text string into Latin/English runs and Arabic script runs,
 * wrapping every Arabic sequence in `font-arabic` (Scheherazade New, RTL)
 * so mixed questions, answer options, and explanations always render Arabic
 * with Scheherazade New.
 */
const ARABIC_RUN_RE =
  /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*)/g

const HAS_ARABIC_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/

export function hasArabicText(text: string): boolean {
  return HAS_ARABIC_RE.test(text)
}

export function ArabicAwareText({
  text,
  arabicClassName = 'text-[1.24em] font-normal leading-relaxed',
}: {
  text: string
  arabicClassName?: string
}) {
  if (!text || !HAS_ARABIC_RE.test(text)) return <>{text}</>

  const parts = text.split(ARABIC_RUN_RE)
  return (
    <>
      {parts.map((part, idx) =>
        part && HAS_ARABIC_RE.test(part) ? (
          <span
            key={idx}
            dir="rtl"
            className={`font-arabic inline ${arabicClassName}`}
          >
            {part}
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  )
}
