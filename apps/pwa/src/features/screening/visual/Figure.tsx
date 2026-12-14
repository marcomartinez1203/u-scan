import { figures, type FigureName } from './exercises';
const shapes = {
  circle: <circle cx="32" cy="32" r="22" />,
  square: <rect x="11" y="11" width="42" height="42" rx="3" />,
  triangle: <path d="M32 8 58 54H6Z" />,
  diamond: <path d="M32 5 59 32 32 59 5 32Z" />,
  bars: <path d="M22 12v40M42 12v40" />,
  lines: <path d="M12 22h40M12 42h40" />,
  north: (
    <>
      <circle cx="32" cy="32" r="23" />
      <circle cx="32" cy="22" r="4" fill="currentColor" />
    </>
  ),
  south: (
    <>
      <circle cx="32" cy="32" r="23" />
      <circle cx="32" cy="42" r="4" fill="currentColor" />
    </>
  ),
  up: <path d="M32 55V10M12 30 32 10 52 30" />,
  right: <path d="M9 32H54M34 12 54 32 34 52" />,
  left: <path d="M55 32H10M30 12 10 32 30 52" />,
};
export function Figure({ name, decorative = false }: { name: FigureName; decorative?: boolean }) {
  return (
    <svg
      className="exercise-figure"
      viewBox="0 0 64 64"
      role="img"
      aria-hidden={decorative}
      aria-label={figures[name]}
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {shapes[name]}
    </svg>
  );
}
