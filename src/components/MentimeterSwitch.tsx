'use client'

type MentimeterSwitchProps = {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  isDark?: boolean
}

export function MentimeterSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  isDark = false,
}: MentimeterSwitchProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <span
          className={`block text-[13px] font-semibold leading-snug ${
            isDark ? 'text-[#F8FAFC]' : 'text-[#101828]'
          }`}
        >
          {label}
        </span>
        {description && (
          <span
            className={`mt-0.5 block text-[11px] leading-snug ${
              isDark ? 'text-[#94A3B8]' : 'text-[#667085]'
            }`}
          >
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-[22px] w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? 'bg-[#196CFF]'
            : isDark
              ? 'bg-white/20'
              : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: '#FFFFFF' }}
          className={`pointer-events-none inline-block h-[18px] w-[18px] rounded-full shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  )
}
