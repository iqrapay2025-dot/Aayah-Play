'use client'

import { useEffect, useRef, useState } from 'react'

export type ChatMessage = {
  id: string
  senderId: string
  name: string
  isHost: boolean
  text: string
  at: number
}

export function RoomChat({
  code,
  messages,
  hostToken,
  playerId,
  senderName,
  onMessageSent,
  isDark = false,
}: {
  code: string
  messages: ChatMessage[]
  hostToken?: string
  playerId?: string
  senderName?: string
  onMessageSent?: () => void
  isDark?: boolean
}) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages.length])

  const canSend = Boolean(hostToken || playerId)

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean || sending || !canSend) return
    setSending(true)
    setError('')
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          code,
          text: clean,
          ...(hostToken ? { host: hostToken } : { id: playerId }),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Could not send message.')
        return
      }
      setText('')
      onMessageSent?.()
    } catch {
      setError('Network error. Try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 ${
        isDark
          ? 'border-white/15 bg-white/5 text-white'
          : 'border-[#E4E7EC] bg-white text-[#101828]'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-extrabold sm:text-base">Room Chat</h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              isDark
                ? 'bg-white/10 text-white/80'
                : 'bg-[#EEF4FF] text-[#196CFF]'
            }`}
          >
            {messages.length}
          </span>
        </div>
        <span
          className={`text-[10px] font-semibold ${
            isDark ? 'text-white/65' : 'text-[#667085]'
          }`}
        >
          Lobby & post-game only · Locked during live rounds
        </span>
      </div>

      <div
        className={`max-h-52 space-y-2 overflow-y-auto rounded-xl border p-3 ${
          isDark
            ? 'border-white/10 bg-black/20'
            : 'border-[#E4E7EC] bg-[#FAF9F6]'
        }`}
      >
        {messages.length === 0 ? (
          <p
            className={`py-4 text-center text-xs font-medium ${
              isDark ? 'text-white/60' : 'text-[#667085]'
            }`}
          >
            No messages yet — say salam while waiting!
          </p>
        ) : (
          messages.map(m => {
            const timeStr = new Date(m.at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })
            const isMine =
              (Boolean(hostToken) && m.isHost) ||
              (Boolean(playerId) && m.senderId === playerId)
            return (
              <div
                key={m.id}
                className={`flex flex-col rounded-xl px-3 py-2 text-xs ${
                  isMine
                    ? 'ml-6 bg-[#196CFF] text-white'
                    : isDark
                      ? 'mr-6 bg-white/10 text-white'
                      : 'mr-6 border border-[#E4E7EC] bg-white text-[#101828]'
                }`}
              >
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] opacity-85">
                  <span className="flex items-center gap-1.5 font-extrabold">
                    {m.name}
                    {m.isHost && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] uppercase ${
                          isMine
                            ? 'bg-white/25 text-white'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        Host
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums">{timeStr}</span>
                </div>
                <p className="break-words text-xs font-medium leading-relaxed">
                  {m.text}
                </p>
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <p className="mt-2 text-[11px] font-semibold text-[#D92D20]">{error}</p>
      )}

      {canSend && (
        <form onSubmit={handleSend} className="mt-3 flex items-center gap-2">
          <input
            type="text"
            maxLength={160}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={
              senderName ? `Message as ${senderName}…` : 'Say something to the room…'
            }
            className={`min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-xs font-medium focus:border-[#196CFF] focus:outline-none sm:text-sm ${
              isDark
                ? 'border-white/20 bg-white/10 text-white placeholder:text-white/50'
                : 'border-[#D0D5DD] bg-white text-[#101828] placeholder:text-[#98A2B3]'
            }`}
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="btn-slide shrink-0 rounded-xl bg-[#196CFF] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#155EEF] disabled:opacity-50 sm:text-sm"
          >
            {sending ? '…' : 'Send'}
          </button>
        </form>
      )}
    </section>
  )
}
