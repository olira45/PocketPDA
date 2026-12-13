import React from 'react';

export type ChessPieceCode = 'k' | 'q' | 'r' | 'b' | 'n' | 'p' | 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type ChessPieceSide = 'w' | 'b' | 'WHITE' | 'BLACK';

export const StauntonVectorPiece64: React.FC<{
  type: ChessPieceCode;
  color: ChessPieceSide;
  className?: string;
}> = ({ type, color, className = 'h-[82%] w-[82%]' }) => {
  const isWhite = color === 'w' || color === 'WHITE';
  const k = type.toLowerCase();
  const fill = isWhite ? '#fbf7ee' : '#151922';
  const shade = isWhite ? '#e5d5b3' : '#2b3242';
  const stroke = isWhite ? '#b47b2b' : '#f59e0b';
  const detail = isWhite ? '#8c5a18' : '#fcd34d';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ filter: isWhite ? 'drop-shadow(0 2px 3px rgba(0,0,0,0.55))' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))' }}
      aria-hidden="true"
    >
      {/* Sculpted Staunton Pedestal */}
      <path d="M10 40.5H38L35 35.5H13L10 40.5Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
      <rect x="8.5" y="40.5" width="31" height="3.5" rx="1.6" fill={stroke} />
      <path d="M14 37.5H34" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />

      {k === 'p' && (
        <>
          <path d="M16 35.5C16.5 28 19.5 24 24 24C28.5 24 31.5 28 32 35.5H16Z" fill={fill} stroke={stroke} strokeWidth="1.9" />
          <path d="M18.5 24H29.5" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="17" r="6.3" fill={fill} stroke={stroke} strokeWidth="1.9" />
          <circle cx="21.8" cy="14.8" r="1.9" fill={shade} />
        </>
      )}

      {k === 'r' && (
        <>
          <path d="M15 35.5L17.2 20H30.8L33 35.5H15Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M13.5 20V12.5H18V16H21.8V12.5H26.2V16H30V12.5H34.5V20H13.5Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M18 24H30" stroke={detail} strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {k === 'n' && (
        <>
          <path
            d="M14.5 35.5C14.8 27 17.5 23 22 20.8L16.2 19.4L14.5 16.5L19 10.8L22.5 8.5L25 12.2C30.5 13 34 18.5 33.8 27.5L32.5 35.5H14.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="21.2" cy="14.8" r="1.5" fill={detail} />
          <path d="M27.5 16.5C29.8 19.2 30.8 23.5 30.2 30.5" stroke={shade} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}

      {k === 'b' && (
        <>
          <path d="M15 35.5C15.5 24 18.5 16.2 24 12.5C29.5 16.2 32.5 24 33 35.5H15Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="24" cy="9.5" r="2.6" fill={stroke} />
          <path d="M21 21L27 27M27 21L21 27" stroke={detail} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M18 31.5H30" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {k === 'q' && (
        <>
          <path
            d="M13 35.5L10.5 15.5L18 23L24 13.5L30 23L37.5 15.5L35 35.5H13Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="10.5" cy="13.5" r="2.1" fill={stroke} />
          <circle cx="24" cy="11" r="2.4" fill={stroke} />
          <circle cx="37.5" cy="13.5" r="2.1" fill={stroke} />
          <path d="M16 30.5H32" stroke={detail} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {k === 'k' && (
        <>
          <path d="M14 35.5C14.2 23 18 16.5 24 16.5C30 16.5 33.8 23 34 35.5H14Z" fill={fill} stroke={stroke} strokeWidth="1.9" />
          <path d="M24 6.5V15.5M19.8 10.5H28.2" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M17.5 25.5H30.5M16.5 30.5H31.5" stroke={detail} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};
