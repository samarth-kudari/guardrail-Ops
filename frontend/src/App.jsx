import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Shield } from 'lucide-react';
import StatusBanner from './components/StatusBanner.jsx';
import StageTracker from './components/StageTracker.jsx';
import EvidenceCard from './components/EvidenceCard.jsx';
import TrustedContactCard from './components/TrustedContactCard.jsx';
import { analyzeTranscript, checkBackendHealth } from './services/api.js';
import { useSpeechListener } from './hooks/useSpeechListener.js';

const STORAGE_KEY = 'holdon_trusted_contact';

const INITIAL_ANALYSIS = {
  verdict: 'safe',
  pressure_score: 0,
  headline: '',
  explanation: '',
  quoted_phrases: [],
  stages: {
    authority: false,
    fear: false,
    isolation: false,
    documents: false,
    payment: false,
  },
  detection_source: 'rules_only',
};

function playDangerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = 0.14;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + idx * 0.18;
      osc.start(start);
      osc.stop(start + 0.15);
    });
  } catch {
    // Ignore audio autoplay blocks gracefully
  }
}

export default function App() {
  const {
    isListening,
    transcript: speechTranscript,
    speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechListener();

  const [manualText, setManualText] = useState('');
  const [analysis, setAnalysis] = useState(INITIAL_ANALYSIS);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [backendStatus, setBackendStatus] = useState({ state: 'checking', aiConfigured: false });

  const prevVerdictRef = useRef('safe');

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

  const activeTranscript = (speechTranscript || manualText).trim();

  // Debounced real-time analysis as speech or text arrives
  useEffect(() => {
    if (!activeTranscript) {
      setAnalysis(INITIAL_ANALYSIS);
      prevVerdictRef.current = 'safe';
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsAnalyzing(true);
      try {
        const result = await analyzeTranscript(activeTranscript, controller.signal);
        setAnalysis(result);
        if (result.verdict === 'danger' && prevVerdictRef.current !== 'danger') {
          setAlertDismissed(false);
          playDangerChime();
        }
        prevVerdictRef.current = result.verdict;
      } catch (err) {
        if (err.name !== 'AbortError') {
          setBackendStatus((prev) => ({ ...prev, state: 'offline' }));
        }
      } finally {
        setIsAnalyzing(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTranscript]);

  function handleSaveContact(nextContact) {
    setTrustedContact(nextContact);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextContact));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  function handleResetAll() {
    resetTranscript();
    setManualText('');
    setAnalysis(INITIAL_ANALYSIS);
    setAlertDismissed(false);
    prevVerdictRef.current = 'safe';
  }

  function handleToggleListening() {
    if (isListening) {
      stopListening();
    } else {
      setAlertDismissed(false);
      startListening();
    }
  }

  const displayedVerdict =
    analysis.verdict === 'danger' && alertDismissed ? 'caution' : analysis.verdict;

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
                : 'Rules Ready'
              : 'Offline'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 space-y-5">
        {/* Primary 1-Tap Panic-Proof Control */}
        <section className="rounded-3xl bg-white p-6 shadow-sm border-2 border-slate-200 text-center space-y-4">
          <button
            type="button"
            onClick={handleToggleListening}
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

          {speechError && (
            <p className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900">
              {speechError}
            </p>
          )}
        </section>

        {/* Unmistakable Status Banner / Full-Screen Red Alert */}
        <StatusBanner
          level={displayedVerdict}
          isListening={isListening}
          headline={analysis.headline}
          explanation={analysis.explanation}
          quotedPhrases={analysis.quoted_phrases}
          trustedContact={trustedContact}
          onDismissAlert={() => {
            stopListening();
            setAlertDismissed(true);
          }}
        />

        {/* 5-Stage Tracker & Pressure Meter */}
        <StageTracker stages={analysis.stages} pressureScore={analysis.pressure_score} />

        {/* Live Transcript + Exact Quoted Phrases + Manual Fallback */}
        <EvidenceCard
          transcript={speechTranscript}
          manualText={manualText}
          onManualTextChange={(text) => {
            setAlertDismissed(false);
            setManualText(text);
          }}
          quotedPhrases={analysis.quoted_phrases}
          detectionSource={analysis.detection_source}
          isAnalyzing={isAnalyzing}
          onReset={handleResetAll}
        />

        {/* Family Contact Setup */}
        <TrustedContactCard contact={trustedContact} onSave={handleSaveContact} />
      </main>
    </div>
  );
}
