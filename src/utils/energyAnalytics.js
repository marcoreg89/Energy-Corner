import { MONTH_LABELS_SHORT, formatPeriodCompact } from './formatters.js';

/**
 * Restituisce la data massima presente nello storico (usata come ancora per "Ultimo anno" / "Ultimi 3 anni").
 */
export function getLatestBillDate(bills) {
  if (!bills.length) return new Date();
  const maxIso = bills.reduce(
    (max, b) => (b.periodo_fine > max ? b.periodo_fine : max),
    bills[0].periodo_fine,
  );
  return new Date(`${maxIso}T00:00:00`);
}

/**
 * Filtra le bollette per utenza, intervallo temporale e fornitore.
 */
export function filterBills(bills, { utenza, timeRange, customStart, customEnd, supplier }) {
  const anchorDate = getLatestBillDate(bills);

  let minDateIso = null;
  let maxDateIso = null;

  if (timeRange === '1y') {
    const d = new Date(anchorDate);
    d.setFullYear(d.getFullYear() - 1);
    d.setDate(d.getDate() + 1);
    minDateIso = d.toISOString().slice(0, 10);
  } else if (timeRange === '3y') {
    const d = new Date(anchorDate);
    d.setFullYear(d.getFullYear() - 3);
    d.setDate(d.getDate() + 1);
    minDateIso = d.toISOString().slice(0, 10);
  } else if (timeRange === 'custom') {
    minDateIso = customStart || null;
    maxDateIso = customEnd || null;
  }

  return bills.filter((b) => {
    if (utenza !== 'all' && b.utenza !== utenza) return false;
    if (supplier !== 'all' && b.fornitore !== supplier) return false;
    if (minDateIso && b.periodo_fine < minDateIso) return false;
    if (maxDateIso && b.periodo_inizio > maxDateIso) return false;
    return true;
  });
}

/**
 * Calcola le metriche aggregate per una singola utenza o combinate.
 */
function aggregateUtility(subset) {
  const spesaTotale = subset.reduce((acc, b) => acc + b.spesa_totale, 0);
  const spesaMateria = subset.reduce((acc, b) => acc + b.spesa_materia_energia, 0);
  const consumoTotale = subset.reduce((acc, b) => acc + b.consumo_totale, 0);
  const mesiTotali = subset.reduce((acc, b) => acc + (b.mesi_fatturati || 1), 0);

  return {
    count: subset.length,
    spesaTotale,
    spesaMateria,
    consumoTotale,
    mesiTotali,
    mediaSpesaMensile: mesiTotali > 0 ? spesaTotale / mesiTotali : 0,
    mediaConsumoMensile: mesiTotali > 0 ? consumoTotale / mesiTotali : 0,
    costoMedioFinito: consumoTotale > 0 ? spesaTotale / consumoTotale : null,
    costoMedioMateria: consumoTotale > 0 ? spesaMateria / consumoTotale : null,
    incidenzaMateria: spesaTotale > 0 ? (spesaMateria / spesaTotale) * 100 : null,
  };
}

export function computeKpis(filteredBills) {
  const luceBills = filteredBills.filter((b) => b.utenza === 'luce');
  const gasBills = filteredBills.filter((b) => b.utenza === 'gas');

  const luce = aggregateUtility(luceBills);
  const gas = aggregateUtility(gasBills);

  const spesaTotaleCombinata = luce.spesaTotale + gas.spesaTotale;
  // La spesa mensile domestica combinata è la somma delle medie mensili normalizzate di luce e gas
  const mediaSpesaMensileCombinata = luce.mediaSpesaMensile + gas.mediaSpesaMensile;

  return {
    totalBills: filteredBills.length,
    spesaTotaleCombinata,
    mediaSpesaMensileCombinata,
    luce,
    gas,
  };
}

/**
 * Costruisce la serie storica per il Grafico 1 (Costo Finito vs Materia Prima)
 * e rileva automaticamente i punti di cambio fornitore.
 */
export function buildUnitCostSeries(bills, utilityType) {
  const sorted = bills
    .filter((b) => b.utenza === utilityType && b.consumo_totale > 0)
    .sort((a, b) => a.periodo_inizio.localeCompare(b.periodo_inizio));

  const data = [];
  const supplierChanges = [];
  const supplierSpans = [];

  let prevSupplier = null;
  let currentSpan = null;

  sorted.forEach((b, idx) => {
    const label = formatPeriodCompact(b.periodo_inizio, b.periodo_fine);
    const costoFinito = Number((b.spesa_totale / b.consumo_totale).toFixed(4));
    const costoMateria = Number((b.spesa_materia_energia / b.consumo_totale).toFixed(4));

    data.push({
      id: `${b.periodo_inizio}_${idx}`,
      label,
      periodo_inizio: b.periodo_inizio,
      periodo_fine: b.periodo_fine,
      fornitore: b.fornitore,
      tipo_tariffa: b.tipo_tariffa,
      costoFinito,
      costoMateria,
      spesa_totale: Number(b.spesa_totale.toFixed(2)),
      spesa_materia_energia: Number((b.spesa_materia_energia || 0).toFixed(2)),
      consumo_totale: b.consumo_totale,
      mesi_fatturati: b.mesi_fatturati,
      note_anomalia: b.note_anomalia,
    });

    if (prevSupplier !== null && b.fornitore !== prevSupplier) {
      supplierChanges.push({
        label,
        from: prevSupplier,
        to: b.fornitore,
        index: idx,
      });
    }

    if (!currentSpan || currentSpan.fornitore !== b.fornitore) {
      if (currentSpan) {
        supplierSpans.push(currentSpan);
      }
      currentSpan = {
        fornitore: b.fornitore,
        startLabel: label,
        endLabel: label,
        startIndex: idx,
        endIndex: idx,
      };
    } else {
      currentSpan.endLabel = label;
      currentSpan.endIndex = idx;
    }

    prevSupplier = b.fornitore;
  });

  if (currentSpan) {
    supplierSpans.push(currentSpan);
  }

  // Collega senza stacchi ogni fascia fornitore fino al punto di inizio del successivo
  for (let i = 0; i < supplierSpans.length - 1; i += 1) {
    supplierSpans[i].endLabel = supplierSpans[i + 1].startLabel;
    supplierSpans[i].endIndex = supplierSpans[i + 1].startIndex;
  }

  return { data, supplierChanges, supplierSpans };
}

/**
 * Normalizza i consumi di bollette multi-mese (es. bimestrali) distribuendoli
 * equamente sui singoli mesi di calendario coperti da periodo_inizio..periodo_fine,
 * per il Grafico 2 (Stagionalità Anno su Anno Gen-Dic).
 */
export function buildSeasonalityData(bills, utilityType, metric = 'spend') {
  const subset = bills.filter((b) => b.utenza === utilityType);
  const yearSet = new Set();
  // Map[monthIdx 0..11][year] = valore cumulato (€ o kWh/Smc)
  const buckets = Array.from({ length: 12 }, () => ({}));

  subset.forEach((b) => {
    const start = new Date(`${b.periodo_inizio}T00:00:00`);
    const end = new Date(`${b.periodo_fine}T00:00:00`);

    // Determina i mesi di calendario coperti
    const monthsCovered = [];
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
      let guard = 0;
      while (cursor <= endMonth && guard < 24) {
        monthsCovered.push({ year: cursor.getFullYear(), month: cursor.getMonth() });
        cursor.setMonth(cursor.getMonth() + 1);
        guard += 1;
      }
    }

    if (monthsCovered.length === 0) {
      const count = Math.max(1, b.mesi_fatturati || 1);
      const baseYear = Number(b.periodo_inizio.slice(0, 4)) || new Date().getFullYear();
      const baseMonth = (Number(b.periodo_inizio.slice(5, 7)) || 1) - 1;
      for (let i = 0; i < count; i += 1) {
        const d = new Date(baseYear, baseMonth + i, 1);
        monthsCovered.push({ year: d.getFullYear(), month: d.getMonth() });
      }
    }

    const totalValue = metric === 'spend' ? b.spesa_totale : b.consumo_totale;
    const monthlyShare = totalValue / monthsCovered.length;
    monthsCovered.forEach(({ year, month }) => {
      const yKey = String(year);
      yearSet.add(yKey);
      buckets[month][yKey] = (buckets[month][yKey] || 0) + monthlyShare;
    });
  });

  const years = Array.from(yearSet).sort();
  const decimals = metric === 'spend' ? 2 : 1;
  const data = MONTH_LABELS_SHORT.map((monthLabel, idx) => {
    const row = { month: monthLabel };
    years.forEach((y) => {
      if (buckets[idx][y] !== undefined) {
        row[y] = Number(buckets[idx][y].toFixed(decimals));
      }
    });
    return row;
  });

  return { data, years };
}

/**
 * Costruisce la serie storica delle fasce orarie F1/F2/F3 (solo per Luce).
 */
export function buildTimeBandsSeries(bills) {
  return bills
    .filter(
      (b) =>
        b.utenza === 'luce' &&
        (b.consumo_f1 != null || b.consumo_f2 != null || b.consumo_f3 != null),
    )
    .sort((a, b) => a.periodo_inizio.localeCompare(b.periodo_inizio))
    .map((b) => {
      const f1 = Number(b.consumo_f1) || 0;
      const f2 = Number(b.consumo_f2) || 0;
      const f3 = Number(b.consumo_f3) || 0;
      const sum = f1 + f2 + f3 || 1;
      return {
        label: formatPeriodCompact(b.periodo_inizio, b.periodo_fine),
        fornitore: b.fornitore,
        F1: Number(f1.toFixed(1)),
        F2: Number(f2.toFixed(1)),
        F3: Number(f3.toFixed(1)),
        pctF1: Math.round((f1 / sum) * 100),
        pctF2: Math.round((f2 / sum) * 100),
        pctF3: Math.round((f3 / sum) * 100),
      };
    });
}
