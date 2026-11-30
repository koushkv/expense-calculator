export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#1b64be" />
      <path d="M14 30 32 15l18 15" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 27v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V27" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M26 35h12M26 42h8" stroke="#9dc8f7" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
