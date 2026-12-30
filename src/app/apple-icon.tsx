import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

function loadLogoDataUri(): string {
  const logoPath = path.join(process.cwd(), 'public', 'brand', 'logo-white.png')
  const base64 = fs.readFileSync(logoPath).toString('base64')
  return `data:image/png;base64,${base64}`
}

export default function AppleIcon() {
  const logoSrc = loadLogoDataUri()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#196CFF',
          borderRadius: '36px',
        }}
      >
        <img
          src={logoSrc}
          alt="aayahplay"
          width={89}
          height={128}
        />
      </div>
    ),
    size
  )
}
