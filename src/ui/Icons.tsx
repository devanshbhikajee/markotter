export type IconName =
  | 'chevron'
  | 'grid'
  | 'color'
  | 'font'
  | 'seo'
  | 'link'
  | 'qr'
  | 'arrow'
  | 'back'
  | 'copy'
  | 'download'
  | 'settings'
  | 'check'
  | 'close'
  | 'sun'
  | 'shield';
const paths: Record<IconName, React.ReactNode> = {
  chevron: <path d="m5 8 5 5 5-5" />,
  grid: (
    <>
      <rect x="3" y="3" width="5" height="5" rx="1" />
      <rect x="12" y="3" width="5" height="5" rx="1" />
      <rect x="3" y="12" width="5" height="5" rx="1" />
      <rect x="12" y="12" width="5" height="5" rx="1" />
    </>
  ),
  color: (
    <>
      <path d="m12 2 6 6-3 3-2-2-7 7-4 1 1-4 7-7-2-2z" />
    </>
  ),
  font: (
    <>
      <path d="M3 4h14M10 4v13M6 17h8M3 4v3m14-3v3" />
    </>
  ),
  seo: (
    <>
      <circle cx="8" cy="8" r="5" />
      <path d="m12 12 6 6M5 8h6M8 5v6" />
    </>
  ),
  link: (
    <>
      <path d="m10 13 4-4M8 15l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0" />
      <path d="m12 5 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" />
    </>
  ),
  qr: (
    <>
      <rect x="2" y="2" width="6" height="6" rx=".5" />
      <rect x="12" y="2" width="6" height="6" rx=".5" />
      <rect x="2" y="12" width="6" height="6" rx=".5" />
      <path d="M12 12h3v3h3v3h-6v-3m6-3v1" />
    </>
  ),
  arrow: <path d="M4 10h12m-5-5 5 5-5 5" />,
  back: <path d="M16 10H4m5-5-5 5 5 5" />,
  copy: (
    <>
      <rect x="7" y="7" width="10" height="11" rx="2" />
      <path d="M12 7V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
    </>
  ),
  download: (
    <>
      <path d="M10 2v10m-4-4 4 4 4-4M3 13v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />
    </>
  ),
  settings: (
    <>
      <path d="m8 2 4 0 .5 2 2 1 2-.5 2 3-1.5 1.5v2L18.5 13l-2 3-2-.5-2 1L12 19H8l-.5-2.5-2-1-2 .5-2-3L3 11V9L1.5 7.5l2-3 2 .5 2-1Z" />
      <circle cx="10" cy="10" r="3" />
    </>
  ),
  check: <path d="m4 10 4 4 8-9" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  sun: (
    <>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 1v2m0 14v2M1 10h2m14 0h2M3.6 3.6l1.4 1.4m10 10 1.4 1.4m0-12.8L15 5M5 15l-1.4 1.4" />
    </>
  ),
  shield: (
    <>
      <path d="m10 2 7 3v5c0 4-7 8-7 8s-7-4-7-8V5Z" />
      <path d="m7 10 2 2 4-4" />
    </>
  ),
};
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
