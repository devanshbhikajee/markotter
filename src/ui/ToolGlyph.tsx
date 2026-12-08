/** Original filled illustrations: small, warm, and legible without an icon font. */
export function ToolGlyph({ name }: { name: 'color' | 'font' | 'seo' | 'utm' | 'qr' }) {
  const orange = 'var(--glyph-orange, #ee7b30)',
    pale = 'var(--glyph-pale, #ffcd9e)',
    dark = 'var(--glyph-dark, #a94a19)';
  return (
    <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
      {name === 'color' && (
        <>
          <path d="M8 27C-1 14 8 3 18 8c7 3 2 11-4 14Z" fill={pale} />
          <path d="M11 29C7 13 21 0 28 9c6 8-5 17-12 20Z" fill={orange} />
          <path d="M13 31c3-15 20-17 22-8 2 8-12 13-22 8" fill={dark} />
          <circle cx="13" cy="29" r="3" fill="#fff5eb" />
        </>
      )}
      {name === 'font' && (
        <>
          <path d="M7 9c7-7 23-7 28 2s-1 25-12 25C12 36 1 20 7 9" fill={pale} />
          <path
            d="M10 12h22v7h-3l-1-4h-4v16h4v3H14v-3h4V15h-4l-1 4h-3Z"
            fill={dark}
            transform="rotate(-8 20 20)"
          />
          <circle cx="31" cy="7" r="4" fill={orange} />
        </>
      )}
      {name === 'seo' && (
        <>
          <path
            d="M8 4h17c4 0 6 3 6 7v22H9c-4 0-6-2-6-6V9c0-3 2-5 5-5"
            fill={pale}
            transform="rotate(-7 20 20)"
          />
          <path d="M10 12h12M10 17h9" stroke={dark} strokeWidth="3" strokeLinecap="round" />
          <circle cx="25" cy="25" r="7" fill="#fff5eb" stroke={orange} strokeWidth="4" />
          <path d="m30 31 5 5" stroke={dark} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {name === 'utm' && (
        <>
          <rect
            x="3"
            y="10"
            width="23"
            height="13"
            rx="6.5"
            fill="none"
            stroke={pale}
            strokeWidth="6"
            transform="rotate(-35 16 17)"
          />
          <rect
            x="15"
            y="18"
            width="23"
            height="13"
            rx="6.5"
            fill="none"
            stroke={orange}
            strokeWidth="6"
            transform="rotate(-35 26 25)"
          />
          <path d="m16 23 9-6" stroke={dark} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {name === 'qr' && (
        <>
          <path d="M6 8c6-7 25-9 30 1s0 24-12 27S1 22 6 8" fill={pale} />
          <g fill={dark}>
            <rect x="8" y="8" width="10" height="10" rx="3" />
            <rect x="22" y="8" width="10" height="10" rx="3" />
            <rect x="8" y="22" width="10" height="10" rx="3" />
          </g>
          <g fill="#fff5eb">
            <rect x="11" y="11" width="4" height="4" rx="1" />
            <rect x="25" y="11" width="4" height="4" rx="1" />
            <rect x="11" y="25" width="4" height="4" rx="1" />
          </g>
          <path d="M22 22h5v5h5v5H22Z" fill={orange} />
        </>
      )}
    </svg>
  );
}
