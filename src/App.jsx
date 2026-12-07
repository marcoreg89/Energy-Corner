import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import Header from './components/Header.jsx';
import LandingAuth from './components/LandingAuth.jsx';
import AddBillModal from './components/AddBillModal.jsx';
import GeminiDrawer from './components/GeminiDrawer.jsx';
import FirebaseBadge from './components/FirebaseBadge.jsx';
import FilterBar from './components/FilterBar.jsx';
import KpiCards from './components/KpiCards.jsx';
import UnitCostChart from './components/UnitCostChart.jsx';
import SeasonalityChart from './components/SeasonalityChart.jsx';
import TimeBandsChart from './components/TimeBandsChart.jsx';
import BillsTable from './components/BillsTable.jsx';
import { computeKpis, filterBills } from './utils/energyAnalytics.js';
import { buildSupplierColorMap } from './utils/supplierColors.js';
import {
  firebaseInitError,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  subscribeBills,
} from './services/firebase.js';

const STORAGE_THEME_KEY = 'energy_corner_theme_v3';

export default function App() {
  const [user, setUser] = useState(null);
  const [cloudAuthorized, setCloudAuthorized] = useState(false);
  const [authChecking, setAuthChecking] = useState(isFirebaseConfigured);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [bills, setBills] = useState([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [geminiOpen, setGeminiOpen] = useState(false);

  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );

  const [darkMode, setDarkMode] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = (e) => {
      setSystemDark(e.matches);
      setDarkMode(e.matches);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const [colorTheme, setColorTheme] = useState(
    () => localStorage.getItem(STORAGE_THEME_KEY) || 'navy',
  );

  const [errorMessage, setErrorMessage] = useState(null);

  // Dashboard filters
  const [utenza, setUtenza] = useState('all');
  const [timeRange, setTimeRange] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [supplier, setSupplier] = useState('all');

  const isVerifyingAccess = Boolean(user && !cloudAuthorized);
  const authorized = Boolean(user && cloudAuthorized);

  useEffect(() => {
    const root = document.documentElement;
    const effectiveDark = authorized ? darkMode : systemDark;
    root.classList.toggle('dark', effectiveDark);
    root.setAttribute('data-theme', colorTheme);
    localStorage.setItem(STORAGE_THEME_KEY, colorTheme);
  }, [authorized, darkMode, systemDark, colorTheme]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthChecking(false);
      return undefined;
    }
    return subscribeAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthChecking(false);
    });
  }, []);

  useEffect(() => {
    if (!user) {
      setBills([]);
      setCloudAuthorized(false);
      return undefined;
    }

    setCloudAuthorized(false);
    setAuthError(null);

    return subscribeBills(
      (list) => {
        setBills(list);
        setCloudAuthorized(true);
      },
      async (err) => {
        setCloudAuthorized(false);
        if (err?.code === 'permission-denied') {
          const email = user.email || 'questo account';
          await signOutUser();
          setUser(null);
          setAuthError(
            `L'account ${email} non è autorizzato ad accedere a Energy Corner. Accedi con una delle email abilitate.`,
          );
        } else {
          setErrorMessage(
            err?.message || 'Errore nella sincronizzazione con Firestore.',
          );
        }
      },
    );
  }, [user]);

  const suppliers = useMemo(() => {
    const set = new Set(bills.map((b) => b.fornitore));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bills]);

  const supplierColorMap = useMemo(
    () => buildSupplierColorMap(suppliers),
    [suppliers],
  );

  const filteredBills = useMemo(
    () =>
      filterBills(bills, {
        utenza,
        timeRange,
        customStart,
        customEnd,
        supplier,
      }),
    [bills, utenza, timeRange, customStart, customEnd, supplier],
  );

  const kpis = useMemo(() => computeKpis(filteredBills), [filteredBills]);

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Impossibile completare l’accesso con Google.',
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
    setCloudAuthorized(false);
    setBills([]);
    setSupplier('all');
    setUtenza('all');
    setTimeRange('all');
    setAddModalOpen(false);
    setGeminiOpen(false);
  };

  return (
    <div className="min-h-screen">
      {authorized && (
        <Header
          user={user}
          authorized={authorized}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          colorTheme={colorTheme}
          onChangeTheme={setColorTheme}
          geminiOpen={geminiOpen}
          onToggleGemini={() => setGeminiOpen((v) => !v)}
          onOpenAddBill={() => setAddModalOpen(true)}
          onSignOut={handleSignOut}
        />
      )}

      {authChecking ? (
        <main className="flex min-h-screen items-center justify-center p-6">
          <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--md-on-surface-variant)' }}>
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--md-primary)' }} />
            <span>Verifica sessione in corso...</span>
          </div>
        </main>
      ) : !authorized ? (
        <LandingAuth
          firebaseReady={isFirebaseConfigured && !firebaseInitError}
          authLoading={authLoading || isVerifyingAccess}
          authError={authError || firebaseInitError || errorMessage}
          onSignInGoogle={handleSignInGoogle}
        />
      ) : (
        <main className="w-full space-y-6 p-6">
          {errorMessage && (
            <div
              className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
              style={{
                backgroundColor: 'var(--md-error-container)',
                color: 'var(--md-on-error-container)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="cursor-pointer rounded-full p-1 hover:opacity-80"
                aria-label="Chiudi avviso"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <FilterBar
            utenza={utenza}
            onChangeUtenza={setUtenza}
            timeRange={timeRange}
            onChangeTimeRange={setTimeRange}
            customStart={customStart}
            customEnd={customEnd}
            onChangeCustomStart={setCustomStart}
            onChangeCustomEnd={setCustomEnd}
            supplier={supplier}
            onChangeSupplier={setSupplier}
            suppliers={suppliers}
          />

          <KpiCards kpis={kpis} utenza={utenza} />

          <UnitCostChart
            bills={filteredBills}
            globalUtenza={utenza}
            supplierColorMap={supplierColorMap}
          />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SeasonalityChart bills={filteredBills} globalUtenza={utenza} />
            {utenza !== 'gas' && <TimeBandsChart bills={filteredBills} />}
          </div>

          <BillsTable
            bills={filteredBills}
            supplierColorMap={supplierColorMap}
          />

          <footer
            className="font-display flex flex-wrap items-center justify-center gap-2 pb-4 pt-2 text-xs font-medium"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            <span>Energy Corner ·</span>
            <FirebaseBadge prefix="Powered by" size="sm" />
          </footer>
        </main>
      )}

      {authorized && (
        <>
          <AddBillModal
            open={addModalOpen}
            onClose={() => setAddModalOpen(false)}
            userEmail={user?.email || ''}
          />
          <GeminiDrawer
            open={geminiOpen}
            onClose={() => setGeminiOpen(false)}
            bills={filteredBills}
          />
        </>
      )}
    </div>
  );
}
