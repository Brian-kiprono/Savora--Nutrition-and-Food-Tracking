import React, { useState } from 'react';

interface MacroDonutProps {
  proteinG: number;
  carbsG: number;
  fatG: number;
  calories: number | null;
}

export const MacroDonutChart: React.FC<MacroDonutProps> = ({
  proteinG,
  carbsG,
  fatG,
  calories,
}) => {
  const pCal = Math.max(0, proteinG) * 4;
  const cCal = Math.max(0, carbsG) * 4;
  const fCal = Math.max(0, fatG) * 9;
  const total = pCal + cCal + fCal;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const pLen = total > 0 ? (pCal / total) * circumference : 0;
  const cLen = total > 0 ? (cCal / total) * circumference : 0;
  const fLen = total > 0 ? (fCal / total) * circumference : 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label="Macronutrient calorie distribution">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="14"
          />
          {total > 0 && (
            <>
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--color-protein)"
                strokeWidth="14"
                strokeDasharray={`${pLen} ${circumference}`}
                strokeDashoffset={0}
                strokeLinecap="butt"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--color-carbs)"
                strokeWidth="14"
                strokeDasharray={`${cLen} ${circumference}`}
                strokeDashoffset={-pLen}
                strokeLinecap="butt"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--color-fat)"
                strokeWidth="14"
                strokeDasharray={`${fLen} ${circumference}`}
                strokeDashoffset={-(pLen + cLen)}
                strokeLinecap="butt"
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold font-mono-num text-ink">
            {calories !== null ? Math.round(calories) : '—'}
          </span>
          <span className="text-xs text-ink-muted">kcal</span>
        </div>
      </div>

      <div className="space-y-2.5 flex-1 min-w-0 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-ink-secondary">
            <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: 'var(--color-protein)' }} />
            Protein
          </span>
          <span className="font-mono-num text-ink">
            {Math.round(proteinG)}g {total > 0 ? `(${Math.round((pCal / total) * 100)}%)` : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-ink-secondary">
            <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: 'var(--color-carbs)' }} />
            Carbs
          </span>
          <span className="font-mono-num text-ink">
            {Math.round(carbsG)}g {total > 0 ? `(${Math.round((cCal / total) * 100)}%)` : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-ink-secondary">
            <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: 'var(--color-fat)' }} />
            Fat
          </span>
          <span className="font-mono-num text-ink">
            {Math.round(fatG)}g {total > 0 ? `(${Math.round((fCal / total) * 100)}%)` : ''}
          </span>
        </div>
      </div>
    </div>
  );
};

export interface TrendBarPoint {
  label: string;
  sublabel?: string;
  value: number | null;
  target?: number | null;
}

interface TrendBarChartProps {
  title: string;
  unit: string;
  data: TrendBarPoint[];
  colorVar?: string;
  emptyMessage?: string;
}

export const TrendBarChart: React.FC<TrendBarChartProps> = ({
  title,
  unit,
  data,
  colorVar = 'var(--color-accent)',
  emptyMessage = 'No recorded entries in this date range yet.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const presentValues = data.map((d) => d.value).filter((v): v is number => v !== null);
  const targets = data.map((d) => d.target).filter((v): v is number => v !== null && v !== undefined);
  const maxVal = Math.max(10, ...presentValues, ...targets) * 1.12;

  if (presentValues.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-ink-muted border border-dashed border-line rounded-lg">
        {emptyMessage}
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.min(28, Math.max(6, slotW * 0.56));

  const targetVal = targets[0];
  const targetY =
    targetVal !== undefined ? padTop + plotH - (targetVal / maxVal) * plotH : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-ink-muted min-h-[20px]">
        <span>{title}</span>
        {hoveredIdx !== null && data[hoveredIdx] ? (
          <span className="font-mono-num text-ink font-medium">
            {data[hoveredIdx].sublabel || data[hoveredIdx].label}:{' '}
            {data[hoveredIdx].value !== null
              ? `${Math.round(data[hoveredIdx].value!)} ${unit}`
              : 'No data recorded'}
          </span>
        ) : targetVal ? (
          <span className="font-mono-num">
            Target: {Math.round(targetVal)} {unit}
          </span>
        ) : null}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label={title}
      >
        {/* Horizontal gridlines */}
        {[0, 0.5, 1].map((pct) => {
          const y = padTop + plotH - pct * plotH;
          const labelVal = Math.round(maxVal * pct);
          return (
            <g key={pct}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[var(--color-ink-muted)] text-[10px] font-mono-num"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Target reference line */}
        {targetY !== null && targetY >= padTop && targetY <= padTop + plotH && (
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={targetY}
            y2={targetY}
            stroke="var(--color-ink-muted)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* Bars */}
        {data.map((point, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const barH =
            point.value !== null ? Math.max(2, (point.value / maxVal) * plotH) : 0;
          const y = padTop + plotH - barH;
          const showLabel = data.length <= 10 || idx % Math.ceil(data.length / 7) === 0;

          return (
            <g
              key={`${point.label}-${idx}`}
              tabIndex={0}
              role="button"
              aria-label={`${point.sublabel || point.label}: ${
                point.value !== null ? `${Math.round(point.value)} ${unit}` : 'No data'
              }`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x={padLeft + idx * slotW}
                y={padTop}
                width={slotW}
                height={plotH}
                fill="transparent"
              />
              {point.value !== null ? (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={3}
                  fill={colorVar}
                  opacity={hoveredIdx === null || hoveredIdx === idx ? 0.92 : 0.45}
                />
              ) : (
                <circle
                  cx={cx}
                  cy={padTop + plotH - 3}
                  r={2}
                  fill="var(--color-border-strong)"
                />
              )}
              {showLabel && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[var(--color-ink-muted)] text-[10px]"
                >
                  {point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface LineSparkChartProps {
  title: string;
  unit: string;
  points: Array<{ label: string; value: number }>;
}

export const SimpleLineChart: React.FC<LineSparkChartProps> = ({ title, unit, points }) => {
  const [hovered, setHovered] = useState<number | null>(null);
  if (points.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-ink-muted border border-dashed border-line rounded-lg">
        No weight measurements recorded yet.
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const minV = Math.min(...values) - 1;
  const maxV = Math.max(...values) + 1;
  const range = Math.max(2, maxV - minV);

  const width = 520;
  const height = 180;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
    const y = padT + plotH - ((p.value - minV) / range) * plotH;
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-ink-muted min-h-[20px]">
        <span>{title}</span>
        {hovered !== null && coords[hovered] && (
          <span className="font-mono-num text-ink font-medium">
            {coords[hovered].label}: {coords[hovered].value.toFixed(1)} {unit}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible" role="img" aria-label={title}>
        {[0, 0.5, 1].map((pct) => {
          const y = padT + plotH - pct * plotH;
          const v = minV + pct * range;
          return (
            <g key={pct}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="var(--color-border)" strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-[var(--color-ink-muted)] text-[10px] font-mono-num">
                {v.toFixed(1)}
              </text>
            </g>
          );
        })}
        {coords.length > 1 && (
          <path d={pathD} fill="none" stroke="var(--color-accent)" strokeWidth="2.2" strokeLinecap="round" />
        )}
        {coords.map((c, idx) => (
          <g
            key={idx}
            onMouseEnter={() => setHovered(idx)}
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          >
            <circle
              cx={c.x}
              cy={c.y}
              r={hovered === idx ? 5 : 3.5}
              fill="var(--color-surface)"
              stroke="var(--color-accent)"
              strokeWidth="2"
            />
            {(coords.length <= 8 || idx === 0 || idx === coords.length - 1) && (
              <text x={c.x} y={height - 8} textAnchor="middle" className="fill-[var(--color-ink-muted)] text-[10px]">
                {c.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};
