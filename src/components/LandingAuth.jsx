import { useEffect, useRef } from 'react';
import {
  AlertCircle,
  FileText,
  Flame,
  TrendingDown,
  Zap,
} from 'lucide-react';
import FirebaseBadge from './FirebaseBadge.jsx';

function GoogleGIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.18 7.18 0 0 1-10.69-3.77H1.37v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.37 14.33a7.21 7.21 0 0 1 0-4.66v-3.1H1.37a12 12 0 0 0 0 10.86l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.37 6.57l4 3.1A7.16 7.16 0 0 1 12 4.75z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    icon: FileText,
    title: 'Estrazione PDF con AI',
    desc: 'Carica il PDF della bolletta: Gemini estrae importi, consumi e fasce in pochi secondi.',
    color: '#4285F4',
    bg: 'rgba(66, 133, 244, 0.14)',
  },
  {
    icon: TrendingDown,
    title: 'Costi reali e tariffe',
    desc: 'Confronta spesa, costo finito (€/kWh e €/Smc), materia prima e cambi fornitore.',
    color: '#6C82F0',
    bg: 'rgba(108, 130, 240, 0.14)',
  },
  {
    icon: Zap,
    title: 'Fasce F1 · F2 · F3',
    desc: 'Analizza stagionalità anno su anno e distribuzione dei consumi elettrici.',
    color: '#9B72CB',
    bg: 'rgba(155, 114, 203, 0.14)',
  },
  {
    icon: Flame,
    title: 'Gemini Energy Coach',
    desc: 'Fai domande dirette sui tuoi consumi per individuare criticità e ricevere consigli.',
    color: '#D96570',
    bg: 'rgba(217, 101, 112, 0.14)',
  },
];

// Palette Energia & Natura per lo sfondo "Lucciole & Polline"
const SPORE_COLORS_DARK = [
  [82, 196, 138],  // Verde foglia
  [245, 185, 82],  // Ambra solare (luce)
  [88, 196, 214],  // Ottanio (gas/acqua)
];

const SPORE_COLORS_LIGHT = [
  [28, 138, 86],   // Verde foglia
  [212, 136, 26],  // Ambra solare (luce)
  [18, 128, 148],  // Ottanio (gas/acqua)
];

export default function LandingAuth({
  firebaseReady,
  authLoading,
  authError,
  onSignInGoogle,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  // Sfondo ambientale "Lucciole & Polline": particelle bio-luminescenti lente (zero reazione al mouse)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const spores = Array.from({ length: 30 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.6 + Math.random() * 2.8,
      vy: 0.000018 + Math.random() * 0.000028,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.0006 + Math.random() * 0.0008,
      colIdx: Math.floor(Math.random() * 3),
    }));

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = null;
    let lastTime = performance.now();

    const draw = (now) => {
      const dt = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.classList.contains('dark');
      const pal = isDark ? SPORE_COLORS_DARK : SPORE_COLORS_LIGHT;

      for (let i = 0; i < spores.length; i += 1) {
        const s = spores[i];
        if (!prefersReduced) {
          s.y -= s.vy * dt;
          if (s.y < -0.05) {
            s.y = 1.05;
            s.x = Math.random();
          }
        }

        const px =
          (s.x + (prefersReduced ? 0 : Math.sin(now * 0.00035 + s.phase) * 0.025)) * width;
        const py = s.y * height;
        const glow = prefersReduced
          ? 0.75
          : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * s.twinkle + s.phase));
        const col = pal[s.colIdx];
        const aHalo = (isDark ? 0.14 : 0.12) * glow;
        const aCore = (isDark ? 0.42 : 0.34) * glow;

        const g = ctx.createRadialGradient(px, py, 0, px, py, s.r * 5.5);
        g.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${aHalo.toFixed(4)})`);
        g.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, s.r * 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${aCore.toFixed(4)})`;
        ctx.beginPath();
        ctx.arc(px, py, s.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-screen w-full flex-col overflow-hidden"
    >
      {/* Ambient Bioluminescent Spores ("Lucciole & Polline") Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />

      {/* Main 2-Column Editorial Split Layout (scaled to EPLAN-Dashboard proportions: 1320px) */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-center px-5 py-12 sm:px-8 lg:pt-14 lg:pb-16">
        <div className="grid w-full grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.38fr)_minmax(390px,0.92fr)] lg:items-stretch lg:gap-[44px]">
        {/* Left Column: Product Overview & 4 Feature Cards */}
        <section className="flex min-w-0 flex-col justify-between gap-[30px]">
          <div className="flex flex-col gap-3.5">
            <h2 className="font-display text-[clamp(34px,4.1vw,52px)] font-semibold leading-[1.08] tracking-[-0.02em]">
              Tutte le tue bollette, sotto controllo in un colpo d&apos;occhio.
            </h2>

            <p
              className="font-display max-w-[610px] text-[15.5px] font-normal leading-[1.55] sm:text-[16.5px]"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Una dashboard personale per tenere traccia di spese, tariffe,
              fasce orarie ed i PDF originali, tutto sincronizzato nel cloud.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, desc, color, bg }) => (
              <div
                key={title}
                className="ec-landing-card flex flex-col gap-2.5 rounded-[24px] px-[22px] py-5 backdrop-blur-md"
              >
                <div className="flex items-center gap-[11px]">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                    style={{
                      backgroundColor: bg,
                      color,
                    }}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <h3 className="font-display text-[15.5px] font-semibold leading-[1.25]">
                    {title}
                  </h3>
                </div>
                <p
                  className="font-display text-[13.5px] font-normal leading-[1.52]"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Clean Google Login Card (aligned top & bottom with left column) */}
        <section className="flex min-w-0 flex-col">
          <div className="ec-landing-card-main flex h-full w-full flex-col items-center justify-between gap-6 rounded-[30px] px-7 pt-8 pb-6 text-center backdrop-blur-md sm:px-[38px] sm:pt-9 sm:pb-6">
            <div className="my-auto flex w-full flex-col items-center py-4 text-center">
              <img
                src="./favicon.png"
                alt="Energy Corner"
                className="mb-5 h-[92px] w-[92px] object-contain"
              />

              <h1 className="font-display text-[34px] font-bold leading-[1.12] tracking-[-0.02em]">
                Energy Corner
              </h1>
              <p
                className="font-display mt-3 max-w-[330px] text-[15.5px] font-normal leading-[1.55]"
                style={{ color: 'var(--md-on-surface-variant)' }}
              >
                Accedi con il tuo account Google per accedere alla dashboard.
              </p>

              {authError && (
                <div
                  className="mt-5 flex w-full items-start gap-2.5 rounded-2xl px-4 py-3 text-left text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--md-error-container)',
                    color: 'var(--md-on-error-container)',
                  }}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}
            </div>

            <div className="flex w-full flex-col gap-7">
              <button
                type="button"
                disabled={authLoading || !firebaseReady}
                onClick={onSignInGoogle}
                className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full px-[22px] text-[15.5px] font-medium shadow-sm transition-all hover:opacity-92 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--md-on-surface)',
                  color: 'var(--md-surface)',
                }}
              >
                <GoogleGIcon />
                <span>
                  {authLoading
                    ? 'Verifica accesso in corso...'
                    : 'Accedi con Google'}
                </span>
              </button>

              <div
                className="flex justify-center pt-6"
                style={{
                  borderTop: '1px solid color-mix(in srgb, var(--md-outline-variant) 55%, transparent)',
                }}
              >
                <FirebaseBadge prefix="Powered by" size="md" />
              </div>
            </div>
          </div>
        </section>
        </div>
      </main>
    </div>
  );
}
