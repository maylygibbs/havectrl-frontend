import type { ReactNode } from 'react';

const common = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

const paths: Record<string, ReactNode> = {
  fee: (
    <>
      <path d="M7 3h7l5 5v13H7V3Z" />
      <path d="M14 3v5h5" />
      <circle cx="12" cy="14" r="2.2" />
    </>
  ),
  service: (
    <>
      <path d="M8 7h11v12H8z" />
      <path d="M8 11h11" />
      <path d="M5 9v8" />
      <path d="M11 14h5" />
    </>
  ),
  expense: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </>
  ),
  payment: (
    <>
      <circle cx="9" cy="14" r="4" />
      <circle cx="15" cy="10" r="4" />
    </>
  ),
  currency: (
    <>
      <ellipse cx="9" cy="10" rx="5" ry="3.2" />
      <path d="M4 10v4c0 1.8 2.2 3.2 5 3.2s5-1.4 5-3.2v-4" />
      <ellipse cx="15" cy="13" rx="5" ry="3.2" />
      <path d="M10 13v4c0 1.8 2.2 3.2 5 3.2s5-1.4 5-3.2v-4" />
    </>
  ),
  due: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  open: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  order: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </>
  ),
  log: (
    <>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3V4Z" />
      <path d="M5 4v16" />
    </>
  ),
  material: (
    <>
      <path d="M3 8l9-4 9 4-9 4-9-4Z" />
      <path d="M3 8v8l9 4 9-4V8" />
      <path d="M12 12v8" />
    </>
  ),
  release: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.2 2.4 2.4 4.6-5" />
    </>
  ),
  inspection: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </>
  ),
  discrepancy: (
    <>
      <path d="M12 4 3 19h18L12 4Z" />
      <path d="M12 10v4" />
      <path d="M12 16.5h.01" />
    </>
  ),
  report: (
    <>
      <path d="M7 3h7l5 5v13H7V3Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ),
  review: (
    <>
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.4" />
    </>
  ),
  risk: (
    <>
      <path d="M12 3 5 6v6c0 4.2 2.8 7.2 7 9 4.2-1.8 7-4.8 7-9V6l-7-3Z" />
      <path d="M12 9v4" />
    </>
  ),
  action: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="m8 12.2 2.6 2.6L16 9.5" />
    </>
  ),
  program: (
    <>
      <path d="M12 4 3 8l9 4 9-4-9-4Z" />
      <path d="M7 10.2v4.2c0 .5 2.2 2.1 5 2.1s5-1.6 5-2.1v-4.2" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="2.6" />
      <circle cx="16.5" cy="9" r="2.1" />
      <path d="M3.5 18c1.2-2.6 3.2-3.8 5.5-3.8s4.3 1.2 5.5 3.8" />
      <path d="M14 18c.5-1.4 1.6-2.3 3-2.3 1 0 1.8.3 2.5 1" />
    </>
  ),
  session: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3.5v3M16 3.5v3" />
    </>
  ),
  expired: (
    <>
      <path d="M7 3h7l5 5v13H7V3Z" />
      <path d="M14 3v5h5M9.5 13.5l5 5M14.5 13.5l-5 5" />
    </>
  ),
  aircraft: (
    <>
      <path d="M3 13h7L14 7h2l-2 6h5l2 2h-7l-4 5h-2l2-5H3l-1-2h1Z" />
    </>
  ),
  meeting: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3.5v3M16 3.5v3M12 13v3M10.5 14.5h3" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
      <path d="M14 11a5 5 0 0 0-7.1-.1l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" />
    </>
  ),
  answered: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.2 2.4 2.4 4.6-5" />
    </>
  ),
  ai: (
    <>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  mass: (
    <>
      <path d="M12 4v3" />
      <path d="M6 10h12l-2 9H8L6 10Z" />
      <path d="M9 10a3 3 0 0 1 6 0" />
    </>
  ),
  moment: (
    <>
      <path d="M4 10h16" />
      <path d="M12 10v8" />
      <path d="M8 18h8" />
      <circle cx="6" cy="10" r="2" />
      <circle cx="18" cy="10" r="2" />
    </>
  ),
  cg: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  ok: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.2 2.4 2.4 4.6-5" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 3 19h18L12 4Z" />
      <path d="M12 10v4" />
    </>
  ),
};

export function MetricIcon({ name }: { name: keyof typeof paths | string }) {
  const icon = name in paths ? name : 'report';
  return (
    <span className="metric-mark" data-icon={icon}>
      <svg {...common}>{paths[icon]}</svg>
    </span>
  );
}
