import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Flame, Zap } from 'lucide-react';
import { buildSeasonalityData } from '../utils/energyAnalytics.js';
import { formatCurrency, formatNumber } from '../utils/formatters.js';
import { useTooltipGuard } from '../utils/useTooltipGuard.js';

const YEAR_PALETTE = [
  'var(--chart-3)',
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-4)',
  'var(--chart-5)',
];

const TOOLTIP_BASE_POS = { y: 8 };

function SeasonalityTooltip({ active, payload, label, unit, isSpend, tooltipReady, minVal, maxVal }) {
  if (!tooltipReady || !active || !payload?.length) return null;

  const peak = payload.reduce((m, entry) => Math.max(m, Number(entry.value) || 0), 0);
  const span = Math.max(0.0001, maxVal - minVal);
  const ratio = Math.min(1, Math.max(0, (peak - minVal) / span));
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
      <p className="font-display mb-2 text-sm font-semibold">{label}</p>
      <div className="space-y-1 tabular-nums">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold">
              {isSpend ? formatCurrency(entry.value) : formatNumber(entry.value, unit)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SeasonalityChart({ bills, globalUtenza }) {
  const [localUtility, setLocalUtility] = useState('luce');
  const [metric, setMetric] = useState('spend');
  const tooltipReady = useTooltipGuard();

  const hasLuce = useMemo(() => bills.some((b) => b.utenza === 'luce'), [bills]);
  const hasGas = useMemo(() => bills.some((b) => b.utenza === 'gas'), [bills]);

  const effectiveUtility =
    globalUtenza !== 'all'
      ? globalUtenza
      : localUtility === 'luce' && !hasLuce && hasGas
        ? 'gas'
        : localUtility === 'gas' && !hasGas && hasLuce
          ? 'luce'
          : localUtility;

  const { data, years } = useMemo(
    () => buildSeasonalityData(bills, effectiveUtility, metric),
    [bills, effectiveUtility, metric],
  );

  const unit = effectiveUtility === 'gas' ? 'Smc' : 'kWh';
  const isSpend = metric === 'spend';

  const { minMonthVal, maxMonthVal } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    data.forEach((row) => {
      const peak = years.reduce((m, y) => Math.max(m, Number(row[y]) || 0), 0);
      if (peak > 0) {
        if (peak < min) min = peak;
        if (peak > max) max = peak;
      }
    });
    return {
      minMonthVal: Number.isFinite(min) ? min : 0,
      maxMonthVal: max > min ? max : (Number.isFinite(min) ? min + 1 : 1),
    };
  }, [data, years]);

  return (
    <article
      className="rounded-3xl p-5 sm:p-6"
      style={{ backgroundColor: 'var(--md-surface-container-low)' }}
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-tight">
            {isSpend
              ? 'Confronto spesa anno su anno (stagionalità)'
              : 'Confronto consumi anno su anno (stagionalità)'}
          </h3>
          <p
            className="mt-0.5 text-xs sm:text-sm"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            {isSpend
              ? 'Spesa mensile (€) da Gennaio a Dicembre, normalizzata sui singoli mesi'
              : `Consumi mensili (${unit}) da Gennaio a Dicembre, normalizzati sui singoli mesi`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div
            className="inline-flex rounded-full p-1"
            style={{ backgroundColor: 'var(--md-surface-container-high)' }}
          >
            {[
              { id: 'spend', label: 'Spesa (€)' },
              { id: 'consumption', label: unit },
            ].map((opt) => {
              const active = metric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMetric(opt.id)}
                  className="cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-all"
                  style={{
                    backgroundColor: active
                      ? 'var(--md-secondary-container)'
                      : 'transparent',
                    color: active
                      ? 'var(--md-on-secondary-container)'
                      : 'var(--md-on-surface-variant)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {globalUtenza === 'all' && hasLuce && hasGas && (
            <div
              className="inline-flex rounded-full p-1"
              style={{ backgroundColor: 'var(--md-surface-container-high)' }}
            >
              {[
                { id: 'luce', label: 'Luce', icon: Zap },
                { id: 'gas', label: 'Gas', icon: Flame },
              ].map(({ id, label, icon: Icon }) => {
                const active = effectiveUtility === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLocalUtility(id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all"
                    style={{
                      backgroundColor: active
                        ? 'var(--md-secondary-container)'
                        : 'transparent',
                      color: active
                        ? 'var(--md-on-secondary-container)'
                        : 'var(--md-on-surface-variant)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {years.length === 0 ? (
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
        <div
          key={`season-wrap-${effectiveUtility}-${metric}`}
          className="ec-soft-swap h-72 w-full sm:h-80"
        >
          <ResponsiveContainer width="100%" height="100%" debounce={60}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--md-outline-variant)' }}
              />
              <YAxis
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (isSpend ? `${Math.round(v)}€` : v)}
                width={50}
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
                  <SeasonalityTooltip
                    unit={unit}
                    isSpend={isSpend}
                    tooltipReady={tooltipReady}
                    minVal={minMonthVal}
                    maxVal={maxMonthVal}
                  />
                }
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} iconType="circle" />
              {years.map((year, idx) => (
                <Bar
                  key={year}
                  dataKey={year}
                  name={year}
                  fill={YEAR_PALETTE[idx % YEAR_PALETTE.length]}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  );
}
