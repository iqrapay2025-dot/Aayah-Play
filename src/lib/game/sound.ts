'use client'

let sharedCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedCtx) sharedCtx = new Ctor()
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {})
  }
  return sharedCtx
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const start = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration + 0.02)
  } catch {
    // Ignore autoplay restrictions gracefully
  }
}

export function playTick(): void {
  playTone(620, 0.06, 'triangle', 0.05)
}

export function playLockIn(): void {
  playTone(523.25, 0.08, 'sine', 0.07, 0)
  playTone(659.25, 0.12, 'sine', 0.07, 0.06)
}

export function playReveal(correct = true): void {
  if (correct) {
    playTone(523.25, 0.1, 'sine', 0.08, 0)
    playTone(659.25, 0.1, 'sine', 0.08, 0.07)
    playTone(783.99, 0.2, 'sine', 0.09, 0.14)
  } else {
    playTone(311.13, 0.14, 'triangle', 0.06, 0)
    playTone(261.63, 0.22, 'triangle', 0.05, 0.09)
  }
}

export function playFanfare(): void {
  playTone(523.25, 0.14, 'sine', 0.08, 0)
  playTone(659.25, 0.14, 'sine', 0.08, 0.1)
  playTone(783.99, 0.16, 'sine', 0.08, 0.2)
  playTone(1046.5, 0.36, 'sine', 0.09, 0.32)
}

const SOUND_KEY = 'aayahplay_sound_enabled'

export function readSoundPref(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const val = window.localStorage.getItem(SOUND_KEY)
    return val !== '0'
  } catch {
    return true
  }
}

export function writeSoundPref(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? '1' : '0')
  } catch {
    // Ignore storage errors
  }
}
