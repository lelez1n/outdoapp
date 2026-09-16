type WeeklyChartPoint = {
  value: number;
  color: string;
  label?: string;
};

type WeeklyLineChartProps = {
  points: WeeklyChartPoint[];
  labels: string[];
  ariaLabel: string;
};

const WIDTH = 700;
const HEIGHT = 170;
const PAD_Y = 22;
const BASELINE_Y = HEIGHT - PAD_Y;

function clamp(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function smoothPath(coords: { x: number; y: number }[]) {
  if (coords.length < 2) return "";
  let path = `M ${coords[0]!.x} ${coords[0]!.y}`;

  for (let index = 0; index < coords.length - 1; index++) {
    const current = coords[index]!;
    const next = coords[index + 1]!;
    const previous = coords[index - 1] ?? current;
    const afterNext = coords[index + 2] ?? next;

    const control1X = current.x + (next.x - previous.x) / 6;
    const rawControl1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (afterNext.x - current.x) / 6;
    const rawControl2Y = next.y - (afterNext.y - current.y) / 6;
    const segmentTop = Math.min(current.y, next.y);
    const segmentBottom = Math.max(current.y, next.y);
    // Bézier curves stay inside the convex hull of their control points. Keeping
    // both handles inside the segment's vertical range prevents the smoothing
    // from dipping under zero or overshooting above the recorded values.
    const control1Y = Math.max(segmentTop, Math.min(segmentBottom, rawControl1Y));
    const control2Y = Math.max(segmentTop, Math.min(segmentBottom, rawControl2Y));

    path += ` C ${control1X.toFixed(2)} ${control1Y.toFixed(2)}, ${control2X.toFixed(2)} ${control2Y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }

  return path;
}

export function WeeklyLineChart({ points, labels, ariaLabel }: WeeklyLineChartProps) {
  const safePoints = Array.from({ length: 7 }, (_, index) => points[index] ?? { value: 0, color: "#5E626B" });
  const columnWidth = WIDTH / safePoints.length;
  const chartHeight = BASELINE_Y - PAD_Y;
  const coords = safePoints.map((point, index) => ({
    // Each SVG point sits exactly at the center of the same 1/7 column used by
    // the labels below. This keeps Monday through Sunday visually locked together.
    x: columnWidth * (index + 0.5),
    y: PAD_Y + (1 - clamp(point.value)) * chartHeight,
    color: point.color,
    label: point.label,
  }));
  const path = smoothPath(coords);
  const fillPath = `${path} L ${coords.at(-1)!.x} ${BASELINE_Y} L ${coords[0]!.x} ${BASELINE_Y} Z`;
  const gradientId = `weekly-fill-${ariaLabel.replace(/[^a-z0-9]/gi, "").slice(0, 18)}`;

  return (
    <div role="img" aria-label={ariaLabel} className="w-full">
      <div className="relative overflow-hidden rounded-[24px] border border-border/55 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-card)_96%,var(--color-primary)_4%),color-mix(in_oklab,var(--color-background)_98%,var(--color-primary)_2%))] px-2.5 pt-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)]">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.13" />
              <stop offset="72%" stopColor="var(--color-primary)" stopOpacity="0.025" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[PAD_Y, PAD_Y + chartHeight / 2].map((y) => (
            <line key={y} x1={coords[0]!.x} x2={coords.at(-1)!.x} y1={y} y2={y} stroke="var(--color-border)" strokeOpacity="0.42" strokeWidth="1" />
          ))}
          <line x1={coords[0]!.x} x2={coords.at(-1)!.x} y1={BASELINE_Y} y2={BASELINE_Y} stroke="var(--color-border)" strokeOpacity="0.78" strokeWidth="1.3" />
          <path d={fillPath} fill={`url(#${gradientId})`} />
          <path
            d={path}
            fill="none"
            stroke="color-mix(in oklab, var(--color-foreground) 86%, var(--color-primary) 14%)"
            strokeOpacity="0.88"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />

          {coords.map((point, index) => (
            <g key={index}>
              <circle cx={point.x} cy={point.y} r="13" fill={point.color} opacity="0.08" />
              <circle cx={point.x} cy={point.y} r="7.2" fill="var(--color-card)" />
              <circle cx={point.x} cy={point.y} r="5" fill={point.color} />
            </g>
          ))}
        </svg>

        <div className="grid grid-cols-7 px-0.5 pb-3.5 pt-0.5">
          {labels.slice(0, 7).map((label, index) => (
            <div key={`${label}-${index}`} className="min-w-0 text-center">
              <p className="truncate text-[9px] font-semibold tracking-[0.055em] text-muted-foreground uppercase">{label}</p>
              {coords[index]?.label ? <p className="mt-1 truncate text-[8px] font-medium text-muted-foreground/65">{coords[index]?.label}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
