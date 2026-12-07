import { Wallet, Gauge, Tag, Flame } from 'lucide-react';
import { formatCurrency, formatNumber, formatUnitCost } from '../utils/formatters.js';

export default function KpiCards({ kpis, utenza }) {
  const showOnlyLuce = utenza === 'luce';
  const showOnlyGas = utenza === 'gas';

  const activeStats = showOnlyLuce ? kpis.luce : showOnlyGas ? kpis.gas : null;
  const activeUnit = showOnlyGas ? 'Smc' : 'kWh';

  return (
    <section
      key={`kpis-${utenza}`}
      className="ec-soft-swap grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Indicatori chiave"
    >
      {/* KPI 1: Spesa Totale & Media Mensile */}
      <article
        className="flex min-h-[164px] flex-col justify-between rounded-3xl p-5 transition-colors"
        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-1.5">
            <span
              className="font-display text-sm font-medium"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Spesa totale
            </span>
            <span
              className="font-display inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
              style={{
                backgroundColor: 'var(--md-secondary-container)',
                color: 'var(--md-on-secondary-container)',
              }}
            >
              {kpis.totalBills} {kpis.totalBills === 1 ? 'bolletta' : 'bollette'}
            </span>
          </div>
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--md-primary-container)',
              color: 'var(--md-on-primary-container)',
            }}
          >
            <Wallet className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-3">
          <p className="font-display tabular-nums text-2xl font-bold tracking-tight sm:text-3xl">
            {formatCurrency(activeStats ? activeStats.spesaTotale : kpis.spesaTotaleCombinata)}
          </p>
          <p
            className="mt-1.5 text-sm font-medium tabular-nums"
            style={{ color: 'var(--md-primary)' }}
          >
            Media:{' '}
            {formatCurrency(
              activeStats ? activeStats.mediaSpesaMensile : kpis.mediaSpesaMensileCombinata,
            )}
            /mese
          </p>
          <p
            className="mt-1 text-xs"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            Normalizzata su {activeStats ? `${activeStats.mesiTotali} mesi` : 'mesi fatturati'}
          </p>
        </div>
      </article>

      {/* KPI 2: Consumo Totale & Media Mensile */}
      <article
        className="flex min-h-[164px] flex-col justify-between rounded-3xl p-5 transition-colors"
        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="font-display text-sm font-medium"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            Consumo totale
          </span>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: showOnlyGas
                ? 'var(--md-gas-container)'
                : 'var(--md-luce-container)',
              color: showOnlyGas
                ? 'var(--md-on-gas-container)'
                : 'var(--md-on-luce-container)',
            }}
          >
            <Gauge className="h-5 w-5" />
          </div>
        </div>

        {activeStats ? (
          <div className="mt-4">
            <p className="font-display tabular-nums text-2xl font-bold tracking-tight sm:text-3xl">
              {formatNumber(activeStats.consumoTotale, activeUnit)}
            </p>
            <p
              className="mt-1.5 text-sm font-medium tabular-nums"
              style={{ color: showOnlyGas ? 'var(--md-gas)' : 'var(--md-luce)' }}
            >
              Media: {formatNumber(activeStats.mediaConsumoMensile, activeUnit)}/mese
            </p>
            <p
              className="mt-1 text-xs"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Consumi netti reali fatturati
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-luce)' }}
              >
                Luce
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatNumber(kpis.luce.consumoTotale, 'kWh')}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-gas)' }}
              >
                Gas
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatNumber(kpis.gas.consumoTotale, 'Smc')}
              </span>
            </div>
            <p
              className="pt-0.5 text-xs tabular-nums"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Medie: {formatNumber(kpis.luce.mediaConsumoMensile, 'kWh')} ·{' '}
              {formatNumber(kpis.gas.mediaConsumoMensile, 'Smc')}/mese
            </p>
          </div>
        )}
      </article>

      {/* KPI 3: Costo Medio Finito */}
      <article
        className="flex min-h-[164px] flex-col justify-between rounded-3xl p-5 transition-colors"
        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="font-display text-sm font-medium"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            Costo medio finito
          </span>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--md-secondary-container)',
              color: 'var(--md-on-secondary-container)',
            }}
          >
            <Tag className="h-5 w-5" />
          </div>
        </div>

        {activeStats ? (
          <div className="mt-4">
            <p className="font-display tabular-nums text-2xl font-bold tracking-tight sm:text-3xl">
              {formatUnitCost(activeStats.costoMedioFinito, utenza)}
            </p>
            <p
              className="mt-1.5 text-xs leading-relaxed"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Costo reale tutto incluso (spesa totale / consumo)
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-luce)' }}
              >
                Luce
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatUnitCost(kpis.luce.costoMedioFinito, 'luce')}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-gas)' }}
              >
                Gas
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatUnitCost(kpis.gas.costoMedioFinito, 'gas')}
              </span>
            </div>
            <p
              className="pt-0.5 text-xs"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Spesa totale / consumo netto
            </p>
          </div>
        )}
      </article>

      {/* KPI 4: Costo Medio Materia Prima */}
      <article
        className="flex min-h-[164px] flex-col justify-between rounded-3xl p-5 transition-colors"
        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="font-display text-sm font-medium"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            Costo materia prima
          </span>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--md-tertiary-container)',
              color: 'var(--md-on-tertiary-container)',
            }}
          >
            <Flame className="h-5 w-5" />
          </div>
        </div>

        {activeStats ? (
          <div className="mt-4">
            <p className="font-display tabular-nums text-2xl font-bold tracking-tight sm:text-3xl">
              {formatUnitCost(activeStats.costoMedioMateria, utenza)}
            </p>
            <p
              className="mt-1.5 text-sm font-medium tabular-nums"
              style={{ color: 'var(--md-tertiary)' }}
            >
              {activeStats.incidenzaMateria != null
                ? `${activeStats.incidenzaMateria.toFixed(1)}% della spesa totale`
                : '—'}
            </p>
            <p
              className="mt-1 text-xs"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Solo componente energia / gas
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-luce)' }}
              >
                Luce
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatUnitCost(kpis.luce.costoMedioMateria, 'luce')}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-display text-sm font-semibold"
                style={{ color: 'var(--md-gas)' }}
              >
                Gas
              </span>
              <span className="font-display tabular-nums text-lg font-bold">
                {formatUnitCost(kpis.gas.costoMedioMateria, 'gas')}
              </span>
            </div>
            <p
              className="pt-0.5 text-xs tabular-nums"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Incidenza: {kpis.luce.incidenzaMateria?.toFixed(0) ?? '—'}% luce ·{' '}
              {kpis.gas.incidenzaMateria?.toFixed(0) ?? '—'}% gas
            </p>
          </div>
        )}
      </article>
    </section>
  );
}
