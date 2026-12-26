/**
 * Low-contrast architectural backdrops for Mirelle sections.
 * Selectively used per section so each area has its own quiet signature:
 * orbital drafting rings, measurement grids, contour ellipses and drapery folds.
 * All artwork is decorative (aria-hidden, pointer-events-none) and reads its
 * colors from theme tokens so it adapts to porcelain and dark palettes.
 */
export type BackdropVariant =
  | 'hero'
  | 'steps'
  | 'shapes'
  | 'styles'
  | 'privacy'
  | 'cta'
  | 'banner'
  | 'footer';

const VIEWBOXES: Record<BackdropVariant, string> = {
  hero: '0 0 1440 760',
  steps: '0 0 1440 720',
  shapes: '0 0 1440 760',
  styles: '0 0 1440 760',
  privacy: '0 0 1440 760',
  cta: '0 0 1440 420',
  banner: '0 0 1440 320',
  footer: '0 0 1440 460',
};

function MonogramOutline({
  x,
  y,
  size,
  stroke = 'var(--pattern-accent)',
}: {
  x: number;
  y: number;
  size: number;
  stroke?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontStyle="italic"
      fill="none"
      stroke={stroke}
      strokeWidth="1.1"
      style={{ fontFamily: 'var(--font-serif)' }}
    >
      M
    </text>
  );
}

function Cross({
  x,
  y,
  r = 5,
  stroke = 'var(--pattern-line)',
}: {
  x: number;
  y: number;
  r?: number;
  stroke?: string;
}) {
  return (
    <g stroke={stroke} strokeWidth="1">
      <line x1={x - r} y1={y} x2={x + r} y2={y} />
      <line x1={x} y1={y - r} x2={x} y2={y + r} />
    </g>
  );
}

function Ticks({
  x1,
  x2,
  y,
  count,
  step,
  stroke = 'var(--pattern-strong)',
}: {
  x1: number;
  x2: number;
  y: number;
  count: number;
  step: number;
  stroke?: string;
}) {
  const span = x2 - x1;
  return (
    <g stroke={stroke} strokeWidth="1">
      <line x1={x1} y1={y} x2={x2} y2={y} />
      {Array.from({ length: count + 1 }, (_, i) => {
        const x = x1 + (span / count) * i;
        const long = i % 4 === 0;
        return <line key={i} x1={x} y1={y} x2={x} y2={y + (long ? step * 1.7 : step)} />;
      })}
    </g>
  );
}

function GlowDot({
  x,
  y,
  r = 2.4,
  delay = 0,
}: {
  x: number;
  y: number;
  r?: number;
  delay?: number;
}) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 3.4} fill="rgba(var(--glow-dot-rgb), 0.1)" />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="rgba(var(--glow-dot-rgb), 0.78)"
        className="backdrop-glow"
        style={{ animationDelay: `${delay}ms` }}
      />
    </g>
  );
}

const AMBIENT_GRADIENTS: Record<BackdropVariant, string> = {
  hero: 'radial-gradient(40% 56% at 76% 28%, var(--ambient-gold), transparent 70%), radial-gradient(32% 44% at 10% 88%, var(--silk-gold-soft), transparent 72%)',
  steps: 'radial-gradient(44% 58% at 88% 20%, var(--ambient-gold), transparent 72%)',
  shapes: 'radial-gradient(42% 54% at 12% 26%, var(--silk-gold-soft), transparent 70%)',
  styles: 'radial-gradient(46% 62% at 86% 56%, var(--ambient-gold), transparent 74%)',
  privacy: 'radial-gradient(38% 50% at 22% 50%, var(--ambient-gold), transparent 72%)',
  cta: 'radial-gradient(48% 84% at 78% 32%, var(--banner-glow), transparent 70%)',
  banner: 'radial-gradient(42% 72% at 78% 26%, var(--ambient-gold), transparent 72%)',
  footer: 'radial-gradient(44% 62% at 82% 62%, var(--ambient-gold), transparent 74%)',
};

function BackdropArt({ variant }: { variant: BackdropVariant }) {
  switch (variant) {
    case 'hero':
      return (
        <>
          {/* Sweeping silk folds echoing sculptural drapery */}
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.2">
            <path d="M-40 690 C 300 600 560 730 900 760" />
            <path d="M-20 760 C 360 645 760 690 1480 470" />
            <path d="M820 790 C 1000 620 1190 470 1490 420" />
            <path d="M1260 -20 C 1200 160 1280 300 1500 360" />
          </g>
          {/* Champagne silk hairline ribbons lifted from the atelier plate */}
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M-40 628 C 250 556 470 676 880 748" />
            <path d="M1000 -20 C 1120 130 1210 250 1500 318" />
          </g>
          <GlowDot x={214} y={602} r={2.2} />
          <GlowDot x={1298} y={186} r={2.6} delay={900} />
          <GlowDot x={742} y={704} r={1.8} delay={1600} />
          {/* Orbital drafting rings framing the sculptural portrait */}
          <g fill="none">
            <ellipse cx="1010" cy="372" rx="336" ry="396" stroke="var(--pattern-accent)" strokeDasharray="2 9" />
            <ellipse cx="1010" cy="372" rx="438" ry="506" stroke="var(--pattern-line)" />
            <path d="M 742 150 A 392 442 0 0 1 1300 610" stroke="var(--pattern-accent)" strokeWidth="1.4" />
            <path d="M 706 205 A 452 512 0 0 0 1000 860" stroke="var(--pattern-line)" />
          </g>
          {/* Vertical caliper rule at the far right */}
          <g stroke="var(--pattern-strong)" strokeWidth="1">
            <line x1="1402" y1="30" x2="1402" y2="740" />
            {Array.from({ length: 18 }, (_, i) => {
              const y = 60 + i * 40;
              return <line key={i} x1="1402" y1={y} x2={i % 4 === 0 ? 1388 : 1395} y2={y} />;
            })}
          </g>
          <Cross x={92} y={112} />
          <Cross x={560} y={706} r={4} />
          <Cross x={1320} y={96} r={4} />
        </>
      );

    case 'steps':
      return (
        <>
          {/* Quiet measurement grid */}
          <g stroke="var(--pattern-line)" strokeWidth="1">
            {[120, 320, 520, 720, 920, 1120, 1320].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="720" />
            ))}
            {[140, 320, 500, 680].map((y) => (
              <line key={y} x1="0" y1={y} x2="1440" y2={y} />
            ))}
          </g>
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.4">
            <path d="M-40 590 C 240 540 420 320 760 250 C 1020 196 1210 250 1500 140" />
            <path d="M-40 640 C 280 590 470 380 800 310 C 1060 255 1240 300 1500 200" />
          </g>
          <path
            d="M-40 560 C 250 505 430 285 770 218 C 1030 165 1220 220 1500 108"
            fill="none"
            stroke="var(--pattern-accent)"
            strokeWidth="1.5"
          />
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M-40 610 C 260 556 448 336 792 270 C 1052 218 1236 272 1500 160" />
            <path d="M-40 520 C 236 470 400 256 738 190 C 990 138 1180 190 1440 76" />
          </g>
          <GlowDot x={336} y={466} r={2.2} />
          <GlowDot x={1124} y={218} r={2.4} delay={1100} />
          <Ticks x1={0} x2={1440} y={34} count={48} step={7} />
          <MonogramOutline x={1210} y={610} size={540} />
          <Cross x={72} y={96} r={5} />
          <Cross x={1380} y={648} r={4} />
        </>
      );

    case 'shapes':
      return (
        <>
          {/* Concentric contour ellipses — proportion study */}
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.2">
            <ellipse cx="1140" cy="400" rx="270" ry="360" transform="rotate(-8 1140 400)" />
            <ellipse
              cx="1140"
              cy="400"
              rx="352"
              ry="458"
              transform="rotate(-8 1140 400)"
              strokeDasharray="3 8"
            />
            <line x1="1140" y1="12" x2="1140" y2="752" strokeDasharray="2 7" />
            <line x1="820" y1="400" x2="1460" y2="400" strokeDasharray="2 7" />
            <path d="M-40 700 C 220 560 420 560 700 720" strokeWidth="1.4" />
          </g>
          <g fill="none" stroke="var(--pattern-accent)" strokeWidth="1.2">
            <ellipse cx="1140" cy="400" rx="200" ry="276" transform="rotate(-8 1140 400)" />
            <path d="M 878 400 H 838 M 1442 400 H 1402 M 1140 124 V 88 M 1140 676 V 712" />
          </g>
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M-40 640 C 230 540 430 588 720 700" />
            <path d="M 980 760 C 1120 610 1280 520 1500 492" />
          </g>
          <GlowDot x={624} y={648} r={2.2} />
          <GlowDot x={1330} y={92} r={2} delay={1200} />
          <MonogramOutline x={256} y={620} size={400} />
          <Cross x={1330} y={92} r={5} />
          <Cross x={84} y={118} r={4} />
        </>
      );

    case 'styles':
      return (
        <>
          {/* Flowing editorial drapery folds */}
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.4">
            <path d="M 1500 40 C 1240 150 1110 360 860 520 C 620 672 380 700 -40 740" />
            <path d="M 1500 120 C 1280 220 1160 410 920 560 C 700 698 420 730 -40 790" />
            <path d="M 1500 -40 C 1180 100 1030 320 780 470 C 520 626 270 630 -40 660" />
            <path d="M 1500 220 C 1320 310 1220 470 1040 590 C 840 720 600 760 300 800" />
          </g>
          <path
            d="M 1500 80 C 1260 185 1135 385 890 540 C 650 690 400 715 -40 765"
            fill="none"
            stroke="var(--pattern-accent)"
            strokeWidth="1.6"
          />
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M 1500 10 C 1190 140 1000 350 760 505 C 510 664 250 660 -40 700" />
            <path d="M 1500 260 C 1340 350 1240 500 1060 620 C 880 740 640 780 360 820" />
          </g>
          <GlowDot x={1128} y={350} r={2.5} />
          <GlowDot x={458} y={650} r={2.1} delay={1300} />
          <MonogramOutline x={1200} y={560} size={470} />
          <Cross x={96} y={120} r={5} />
          <Cross x={1370} y={620} r={4} />
        </>
      );

    case 'privacy':
      return (
        <>
          {/* Compass rings anchored behind the privacy plate */}
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.2">
            <circle cx="320" cy="430" r="190" />
            <circle cx="320" cy="430" r="286" strokeDasharray="3 8" />
            <circle cx="320" cy="430" r="392" />
            <line x1="320" y1="10" x2="320" y2="760" strokeDasharray="2 7" />
            <line x1="0" y1="430" x2="760" y2="430" strokeDasharray="2 7" />
            <path d="M 900 -40 C 1000 160 1180 250 1500 260" strokeWidth="1.4" />
            <path d="M 900 800 C 1020 620 1210 560 1500 560" strokeWidth="1.4" />
          </g>
          <g fill="none" stroke="var(--pattern-accent)" strokeWidth="1.3">
            <circle cx="320" cy="430" r="238" />
            <path d="M 320 150 v-26 M 320 710 v26 M 40 430 h-26 M 600 430 h26" />
          </g>
          <MonogramOutline x={1230} y={570} size={470} />
          <Cross x={1320} y={130} r={5} />
          <Cross x={86} y={128} r={4} />
        </>
      );

    case 'cta':
      return (
        <>
          {/* Dark closing band: reads the banner accent token in both themes */}
          <g fill="none" stroke="currentColor">
            <circle cx="1080" cy="210" r="150" opacity="0.18" strokeWidth="1" />
            <circle cx="1080" cy="210" r="246" opacity="0.15" strokeDasharray="3 8" strokeWidth="1" />
            <circle cx="1080" cy="210" r="344" opacity="0.12" strokeWidth="1" />
            <path d="M 760 460 C 880 290 1080 200 1520 170" opacity="0.18" strokeWidth="1.2" />
            <path d="M 850 480 C 970 340 1160 270 1520 260" opacity="0.13" strokeWidth="1.2" />
            <text
              x="1130"
              y="316"
              textAnchor="middle"
              fontSize="330"
              fontStyle="italic"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.2"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              M
            </text>
          </g>
        </>
      );

    case 'banner':
      return (
        <>
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.3">
            <path d="M 600 340 C 840 190 1100 120 1500 170" />
            <path d="M 760 340 C 940 230 1180 190 1500 230" />
            <path d="M 40 280 C 240 180 380 120 660 40" />
          </g>
          <path
            d="M 840 340 C 1020 230 1220 200 1500 250"
            fill="none"
            stroke="var(--pattern-accent)"
            strokeWidth="1.5"
          />
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M 680 340 C 880 214 1120 154 1500 196" />
            <path d="M 0 296 C 210 194 356 128 624 40" />
          </g>
          <GlowDot x={1184} y={186} r={2.3} />
          <GlowDot x={322} y={182} r={1.9} delay={1400} />
          <MonogramOutline x={1240} y={268} size={310} />
          <g stroke="var(--pattern-strong)" strokeWidth="1">
            <line x1="1404" y1="0" x2="1404" y2="320" />
            {Array.from({ length: 10 }, (_, i) => (
              <line key={i} x1="1404" y1={20 + i * 32} x2={i % 4 === 0 ? 1390 : 1397} y2={20 + i * 32} />
            ))}
          </g>
          <Cross x={1080} y={62} r={5} />
        </>
      );

    case 'footer':
      return (
        <>
          <g fill="none" stroke="var(--pattern-line)" strokeWidth="1.4">
            <path d="M-40 420 C 300 300 720 340 1480 100" />
            <path d="M-40 470 C 360 360 760 390 1480 180" />
          </g>
          <path
            d="M-40 392 C 310 275 730 312 1480 70"
            fill="none"
            stroke="var(--pattern-accent)"
            strokeWidth="1.4"
          />
          <g fill="none" stroke="var(--silk-gold)" strokeWidth="0.9">
            <path d="M-40 448 C 320 332 740 364 1480 128" />
            <path d="M 420 470 C 720 430 980 350 1240 240" />
          </g>
          <GlowDot x={356} y={322} r={2.2} />
          <GlowDot x={1072} y={236} r={2.4} delay={1000} />
          <MonogramOutline x={1120} y={410} size={430} />
          <Cross x={84} y={92} r={5} />
          <Cross x={1366} y={352} r={4} />
        </>
      );
  }
}

export function SectionBackdrop({
  variant,
  className = '',
}: {
  variant: BackdropVariant;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 select-none overflow-hidden ${
        variant === 'cta' ? 'text-[var(--banner-accent)]' : ''
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: AMBIENT_GRADIENTS[variant],
        }}
      />
      <svg
        viewBox={VIEWBOXES[variant]}
        fill="none"
        preserveAspectRatio={variant === 'cta' ? 'xMaxYMid slice' : 'xMidYMid slice'}
        className="absolute inset-0 h-full w-full"
      >
        <BackdropArt variant={variant} />
      </svg>
    </div>
  );
}
