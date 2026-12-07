import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  KeyRound,
  Loader2,
  SkipForward,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  checkBillExistsByHash,
  checkBillExistsLogical,
  computeFileSha256,
  fetchGeminiApiKeyFromFirestore,
  saveBillWithPdf,
  saveGeminiApiKeyToFirestore,
} from '../services/firebase.js';
import { extractBillFromPdfBrowser } from '../services/geminiClient.js';
import { formatCurrency } from '../utils/formatters.js';

export default function AddBillModal({ open, onClose, userEmail }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const [geminiKey, setGeminiKey] = useState('');
  const [keyLoaded, setKeyLoaded] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  const [items, setItems] = useState([]);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setKeyLoaded(false);
    fetchGeminiApiKeyFromFirestore()
      .then((key) => {
        if (!active) return;
        setGeminiKey(key || '');
        setKeyLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setKeyLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleSaveKey = async (e) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setSavingKey(true);
    try {
      await saveGeminiApiKeyToFirestore(keyInput.trim(), userEmail);
      setGeminiKey(keyInput.trim());
      setKeyInput('');
    } finally {
      setSavingKey(false);
    }
  };

  const updateItem = (id, patch) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const processFiles = async (fileList) => {
    const pdfs = Array.from(fileList || []).filter((f) =>
      f.name.toLowerCase().endsWith('.pdf'),
    );
    if (pdfs.length === 0) return;

    const newEntries = pdfs.map((file, idx) => ({
      id: `${Date.now()}_${idx}_${file.name}`,
      file,
      status: 'pending',
      message: 'In coda...',
      summary: null,
    }));

    setItems((prev) => [...newEntries, ...prev]);
    setProcessing(true);

    for (const entry of newEntries) {
      try {
        updateItem(entry.id, { status: 'working', message: 'Verifica duplicati (SHA-256)...' });
        const sha256 = await computeFileSha256(entry.file);

        const existsByHash = await checkBillExistsByHash(sha256);
        if (existsByHash) {
          updateItem(entry.id, {
            status: 'skipped',
            message: 'Bolletta già presente nel database (PDF identico) — bypassata.',
          });
          continue;
        }

        updateItem(entry.id, { status: 'working', message: 'Estrazione dati con Gemini...' });
        const extracted = await extractBillFromPdfBrowser(entry.file, geminiKey);

        updateItem(entry.id, { status: 'working', message: 'Controllo periodo e fornitore...' });
        const existsLogical = await checkBillExistsLogical(extracted);
        if (existsLogical) {
          updateItem(entry.id, {
            status: 'skipped',
            message: `Bolletta già presente (${extracted.fornitore}, ${extracted.periodo_inizio}..${extracted.periodo_fine}) — bypassata.`,
          });
          continue;
        }

        updateItem(entry.id, { status: 'working', message: 'Salvataggio PDF e dati su Firebase...' });
        await saveBillWithPdf(extracted, entry.file, sha256, userEmail);

        updateItem(entry.id, {
          status: 'done',
          message: 'Aggiunta con successo!',
          summary: `${extracted.utenza.toUpperCase()} · ${extracted.fornitore} · ${extracted.periodo_inizio} → ${extracted.periodo_fine} · ${formatCurrency(extracted.spesa_totale)}`,
        });
      } catch (err) {
        updateItem(entry.id, {
          status: 'error',
          message: err instanceof Error ? err.message : 'Errore imprevisto.',
        });
      }
    }

    setProcessing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Aggiungi bollette PDF"
    >
      <div
        className="w-full max-w-xl rounded-[28px] p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--md-surface-container-low)',
          border: '1px solid var(--md-outline-variant)',
          color: 'var(--md-on-surface)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">
              Aggiungi bollette
            </h2>
            <p
              className="mt-0.5 text-xs sm:text-sm"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              I duplicati vengono sempre riconosciuti e bypassati in automatico
            </p>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors hover:brightness-95 disabled:opacity-40"
            style={{ backgroundColor: 'var(--md-surface-container-high)' }}
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* One-time Gemini Key setup (shown only if settings/gemini is not yet configured) */}
        {keyLoaded && !geminiKey && (
          <form
            onSubmit={handleSaveKey}
            className="mt-4 rounded-2xl p-4"
            style={{ backgroundColor: 'var(--md-surface-container)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <KeyRound className="h-4 w-4" style={{ color: 'var(--md-primary)' }} />
              <span>Chiave Gemini API (configurazione iniziale)</span>
            </div>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Inseriscila una sola volta: verrà salvata su Firestore nell&apos;area protetta.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="AIza..."
                required
                className="flex-1 rounded-full px-4 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--md-surface-container-lowest)',
                  border: '1px solid var(--md-outline-variant)',
                  color: 'var(--md-on-surface)',
                }}
              />
              <button
                type="submit"
                disabled={savingKey}
                className="cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-all hover:brightness-95"
                style={{
                  backgroundColor: 'var(--md-primary-container)',
                  color: 'var(--md-on-primary-container)',
                }}
              >
                {savingKey ? 'Salvataggio...' : 'Salva chiave'}
              </button>
            </div>
          </form>
        )}

        {/* Spacious PDF Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (geminiKey) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (geminiKey) processFiles(e.dataTransfer.files);
          }}
          onClick={() => geminiKey && !processing && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && geminiKey && !processing) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition-all duration-200 ${
            geminiKey && !processing ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
          }`}
          style={{
            backgroundColor: isDragging
              ? 'var(--md-primary-container)'
              : 'var(--md-surface-container)',
            borderColor: isDragging ? 'var(--md-primary)' : 'var(--md-outline-variant)',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <div
            className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--md-primary-container)',
              color: 'var(--md-on-primary-container)',
            }}
          >
            <UploadCloud className="h-7 w-7" />
          </div>
          <p className="font-display text-base font-semibold">
            Trascina qui uno o più PDF delle bollette
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--md-on-surface-variant)' }}>
            oppure clicca per selezionarli dal dispositivo
          </p>
        </div>

        {/* Queue */}
        {items.length > 0 && (
          <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-start gap-3 rounded-2xl px-3.5 py-2.5 text-xs"
                style={{ backgroundColor: 'var(--md-surface-container)' }}
              >
                <div className="mt-0.5 shrink-0">
                  {it.status === 'working' && (
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--md-primary)' }} />
                  )}
                  {it.status === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  {it.status === 'skipped' && (
                    <SkipForward className="h-4 w-4" style={{ color: 'var(--md-warning)' }} />
                  )}
                  {it.status === 'error' && (
                    <AlertCircle className="h-4 w-4" style={{ color: 'var(--md-error)' }} />
                  )}
                  {it.status === 'pending' && (
                    <FileText className="h-4 w-4" style={{ color: 'var(--md-on-surface-variant)' }} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{it.file.name}</p>
                  <p style={{ color: 'var(--md-on-surface-variant)' }}>{it.message}</p>
                  {it.summary && (
                    <p className="mt-0.5 font-medium" style={{ color: 'var(--md-primary)' }}>
                      {it.summary}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="cursor-pointer rounded-full px-5 py-2 text-xs font-medium transition-all hover:brightness-95 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--md-secondary-container)',
              color: 'var(--md-on-secondary-container)',
            }}
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
