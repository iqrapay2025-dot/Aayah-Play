'use client'

import React from 'react'

type RibbonSpec = {
  left: string
  width: number
  height: number
  color: string
  round: boolean
  drift: string
  spin: string
  duration: string
  delay: string
}

const RIBBONS: RibbonSpec[] = [
  { left: '6%', width: 10, height: 18, color: '#FFFFFF', round: false, drift: '28px', spin: '380deg', duration: '3.2s', delay: '0s' },
  { left: '14%', width: 9, height: 9, color: '#F5A623', round: true, drift: '-22px', spin: '290deg', duration: '3.8s', delay: '0.4s' },
  { left: '22%', width: 8, height: 16, color: '#FF5A5F', round: false, drift: '34px', spin: '440deg', duration: '3.4s', delay: '0.2s' },
  { left: '30%', width: 11, height: 18, color: '#0F9D7A', round: false, drift: '-30px', spin: '360deg', duration: '4.1s', delay: '0.7s' },
  { left: '39%', width: 8, height: 8, color: '#FFFFFF', round: true, drift: '18px', spin: '320deg', duration: '3.0s', delay: '0.5s' },
  { left: '47%', width: 10, height: 17, color: '#F5A623', round: false, drift: '-24px', spin: '400deg', duration: '3.6s', delay: '0.1s' },
  { left: '56%', width: 9, height: 16, color: '#196CFF', round: false, drift: '26px', spin: '390deg', duration: '3.9s', delay: '0.8s' },
  { left: '64%', width: 10, height: 10, color: '#FF5A5F', round: true, drift: '-34px', spin: '310deg', duration: '3.3s', delay: '0.3s' },
  { left: '72%', width: 9, height: 18, color: '#0F9D7A', round: false, drift: '20px', spin: '460deg', duration: '3.7s', delay: '0.6s' },
  { left: '80%', width: 10, height: 16, color: '#FFFFFF', round: false, drift: '-28px', spin: '350deg', duration: '3.5s', delay: '0.25s' },
  { left: '87%', width: 8, height: 8, color: '#F5A623', round: true, drift: '22px', spin: '300deg', duration: '4.0s', delay: '0.9s' },
  { left: '93%', width: 10, height: 18, color: '#FF5A5F', round: false, drift: '-20px', spin: '410deg', duration: '3.2s', delay: '0.15s' },
]

export function ConfettiBurst() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {RIBBONS.map((r, idx) => (
        <span
          key={idx}
          className="confetti-piece absolute -top-5 opacity-0"
          style={
            {
              left: r.left,
              width: `${r.width}px`,
              height: `${r.height}px`,
              backgroundColor: r.color,
              borderRadius: r.round ? '9999px' : '3px',
              '--drift': r.drift,
              '--spin': r.spin,
              '--duration': r.duration,
              '--delay': r.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
