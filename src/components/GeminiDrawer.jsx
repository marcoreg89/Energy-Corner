import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchGeminiApiKeyFromFirestore } from '../services/firebase.js';
import { computeKpis } from '../utils/energyAnalytics.js';
import { formatCurrency, formatNumber, formatUnitCost } from '../utils/formatters.js';
import GeminiSparkleIcon from './GeminiSparkleIcon.jsx';

const MODELS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
];

const THINKING_LEVELS = [
  { id: 'off', label: 'Off' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
];

const SUGGESTIONS = [
  "Quanto ho speso nell'ultimo anno tra luce e gas?",
  'Con quale fornitore ho avuto il costo finito migliore?',
  'Ci sono bollette con anomalie, conguagli o picchi?',
  'Come posso risparmiare guardando le fasce F1, F2 e F3?',
];

/**
 * Semplice renderer Markdown sicuro per risposte Gemini (grassetto, corsivo, elenchi puntati).
 */
function renderSimpleMarkdown(text) {
  if (!text) return null;
  const lines = String(text).split('\n');

  const formatInline = (line, keyPrefix) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${i}`} style={{ color: 'var(--md-on-surface)' }}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={`${keyPrefix}-${i}`}
            className="rounded px-1 py-0.5 text-[12px]"
            style={{ backgroundColor: 'var(--md-surface-container-high)' }}
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: 'var(--md-primary)' }} />
              <span>{formatInline(trimmed.replace(/^[-*•]\s+/, ''), idx)}</span>
            </div>
          );
        }
        if (/^#{1,3}\s+/.test(trimmed)) {
          return (
            <p
              key={idx}
              className="font-display pt-1 text-[13.5px] font-semibold"
              style={{ color: 'var(--md-on-surface)' }}
            >
              {formatInline(trimmed.replace(/^#{1,3}\s+/, ''), idx)}
            </p>
          );
        }
        return <p key={idx}>{formatInline(trimmed, idx)}</p>;
      })}
    </div>
  );
}

/**
 * Costruisce il contesto dati compatto e preciso per Gemini sulle bollette dell'utente.
 */
function buildEnergyContext(bills) {
  const kpis = computeKpis(bills);
  const compactBills = bills.map((b) => ({
    u: b.utenza,
    f: b.fornitore,
    t: b.tipo_tariffa,
    da: b.periodo_inizio,
    a: b.periodo_fine,
    m: b.mesi_fatturati,
    kwh_smc: b.consumo_totale,
    f1: b.consumo_f1,
    f2: b.consumo_f2,
    f3: b.consumo_f3,
    eur: b.spesa_totale,
    mat: b.spesa_materia_energia,
    oneri: b.spesa_trasporto_oneri,
    iva: b.imposte_iva,
    note: b.note_anomalia || undefined,
  }));

  return `Sei Gemini Energy Coach, l'assistente personale di Energy Corner per l'analisi delle bollette domestiche di luce e gas.
Rispondi sempre in italiano in modo chiaro, concreto, sintetico e basato ESCLUSIVAMENTE sui dati reali forniti sotto.
Usa elenchi puntati e grassetto per evidenziare cifre, periodi e consigli pratici. Formato valuta italiana (es. €125,40 e 0,285 €/kWh).

RIEPILOGO ATTUALE (${bills.length} bollette filtrate):
- Spesa totale combinata: ${formatCurrency(kpis.spesaTotaleCombinata)} (media mensile combinata: ${formatCurrency(kpis.mediaSpesaMensileCombinata)}/mese)
- Luce (${kpis.luce.count} bollette, ${kpis.luce.mesiTotali} mesi): spesa ${formatCurrency(kpis.luce.spesaTotale)}, consumo ${formatNumber(kpis.luce.consumoTotale, 'kWh')}, costo finito medio ${formatUnitCost(kpis.luce.costoMedioFinito, 'luce')}, materia prima media ${formatUnitCost(kpis.luce.costoMedioMateria, 'luce')}
- Gas (${kpis.gas.count} bollette, ${kpis.gas.mesiTotali} mesi): spesa ${formatCurrency(kpis.gas.spesaTotale)}, consumo ${formatNumber(kpis.gas.consumoTotale, 'Smc')}, costo finito medio ${formatUnitCost(kpis.gas.costoMedioFinito, 'gas')}, materia prima media ${formatUnitCost(kpis.gas.costoMedioMateria, 'gas')}

ELENCO BOLLETTE (u=utenza, f=fornitore, t=tariffa, da/a=periodo, m=mesi, kwh_smc=consumo, eur=spesa totale, mat=materia prima, oneri=trasporto+oneri, iva=accise+IVA):
${JSON.stringify(compactBills)}`;
}

export default function GeminiDrawer({ open, onClose, bills }) {
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [geminiKey, setGeminiKey] = useState('');
  const [keyChecked, setKeyChecked] = useState(false);

  const [modelId, setModelId] = useState('gemini-4-hydrogen');
  const [thinkLevel, setThinkLevel] = useState('low');
  const [pickerOpen, setPickerOpen] = useState(false);

  const abortRef = useRef(null);
  const endRef = useRef(null);
  const pickerRef = useRef(null);
  const inputRef = useRef(null);

  const modelShort = useMemo(
    () => MODELS.find((m) => m.id === modelId)?.label || modelId,
    [modelId],
  );
  const thinkLbl = useMemo(
    () => THINKING_LEVELS.find((t) => t.id === thinkLevel)?.label || 'Low',
    [thinkLevel],
  );

  // Carica chiave Gemini da Firestore all'apertura
  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchGeminiApiKeyFromFirestore()
      .then((key) => {
        if (!active) return;
        setGeminiKey(key || '');
        setKeyChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setKeyChecked(true);
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Chiudi con Esc e focus sul composer all'apertura
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (pickerOpen) setPickerOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 220);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
  }, [open, pickerOpen, onClose]);

  // Chiudi model picker cliccando fuori
  useEffect(() => {
    if (!pickerOpen) return;
    const onClick = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [pickerOpen]);

  // Auto-scroll all'ultimo messaggio
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, busy]);

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const sendMessage = async (overrideText) => {
    const promptText = (overrideText ?? input).trim();
    if (!promptText || busy) return;

    setInput('');
    const nextHistory = [...msgs, { role: 'user', text: promptText }];
    setMsgs(nextHistory);
    setBusy(true);
    const reqStart = Date.now();

    if (!geminiKey) {
      setMsgs((prev) => [
        ...prev,
        {
          role: 'model',
          text: '**Chiave Gemini non configurata.** Clicca su **+ Aggiungi bolletta** nell’header per salvare la tua chiave Google AI Studio su Firebase.',
        },
      ]);
      setBusy(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(geminiKey)}`;

      const contents = nextHistory.map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));

      const generationConfig = { temperature: 0.3 };
      if (thinkLevel !== 'off') {
        generationConfig.thinkingConfig = { thinkingLevel: thinkLevel };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildEnergyContext(bills) }],
          },
          contents,
          generationConfig,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 180)}`);
      }

      const data = await res.json();
      const replyText =
        data?.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('') || '';

      const elap = ((Date.now() - reqStart) / 1000).toFixed(1).replace('.', ',');
      setMsgs((prev) => [
        ...prev,
        {
          role: 'model',
          text:
            replyText.trim() ||
            'Risposta vuota da Gemini. Prova a riformulare la domanda o cambiare modello qui sotto.',
          elapsed: elap,
        },
      ]);
    } catch (err) {
      if (err?.name === 'AbortError') {
        setMsgs((prev) => [
          ...prev,
          { role: 'model', text: '*Generazione interrotta.*' },
        ]);
      } else {
        setMsgs((prev) => [
          ...prev,
          {
            role: 'model',
            text: `**Errore chiamata Gemini:** ${err instanceof Error ? err.message : 'Impossibile contattare l’API.'}`,
          },
        ]);
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  return (
    <>
      <div
        className={`ec-gemini-backdrop ${open ? 'is-open' : ''}`}
        onClick={onClose}
      />
      <aside
        className={`ec-gemini-drawer ${open ? 'is-open' : ''}`}
        aria-label="Gemini Energy Coach"
        aria-hidden={!open}
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--md-surface-container)',
                border: '1px solid var(--md-outline-variant)',
              }}
            >
              <GeminiSparkleIcon size={19} />
            </div>
            <div>
              <div className="font-display text-[15px] font-semibold leading-tight">
                Gemini Energy Coach
              </div>
              <div
                className="mt-0.5 text-[11.5px]"
                style={{ color: 'var(--md-on-surface-variant)' }}
              >
                {keyChecked && !geminiKey ? 'Chiave API non impostata' : modelShort}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {msgs.length > 0 && (
              <button
                type="button"
                onClick={() => setMsgs([])}
                className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition-colors hover:brightness-95"
                style={{
                  backgroundColor: 'var(--md-surface-container)',
                  color: 'var(--md-on-surface-variant)',
                }}
                title="Nuova conversazione"
              >
                Pulisci
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Chiudi (Esc)"
              aria-label="Chiudi Gemini"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-sm transition-colors hover:brightness-95"
              style={{
                backgroundColor: 'var(--md-surface-container)',
                color: 'var(--md-on-surface-variant)',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {msgs.length === 0 && (
            <div className="mt-auto flex flex-col gap-2.5 pb-1 pt-6">
              <div
                className="font-display inline-block self-start px-2 text-[22px] font-medium leading-tight tracking-[-0.015em]"
                style={{
                  background: 'linear-gradient(90deg, #4285F4 0%, #9B72CB 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Chiedi sui tuoi consumi
              </div>

              <div className="flex flex-col gap-0.5">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy}
                    onClick={() => sendMessage(s)}
                    className="ec-gemini-suggest"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      <polyline points="15 10 20 15 15 20" />
                      <path d="M4 4v7a4 4 0 0 0 4 4h12" />
                    </svg>
                    <span>{s}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {msgs.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={idx}
                className={`flex flex-col ${isUser ? 'max-w-[86%] self-end' : 'self-stretch'}`}
              >
                <div
                  className="text-[13px] leading-relaxed"
                  style={{
                    padding: isUser ? '9px 14px' : '12px 14px',
                    borderRadius: isUser
                      ? '18px 18px 4px 18px'
                      : '18px 18px 18px 4px',
                    backgroundColor: isUser
                      ? 'var(--md-secondary-container)'
                      : 'var(--md-surface-container)',
                    color: isUser
                      ? 'var(--md-on-secondary-container)'
                      : 'var(--md-on-surface-variant)',
                    border: '1px solid color-mix(in srgb, var(--md-outline-variant) 45%, transparent)',
                  }}
                >
                  {isUser ? (
                    m.text
                  ) : (
                    <>
                      <div
                        className="font-display mb-1 text-[11.5px] font-semibold"
                        style={{ color: 'var(--md-primary)' }}
                      >
                        ✦ Gemini
                      </div>
                      {renderSimpleMarkdown(m.text)}
                    </>
                  )}
                </div>
                {!isUser && m.elapsed && (
                  <div
                    className="mt-1 pl-1.5 text-[10.5px]"
                    style={{ color: 'var(--md-on-surface-variant)', opacity: 0.75 }}
                  >
                    Elaborato in {m.elapsed} secondi
                  </div>
                )}
              </div>
            );
          })}

          {busy && (
            <div
              className="inline-flex items-center gap-2 self-start rounded-[18px_18px_18px_4px] px-3.5 py-2.5 text-[13px]"
              style={{
                backgroundColor: 'var(--md-surface-container)',
                color: 'var(--md-on-surface-variant)',
              }}
            >
              <span>Gemini sta pensando</span>
              <span className="ec-gemini-typing inline-flex gap-1">
                <span />
                <span />
                <span />
              </span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Bottom Composer (exact EPLAN style) */}
        <div className="shrink-0 px-3.5 pb-3.5 pt-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex flex-col gap-2 rounded-[22px] pb-2 pl-3.5 pr-2.5 pt-3"
            style={{
              backgroundColor: 'var(--md-surface-container)',
              border: '1px solid var(--md-outline-variant)',
            }}
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Chiedi a Gemini..."
              disabled={busy}
              className="max-h-36 min-h-[48px] w-full resize-none border-none bg-transparent p-0 text-[13.5px] leading-relaxed outline-none"
              style={{ color: 'var(--md-on-surface)' }}
            />

            <div className="flex items-center justify-between gap-2">
              {/* Model & Thinking picker */}
              <div ref={pickerRef} className="relative min-w-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPickerOpen((v) => !v)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors hover:brightness-95"
                  style={{ color: 'var(--md-on-surface)' }}
                  title="Cambia modello Gemini e livello Thinking"
                >
                  <GeminiSparkleIcon size={15} />
                  <span className="max-w-[140px] truncate">{modelShort}</span>
                  <span style={{ color: 'var(--md-on-surface-variant)' }}>
                    {thinkLbl}
                  </span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {pickerOpen && (
                  <div
                    className="absolute bottom-[calc(100%+8px)] left-0 z-50 flex w-64 flex-col gap-2 rounded-2xl p-2.5 shadow-xl"
                    style={{
                      backgroundColor: 'var(--md-surface-container-lowest)',
                      border: '1px solid var(--md-outline-variant)',
                    }}
                  >
                    <div>
                      <div
                        className="font-display px-1.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        Thinking level
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {THINKING_LEVELS.map((t) => {
                          const act = thinkLevel === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setThinkLevel(t.id)}
                              className="h-7 cursor-pointer rounded-full text-[11px] font-medium transition-colors"
                              style={{
                                backgroundColor: act
                                  ? 'var(--md-secondary-container)'
                                  : 'var(--md-surface-container)',
                                color: act
                                  ? 'var(--md-on-secondary-container)'
                                  : 'var(--md-on-surface-variant)',
                              }}
                            >
                              {t.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="h-px w-full"
                      style={{ backgroundColor: 'var(--md-outline-variant)', opacity: 0.5 }}
                    />

                    <div>
                      <div
                        className="font-display px-1.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        Modello
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {MODELS.map((m) => {
                          const act = m.id === modelId;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setModelId(m.id);
                                setPickerOpen(false);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors"
                              style={{
                                backgroundColor: act
                                  ? 'var(--md-secondary-container)'
                                  : 'transparent',
                                color: act
                                  ? 'var(--md-on-secondary-container)'
                                  : 'var(--md-on-surface)',
                                fontWeight: act ? 600 : 400,
                              }}
                            >
                              <span>{m.label}</span>
                              {act && <span>✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Send / Stop Circular Button */}
              {busy ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  aria-label="Interrompi generazione"
                  title="Interrompi"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--md-error-container)',
                    color: 'var(--md-on-error-container)',
                  }}
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
                    <rect x="1.5" y="1.5" width="9" height="9" rx="2" />
                  </svg>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Invia messaggio"
                  title="Invia (Invio)"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all disabled:cursor-default disabled:opacity-45"
                  style={{
                    backgroundColor: input.trim()
                      ? 'var(--md-primary-container)'
                      : 'var(--md-surface-container-high)',
                    color: input.trim()
                      ? 'var(--md-on-primary-container)'
                      : 'var(--md-on-surface-variant)',
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="12" y1="19" x2="12" y2="5" />
                    <polyline points="5 12 12 5 19 12" />
                  </svg>
                </button>
              )}
            </div>
          </form>
        </div>
      </aside>
    </>
  );
}

