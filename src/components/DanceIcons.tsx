import type { JSX, SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Svg({ children, ...p }: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
      {children}
    </svg>
  );
}

/** Small arms-up figure used to build duets, trios and groups. */
function Fig({ x, y = 0, s = 1 }: { x: number; y?: number; s?: number }) {
  const t = (dx: number, dy: number) => `${x + dx * s} ${y + dy * s}`;
  return (
    <>
      <circle cx={x} cy={y + 4.5 * s} r={1.6 * s} />
      <path d={`M${t(0, 7)}L${t(0, 13.5)}M${t(0, 8.8)}L${t(-2.8, 6.2)}M${t(0, 8.8)}L${t(2.8, 6.2)}M${t(0, 13.5)}L${t(-2, 20.5)}M${t(0, 13.5)}L${t(2, 20.5)}`} />
    </>
  );
}

/** Solo: dancer in arabesque. */
export function DancerIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="7.6" cy="5.2" r="1.9" />
      <path d="M8.6 7.6l3.4 5" />
      <path d="M9.4 8.8L3.8 6.6M9.4 8.8l5.2-3.6" />
      <path d="M8.6 12.2Q12 10.6 15.2 13.6" />
      <path d="M12 12.6l-.8 8.9M12 12.6l9-3" />
    </Svg>
  );
}

/** Duet: two dancers holding hands. */
export function DuetIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="6.5" cy="4.5" r="1.7" />
      <circle cx="17.5" cy="4.5" r="1.7" />
      <path d="M6.5 7v7M6.5 14l-2 7M6.5 14l2.2 7M6.5 9L3 6.2" />
      <path d="M17.5 7v7M17.5 14l2 7M17.5 14l-2.2 7M17.5 9L21 6.2" />
      <path d="M6.5 9.4Q12 13 17.5 9.4" />
    </Svg>
  );
}

/** Trio: three dancers, the middle one in front. */
export function TrioIcon(p: P) {
  return (
    <Svg {...p}>
      <Fig x={4.5} y={2} s={0.88} />
      <Fig x={19.5} y={2} s={0.88} />
      <Fig x={12} y={0.6} s={1} />
    </Svg>
  );
}

/** Group: acrobatic pyramid — two bases and a flyer on top. */
export function GroupIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="2.6" r="1.5" />
      <path d="M12 4.5v4.2M12 6l-3-2M12 6l3-2M12 8.7l-3.2 1.6M12 8.7l3.2 1.6" />
      <circle cx="6.5" cy="9.6" r="1.6" />
      <circle cx="17.5" cy="9.6" r="1.6" />
      <path d="M6.5 11.8v4.6M6.5 16.4l-2 5M6.5 16.4l1.8 5M6.5 12.8l2.3-2.5M6.5 12.8L3.4 15" />
      <path d="M17.5 11.8v4.6M17.5 16.4l2 5M17.5 16.4l-1.8 5M17.5 12.8l-2.3-2.5M17.5 12.8l3.1 2.2" />
    </Svg>
  );
}

/** Gymnast in a split leap. */
export function LeapIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="3.8" r="1.9" />
      <path d="M12 6.2l-.4 5.8" />
      <path d="M11.9 7.8l5.6-3.6M11.9 7.8L6.3 4.2" />
      <path d="M11.6 12Q7 12.6 2.6 16.2" />
      <path d="M11.6 12Q16.4 11.8 21.4 15.2" />
    </Svg>
  );
}

/** Acrobat in a straddle handstand. */
export function HandstandIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="16.4" r="1.7" />
      <path d="M12 14.2V8M12 8L8.2 2.5M12 8l3.8-5.5" />
      <path d="M12 13.2l-3.2 7.6M12 13.2l3.2 7.6" />
      <path d="M5.5 21.5h13" />
    </Svg>
  );
}

/** Rhythmic gymnast with a ribbon. */
export function RibbonIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="7.5" cy="5.2" r="1.8" />
      <path d="M7.6 7.6l1 5.6M8 9.2l4.6-3.4M8 9.2l-3.4 2.4M8.6 13.2L5.8 21M8.6 13.2l4 4.2-.4 3.6" />
      <path d="M12.6 5.8C16 1.6 21.6 5 18.4 8.4c-2.6 2.8.2 6.4 3.4 4.8" />
    </Svg>
  );
}

/** Judge score paddle. */
export function ScorePaddleIcon(p: P) {
  return (
    <Svg {...p}>
      <rect x="4.5" y="2" width="15" height="12.5" rx="3" />
      <path d="M12 14.5V22M9 22h6" />
      <path d="M8.8 6.2v5M11.6 7.2a1.7 1.7 0 0 1 3.4 0v3a1.7 1.7 0 0 1-3.4 0z" strokeWidth={1.7} />
    </Svg>
  );
}

const FORMAT_ICON: Record<string, (p: P) => JSX.Element> = { solo: DancerIcon, duet: DuetIcon, trio: TrioIcon };

export function FormatIcon({ format, count, ...p }: P & { format?: string | null; count?: number }) {
  const k = (format ?? "").trim().toLowerCase();
  const Icon = FORMAT_ICON[k] ?? (count === 1 ? DancerIcon : count === 2 ? DuetIcon : count === 3 ? TrioIcon : GroupIcon);
  return <Icon {...p} />;
}

/** Empty stage with a spotlight and a dancer — "pause" screens. */
export function StageIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden>
      <defs>
        <linearGradient id="ss-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" stopOpacity=".55" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ss-curtain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#c026d3" />
        </linearGradient>
      </defs>
      <path d="M62 0h36l30 100H32z" fill="url(#ss-beam)" />
      <ellipse cx="80" cy="100" rx="44" ry="6" fill="#fde68a" opacity=".25" />
      <path d="M0 0h30q-4 40 4 110H0z" fill="url(#ss-curtain)" opacity=".85" />
      <path d="M160 0h-30q4 40-4 110h34z" fill="url(#ss-curtain)" opacity=".85" />
      <path d="M0 0h160v10q-80 8-160 0z" fill="#6d28d9" />
      <svg x="52" y="34" width="56" height="64" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="7.6" cy="5.2" r="1.9" />
        <path d="M8.6 7.6l3.4 5M9.4 8.8L3.8 6.6M9.4 8.8l5.2-3.6M8.6 12.2Q12 10.6 15.2 13.6M12 12.6l-.8 8.9M12 12.6l9-3" />
      </svg>
    </svg>
  );
}

/** Podium with a leaping gymnast — empty results. */
export function PodiumIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <defs>
        <radialGradient id="ss-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fbbf24" stopOpacity=".45" />
          <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="80" cy="40" r="40" fill="url(#ss-glow)" />
      <rect x="58" y="70" width="44" height="50" rx="4" fill="#f59e0b" />
      <rect x="14" y="84" width="44" height="36" rx="4" fill="#94a3b8" />
      <rect x="102" y="92" width="44" height="28" rx="4" fill="#b45309" />
      <g fill="#fff" fontFamily="inherit" fontWeight="900" fontSize="18" textAnchor="middle" opacity=".9">
        <text x="80" y="100">I</text>
        <text x="36" y="108">II</text>
        <text x="124" y="113">III</text>
      </g>
      <svg x="50" y="8" width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="3.8" r="1.9" />
        <path d="M12 6.2l-.4 5.8M11.9 7.8l5.6-3.6M11.9 7.8L6.3 4.2M11.6 12Q7 12.6 2.6 16.2M11.6 12Q16.4 11.8 21.4 15.2" />
      </svg>
      <path d="M128 18l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="#fde047" />
      <path d="M30 34l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#fde047" opacity=".8" />
    </svg>
  );
}
