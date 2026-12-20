export default function Logo({ size = 36 }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 shadow-[0_8px_24px_-8px_rgba(99,102,241,0.45),inset_0_1px_0_rgba(255,255,255,0.18)]"
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.75L4.5 5.8V11.35C4.5 16.25 7.7 20.65 12 21.9C16.3 20.65 19.5 16.25 19.5 11.35V5.8L12 2.75Z"
          stroke="url(#vaultify-grad)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="11.2" r="2.2" fill="url(#vaultify-grad)" />
        <path
          d="M12 13.4V16.1"
          stroke="url(#vaultify-grad)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="vaultify-grad" x1="4.5" y1="2.75" x2="19.5" y2="21.9" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ffffff" />
            <stop offset="1" stopColor="#a5b4fc" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
