import { useState } from 'react';
import { Building2, Calendar, Check, ChevronDown, Flame, Layers, Zap } from 'lucide-react';

const UTILITY_SEGMENTS = [
  { id: 'all', label: 'Tutti', icon: Layers },
  { id: 'luce', label: 'Solo Luce', icon: Zap },
  { id: 'gas', label: 'Solo Gas', icon: Flame },
];

const TIME_CHIPS = [
  { id: '1y', label: 'Ultimo anno' },
  { id: '3y', label: 'Ultimi 3 anni' },
  { id: 'all', label: 'Tutto lo storico' },
  { id: 'custom', label: 'Personalizzato' },
];

export default function FilterBar({
  utenza,
  onChangeUtenza,
  timeRange,
  onChangeTimeRange,
  customStart,
  customEnd,
  onChangeCustomStart,
  onChangeCustomEnd,
  supplier,
  onChangeSupplier,
  suppliers,
}) {
  const [supplierOpen, setSupplierOpen] = useState(false);

  return (
    <section
      className="rounded-3xl p-4 sm:p-5"
      style={{ backgroundColor: 'var(--md-surface-container-low)' }}
      aria-label="Filtri dashboard"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* M3 Segmented Button: Tutti / Solo Luce / Solo Gas */}
        <div
          className="inline-flex w-full overflow-hidden rounded-full sm:w-auto"
          style={{
            border: '1px solid var(--md-outline-variant)',
            backgroundColor: 'var(--md-surface-container-lowest)',
          }}
          role="group"
          aria-label="Filtro utenza"
        >
          {UTILITY_SEGMENTS.map((seg, idx) => {
            const active = utenza === seg.id;
            const Icon = seg.icon;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => onChangeUtenza(seg.id)}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors sm:flex-initial"
                style={{
                  backgroundColor: active ? 'var(--md-secondary-container)' : 'transparent',
                  color: active
                    ? 'var(--md-on-secondary-container)'
                    : 'var(--md-on-surface-variant)',
                  borderLeft:
                    idx > 0 ? '1px solid var(--md-outline-variant)' : 'none',
                }}
              >
                {active ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Icon className="h-4 w-4 shrink-0 opacity-80" />
                )}
                <span>{seg.label}</span>
              </button>
            );
          })}
        </div>

        {/* M3 Filter Chips (Time Range) + Supplier Select */}
        <div className="flex flex-wrap items-center gap-2">
          {TIME_CHIPS.map((chip) => {
            const active = timeRange === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChangeTimeRange(chip.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all"
                style={{
                  backgroundColor: active
                    ? 'var(--md-secondary-container)'
                    : 'transparent',
                  color: active
                    ? 'var(--md-on-secondary-container)'
                    : 'var(--md-on-surface-variant)',
                  border: active
                    ? '1px solid transparent'
                    : '1px solid var(--md-outline-variant)',
                }}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                <span>{chip.label}</span>
              </button>
            );
          })}

          {/* Supplier Filter Chip / M3 Custom LOV */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSupplierOpen((v) => !v)}
              aria-label="Filtra per fornitore"
              aria-expanded={supplierOpen}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all"
              style={{
                backgroundColor:
                  supplier !== 'all'
                    ? 'var(--md-secondary-container)'
                    : 'var(--md-surface-container-lowest)',
                color:
                  supplier !== 'all'
                    ? 'var(--md-on-secondary-container)'
                    : 'var(--md-on-surface)',
                border:
                  supplier !== 'all'
                    ? '1px solid transparent'
                    : '1px solid var(--md-outline-variant)',
              }}
            >
              <Building2 className="h-4 w-4 shrink-0" />
              <span>{supplier === 'all' ? 'Tutti i fornitori' : supplier}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${supplierOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {supplierOpen && (
              <div
                className="fixed inset-0 z-40"
                onClick={() => setSupplierOpen(false)}
              />
            )}
            <div
              className={`absolute right-0 z-50 mt-2 max-h-72 w-56 origin-top-right overflow-y-auto rounded-2xl p-1.5 shadow-lg transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
                supplierOpen
                  ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
              }`}
              style={{
                backgroundColor: 'var(--md-surface-container-lowest)',
                border: '1px solid var(--md-outline-variant)',
              }}
              aria-hidden={!supplierOpen}
            >
              {[
                { value: 'all', label: 'Tutti i fornitori' },
                ...suppliers.map((sup) => ({ value: sup, label: sup })),
              ].map((opt) => {
                const active = supplier === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    tabIndex={supplierOpen ? 0 : -1}
                    onClick={() => {
                      onChangeSupplier(opt.value);
                      setSupplierOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors duration-150"
                    style={{
                      backgroundColor: active
                        ? 'var(--md-secondary-container)'
                        : 'transparent',
                      color: active
                        ? 'var(--md-on-secondary-container)'
                        : 'var(--md-on-surface)',
                    }}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Custom Date Range Row — smooth M3 height & opacity reveal */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] ${
          timeRange === 'custom'
            ? 'grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0'
        }`}
        aria-hidden={timeRange !== 'custom'}
      >
        <div className="overflow-hidden">
          <div
            className="mt-4 flex flex-wrap items-center gap-3 pt-4"
            style={{ borderTop: '1px solid var(--md-outline-variant)' }}
          >
            <span
              className="inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              <Calendar className="h-4 w-4" />
              Intervallo personalizzato:
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <span style={{ color: 'var(--md-on-surface-variant)' }}>Da</span>
              <input
                type="date"
                tabIndex={timeRange === 'custom' ? 0 : -1}
                value={customStart}
                onChange={(e) => onChangeCustomStart(e.target.value)}
                className="rounded-xl px-3 py-1.5 text-sm outline-none transition-colors duration-200"
                style={{
                  backgroundColor: 'var(--md-surface-container-highest)',
                  color: 'var(--md-on-surface)',
                  border: '1px solid var(--md-outline-variant)',
                }}
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <span style={{ color: 'var(--md-on-surface-variant)' }}>A</span>
              <input
                type="date"
                tabIndex={timeRange === 'custom' ? 0 : -1}
                value={customEnd}
                onChange={(e) => onChangeCustomEnd(e.target.value)}
                className="rounded-xl px-3 py-1.5 text-sm outline-none transition-colors duration-200"
                style={{
                  backgroundColor: 'var(--md-surface-container-highest)',
                  color: 'var(--md-on-surface)',
                  border: '1px solid var(--md-outline-variant)',
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
