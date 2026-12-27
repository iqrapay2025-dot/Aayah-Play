'use client'

import { useEffect, useRef, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import { trackEvent } from '@/lib/analytics/client'

export type ChatReplyRef = {
  id: string
  name: string
  text: string
}

export type ChatMessage = {
  id: string
  senderId: string
  name: string
  isHost: boolean
  avatar?: string
  text: string
  at: number
  replyTo?: ChatReplyRef
}

const MAX_MESSAGE_LENGTH = 240

const CURATED_EMOJIS = [
  '👋', '🤝', '🤲', '❤️', '👍', '👏', '🔥',
  '🎉', '😊', '😂', '😅', '🤔', '🙌', '💯',
  '🏆', '📖', '🕌', '🌙', '⭐', '🥇', '🥈',
  '🥉', '💪', '🤩', '😎', '🙏', '✅', '🎯',
]

const AVATAR_PALETTE_LIGHT = [
  'bg-[#EEF4FF] text-[#175CD3] border-[#D1E0FF]',
  'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'bg-[#F4F3FF] text-[#5925DC] border-[#D9D6FE]',
  'bg-[#FFF1F3] text-[#C01048] border-[#FECDD6]',
  'bg-[#ECFDFF] text-[#155B75] border-[#A5F0FC]',
]

const AVATAR_PALETTE_DARK = [
  'bg-[#196CFF]/25 text-[#93C5FD] border-[#196CFF]/40',
  'bg-[#12B76A]/20 text-[#6CE9A6] border-[#12B76A]/35',
  'bg-[#F5A623]/20 text-[#FCD34D] border-[#F5A623]/35',
  'bg-[#7A5AF8]/25 text-[#C4B5FD] border-[#7A5AF8]/40',
  'bg-[#F63D68]/20 text-[#FDA4AF] border-[#F63D68]/35',
  'bg-[#06AED4]/20 text-[#67E3F9] border-[#06AED4]/35',
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('').toUpperCase()
  return (
    (Array.from(parts[0])[0] ?? '') + (Array.from(parts[parts.length - 1])[0] ?? '')
  ).toUpperCase()
}

function getAvatarClass(seed: string, isHost: boolean, isDark: boolean): string {
  if (isHost) {
    return isDark
      ? 'bg-[#F5A623]/25 text-[#FDE68A] border-[#F5A623]/50'
      : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
  }
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const palette = isDark ? AVATAR_PALETTE_DARK : AVATAR_PALETTE_LIGHT
  return palette[hash % palette.length]
}

function truncateChars(value: string, max: number): string {
  const chars = Array.from(value)
  if (chars.length <= max) return value
  return `${chars.slice(0, max).join('')}…`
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
  const [isOpen, setIsOpen] = useState(false)
  const [seenCount, setSeenCount] = useState(messages.length)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null)
  const [showEmojis, setShowEmojis] = useState(false)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const msgRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const emojiPopoverRef = useRef<HTMLDivElement | null>(null)
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null)
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const unreadCount = isOpen ? 0 : Math.max(0, messages.length - seenCount)

  useEffect(() => {
    if (isOpen) {
      setSeenCount(messages.length)
      requestAnimationFrame(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
    }
  }, [messages.length, isFullscreen, isOpen])

  useEffect(() => {
    if (isOpen && !isFullscreen && typeof window !== 'undefined' && window.innerWidth >= 640) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [isOpen, isFullscreen])

  useEffect(() => {
    if (!isFullscreen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isFullscreen])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (showEmojis) {
        setShowEmojis(false)
        return
      }
      if (isFullscreen) {
        setIsFullscreen(false)
        return
      }
      if (replyingTo) {
        setReplyingTo(null)
        return
      }
      if (isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showEmojis, isFullscreen, replyingTo, isOpen])

  useEffect(() => {
    if (!showEmojis) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        emojiPopoverRef.current?.contains(target) ||
        emojiButtonRef.current?.contains(target)
      ) {
        return
      }
      setShowEmojis(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [showEmojis])

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    }
  }, [])

  const canSend = Boolean(hostToken || playerId)

  const handleReplySelect = (msg: ChatMessage) => {
    if (!canSend) return
    setReplyingTo(msg)
    setShowEmojis(false)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const jumpToMessage = (messageId: string) => {
    const node = msgRefs.current.get(messageId)
    if (!node) return
    node.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedId(messageId)
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedId(prev => (prev === messageId ? null : prev))
    }, 1400)
  }

  const handleEmojiInsert = (emoji: string) => {
    setText(prev => {
      const next = `${prev}${emoji}`
      if (next.length > MAX_MESSAGE_LENGTH) return prev
      return next
    })
    requestAnimationFrame(() => inputRef.current?.focus())
  }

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
          ...(replyingTo ? { replyToId: replyingTo.id } : {}),
          ...(hostToken ? { host: hostToken } : { id: playerId }),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Could not send message.')
        return
      }
      setText('')
      setReplyingTo(null)
      setShowEmojis(false)
      onMessageSent?.()
    } catch {
      setError('Network error. Try again.')
    } finally {
      setSending(false)
    }
  }

  const shell = (
    <section
      id="floating-room-chat"
      role="dialog"
      aria-modal={isFullscreen ? true : undefined}
      aria-label="Room Chat"
      className={
        isFullscreen
          ? `mx-auto flex h-full w-full max-w-3xl flex-col rounded-2xl border p-4 shadow-2xl sm:p-5 ${
              isDark
                ? 'border-white/15 bg-[#0F172A] text-white'
                : 'border-[#E4E7EC] bg-white text-[#101828]'
            }`
          : `flex h-full flex-col rounded-2xl border p-3.5 shadow-[0_22px_54px_-16px_rgba(16,24,40,0.34)] sm:p-4 ${
              isDark
                ? 'border-white/15 bg-[#0F172A] text-white'
                : 'border-[#E4E7EC] bg-white text-[#101828]'
            }`
      }
    >
      {/* Header */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
              isDark
                ? 'border-[#196CFF]/30 bg-[#196CFF]/20 text-[#93C5FD]'
                : 'border-[#D1E0FF] bg-[#EEF4FF] text-[#196CFF]'
            }`}
            aria-hidden="true"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold sm:text-base">Room Chat</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                isDark
                  ? 'bg-white/10 text-white/85'
                  : 'bg-[#EEF4FF] text-[#196CFF]'
              }`}
              aria-label={`${messages.length} messages`}
            >
              {messages.length}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setIsFullscreen(prev => {
                const next = !prev
                trackEvent('chat_fullscreen_toggled', { open: next })
                return next
              })
            }
            className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition-colors sm:gap-1.5 sm:px-2.5 ${
              isDark
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/15'
                : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F2F4F7]'
            }`}
            aria-label={isFullscreen ? 'Exit full screen chat' : 'Open full screen chat'}
          >
            {isFullscreen ? (
              <>
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                  <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                  <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                  <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                </svg>
                <span className="hidden sm:inline">Exit</span>
              </>
            ) : (
              <>
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h6v6" />
                  <path d="M9 21H3v-6" />
                  <path d="M21 3l-7 7" />
                  <path d="M3 21l7-7" />
                </svg>
                <span className="hidden sm:inline">Expand</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsFullscreen(false)
              setIsOpen(false)
            }}
            aria-label="Close room chat"
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl border text-base leading-none font-medium transition-colors ${
              isDark
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                : 'border-[#D0D5DD] bg-white text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]'
            }`}
          >
            ×
          </button>
        </div>
      </div>

      <p
        className={`mb-2 text-[10px] font-semibold sm:hidden ${
          isDark ? 'text-white/60' : 'text-[#667085]'
        }`}
      >
        Lobby &amp; Post-Game Only · Locked during live rounds
      </p>

      {/* Message List */}
      <div
        className={`min-h-0 flex-1 space-y-3 overflow-y-auto rounded-xl border p-3 sm:p-4 ${
          isDark
            ? 'border-white/10 bg-[#0B1220]/70'
            : 'border-[#E4E7EC] bg-[#F8F9FB]'
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-center">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${
                isDark
                  ? 'border-white/10 bg-white/5 text-white/45'
                  : 'border-[#E4E7EC] bg-white text-[#98A2B3]'
              }`}
              aria-hidden="true"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <p
              className={`text-xs font-semibold sm:text-sm ${
                isDark ? 'text-white/65' : 'text-[#475467]'
              }`}
            >
              No messages yet — say salam while waiting!
            </p>
            <p
              className={`text-[11px] ${
                isDark ? 'text-white/45' : 'text-[#667085]'
              }`}
            >
              Tap the reply arrow on any message to tag it.
            </p>
          </div>
        ) : (
          messages.map(m => {
            const timeStr = new Date(m.at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })
            const isMine =
              (Boolean(hostToken) && m.isHost) ||
              (Boolean(playerId) && m.senderId === playerId)
            const isHighlighted = highlightedId === m.id
            const canJump = Boolean(
              m.replyTo && messages.some(item => item.id === m.replyTo?.id)
            )

            return (
              <div
                key={m.id}
                ref={el => {
                  if (el) msgRefs.current.set(m.id, el)
                  else msgRefs.current.delete(m.id)
                }}
                className={`group flex items-end gap-2 rounded-xl transition-all duration-300 ${
                  isMine ? 'flex-row-reverse' : 'flex-row'
                } ${isHighlighted ? 'ring-2 ring-[#F5A623] ring-offset-2 ring-offset-transparent' : ''}`}
              >
                {/* Flat-illustrated character avatar (fallback to initials for legacy messages) */}
                {m.avatar ? (
                  <PlayerAvatar avatarId={m.avatar} size="xs" />
                ) : (
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-extrabold ${getAvatarClass(
                      m.senderId || m.name,
                      m.isHost,
                      isDark
                    )}`}
                    title={m.name}
                    aria-hidden="true"
                  >
                    {getInitials(m.name)}
                  </div>
                )}

                {/* Bubble */}
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[72%] ${
                    isMine
                      ? 'rounded-br-sm bg-[#196CFF] text-white'
                      : isDark
                        ? 'rounded-bl-sm border border-white/10 bg-[#1E293B] text-white'
                        : 'rounded-bl-sm border border-[#E4E7EC] bg-white text-[#101828]'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-3 text-[10px]">
                    <span
                      className={`flex items-center gap-1.5 font-extrabold ${
                        isMine
                          ? 'text-white/95'
                          : isDark
                            ? 'text-white/90'
                            : 'text-[#344054]'
                      }`}
                    >
                      <span className="truncate">{isMine ? 'You' : m.name}</span>
                      {m.isHost && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${
                            isMine
                              ? 'bg-white/20 text-white'
                              : isDark
                                ? 'bg-[#F5A623]/20 text-[#FCD34D]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                          }`}
                        >
                          Host
                        </span>
                      )}
                    </span>
                    <span
                      className={`shrink-0 tabular-nums ${
                        isMine
                          ? 'text-white/75'
                          : isDark
                            ? 'text-white/50'
                            : 'text-[#667085]'
                      }`}
                    >
                      {timeStr}
                    </span>
                  </div>

                  {/* Quoted reply reference */}
                  {m.replyTo && (
                    <button
                      type="button"
                      onClick={() => jumpToMessage(m.replyTo!.id)}
                      disabled={!canJump}
                      className={`mb-2 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left transition-colors ${
                        isMine
                          ? 'border-white/75 bg-white/15 hover:bg-white/20 disabled:hover:bg-white/15'
                          : isDark
                            ? 'border-[#196CFF] bg-white/5 hover:bg-white/10 disabled:hover:bg-white/5'
                            : 'border-[#196CFF] bg-[#F2F4F7] hover:bg-[#E4E7EC]/70 disabled:hover:bg-[#F2F4F7]'
                      } ${canJump ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                      title={canJump ? 'Jump to original message' : 'Original message is no longer in history'}
                    >
                      <p
                        className={`truncate text-[10px] font-extrabold ${
                          isMine
                            ? 'text-white'
                            : isDark
                              ? 'text-[#93C5FD]'
                              : 'text-[#196CFF]'
                        }`}
                      >
                        {m.replyTo.name}
                      </p>
                      <p
                        className={`line-clamp-2 break-words text-[11px] leading-snug ${
                          isMine
                            ? 'text-white/85'
                            : isDark
                              ? 'text-white/70'
                              : 'text-[#475467]'
                        }`}
                      >
                        {truncateChars(m.replyTo.text, 90)}
                      </p>
                    </button>
                  )}

                  <p className="whitespace-pre-wrap break-words text-xs font-medium leading-relaxed sm:text-[13px]">
                    {m.text}
                  </p>
                </div>

                {/* Reply action button */}
                {canSend && (
                  <button
                    type="button"
                    onClick={() => handleReplySelect(m)}
                    aria-label={`Reply to ${m.name}`}
                    title={`Reply to ${m.name}`}
                    className={`mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 ${
                      isDark
                        ? 'border-white/10 bg-white/5 text-white/70 hover:bg-white/15 hover:text-white'
                        : 'border-[#E4E7EC] bg-white text-[#667085] hover:border-[#D0D5DD] hover:bg-[#F2F4F7] hover:text-[#101828]'
                    }`}
                  >
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="9 17 4 12 9 7" />
                      <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                    </svg>
                  </button>
                )}
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-2 shrink-0 text-[11px] font-semibold text-[#D92D20]"
        >
          {error}
        </p>
      )}

      {/* Composer */}
      {canSend ? (
        <div className="relative mt-3 shrink-0">
          {/* Active Reply Banner */}
          {replyingTo && (
            <div
              className={`mb-2 flex items-center justify-between gap-2 rounded-xl border border-l-4 px-3 py-2 ${
                isDark
                  ? 'border-white/10 border-l-[#196CFF] bg-white/5'
                  : 'border-[#E4E7EC] border-l-[#196CFF] bg-[#F8F9FB]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-[11px] font-extrabold ${
                    isDark ? 'text-[#93C5FD]' : 'text-[#196CFF]'
                  }`}
                >
                  Replying to {replyingTo.name}
                </p>
                <p
                  className={`truncate text-[11px] ${
                    isDark ? 'text-white/70' : 'text-[#475467]'
                  }`}
                >
                  {truncateChars(replyingTo.text, 90)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isDark
                    ? 'text-white/60 hover:bg-white/10 hover:text-white'
                    : 'text-[#667085] hover:bg-[#E4E7EC] hover:text-[#101828]'
                }`}
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          )}

          {/* Emoji Picker Popover */}
          {showEmojis && (
            <div
              ref={emojiPopoverRef}
              role="dialog"
              aria-label="Choose an emoji"
              className={`absolute bottom-full left-0 z-20 mb-2 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border p-2.5 shadow-xl ${
                isDark
                  ? 'border-white/15 bg-[#1E293B]'
                  : 'border-[#E4E7EC] bg-white'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-white/60' : 'text-[#667085]'
                  }`}
                >
                  Quick Emojis
                </span>
                <button
                  type="button"
                  onClick={() => setShowEmojis(false)}
                  aria-label="Close emoji picker"
                  className={`text-[11px] font-bold ${
                    isDark
                      ? 'text-white/55 hover:text-white'
                      : 'text-[#667085] hover:text-[#101828]'
                  }`}
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {CURATED_EMOJIS.map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleEmojiInsert(emoji)}
                    aria-label={`Insert ${emoji}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg text-lg transition-colors ${
                      isDark ? 'hover:bg-white/10' : 'hover:bg-[#F2F4F7]'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSend} className="flex items-center gap-2">
            <div className="relative flex min-w-0 flex-1 items-center">
              <button
                ref={emojiButtonRef}
                type="button"
                onClick={() => setShowEmojis(prev => !prev)}
                aria-label="Toggle emoji picker"
                aria-expanded={showEmojis}
                className={`absolute left-2 flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                  showEmojis
                    ? 'bg-[#EEF4FF] text-[#196CFF]'
                    : isDark
                      ? 'text-white/65 hover:bg-white/10 hover:text-white'
                      : 'text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828]'
                }`}
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                  <line x1="9" y1="9" x2="9.01" y2="9" />
                  <line x1="15" y1="9" x2="15.01" y2="9" />
                </svg>
              </button>
              <input
                ref={inputRef}
                type="text"
                maxLength={MAX_MESSAGE_LENGTH}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder={
                  replyingTo
                    ? `Reply to ${replyingTo.name}…`
                    : senderName
                      ? `Message as ${senderName}…`
                      : 'Say something to the room…'
                }
                className={`w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-xs font-medium transition-colors focus:border-[#196CFF] focus:outline-none focus:ring-2 focus:ring-[#196CFF]/20 sm:text-sm ${
                  isDark
                    ? 'border-white/20 bg-white/10 text-white placeholder:text-white/50'
                    : 'border-[#D0D5DD] bg-white text-[#101828] placeholder:text-[#98A2B3]'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="btn-slide inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#196CFF] px-3.5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-50 sm:px-4 sm:text-sm"
            >
              <span>{sending ? '…' : 'Send'}</span>
              {!sending && (
                <svg
                  className="hidden h-3.5 w-3.5 sm:block"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              )}
            </button>
          </form>

          {text.length > 180 && (
            <div className="mt-1 flex justify-end">
              <span
                className={`text-[10px] font-semibold tabular-nums ${
                  text.length >= MAX_MESSAGE_LENGTH
                    ? 'text-[#D92D20]'
                    : isDark
                      ? 'text-white/55'
                      : 'text-[#667085]'
                }`}
              >
                {text.length}/{MAX_MESSAGE_LENGTH}
              </span>
            </div>
          )}
        </div>
      ) : (
        <p
          className={`mt-2.5 shrink-0 text-center text-[11px] font-medium ${
            isDark ? 'text-white/55' : 'text-[#667085]'
          }`}
        >
          Join the room to send messages.
        </p>
      )}
    </section>
  )

  const launcher = (
    <button
      type="button"
      onClick={() => {
        setIsFullscreen(false)
        setShowEmojis(false)
        setIsOpen(prev => !prev)
      }}
      aria-label={isOpen ? 'Close room chat' : 'Open room chat'}
      aria-expanded={isOpen}
      aria-controls="floating-room-chat"
      className="fixed bottom-4 left-4 z-40 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#196CFF] text-white shadow-[0_14px_34px_-10px_rgba(25,108,255,0.65)] transition-all hover:scale-105 hover:bg-[#155EEF] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] focus-visible:ring-offset-2 sm:h-12 sm:w-12 xl:right-6 xl:bottom-6 xl:left-auto"
    >
      {isOpen ? (
        <svg
          className="h-5 w-5 sm:h-5.5 sm:w-5.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      ) : (
        <svg
          className="h-5 w-5 sm:h-5.5 sm:w-5.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )}

      {!isOpen && unreadCount > 0 && (
        <span className="menti-badge-pop absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E85D75] px-1.5 text-[10px] font-extrabold text-white ring-2 ring-white tabular-nums">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  )

  return (
    <>
      {isOpen && isFullscreen && (
        <div
          className="menti-backdrop-in fixed inset-0 z-50 flex flex-col bg-[#101828]/65 p-2.5 backdrop-blur-sm sm:p-6"
          onClick={e => {
            if (e.target === e.currentTarget) setIsFullscreen(false)
          }}
        >
          {shell}
        </div>
      )}

      {isOpen && !isFullscreen && (
        <div className="menti-modal-in fixed inset-x-3 bottom-[72px] z-40 h-[min(68dvh,520px)] sm:inset-x-auto sm:bottom-[76px] sm:left-4 sm:h-[min(560px,calc(100dvh-120px))] sm:w-[390px] sm:max-w-[calc(100vw-2rem)] xl:right-6 xl:bottom-[82px] xl:left-auto">
          {shell}
        </div>
      )}

      {!isFullscreen && launcher}
    </>
  )
}
