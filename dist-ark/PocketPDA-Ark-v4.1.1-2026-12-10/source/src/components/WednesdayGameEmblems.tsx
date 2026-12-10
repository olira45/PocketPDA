export function ChessKingEmblem({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" fill="none">
      {/* Subtle parchment halo */}
      <circle cx="40" cy="42" r="32" fill="#45695a" fillOpacity="0.1" stroke="#45695a" strokeOpacity="0.22" strokeWidth="1.2" />
      {/* Crowned Cross Finial */}
      <path d="M40 7V19M34.5 12.5H45.5" stroke="#8c6d46" strokeWidth="3.2" strokeLinecap="round" />
      {/* Crown Dome & Tiered Collar */}
      <path
        d="M27 32C27 24.5 32.8 19.5 40 19.5C47.2 19.5 53 24.5 53 32L50 37H30L27 32Z"
        fill="#45695a"
        stroke="#263e37"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="27" y="37" width="26" height="4.5" rx="2.2" fill="#d9c398" stroke="#263e37" strokeWidth="1.4" />
      {/* Fluted Tapered Body */}
      <path
        d="M31 41.5H49L53 60H27L31 41.5Z"
        fill="#45695a"
        stroke="#263e37"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M36 44V58M40 43V58M44 44V58" stroke="#f6f4ec" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
      {/* Weighted Pedestal Base */}
      <rect x="23" y="60" width="34" height="5" rx="2.5" fill="#d9c398" stroke="#263e37" strokeWidth="1.5" />
      <rect x="19" y="65" width="42" height="6" rx="3" fill="#263e37" />
    </svg>
  );
}

export function WordRackEmblem({ className = 'h-14 w-24' }: { className?: string }) {
  const tiles = [
    { ch: 'W', pts: '4', x: 4, y: 12, rot: -4 },
    { ch: 'O', pts: '1', x: 26, y: 9, rot: 2 },
    { ch: 'R', pts: '1', x: 48, y: 13, rot: -2 },
    { ch: 'D', pts: '2', x: 70, y: 10, rot: 3 },
    { ch: 'S', pts: '1', x: 92, y: 13, rot: -3 },
  ];
  return (
    <svg viewBox="0 0 120 64" className={className} aria-hidden="true" fill="none">
      {/* Wooden Tile Rack Tray */}
      <path d="M4 47L116 47L113 54H7L4 47Z" fill="#7a5837" stroke="#47301b" strokeWidth="1.4" />
      {tiles.map(t => (
        <g key={t.ch} transform={`translate(${t.x} ${t.y}) rotate(${t.rot} 10 14)`}>
          <rect x="0" y="0" width="21" height="28" rx="4" fill="#f7eed7" stroke="#8c6d46" strokeWidth="1.4" />
          <rect x="1" y="24" width="19" height="3" rx="1.5" fill="#d8c39b" />
          <text
            x="9.5"
            y="18.5"
            textAnchor="middle"
            fill="#263e37"
            fontSize="13.5"
            fontWeight="800"
            fontFamily="Georgia, serif"
          >
            {t.ch}
          </text>
          <text
            x="17.5"
            y="23"
            textAnchor="end"
            fill="#7a5837"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            {t.pts}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function PoetryScrollEmblem({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" fill="none">
      <circle cx="40" cy="40" r="32" fill="#4e6b8a" fillOpacity="0.1" />
      {/* Top Curl */}
      <path
        d="M21 17C21 13.7 23.7 11 27 11H57C60.3 11 63 13.7 63 17C63 20.3 60.3 23 57 23H27C23.7 23 21 20.3 21 17Z"
        fill="#e7dec8"
        stroke="#6d5a42"
        strokeWidth="1.5"
      />
      <circle cx="57" cy="17" r="3" fill="#c3b18c" stroke="#6d5a42" strokeWidth="1.2" />
      {/* Unfurled Parchment Body */}
      <path
        d="M24 23H56V61C56 64.5 53 67 49.5 67H20.5C17 67 15 64.5 15 61V57H47"
        fill="#f9f3e3"
        stroke="#6d5a42"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Bottom Curl */}
      <rect x="14" y="57" width="38" height="10" rx="5" fill="#e7dec8" stroke="#6d5a42" strokeWidth="1.5" />
      <circle cx="19" cy="62" r="2.8" fill="#c3b18c" stroke="#6d5a42" strokeWidth="1.2" />
      {/* Verse Ink Lines */}
      <path d="M30 30H50M30 36H47M30 42H50M30 48H44" stroke="#475951" strokeWidth="1.7" strokeLinecap="round" strokeOpacity="0.72" />
      {/* Crimson Wax Seal Accent */}
      <circle cx="55" cy="57" r="7.5" fill="#a65242" stroke="#6e2e23" strokeWidth="1.4" />
      <circle cx="55" cy="57" r="4" stroke="#f7e3c6" strokeOpacity="0.7" strokeWidth="1" />
    </svg>
  );
}

export function PalmFolioEmblem({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" fill="none">
      {/* Antique Illuminated Brass Geometric Astrolabe & Cipher Prism (100% original Hermetic geometry) */}
      <circle cx="40" cy="21" r="15" stroke="#c79e43" strokeWidth="1.3" strokeDasharray="2.5 2.5" />
      <circle cx="40" cy="21" r="10.5" stroke="#d9b760" strokeWidth="1.2" />
      <polygon points="40,7 53,29 27,29" fill="#c79e43" fillOpacity="0.16" stroke="#b88d32" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="40" cy="21" r="3" fill="#e8cd82" stroke="#8c671e" strokeWidth="1.1" />
      <path d="M40 4V8M23 21H27M53 21H57" stroke="#c79e43" strokeWidth="1.2" strokeLinecap="round" />

      {/* Crimson Leather Folio Cover & Spine */}
      <rect x="20" y="31" width="40" height="42" rx="4.5" fill="#7d2525" stroke="#471313" strokeWidth="1.6" />
      <rect x="20" y="31" width="6.5" height="42" rx="2" fill="#5b1818" />
      {/* Brass Corner Clasps */}
      <path d="M53 31H58.5C59.3 31 60 31.7 60 32.5V38" stroke="#e2be64" strokeWidth="2" strokeLinecap="round" />
      <path d="M53 73H58.5C59.3 73 60 72.3 60 71.5V66" stroke="#e2be64" strokeWidth="2" strokeLinecap="round" />

      {/* Stamped Golden Five-Fingered Hermetic Palm */}
      <g stroke="#e6c367" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="#d4aa49" fillOpacity="0.28">
        {/* Five distinct fingers */}
        <path d="M35 53V45" />
        <path d="M39 51V40.5" />
        <path d="M43 50.5V39" />
        <path d="M47 52V42" />
        <path d="M50.5 57L54.5 52.5" />
        {/* Open five-fingered palm base */}
        <path d="M34.5 53C34.5 59.5 37.5 64 43 64C48.5 64 51 59.5 51 54.5L50.5 52H34.5V53Z" />
      </g>
      <circle cx="42.8" cy="57.5" r="2.2" fill="#f3da8a" />
    </svg>
  );
}
