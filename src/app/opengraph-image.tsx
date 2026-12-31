import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const alt = 'aayahplay — Live Interactive Quran Quizzes'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

function loadLogoDataUri(): string {
  const logoPath = path.join(process.cwd(), 'public', 'brand', 'logo-light.png')
  const base64 = fs.readFileSync(logoPath).toString('base64')
  return `data:image/png;base64,${base64}`
}

export default function OpenGraphImage() {
  const logoSrc = loadLogoDataUri()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FAF9F6',
          padding: '0px',
          color: '#101828',
        }}
      >
        {/* Multi-color brand bar */}
        <div style={{ display: 'flex', width: '100%', height: '14px' }}>
          <div style={{ flex: 1, backgroundColor: '#3B66F5' }} />
          <div style={{ flex: 1, backgroundColor: '#E85D75' }} />
          <div style={{ flex: 1, backgroundColor: '#00A88F' }} />
          <div style={{ flex: 1, backgroundColor: '#F4A62A' }} />
        </div>

        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '60px 84px 72px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <img
              src={logoSrc}
              alt="aayahplay"
              width={46}
              height={66}
            />
            <div
              style={{
                display: 'flex',
                fontSize: '42px',
                fontWeight: 400,
                letterSpacing: '-0.02em',
              }}
            >
              <span style={{ color: '#101828' }}>aayah</span>
              <span style={{ color: '#196CFF' }}>play</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '960px' }}>
            <div
              style={{
                fontSize: '74px',
                fontWeight: 800,
                lineHeight: 1.04,
                letterSpacing: '-0.04em',
                color: '#101828',
              }}
            >
              Turn Quran learning into live interactive quizzes.
            </div>
            <div
              style={{
                fontSize: '28px',
                color: '#475467',
                fontWeight: 500,
                lineHeight: 1.4,
              }}
            >
              14 quiz modes — Quran, Sahih Hadith with evidence, Sahabah, and General Quiz (Math, English & 2026).
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              fontSize: '22px',
              fontWeight: 700,
              color: '#101828',
            }}
          >
            <span style={{ color: '#3B66F5' }}>14 Quiz Modes</span>
            <span style={{ color: '#CBD5E1' }}>·</span>
            <span style={{ color: '#00A88F' }}>Up to 1,000 Players</span>
            <span style={{ color: '#CBD5E1' }}>·</span>
            <span style={{ color: '#E85D75' }}>No App Required</span>
          </div>
        </div>
      </div>
    ),
    size
  )
}
