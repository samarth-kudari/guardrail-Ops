import { useEffect, useState } from 'react';
import { Mic, MicOff, Volume2, Shield } from 'lucide-react';
import StatusBanner from './components/StatusBanner.jsx';
import TrustedContactCard from './components/TrustedContactCard.jsx';
import { checkBackendHealth } from './services/api.js';

const STORAGE_KEY = 'holdon_trusted_contact';

const SCAM_STAGES = [
  { id: 'authority', label: 'Fake Police / CBI' },
  { id: 'fear', label: 'Arrest Threat' },
  { id: 'isolation', label: 'Keep Secret' },
  { id: 'documents', label: 'Fake Warrant' },
  { id: 'payment', label: 'Send Money' },
];

export default function App() {
  const [isListening, setIsListening] = useState(false);
  const [alertLevel, setAlertLevel] = useState('safe'); // 'safe' | 'caution' | 'danger'
  const [backendStatus, setBackendStatus] = useState({ state: 'checking', aiConfigured: false });

  const [trustedContact, setTrustedContact] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : { name: '', phone: '' };
    } catch {
      return { name: '', phone: '' };
    }
  });

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then((data) => {
        if (active) {
          setBackendStatus({ state: 'online', aiConfigured: Boolean(data.ai_configured) });
        }
      })
      .catch(() => {
        if (active) {
          setBackendStatus({ state: 'offline', aiConfigured: false });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSaveContact(nextContact) {
    setTrustedContact(nextContact);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextContact));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-900 text-white px-5 py-4 shadow-sm">
        <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight leading-none">Hold On</h1>
              <p className="text-xs font-semibold text-slate-300 mt-1">
                Live Scam-Call Protector
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ${
              backendStatus.state === 'online'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendStatus.state === 'online' ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              aria-hidden="true"
            />
            {backendStatus.state === 'online'
              ? backendStatus.aiConfigured
                ? 'AI + Rules Ready'
                : 'Rules Ready (Add AI Key)'
              : 'Checking Protection...'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 space-y-5">
        {/* Primary 1-Tap Panic-Proof Control */}
        <section className="rounded-3xl bg-white p-6 shadow-sm border-2 border-slate-200 text-center space-y-4">
          <button
            type="button"
            onClick={() => setIsListening((prev) => !prev)}
            className={`w-full rounded-2xl py-6 px-6 text-2xl sm:text-3xl font-black shadow-md transition flex items-center justify-center gap-4 ${
              isListening
                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-9 w-9 shrink-0" aria-hidden="true" />
                Stop Listening
              </>
            ) : (
              <>
                <Mic className="h-9 w-9 shrink-0" aria-hidden="true" />
                Start Listening to Call
              </>
            )}
          </button>

          <p className="inline-flex items-center justify-center gap-2 text-base font-bold text-slate-700">
            <Volume2 className="h-5 w-5 text-slate-600 shrink-0" aria-hidden="true" />
            Put your phone call on speaker so Hold On can hear it.
          </p>
        </section>

        {/* Unmistakable Status Banner */}
        <StatusBanner
          level={alertLevel}
          isListening={isListening}
          trustedContact={trustedContact}
          onDismissAlert={() => setAlertLevel('safe')}
        />

        {/* Simple 5-Stage Visual Check (No Jargon) */}
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-extrabold text-slate-900 mb-3">
            What Hold On Watches For
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SCAM_STAGES.map((stage) => (
              <div
                key={stage.id}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-xs font-bold text-slate-700"
              >
                {stage.label}
              </div>
            ))}
          </div>
        </section>

        {/* Family Contact Setup */}
        <TrustedContactCard contact={trustedContact} onSave={handleSaveContact} />

        {/* Phase 1 UI Preview Control (Replaced by Real AI Demo in Phase 3) */}
        <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-600">
            Phase 1 UI Check: preview the emergency warning screen
          </p>
          <button
            type="button"
            onClick={() => setAlertLevel('danger')}
            className="rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-extrabold text-white"
          >
            Preview Red Alert
          </button>
        </section>
      </main>
    </div>
  );
}
