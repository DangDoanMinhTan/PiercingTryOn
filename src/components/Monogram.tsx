/** Rose-gold filigree knot: four interlaced petals, a woven lozenge and scrolling flourishes. */
export default function Monogram({ size = 112 }: { size?: number }) {
  const petal = 'M50 50 C31 40 29 14 50 7 C71 14 69 40 50 50Z'
  const scroll = 'M50 7 C57 -1 70 3 67 13 C65 19 58 18 59 13'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="mono-g" x1="10" y1="5" x2="90" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F3D9C8" />
          <stop offset="0.5" stopColor="#C69F89" />
          <stop offset="1" stopColor="#8F6652" />
        </linearGradient>
      </defs>
      <g stroke="url(#mono-g)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={`rotate(${a} 50 50)`}>
            <path d={petal} />
            <path d="M50 44 C41 38 40 24 50 17 C60 24 59 38 50 44Z" strokeWidth="1" />
            <path d={scroll} strokeWidth="1.2" />
            <circle cx="58.5" cy="14.5" r="1.4" fill="url(#mono-g)" stroke="none" />
          </g>
        ))}
        {[45, 135, 225, 315].map((a) => (
          <path key={a} transform={`rotate(${a} 50 50)`} d="M50 20 C46 14 50 8 50 4 C50 8 54 14 50 20Z" strokeWidth="1" />
        ))}
        <rect x="35" y="35" width="30" height="30" rx="4" strokeWidth="1.8" />
        <rect x="35" y="35" width="30" height="30" rx="4" strokeWidth="1.8" transform="rotate(45 50 50)" />
        <circle cx="50" cy="50" r="5.5" strokeWidth="1.4" />
      </g>
      <circle cx="50" cy="50" r="2.2" fill="url(#mono-g)" />
    </svg>
  )
}
