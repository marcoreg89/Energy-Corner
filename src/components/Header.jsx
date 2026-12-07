import { useState } from 'react';
import {
  LogOut,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import GeminiSparkleIcon from './GeminiSparkleIcon.jsx';

const THEME_SWATCHES = [
  { id: 'navy', label: 'Executive Navy', a: '#1e3a5f', b: '#156243' },
  { id: 'gold', label: 'Obsidian & Gold', a: '#9a6b16', b: '#334155' },
  { id: 'emerald', label: 'Institutional Emerald', a: '#0f5c41', b: '#334155' },
  { id: 'mono', label: 'Graphite Mono', a: '#111827', b: '#2563eb' },
  { id: 'burgundy', label: 'Steel & Burgundy', a: '#7f1d3a', b: '#2f4b66' },
];

function getInitials(user) {
  const source = user?.displayName || user?.email || 'U';
  const parts = source.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Header({
  user,
  authorized,
  darkMode,
  onToggleDark,
  colorTheme,
  onChangeTheme,
  geminiOpen,
  onToggleGemini,
  onOpenAddBill,
  onSignOut,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const photoUrl =
    !imgError &&
    (user?.photoURL || user?.providerData?.[0]?.photoURL || '');

  const closeMenus = () => {
    setProfileOpen(false);
  };

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur-md transition-colors"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--md-surface) 88%, transparent)',
        borderBottom: '1px solid color-mix(in srgb, var(--md-outline-variant) 55%, transparent)',
      }}
    >
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <img
            src="./favicon.png"
            alt="Energy Corner"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              Energy Corner
            </h1>
            <p
              className="text-xs"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              Analisi bollette luce &amp; gas
            </p>
          </div>
        </div>

        {/* Right Actions Cluster */}
        <div className="flex flex-wrap items-center gap-2">
          {authorized && (
            <button
              type="button"
              onClick={onOpenAddBill}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all hover:brightness-95 active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--md-primary-container)',
                color: 'var(--md-on-primary-container)',
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Aggiungi bolletta</span>
            </button>
          )}

          {/* Direct Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onToggleDark();
            }}
            className="ec-icon-btn"
            aria-label={darkMode ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
            title={darkMode ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
          >
            {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          {/* Gemini Sparkle Button */}
          {authorized && (
            <button
              type="button"
              onClick={() => {
                closeMenus();
                onToggleGemini();
              }}
              className={`ec-icon-btn ${geminiOpen ? 'is-active' : ''}`}
              aria-label="Apri Gemini Energy Coach"
              title="Chiedi a Gemini sui tuoi consumi"
            >
              <GeminiSparkleIcon size={21} />
            </button>
          )}

          {/* User Profile Avatar + Popover with Logout */}
          {authorized && user && (
            <div className="relative ml-0.5">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full transition-transform hover:scale-105 active:scale-95"
                style={{
                  border: profileOpen
                    ? '2px solid var(--md-primary)'
                    : '2px solid var(--md-outline-variant)',
                  backgroundColor: 'var(--md-primary-container)',
                  color: 'var(--md-on-primary-container)',
                }}
                aria-label="Profilo utente"
                title={user.displayName || user.email}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={user.displayName || user.email}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-display text-xs font-bold">
                    {getInitials(user)}
                  </span>
                )}
              </button>

              {profileOpen && (
                <div className="fixed inset-0 z-40" onClick={closeMenus} />
              )}

              <div
                className={`absolute right-0 z-50 mt-2 w-72 origin-top-right rounded-3xl p-4 shadow-xl transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
                  profileOpen
                    ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                    : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
                }`}
                style={{
                  backgroundColor: 'var(--md-surface-container-lowest)',
                  border: '1px solid var(--md-outline-variant)',
                }}
                aria-hidden={!profileOpen}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full"
                    style={{
                      backgroundColor: 'var(--md-primary-container)',
                      color: 'var(--md-on-primary-container)',
                    }}
                  >
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={user.displayName || user.email}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-sm font-bold">
                        {getInitials(user)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-semibold">
                      {user.displayName || 'Account Google'}
                    </p>
                    <p
                      className="truncate text-xs"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      {user.email}
                    </p>
                  </div>
                </div>

                <div
                  className="my-3.5 h-px w-full"
                  style={{ backgroundColor: 'var(--md-outline-variant)', opacity: 0.55 }}
                />

                {/* Compact 5 Pastel Theme Swatches */}
                <div className="mb-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className="font-display text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      Tema colori
                    </span>
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--md-primary)' }}
                    >
                      {THEME_SWATCHES.find((t) => t.id === colorTheme)?.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {THEME_SWATCHES.map((opt) => {
                      const active = opt.id === colorTheme;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          tabIndex={profileOpen ? 0 : -1}
                          onClick={() => onChangeTheme(opt.id)}
                          title={opt.label}
                          aria-label={opt.label}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95"
                          style={{
                            border: active
                              ? '2px solid var(--md-primary)'
                              : '1.5px solid var(--md-outline-variant)',
                            backgroundColor: active
                              ? 'var(--md-surface-container)'
                              : 'transparent',
                          }}
                        >
                          <span
                            className="h-5 w-5 rounded-full"
                            style={{
                              background: `linear-gradient(135deg, ${opt.a} 50%, ${opt.b} 50%)`,
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="my-3.5 h-px w-full"
                  style={{ backgroundColor: 'var(--md-outline-variant)', opacity: 0.55 }}
                />

                <button
                  type="button"
                  tabIndex={profileOpen ? 0 : -1}
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-all hover:brightness-95"
                  style={{
                    backgroundColor: 'var(--md-error-container)',
                    color: 'var(--md-on-error-container)',
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Esci dall&apos;account</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
