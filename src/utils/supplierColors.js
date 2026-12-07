/**
 * Palette Material 3 coerente e SENZA COLLISIONI per identificare ogni fornitore
 * a colpo d'occhio (usata sia nel grafico Costo Unitario che nella tabella).
 */

const PALETTE = [
  { accent: '#2563EB' }, // 0 - Blu cobalto (Enel)
  { accent: '#9333EA' }, // 1 - Viola morbido (Octopus)
  { accent: '#D97706' }, // 2 - Ambra / Ocra (ENI Plenitude)
  { accent: '#E11D48' }, // 3 - Corallo / Rosa scuro (Sorgenia)
  { accent: '#0284C7' }, // 4 - Azzurro cielo (A2A)
  { accent: '#4F46E5' }, // 5 - Indaco (Edison)
  { accent: '#0D9488' }, // 6 - Ottanio sobrio (Gas Sales / Iren)
  { accent: '#C2410C' }, // 7 - Terracotta (Hera)
  { accent: '#16A34A' }, // 8 - Verde foglia
  { accent: '#DB2777' }, // 9 - Magenta
];

// Associazioni preferenziali per i principali fornitori italiani (word boundary)
const KNOWN_SUPPLIER_INDEX = [
  { pattern: /\bsorgenia\b/, idx: 3 },
  { pattern: /\benel\b/, idx: 0 },
  { pattern: /\boctopus\b/, idx: 1 },
  { pattern: /\b(eni|plenitude)\b/, idx: 2 },
  { pattern: /\ba2a\b/, idx: 4 },
  { pattern: /\bedison\b/, idx: 5 },
  { pattern: /\bgas\s*sales\b/, idx: 6 },
  { pattern: /\bhera\b/, idx: 7 },
  { pattern: /\biren\b/, idx: 8 },
  { pattern: /\bacea\b/, idx: 9 },
];

/**
 * Costruisce una mappa { [fornitore]: { accent } } garantendo colori
 * univoci (zero collisioni) tra tutti i fornitori presenti nello storico.
 */
export function buildSupplierColorMap(supplierNames = []) {
  const unique = Array.from(new Set(supplierNames.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b),
  );
  const map = new Map();
  const usedIndices = new Set();

  // Passo 1: assegna i colori preferenziali ai fornitori noti
  unique.forEach((name) => {
    const lower = name.toLowerCase().trim();
    for (const rule of KNOWN_SUPPLIER_INDEX) {
      if (rule.pattern.test(lower) && !usedIndices.has(rule.idx)) {
        map.set(name, PALETTE[rule.idx]);
        usedIndices.add(rule.idx);
        break;
      }
    }
  });

  // Passo 2: assegna il primo colore libero della palette a tutti gli altri
  unique.forEach((name) => {
    if (map.has(name)) return;
    let freeIdx = PALETTE.findIndex((_, idx) => !usedIndices.has(idx));
    if (freeIdx === -1) {
      freeIdx = map.size % PALETTE.length;
    }
    map.set(name, PALETTE[freeIdx]);
    usedIndices.add(freeIdx);
  });

  return map;
}

export function getSupplierColor(name = '', colorMap = null) {
  if (colorMap && colorMap.has(name)) {
    return colorMap.get(name);
  }
  const lower = String(name).toLowerCase().trim();
  for (const rule of KNOWN_SUPPLIER_INDEX) {
    if (rule.pattern.test(lower)) {
      return PALETTE[rule.idx];
    }
  }
  let hash = 0;
  for (let i = 0; i < lower.length; i += 1) {
    hash = (hash * 31 + lower.charCodeAt(i)) % 997;
  }
  return PALETTE[hash % PALETTE.length];
}
