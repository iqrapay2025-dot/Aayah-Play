import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#196CFF',
          borderRadius: '36px',
        }}
      >
        <div
          style={{
            color: '#FFFFFF',
            fontSize: '46px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
            lineHeight: 0.96,
          }}
        >
          aayah
        </div>
        <div
          style={{
            color: '#DBEAFE',
            fontSize: '46px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
            lineHeight: 1.04,
          }}
        >
          play
        </div>
      </div>
    ),
    size
  )
}
