import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Zap } from 'lucide-react';
import { buildTimeBandsSeries } from '../utils/energyAnalytics.js';
import { formatNumber } from '../utils/formatters.js';
import { useTooltipGuard } from '../utils/useTooltipGuard.js';

const TOOLTIP_BASE_POS = { y: 8 };

function BandsTooltip({ active, payload, tooltipReady, minTotal, maxTotal }) {
  if (!tooltipReady || !active || !payload?.length) return null;
  const row = payload[0].payload;

  const total = (Number(row.F1) || 0) + (Number(row.F2) || 0) + (Number(row.F3) || 0);
  const span = Math.max(0.0001, maxTotal - minTotal);
  const ratio = Math.min(1, Math.max(0, (total - minTotal) / span));
  const offsetY = Math.round((1 - ratio) * 124);

  return (
    <div
      className="rounded-2xl p-3 text-xs shadow-lg"
      style={{
        backgroundColor: 'var(--md-surface-container-highest)',
        border: '1px solid var(--md-outline-variant)',
        color: 'var(--md-on-surface)',
        transform: `translateY(${offsetY}px)`,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <p className="font-display text-sm font-semibold">{row.label}</p>
      <p className="mb-2 text-[11px]" style={{ color: 'var(--md-on-surface-variant)' }}>
        {row.fornitore}
      </p>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--band-f1)' }} />
            F1 (Ore di punta)
          </span>
          <span className="font-semibold">
            {formatNumber(row.F1, 'kWh')} ({row.pctF1}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--band-f2)' }} />
            F2 (Intermedie)
          </span>
          <span className="font-semibold">
            {formatNumber(row.F2, 'kWh')} ({row.pctF2}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--band-f3)' }} />
            F3 (Notte &amp; festivi)
          </span>
          <span className="font-semibold">
            {formatNumber(row.F3, 'kWh')} ({row.pctF3}%)
          </span>
        </div>
      </div>
    </div>
  );
}

export default function TimeBandsChart({ bills }) {
  const data = useMemo(() => buildTimeBandsSeries(bills), [bills]);
  const tooltipReady = useTooltipGuard();

  const totals = useMemo(() => {
    const f1 = data.reduce((a, r) => a + r.F1, 0);
    const f2 = data.reduce((a, r) => a + r.F2, 0);
    const f3 = data.reduce((a, r) => a + r.F3, 0);
    const sum = f1 + f2 + f3 || 1;
    return {
      f1Pct: Math.round((f1 / sum) * 100),
      f2Pct: Math.round((f2 / sum) * 100),
      f3Pct: Math.round((f3 / sum) * 100),
    };
  }, [data]);

  const showBrush = data.length > 16;
  const brushStartIndex = Math.max(0, data.length - 16);

  const { minTotal, maxTotal } = useMemo(() => {
    if (!data.length) return { minTotal: 0, maxTotal: 1 };
    let min = Infinity;
    let max = -Infinity;
    for (const r of data) {
      const t = (Number(r.F1) || 0) + (Number(r.F2) || 0) + (Number(r.F3) || 0);
      if (t < min) min = t;
      if (t > max) max = t;
    }
    return { minTotal: Number.isFinite(min) ? min : 0, maxTotal: max > min ? max : min + 1 };
  }, [data]);

  return (
    <article
      className="rounded-3xl p-5 sm:p-6"
      style={{ backgroundColor: 'var(--md-surface-container-low)' }}
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-semibold tracking-tight">
              Ripartizione fasce orarie (Luce)
            </h3>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--md-luce-container)',
                color: 'var(--md-on-luce-container)',
              }}
            >
              <Zap className="h-3 w-3" />
              F1 · F2 · F3
            </span>
          </div>
          <p
            className="mt-0.5 text-xs sm:text-sm"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            Distribuzione dei kWh tra fascia di punta (F1), intermedia (F2) e fuori punta (F3)
          </p>
        </div>

        {/* Summary pills */}
        {data.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums">
            <span
              className="rounded-full px-3 py-1"
              style={{ backgroundColor: 'var(--md-surface-container-high)' }}
            >
              F1: <strong>{totals.f1Pct}%</strong>
            </span>
            <span
              className="rounded-full px-3 py-1"
              style={{ backgroundColor: 'var(--md-surface-container-high)' }}
            >
              F2: <strong>{totals.f2Pct}%</strong>
            </span>
            <span
              className="rounded-full px-3 py-1"
              style={{ backgroundColor: 'var(--md-surface-container-high)' }}
            >
              F3: <strong>{totals.f3Pct}%</strong>
            </span>
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div
          className="flex h-64 items-center justify-center rounded-2xl text-sm"
          style={{
            backgroundColor: 'var(--md-surface-container)',
            color: 'var(--md-on-surface-variant)',
          }}
        >
          Nessun dato disponibile per i filtri selezionati.
        </div>
      ) : (
        <div className={`w-full ${showBrush ? 'h-80 sm:h-96' : 'h-72 sm:h-80'}`}>
          <ResponsiveContainer width="100%" height="100%" debounce={60}>
            <BarChart
              key={`bands-chart-${data.length}`}
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--md-outline-variant)' }}
                minTickGap={20}
              />
              <YAxis
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={46}
              />
              <Tooltip
                animationDuration={220}
                animationEasing="ease-out"
                position={TOOLTIP_BASE_POS}
                cursor={{
                  fill: 'var(--md-primary)',
                  fillOpacity: 0.14,
                  radius: 8,
                }}
                content={
                  <BandsTooltip
                    tooltipReady={tooltipReady}
                    minTotal={minTotal}
                    maxTotal={maxTotal}
                  />
                }
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} iconType="circle" />
              <Bar dataKey="F1" name="F1 (Punta)" stackId="fasce" fill="var(--band-f1)" maxBarSize={34} isAnimationActive={false} />
              <Bar dataKey="F2" name="F2 (Intermedia)" stackId="fasce" fill="var(--band-f2)" maxBarSize={34} isAnimationActive={false} />
              <Bar
                dataKey="F3"
                name="F3 (Notte/Festivi)"
                stackId="fasce"
                fill="var(--band-f3)"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
                isAnimationActive={false}
              />
              {showBrush && (
                <Brush
                  key={`bands-brush-${data.length}`}
                  dataKey="label"
                  height={28}
                  travellerWidth={10}
                  stroke="var(--md-primary)"
                  fill="var(--md-surface-container)"
                  startIndex={brushStartIndex}
                  endIndex={data.length - 1}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  );
}
