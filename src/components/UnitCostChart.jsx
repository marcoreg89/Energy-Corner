import { useMemo, useState } from 'react';
import {
  Bar,
  Brush,
  CartesianGrid,
  ComposedChart,
  Customized,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Flame, Zap } from 'lucide-react';
import { buildUnitCostSeries } from '../utils/energyAnalytics.js';
import { formatCurrency, formatNumber, formatUnitCost } from '../utils/formatters.js';
import { getSupplierColor } from '../utils/supplierColors.js';
import { useTooltipGuard } from '../utils/useTooltipGuard.js';

const TOOLTIP_BASE_POS = { y: 8 };

function buildMonotoneAreaPath(points, baselineY) {
  if (points.length < 2) return '';
  const n = points.length;
  const slopes = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    slopes.push(dx !== 0 ? (points[i + 1].y - points[i].y) / dx : 0);
  }
  const tangents = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (2 * slopes[i - 1] * slopes[i]) / (slopes[i - 1] + slopes[i]);
    }
  }

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) / 3;
    const cx1 = p0.x + dx;
    const cy1 = p0.y + tangents[i] * dx;
    const cx2 = p1.x - dx;
    const cy2 = p1.y - tangents[i + 1] * dx;
    d += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
  }
  d += ` L ${points[n - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;
  return d;
}

function SupplierPatina({
  xAxisMap,
  yAxisMap,
  offset,
  labelToRow,
  isSpend,
  supplierIndexMap,
  supplierColors,
  gradientPrefix,
}) {
  if (!offset || !xAxisMap || !yAxisMap) return null;
  const xAxis = Object.values(xAxisMap)[0];
  const yAxis = yAxisMap.left || Object.values(yAxisMap)[0];
  const xScale = xAxis?.scale;
  const yScale = yAxis?.scale;
  if (!xScale || typeof xScale.domain !== 'function' || !yScale) return null;

  const domain = xScale.domain();
  if (!Array.isArray(domain) || domain.length === 0) return null;

  const bandwidth = typeof xScale.bandwidth === 'function' ? xScale.bandwidth() : 0;
  const centerOf = (label) => {
    const pos = xScale(label);
    if (typeof pos !== 'number' || Number.isNaN(pos)) return null;
    return pos + bandwidth / 2;
  };

  const curvePoints = [];
  const spans = [];
  for (let i = 0; i < domain.length; i += 1) {
    const label = domain[i];
    const row = labelToRow.get(label);
    if (!row) continue;

    const x = centerOf(label);
    const val = isSpend ? row.spesa_totale : row.costoFinito;
    const y = yScale(val);
    if (x !== null && typeof y === 'number' && !Number.isNaN(y)) {
      curvePoints.push({ x, y });
    }

    const sup = row.fornitore;
    const prev = spans[spans.length - 1];
    if (prev && prev.fornitore === sup && prev.endIdx === i - 1) {
      prev.endIdx = i;
    } else {
      spans.push({ fornitore: sup, startIdx: i, endIdx: i });
    }
  }

  if (!spans.length || curvePoints.length < 2) return null;

  const plotTop = offset.top;
  const plotHeight = offset.height;
  const plotBottom = plotTop + plotHeight;
  const firstX = curvePoints[0].x;
  const lastX = curvePoints[curvePoints.length - 1].x;

  const clipPathD = buildMonotoneAreaPath(curvePoints, plotBottom);
  const clipId = `${gradientPrefix}-clip`;

  const rects = spans.map((span, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === spans.length - 1;

    // Allinea ogni cambio colore esattamente sulla linea tratteggiata del nuovo fornitore
    let x1 = firstX;
    if (!isFirst) {
      const currC = centerOf(domain[span.startIdx]);
      if (currC !== null) {
        x1 = currC;
      }
    }

    let x2 = lastX;
    if (!isLast) {
      const nextSpanStart = spans[idx + 1].startIdx;
      const nextC = centerOf(domain[nextSpanStart]);
      if (nextC !== null) {
        x2 = nextC;
      }
    }

    const w = Math.max(0, x2 - x1);
    const colorIdx = supplierIndexMap.get(span.fornitore) ?? 0;
    const accent = supplierColors[colorIdx] || 'var(--md-primary)';

    return { key: `${span.fornitore}-${span.startIdx}`, x1, w, colorIdx, accent };
  });

  return (
    <g className="ec-supplier-patina" pointerEvents="none">
      <defs>
        <clipPath id={clipId}>
          <path d={clipPathD} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {rects.map((r) => (
          <rect
            key={r.key}
            x={r.x1}
            y={plotTop}
            width={r.w}
            height={plotHeight}
            fill={`url(#${gradientPrefix}-${r.colorIdx})`}
          />
        ))}
      </g>

      {rects.map((r) => (
        <rect
          key={`base-${r.key}`}
          x={r.x1}
          y={plotBottom - 2}
          width={r.w}
          height={2}
          fill={r.accent}
          fillOpacity={0.55}
        />
      ))}
    </g>
  );
}

function CustomTooltip({ active, payload, utenza, metric, tooltipReady, minVal, maxVal }) {
  if (!tooltipReady || !active || !payload?.length) return null;
  const item = payload[0].payload;
  const unit = utenza === 'gas' ? 'Smc' : 'kWh';
  const isSpend = metric === 'spend';

  const currentVal = isSpend ? Number(item.spesa_totale) || 0 : Number(item.costoFinito) || 0;
  const span = Math.max(0.0001, maxVal - minVal);
  const ratio = Math.min(1, Math.max(0, (currentVal - minVal) / span));
  const offsetY = Math.round((1 - ratio) * 128);

  return (
    <div
      className="rounded-2xl p-3.5 text-xs shadow-lg"
      style={{
        backgroundColor: 'var(--md-surface-container-highest)',
        border: '1px solid var(--md-outline-variant)',
        color: 'var(--md-on-surface)',
        transform: `translateY(${offsetY}px)`,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <p className="font-display text-sm font-semibold">{item.label}</p>
      <p className="mt-0.5 text-xs" style={{ color: 'var(--md-on-surface-variant)' }}>
        {item.fornitore} · {item.tipo_tariffa} ({item.mesi_fatturati === 1 ? 'Mensile' : `${item.mesi_fatturati} mesi`})
      </p>
      <div className="mt-2.5 space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--chart-1)' }}
            />
            {isSpend ? 'Spesa bolletta' : 'Costo finito'}
          </span>
          <span className="font-semibold">
            {isSpend
              ? formatCurrency(item.spesa_totale)
              : formatUnitCost(item.costoFinito, utenza)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--chart-2)' }}
            />
            {isSpend ? `Consumo (${unit})` : 'Materia prima'}
          </span>
          <span className="font-semibold">
            {isSpend
              ? formatNumber(item.consumo_totale, unit)
              : formatUnitCost(item.costoMateria, utenza)}
          </span>
        </div>
      </div>
      <div
        className="mt-2.5 flex justify-between gap-4 pt-2 text-[11px] tabular-nums"
        style={{
          borderTop: '1px solid var(--md-outline-variant)',
          color: 'var(--md-on-surface-variant)',
        }}
      >
        <span>
          {isSpend
            ? `Finito: ${formatUnitCost(item.costoFinito, utenza)}`
            : `Totale: ${formatCurrency(item.spesa_totale)}`}
        </span>
        <span>
          {isSpend
            ? `Materia prima: ${formatCurrency(item.spesa_materia_energia)}`
            : `Consumo: ${formatNumber(item.consumo_totale, unit)}`}
        </span>
      </div>
    </div>
  );
}

export default function UnitCostChart({ bills, globalUtenza, supplierColorMap }) {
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

  const { data, supplierChanges, supplierSpans } = useMemo(
    () => buildUnitCostSeries(bills, effectiveUtility),
    [bills, effectiveUtility],
  );

  const uniqueSuppliers = useMemo(() => {
    const seen = new Set();
    return supplierSpans
      .map((s) => s.fornitore)
      .filter((name) => {
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
      });
  }, [supplierSpans]);

  const { labelToRow, supplierIndexMap, supplierColors } = useMemo(() => {
    const rMap = new Map();
    data.forEach((row) => {
      rMap.set(row.label, row);
    });
    const idxMap = new Map();
    const colors = uniqueSuppliers.map((sup, idx) => {
      idxMap.set(sup, idx);
      return getSupplierColor(sup, supplierColorMap).accent;
    });
    return { labelToRow: rMap, supplierIndexMap: idxMap, supplierColors: colors };
  }, [data, uniqueSuppliers, supplierColorMap]);

  const gradientPrefix = `ec-sup-grad-${effectiveUtility}`;

  const unitLabel = effectiveUtility === 'gas' ? '€/Smc' : '€/kWh';
  const consumptionUnit = effectiveUtility === 'gas' ? 'Smc' : 'kWh';
  const isSpend = metric === 'spend';
  const showBrush = data.length > 16;
  const brushStartIndex = Math.max(0, data.length - 20);

  const { minVal, maxVal } = useMemo(() => {
    if (!data.length) return { minVal: 0, maxVal: 1 };
    let min = Infinity;
    let max = -Infinity;
    for (const row of data) {
      const v = isSpend ? Number(row.spesa_totale) || 0 : Number(row.costoFinito) || 0;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { minVal: Number.isFinite(min) ? min : 0, maxVal: max > min ? max : min + 1 };
  }, [data, isSpend]);

  return (
    <article
      className="rounded-3xl p-5 sm:p-6"
      style={{ backgroundColor: 'var(--md-surface-container-low)' }}
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-tight">
            {isSpend
              ? 'Andamento spesa bollette e consumi'
              : 'Andamento costo finito vs materia prima'}
          </h3>
          <p
            className="mt-0.5 text-xs sm:text-sm"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            {isSpend
              ? `Importo reale pagato in bolletta (€) sovrapposto ai consumi (${consumptionUnit})`
              : `Costo reale tutto incluso (${unitLabel}) rispetto alla sola materia prima`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {/* Metric toggle: Spesa (€) vs Costo unitario */}
          <div
            className="inline-flex rounded-full p-1"
            style={{ backgroundColor: 'var(--md-surface-container-high)' }}
          >
            {[
              { id: 'spend', label: 'Spesa (€)' },
              { id: 'unit', label: unitLabel },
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

          {/* Inline Luce/Gas switcher when global filter is "Tutti" */}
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

      {/* Supplier color legend */}
      {uniqueSuppliers.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {uniqueSuppliers.map((sup) => {
            const c = getSupplierColor(sup, supplierColorMap);
            return (
              <span
                key={`sup-pill-${sup}`}
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[13px] font-semibold"
                style={{
                  backgroundColor: 'var(--md-surface-container)',
                  color: 'var(--md-on-surface)',
                  border: `1px solid color-mix(in srgb, ${c.accent} 35%, transparent)`,
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: c.accent }}
                />
                <span>{sup}</span>
              </span>
            );
          })}
        </div>
      )}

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
        <div
          key={`unit-wrap-${effectiveUtility}-${metric}`}
          className={`ec-soft-swap w-full ${showBrush ? 'h-80 sm:h-96' : 'h-72 sm:h-80'}`}
        >
          <ResponsiveContainer width="100%" height="100%" debounce={60}>
            <ComposedChart
              key={`unit-chart-${effectiveUtility}-${metric}-${data.length}`}
              data={data}
              margin={{ top: 28, right: 16, left: 4, bottom: 8 }}
            >
              <defs>
                {supplierColors.map((accent, idx) => (
                  <linearGradient
                    key={`${gradientPrefix}-${idx}`}
                    id={`${gradientPrefix}-${idx}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={accent} stopOpacity={0.26} />
                    <stop offset="55%" stopColor={accent} stopOpacity={0.14} />
                    <stop offset="100%" stopColor={accent} stopOpacity={0.03} />
                  </linearGradient>
                ))}
              </defs>

              <Customized
                component={(props) => (
                  <SupplierPatina
                    {...props}
                    labelToRow={labelToRow}
                    isSpend={isSpend}
                    supplierIndexMap={supplierIndexMap}
                    supplierColors={supplierColors}
                    gradientPrefix={gradientPrefix}
                  />
                )}
              />

              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />

              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--md-outline-variant)' }}
                minTickGap={22}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (isSpend ? `${Math.round(v)}€` : `${v.toFixed(2)}€`)}
                width={54}
              />
              {isSpend && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(v)}`}
                  width={44}
                />
              )}
              <Tooltip
                animationDuration={220}
                animationEasing="ease-out"
                position={TOOLTIP_BASE_POS}
                cursor={{
                  stroke: 'var(--md-primary)',
                  strokeWidth: 1.5,
                  strokeOpacity: 0.5,
                  strokeDasharray: '4 4',
                }}
                content={
                  <CustomTooltip
                    utenza={effectiveUtility}
                    metric={metric}
                    tooltipReady={tooltipReady}
                    minVal={minVal}
                    maxVal={maxVal}
                  />
                }
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                iconType="circle"
              />

              {/* Dashed vertical markers for supplier switches (colored by new supplier) */}
              {supplierChanges.map((ch) => {
                const supColor = getSupplierColor(ch.to, supplierColorMap);
                return (
                  <ReferenceLine
                    key={`line-${ch.label}-${ch.to}`}
                    yAxisId="left"
                    x={ch.label}
                    stroke={supColor.accent}
                    strokeDasharray="5 5"
                    strokeWidth={1.6}
                    label={{
                      value: `→ ${ch.to}`,
                      position: 'top',
                      fill: supColor.accent,
                      fontSize: 13,
                      fontWeight: 700,
                      fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
                    }}
                  />
                );
              })}

              {isSpend && (
                <Bar
                  yAxisId="right"
                  dataKey="consumo_totale"
                  name={`Consumi (${consumptionUnit})`}
                  fill="var(--chart-2)"
                  fillOpacity={0.32}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                  isAnimationActive={false}
                />
              )}
              {isSpend && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="spesa_totale"
                  name="Spesa bolletta (€)"
                  stroke="var(--chart-1)"
                  strokeWidth={2.75}
                  dot={{ r: 3.5, fill: 'var(--chart-1)', strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--md-surface)' }}
                  isAnimationActive={false}
                />
              )}
              {!isSpend && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="costoFinito"
                  name={`Costo finito (${unitLabel})`}
                  stroke="var(--chart-1)"
                  strokeWidth={2.75}
                  dot={{ r: 3.5, fill: 'var(--chart-1)', strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--md-surface)' }}
                  isAnimationActive={false}
                />
              )}
              {!isSpend && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="costoMateria"
                  name={`Materia prima (${unitLabel})`}
                  stroke="var(--chart-2)"
                  strokeWidth={2.25}
                  dot={{ r: 3, fill: 'var(--chart-2)', strokeWidth: 0 }}
                  activeDot={{ r: 5.5, strokeWidth: 2, stroke: 'var(--md-surface)' }}
                  isAnimationActive={false}
                />
              )}
              {showBrush && (
                <Brush
                  dataKey="label"
                  height={28}
                  travellerWidth={10}
                  stroke="var(--md-primary)"
                  fill="var(--md-surface-container)"
                  startIndex={brushStartIndex}
                  endIndex={data.length - 1}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  );
}
