const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aayahplay.vercel.app'
).replace(/\/+$/, '')

const KEY = process.env.INDEXNOW_KEY || '0ad537e4feef0bf16393502fa0b98653'
const { host } = new URL(SITE_URL)
const keyLocation = `${SITE_URL}/${KEY}.txt`

const PATHS = [
  '/',
  '/create',
  '/join',
  '/how-to-play',
  '/sponsor',
  '/about',
  '/privacy',
]

const urlList = PATHS.map(p => `${SITE_URL}${p}`)

const payload = {
  host,
  key: KEY,
  keyLocation,
  urlList,
}

console.log(`Submitting ${urlList.length} URLs to IndexNow for ${host}...`)
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
})

const body = await res.text()
console.log(`HTTP ${res.status} ${res.statusText}${body ? ` — ${body}` : ''}`)

if (res.status === 200 || res.status === 202) {
  console.log('SUCCESS: IndexNow accepted all URLs for Bing, DuckDuckGo, Yahoo, Yandex & partners.')
} else {
  console.error('FAILED: Ensure the key file is live at', keyLocation)
  process.exit(1)
}
