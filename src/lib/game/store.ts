import { Redis } from '@upstash/redis'

export interface GameStore {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, opts?: { ex?: number; nx?: boolean }): Promise<'OK' | null>
  hgetall<T extends Record<string, unknown>>(key: string): Promise<T | null>
  hlen(key: string): Promise<number>
  hset(key: string, fields: Record<string, string | number>): Promise<number>
  hexists(key: string, field: string): Promise<number>
  hsetnx(key: string, field: string, value: string | number): Promise<number>
  hincrby(key: string, field: string, increment: number): Promise<number>
  hdel(key: string, ...fields: string[]): Promise<number>
  del(...keys: string[]): Promise<number>
  expire(key: string, seconds: number): Promise<number>
}

type Entry = {
  kind: 'value' | 'hash'
  value: unknown
  expiresAt?: number
}

declare global {
  var __aayahMemoryStore: Map<string, Entry> | undefined
}

function getMemoryMap(): Map<string, Entry> {
  if (!globalThis.__aayahMemoryStore) {
    globalThis.__aayahMemoryStore = new Map<string, Entry>()
  }
  return globalThis.__aayahMemoryStore
}

function readEntry(map: Map<string, Entry>, key: string): Entry | null {
  const entry = map.get(key)
  if (!entry) return null
  if (entry.expiresAt !== undefined && Date.now() > entry.expiresAt) {
    map.delete(key)
    return null
  }
  return entry
}

function createMemoryStore(): GameStore {
  const map = getMemoryMap()

  const ensureHash = (key: string): Record<string, string> => {
    const existing = readEntry(map, key)
    if (existing && existing.kind === 'hash') {
      return existing.value as Record<string, string>
    }
    const fresh: Record<string, string> = {}
    map.set(key, { kind: 'hash', value: fresh })
    return fresh
  }

  return {
    async get<T>(key: string): Promise<T | null> {
      const entry = readEntry(map, key)
      if (!entry || entry.kind !== 'value') return null
      return entry.value as T
    },

    async set(key: string, value: unknown, opts?: { ex?: number; nx?: boolean }): Promise<'OK' | null> {
      if (opts?.nx && readEntry(map, key)) {
        return null
      }
      const expiresAt = opts?.ex !== undefined ? Date.now() + opts.ex * 1000 : undefined
      map.set(key, { kind: 'value', value, expiresAt })
      return 'OK'
    },

    async hgetall<T extends Record<string, unknown>>(key: string): Promise<T | null> {
      const entry = readEntry(map, key)
      if (!entry || entry.kind !== 'hash') return null
      const hash = entry.value as Record<string, string>
      if (Object.keys(hash).length === 0) return null
      return { ...hash } as unknown as T
    },

    async hlen(key: string): Promise<number> {
      const entry = readEntry(map, key)
      if (!entry || entry.kind !== 'hash') return 0
      return Object.keys(entry.value as Record<string, string>).length
    },

    async hset(key: string, fields: Record<string, string | number>): Promise<number> {
      const hash = ensureHash(key)
      let added = 0
      for (const [field, val] of Object.entries(fields)) {
        if (!(field in hash)) added += 1
        hash[field] = String(val)
      }
      return added
    },

    async hexists(key: string, field: string): Promise<number> {
      const entry = readEntry(map, key)
      if (!entry || entry.kind !== 'hash') return 0
      return Object.prototype.hasOwnProperty.call(entry.value, field) ? 1 : 0
    },

    async hsetnx(key: string, field: string, value: string | number): Promise<number> {
      const hash = ensureHash(key)
      if (Object.prototype.hasOwnProperty.call(hash, field)) return 0
      hash[field] = String(value)
      return 1
    },

    async hincrby(key: string, field: string, increment: number): Promise<number> {
      const hash = ensureHash(key)
      const current = Number(hash[field] ?? 0)
      const next = current + increment
      hash[field] = String(next)
      return next
    },

    async hdel(key: string, ...fields: string[]): Promise<number> {
      const entry = readEntry(map, key)
      if (!entry || entry.kind !== 'hash') return 0
      const hash = entry.value as Record<string, string>
      let removed = 0
      for (const field of fields) {
        if (Object.prototype.hasOwnProperty.call(hash, field)) {
          delete hash[field]
          removed += 1
        }
      }
      return removed
    },

    async del(...keys: string[]): Promise<number> {
      let removed = 0
      for (const key of keys) {
        if (map.delete(key)) removed += 1
      }
      return removed
    },

    async expire(key: string, seconds: number): Promise<number> {
      const entry = readEntry(map, key)
      if (!entry) return 0
      entry.expiresAt = Date.now() + seconds * 1000
      return 1
    },
  }
}

let cachedMemoryStore: GameStore | null = null
let cachedRedisStore: GameStore | null = null

export function getStore(): GameStore {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    if (!cachedRedisStore) {
      cachedRedisStore = Redis.fromEnv() as unknown as GameStore
    }
    return cachedRedisStore
  }
  if (!cachedMemoryStore) {
    cachedMemoryStore = createMemoryStore()
  }
  return cachedMemoryStore
}
