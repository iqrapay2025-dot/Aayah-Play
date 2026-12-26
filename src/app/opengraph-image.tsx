import { ImageResponse } from 'next/og'

export const alt = 'aayahplay — Live Interactive Quran Quizzes'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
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
        <div style={{ display: 'flex', width: '100%', height: '16px' }}>
          <div style={{ flex: 1, backgroundColor: '#196CFF' }} />
          <div style={{ flex: 1, backgroundColor: '#FF5A5F' }} />
          <div style={{ flex: 1, backgroundColor: '#0F9D7A' }} />
          <div style={{ flex: 1, backgroundColor: '#F5A623' }} />
        </div>

        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '64px 84px 72px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                display: 'flex',
                fontSize: '42px',
                fontWeight: 800,
                letterSpacing: '-0.04em',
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
            <span style={{ color: '#196CFF' }}>14 Quiz Modes</span>
            <span style={{ color: '#CBD5E1' }}>·</span>
            <span style={{ color: '#0F9D7A' }}>Up to 200 Players</span>
            <span style={{ color: '#CBD5E1' }}>·</span>
            <span style={{ color: '#FF5A5F' }}>No App Required</span>
          </div>
        </div>
      </div>
    ),
    size
  )
}
