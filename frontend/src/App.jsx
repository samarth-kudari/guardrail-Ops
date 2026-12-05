import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Shield, Languages } from 'lucide-react';
import StatusBanner from './components/StatusBanner.jsx';
import StageTracker from './components/StageTracker.jsx';
import EvidenceCard from './components/EvidenceCard.jsx';
import TrustedContactCard from './components/TrustedContactCard.jsx';
import DemoBar from './components/DemoBar.jsx';
import { analyzeTranscript, checkBackendHealth } from './services/api.js';
import { runOfflineBrowserGuard } from './services/localSafetyFallback.js';
import { GENUINE_BANK_CALL, SCENARIOS } from './data/demoScenarios.js';
import { UI_COPY } from './data/translations.js';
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

function playDangerAlert(voiceEnabled, lang) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([300, 120, 300, 120, 450]);
    }
  } catch {
    // Ignore unsupported vibration
  }

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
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
    }
  } catch {
    // Ignore audio autoplay restrictions cleanly
  }

  if (voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const copy = UI_COPY[lang] || UI_COPY.en;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(copy.voiceAlertText);
      utterance.rate = 0.95;
      utterance.lang = copy.speechLang;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors cleanly
    }
  }
}

export default function App() {
  const [lang, setLang] = useState('en');
  const copy = UI_COPY[lang] || UI_COPY.en;

  const {
    isListening,
    transcript: speechTranscript,
    speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechListener(copy.speechLang);

  const [manualText, setManualText] = useState('');
  const [analysis, setAnalysis] = useState(INITIAL_ANALYSIS);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeScenario, setActiveScenario] = useState(SCENARIOS.digitalArrest);
  const [simStep, setSimStep] = useState(0);
  const [backendStatus, setBackendStatus] = useState({ state: 'checking', aiConfigured: false });

  const prevVerdictRef = useRef('safe');
  const simTimerRef = useRef(null);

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
        setBackendStatus((prev) => ({ ...prev, state: 'online' }));
        if (result.verdict === 'danger' && prevVerdictRef.current !== 'danger') {
          setAlertDismissed(false);
          playDangerAlert(voiceEnabled, lang);
        }
        prevVerdictRef.current = result.verdict;
      } catch (err) {
        if (err.name !== 'AbortError') {
          setBackendStatus((prev) => ({ ...prev, state: 'offline' }));
          const offlineResult = runOfflineBrowserGuard(activeTranscript);
          setAnalysis(offlineResult);
          if (offlineResult.verdict === 'danger' && prevVerdictRef.current !== 'danger') {
            setAlertDismissed(false);
            playDangerAlert(voiceEnabled, lang);
          }
          prevVerdictRef.current = offlineResult.verdict;
        }
      } finally {
        setIsAnalyzing(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTranscript, voiceEnabled, lang]);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopSimulation() {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setIsSimulating(false);
  }

  function handleSaveContact(nextContact) {
    setTrustedContact(nextContact);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextContact));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  function handleResetAll() {
    stopSimulation();
    resetTranscript();
    setManualText('');
    setSimStep(0);
    setAnalysis(INITIAL_ANALYSIS);
    setAlertDismissed(false);
    prevVerdictRef.current = 'safe';
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  function handleToggleListening() {
    if (isListening) {
      stopListening();
    } else {
      stopSimulation();
      setManualText('');
      setAlertDismissed(false);
      startListening();
    }
  }

  function handleStartScenario(scenario) {
    stopListening();
    handleResetAll();
    setActiveScenario(scenario);
    setIsSimulating(true);

    let step = 1;
    setSimStep(1);
    setManualText(scenario.steps[0]);

    simTimerRef.current = setInterval(() => {
      step += 1;
      if (step > scenario.steps.length) {
        stopSimulation();
        return;
      }
      setSimStep(step);
      setManualText(scenario.steps.slice(0, step).join(' '));
    }, 2000);
  }

  function handleTestGenuineCall() {
    stopListening();
    stopSimulation();
    resetTranscript();
    setAlertDismissed(false);
    setSimStep(0);
    prevVerdictRef.current = 'safe';
    setManualText(GENUINE_BANK_CALL);
  }

  const displayedVerdict =
    analysis.verdict === 'danger' && alertDismissed ? 'caution' : analysis.verdict;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-8">
      <header className="bg-slate-900 text-white px-4 sm:px-5 py-4 shadow-sm">
        <div className="mx-auto max-w-2xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shrink-0">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight leading-none">Hold On</h1>
              <p className="text-xs font-semibold text-slate-300 mt-1">
                {copy.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
              aria-label="Switch language between English and Hindi"
              className="inline-flex items-center gap-1 rounded-full bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-extrabold text-white border border-slate-700"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              {lang === 'en' ? 'हिंदी' : 'ENG'}
            </button>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              aria-label={voiceEnabled ? 'Mute voice warning' : 'Enable voice warning'}
              title={voiceEnabled ? 'Voice warning ON' : 'Voice warning OFF'}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 border border-slate-700"
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{voiceEnabled ? 'Voice On' : 'Muted'}</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-extrabold ${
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
              <span className="hidden sm:inline">
                {backendStatus.state === 'online'
                  ? backendStatus.aiConfigured
                    ? 'AI + Rules Ready'
                    : 'Rules Ready'
                  : 'Offline Guard'}
              </span>
              <span className="sm:hidden">
                {backendStatus.state === 'online' ? 'Ready' : 'Offline'}
              </span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-5 space-y-5">
        {/* Primary 1-Tap Panic-Proof Control */}
        <section className="rounded-3xl bg-white p-5 sm:p-6 shadow-sm border-2 border-slate-200 text-center space-y-3">
          <button
            type="button"
            onClick={handleToggleListening}
            className={`w-full min-h-[72px] rounded-2xl py-5 px-6 text-xl sm:text-3xl font-black shadow-md transition flex items-center justify-center gap-3 sm:gap-4 ${
              isListening
                ? 'bg-slate-900 hover:bg-slate-800 text-white ring-4 ring-emerald-400/60'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" aria-hidden="true" />
                {copy.stopBtn}
              </>
            ) : (
              <>
                <Mic className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" aria-hidden="true" />
                {copy.startBtn}
              </>
            )}
          </button>

          <p className="inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold text-slate-700">
            <Volume2 className="h-5 w-5 text-slate-600 shrink-0" aria-hidden="true" />
            {copy.speakerHint}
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
          lang={lang}
          isListening={isListening}
          headline={analysis.headline}
          explanation={analysis.explanation}
          quotedPhrases={analysis.quoted_phrases}
          trustedContact={trustedContact}
          onDismissAlert={() => {
            stopListening();
            stopSimulation();
            setAlertDismissed(true);
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              window.speechSynthesis.cancel();
            }
          }}
        />

        {/* 5-Stage Tracker & Pressure Meter */}
        <StageTracker stages={analysis.stages} pressureScore={analysis.pressure_score} />

        {/* Live Transcript + Exact Quoted Phrases + Manual Fallback */}
        <EvidenceCard
          transcript={speechTranscript}
          manualText={manualText}
          onManualTextChange={(text) => {
            stopSimulation();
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

        {/* Cleanly Separated Live Demo Controls */}
        <DemoBar
          isSimulating={isSimulating}
          activeScenarioId={activeScenario.id}
          simStep={simStep}
          totalSteps={activeScenario.steps.length}
          onStartScenario={handleStartScenario}
          onStopDemo={stopSimulation}
          onTestGenuineCall={handleTestGenuineCall}
        />
      </main>
    </div>
  );
}
