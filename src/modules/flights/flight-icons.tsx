import type { ReactNode } from 'react';

export function FlightIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export function PlusIcon() {
  return (
    <FlightIcon>
      <path d="M12 5v14M5 12h14" />
    </FlightIcon>
  );
}

export function OpenIcon() {
  return (
    <FlightIcon>
      <path d="M4 6h7l2 2h7v10H4z" />
    </FlightIcon>
  );
}

export function CloseIcon() {
  return (
    <FlightIcon>
      <path d="M6 6l12 12M18 6L6 18" />
    </FlightIcon>
  );
}

export function PrintIcon() {
  return (
    <FlightIcon>
      <path d="M6 9V4h12v5" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v6H6z" />
    </FlightIcon>
  );
}

export function BanIcon() {
  return (
    <FlightIcon>
      <circle cx="12" cy="12" r="8" />
      <path d="M7 17L17 7" />
    </FlightIcon>
  );
}

export function SwapIcon() {
  return (
    <FlightIcon>
      <path d="M7 7h11l-3-3M17 17H6l3 3" />
    </FlightIcon>
  );
}

export function CopyIcon() {
  return (
    <FlightIcon>
      <rect x="8" y="8" width="12" height="12" rx="1.5" />
      <path d="M4 16V5a1 1 0 0 1 1-1h11" />
    </FlightIcon>
  );
}

export function TrashIcon() {
  return (
    <FlightIcon>
      <path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13" />
    </FlightIcon>
  );
}
