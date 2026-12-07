import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Flame,
  Info,
  Loader2,
  Search,
  Zap,
} from 'lucide-react';
import {
  formatCurrency,
  formatDateRange,
  formatNumber,
  formatUnitCost,
} from '../utils/formatters.js';
import { getSupplierColor } from '../utils/supplierColors.js';
import { getBillPdfUrl } from '../services/firebase.js';

function formatFrequency(months) {
  if (months === 1) return 'Mensile';
  if (months === 2) return 'Bimestrale';
  if (months === 3) return 'Trimestrale';
  return `${months} mesi`;
}

function compareIso(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

function utenzaRank(u) {
  if (u === 'luce') return 0;
  if (u === 'gas') return 1;
  return 2;
}

const WARNING_NOTE_REGEX =
  /\b(conguagli\w*|ricalcol\w*|storn\w*|stimat\w*|discrepanz\w*|anomali\w*|mor[ae]|rettific\w*|penal\w*|error\w*|picc\w*|aument\w*|adeguament\w*)\b/i;

function isWarningNote(text) {
  return Boolean(text && WARNING_NOTE_REGEX.test(text));
}

function SortIcon({ field, sortBy, sortDir }) {
  if (sortBy !== field) {
    return <ArrowUpDown className="h-3 w-3 opacity-50" />;
  }
  return sortDir === 'asc' ? (
    <ArrowUp className="h-3 w-3" />
  ) : (
    <ArrowDown className="h-3 w-3" />
  );
}

const PAGE_SIZE = 20;

export default function BillsTable({ bills, supplierColorMap }) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('periodo_inizio');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [openingPdfId, setOpeningPdfId] = useState(null);
  const [activeNote, setActiveNote] = useState(null);

  const showNoteTooltip = (event, text, isWarning) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const tooltipWidth = 256;
    const left = Math.max(
      12,
      Math.min(window.innerWidth - tooltipWidth - 12, rect.left),
    );
    const placeAbove = rect.top > 170;
    setActiveNote({
      text,
      isWarning,
      left,
      top: placeAbove ? rect.top - 8 : rect.bottom + 8,
      placeAbove,
    });
  };

  const handleOpenPdf = async (bill) => {
    if (!bill.pdf_storage_path) return;
    const rowKey = bill.id || bill.file_origine;
    setOpeningPdfId(rowKey);
    try {
      const url = await getBillPdfUrl(bill.pdf_storage_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Errore apertura PDF da Firebase Storage:', err);
    } finally {
      setOpeningPdfId(null);
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = bills.filter((b) => {
      if (!q) return true;
      return (
        b.fornitore.toLowerCase().includes(q) ||
        b.file_origine.toLowerCase().includes(q) ||
        b.tipo_tariffa.toLowerCase().includes(q) ||
        (b.note_anomalia && b.note_anomalia.toLowerCase().includes(q))
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let cmp = 0;

      if (sortBy === 'periodo_inizio') {
        cmp = compareIso(a.periodo_inizio, b.periodo_inizio) * dir;
        if (cmp !== 0) return cmp;
        // Stesso periodo: sempre prima Luce poi Gas, indipendentemente da asc/desc
        const uCmp = utenzaRank(a.utenza) - utenzaRank(b.utenza);
        if (uCmp !== 0) return uCmp;
        const endCmp = compareIso(a.periodo_fine, b.periodo_fine) * dir;
        if (endCmp !== 0) return endCmp;
        return compareIso(a.file_origine, b.file_origine);
      }

      let valA = 0;
      let valB = 0;
      if (sortBy === 'costo_unitario') {
        valA = a.consumo_totale > 0 ? Number(a.spesa_totale) / Number(a.consumo_totale) : 0;
        valB = b.consumo_totale > 0 ? Number(b.spesa_totale) / Number(b.consumo_totale) : 0;
      } else if (sortBy === 'oneri_imposte') {
        valA = (Number(a.spesa_trasporto_oneri) || 0) + (Number(a.imposte_iva) || 0);
        valB = (Number(b.spesa_trasporto_oneri) || 0) + (Number(b.imposte_iva) || 0);
      } else {
        valA = Number(a[sortBy]) || 0;
        valB = Number(b[sortBy]) || 0;
      }

      cmp = (valA - valB) * dir;
      if (cmp !== 0) return cmp;

      // Tie-breaker deterministico: periodo più recente, poi sempre Luce prima di Gas
      const dateCmp = compareIso(b.periodo_inizio, a.periodo_inizio);
      if (dateCmp !== 0) return dateCmp;
      const uCmp = utenzaRank(a.utenza) - utenzaRank(b.utenza);
      if (uCmp !== 0) return uCmp;
      return compareIso(a.file_origine, b.file_origine);
    });
  }, [bills, query, sortBy, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [query, sortBy, sortDir, bills]);

  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, totalRows);
  const pagedRows = useMemo(
    () => rows.slice(startIdx, endIdx),
    [rows, startIdx, endIdx],
  );

  const renderPager = () => {
    if (totalRows === 0) {
      return (
        <div className="inline-flex min-h-8 items-center text-xs tabular-nums">
          <span style={{ color: 'var(--md-on-surface-variant)' }}>0 risultati</span>
        </div>
      );
    }
    return (
      <div className="inline-flex min-h-8 items-center gap-1.5 text-xs tabular-nums">
        <span style={{ color: 'var(--md-on-surface-variant)' }}>
          {startIdx + 1}–{endIdx} di {totalRows}
        </span>
        {totalPages > 1 && (
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--md-surface-container-high)] disabled:cursor-not-allowed disabled:opacity-35"
              style={{ color: 'var(--md-on-surface-variant)' }}
              aria-label="Pagina precedente"
              title="Pagina precedente"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--md-surface-container-high)] disabled:cursor-not-allowed disabled:opacity-35"
              style={{ color: 'var(--md-on-surface-variant)' }}
              aria-label="Pagina successiva"
              title="Pagina successiva"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      className="rounded-3xl px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6 sm:pb-4"
      style={{
        backgroundColor: 'var(--md-surface-container-low)',
        overflowAnchor: 'none',
      }}
      aria-label="Storico bollette"
    >
      <div className="mb-5 grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_minmax(320px,520px)_1fr]">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-tight">
            Storico bollette
          </h3>
          <p
            className="mt-0.5 text-xs sm:text-sm"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            {totalRows} {totalRows === 1 ? 'bolletta visualizzata' : 'bollette visualizzate'}
          </p>
        </div>

        <div className="relative w-full md:justify-self-center">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--md-on-surface-variant)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca fornitore, file, note..."
            className="w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none"
            style={{
              backgroundColor: 'var(--md-surface-container-high)',
              color: 'var(--md-on-surface)',
            }}
          />
        </div>

        <div className="flex items-center justify-end md:justify-self-end">
          {renderPager()}
        </div>
      </div>

      <div
        className="min-h-[72vh] overflow-x-auto overflow-y-hidden"
        onScroll={() => {
          if (activeNote) setActiveNote(null);
        }}
      >
        <table className="w-full border-separate border-spacing-y-2 text-left">
          <thead>
            <tr
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              <th className="px-3.5 py-1.5">
                <button
                  type="button"
                  onClick={() => toggleSort('periodo_inizio')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Periodo
                  <SortIcon field="periodo_inizio" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-2.5 py-1.5">Utenza</th>
              <th className="px-2.5 py-1.5">Fornitore &amp; Tariffa</th>
              <th className="px-2.5 py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('consumo_totale')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Consumo
                  <SortIcon field="consumo_totale" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-2.5 py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('spesa_materia_energia')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Materia Prima
                  <SortIcon field="spesa_materia_energia" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-2.5 py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('oneri_imposte')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Oneri &amp; IVA
                  <SortIcon field="oneri_imposte" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-2.5 py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('spesa_totale')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Spesa Totale
                  <SortIcon field="spesa_totale" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-2.5 py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('costo_unitario')}
                  className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider hover:opacity-80"
                >
                  Costo Finito
                  <SortIcon field="costo_unitario" sortBy={sortBy} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-3.5 py-1.5 text-center">PDF</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="rounded-2xl py-10 text-center text-sm"
                  style={{
                    backgroundColor: 'var(--md-surface-container)',
                    color: 'var(--md-on-surface-variant)',
                  }}
                >
                  Nessuna bolletta corrisponde ai filtri selezionati.
                </td>
              </tr>
            ) : (
              pagedRows.map((b) => {
                const isGas = b.utenza === 'gas';
                const unit = isGas ? 'Smc' : 'kWh';
                const unitCost =
                  b.consumo_totale > 0 ? b.spesa_totale / b.consumo_totale : null;
                const rawUnitCost =
                  b.consumo_totale > 0
                    ? b.spesa_materia_energia / b.consumo_totale
                    : null;
                const oneriImposte =
                  (b.spesa_trasporto_oneri || 0) + (b.imposte_iva || 0);
                const supplierColor = getSupplierColor(b.fornitore, supplierColorMap);
                const hasCloudPdf = Boolean(b.pdf_storage_path);
                const isOpening = openingPdfId === (b.id || b.file_origine);
                const noteIsWarning = isWarningNote(b.note_anomalia);

                return (
                  <tr
                    key={b.id || `${b.file_origine}-${b.periodo_inizio}-${b.utenza}`}
                    className="transition-colors [&>td]:bg-[var(--md-surface-container)]"
                  >
                    <td className="rounded-l-2xl whitespace-nowrap px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5 text-sm font-medium leading-snug tabular-nums">
                        <span>{formatDateRange(b.periodo_inizio, b.periodo_fine)}</span>
                        {b.note_anomalia && (
                          <span
                            tabIndex={0}
                            onMouseEnter={(e) =>
                              showNoteTooltip(e, b.note_anomalia, noteIsWarning)
                            }
                            onMouseLeave={() => setActiveNote(null)}
                            onFocus={(e) =>
                              showNoteTooltip(e, b.note_anomalia, noteIsWarning)
                            }
                            onBlur={() => setActiveNote(null)}
                            className="inline-flex h-5 w-5 shrink-0 cursor-help items-center justify-center rounded-full outline-none"
                            style={
                              noteIsWarning
                                ? {
                                    backgroundColor: 'var(--md-warning-container)',
                                    color: 'var(--md-on-warning-container)',
                                  }
                                : {
                                    backgroundColor: 'var(--md-surface-container-highest)',
                                    color: 'var(--md-on-surface-variant)',
                                  }
                            }
                            aria-label={noteIsWarning ? 'Segnalazione bolletta' : 'Nota bolletta'}
                          >
                            {noteIsWarning ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : (
                              <Info className="h-3.5 w-3.5" />
                            )}
                          </span>
                        )}
                      </div>
                      <div
                        className="text-xs leading-tight"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        {formatFrequency(b.mesi_fatturati)}
                      </div>
                    </td>

                    <td className="px-2.5 py-2.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: isGas
                            ? 'var(--md-gas-container)'
                            : 'var(--md-luce-container)',
                          color: isGas
                            ? 'var(--md-on-gas-container)'
                            : 'var(--md-on-luce-container)',
                        }}
                      >
                        {isGas ? (
                          <Flame className="h-3.5 w-3.5" />
                        ) : (
                          <Zap className="h-3.5 w-3.5" />
                        )}
                        {isGas ? 'Gas' : 'Luce'}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5">
                      <div className="flex flex-nowrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[13px] font-medium"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${supplierColor.accent} 14%, var(--md-surface-container-low))`,
                            color: 'var(--md-on-surface)',
                            border: `1px solid color-mix(in srgb, ${supplierColor.accent} 32%, transparent)`,
                          }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: supplierColor.accent }}
                          />
                          {b.fornitore}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs"
                          style={{
                            backgroundColor: 'var(--md-surface-container-highest)',
                            color: 'var(--md-on-surface-variant)',
                          }}
                        >
                          {b.tipo_tariffa}
                        </span>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5 text-right tabular-nums">
                      <div className="text-sm font-medium leading-snug">
                        {formatNumber(b.consumo_totale, unit)}
                      </div>
                      {!isGas && b.consumo_f1 != null && (
                        <div
                          className="text-[11px] leading-tight"
                          style={{ color: 'var(--md-on-surface-variant)' }}
                        >
                          F1 {Math.round(b.consumo_f1)} · F2 {Math.round(b.consumo_f2 || 0)} · F3{' '}
                          {Math.round(b.consumo_f3 || 0)}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5 text-right tabular-nums">
                      <div className="text-sm font-medium leading-snug">
                        {formatCurrency(b.spesa_materia_energia)}
                      </div>
                      <div
                        className="text-[11px] leading-tight"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        {formatUnitCost(rawUnitCost, b.utenza)}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5 text-right tabular-nums">
                      <div className="text-sm font-medium leading-snug">
                        {formatCurrency(oneriImposte)}
                      </div>
                      <div
                        className="text-[11px] leading-tight"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        Trasp. {formatCurrency(b.spesa_trasporto_oneri)} · IVA{' '}
                        {formatCurrency(b.imposte_iva)}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-display text-[15px] font-bold tabular-nums">
                      {formatCurrency(b.spesa_totale)}
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2.5 text-right text-sm font-semibold tabular-nums">
                      {formatUnitCost(unitCost, b.utenza)}
                    </td>

                    <td className="rounded-r-2xl px-3.5 py-2.5 text-center">
                      <button
                        type="button"
                        disabled={!hasCloudPdf || isOpening}
                        onClick={() => handleOpenPdf(b)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all hover:brightness-95 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          backgroundColor: hasCloudPdf
                            ? 'var(--md-primary-container)'
                            : 'var(--md-surface-container-highest)',
                          color: hasCloudPdf
                            ? 'var(--md-on-primary-container)'
                            : 'var(--md-on-surface-variant)',
                        }}
                        title={
                          hasCloudPdf
                            ? `Apri ${b.file_origine} da Firebase Storage`
                            : 'PDF non associato'
                        }
                      >
                        {isOpening ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-2 flex items-center justify-end pt-1">
          {renderPager()}
        </div>
      )}

      {activeNote &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            className="pointer-events-none fixed z-50 w-64 rounded-2xl p-3 text-left text-xs leading-relaxed shadow-xl"
            style={{
              left: `${activeNote.left}px`,
              top: `${activeNote.top}px`,
              transform: activeNote.placeAbove ? 'translateY(-100%)' : 'translateY(0)',
              backgroundColor: 'var(--md-surface-container-lowest)',
              color: 'var(--md-on-surface)',
              border: '1px solid var(--md-outline-variant)',
            }}
          >
            <p
              className="mb-1 font-display text-[11px] font-semibold uppercase tracking-wide"
              style={{
                color: activeNote.isWarning
                  ? 'var(--md-warning)'
                  : 'var(--md-on-surface-variant)',
              }}
            >
              {activeNote.isWarning ? 'Segnalazione bolletta' : 'Nota bolletta'}
            </p>
            <p>{activeNote.text}</p>
          </div>,
          document.body,
        )}
    </section>
  );
}
