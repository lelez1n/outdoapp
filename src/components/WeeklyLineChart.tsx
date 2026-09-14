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
const HEIGHT = 128;
const PAD_X = 18;
const PAD_Y = 15;

function clamp(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

export function WeeklyLineChart({ points, labels, ariaLabel }: WeeklyLineChartProps) {
  const safePoints = Array.from({ length: 7 }, (_, index) => points[index] ?? { value: 0, color: "#5E626B" });
  const step = (WIDTH - PAD_X * 2) / Math.max(1, safePoints.length - 1);
  const chartHeight = HEIGHT - PAD_Y * 2;
  const coords = safePoints.map((point, index) => ({
    x: PAD_X + step * index,
    y: PAD_Y + (1 - clamp(point.value)) * chartHeight,
    color: point.color,
    label: point.label,
  }));
  const path = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");

  return (
    <div role="img" aria-label={ariaLabel} className="w-full">
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-background/38 px-2 pt-3">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-[126px] w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
          <path
            d={path}
            fill="none"
            stroke="var(--color-foreground)"
            strokeOpacity="0.82"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {coords.map((point, index) => (
            <g key={index}>
              <circle cx={point.x} cy={point.y} r="9" fill="var(--color-card)" vectorEffect="non-scaling-stroke" />
              <circle cx={point.x} cy={point.y} r="5.6" fill={point.color} stroke="var(--color-foreground)" strokeOpacity="0.16" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        <div className="grid grid-cols-7 px-0.5 pb-3">
          {labels.slice(0, 7).map((label, index) => (
            <div key={`${label}-${index}`} className="min-w-0 text-center">
              <p className="truncate text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">{label}</p>
              {coords[index]?.label ? <p className="mt-0.5 truncate text-[8px] text-muted-foreground/70">{coords[index]?.label}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
