import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Shield, Languages } from 'lucide-react';
import StatusBanner from './components/StatusBanner.jsx';
import StageTracker from './components/StageTracker.jsx';
import EvidenceCard from './components/EvidenceCard.jsx';
import WarrantCheckCard from './components/WarrantCheckCard.jsx';
import TrustedContactCard from './components/TrustedContactCard.jsx';
import DemoBar from './components/DemoBar.jsx';
import { analyzeTranscript, checkBackendHealth } from './services/api.js';
import { runOfflineBrowserGuard } from './services/localSafetyFallback.js';
import { GENUINE_BANK_CALL, SCENARIOS } from './data/demoScenarios.js';
import { LANGUAGE_OPTIONS, UI_COPY } from './data/translations.js';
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

function speakCallerLine(line) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 1.05;
    u.pitch = 0.85;
    u.lang = 'en-IN';
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech synthesis errors cleanly
  }
}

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

function ListeningWaveBars() {
  return (
    <span className="inline-flex items-center gap-1 h-6" aria-hidden="true">
      {[0, 150, 300, 120].map((delay, idx) => (
        <span
          key={idx}
          className="w-1 h-5 rounded-full bg-emerald-400 animate-voice-bar"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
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
  const [callerVoiceEnabled, setCallerVoiceEnabled] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeScenario, setActiveScenario] = useState(SCENARIOS.digitalArrest);
  const [simStep, setSimStep] = useState(0);
  const [backendStatus, setBackendStatus] = useState({ state: 'checking', aiConfigured: false });

  const prevVerdictRef = useRef('safe');
  const simTimerRef = useRef(null);
  const voiceEnabledRef = useRef(voiceEnabled);
  const langRef = useRef(lang);
  voiceEnabledRef.current = voiceEnabled;
  langRef.current = lang;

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
          playDangerAlert(voiceEnabledRef.current, langRef.current);
        }
        prevVerdictRef.current = result.verdict;
      } catch (err) {
        if (err.name !== 'AbortError') {
          setBackendStatus((prev) => ({ ...prev, state: 'offline' }));
          const offlineResult = runOfflineBrowserGuard(activeTranscript);
          setAnalysis(offlineResult);
          if (offlineResult.verdict === 'danger' && prevVerdictRef.current !== 'danger') {
            setAlertDismissed(false);
            playDangerAlert(voiceEnabledRef.current, langRef.current);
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
  }, [activeTranscript]);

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
    if (callerVoiceEnabled) speakCallerLine(scenario.steps[0]);

    simTimerRef.current = setInterval(() => {
      step += 1;
      if (step > scenario.steps.length) {
        stopSimulation();
        return;
      }
      setSimStep(step);
      setManualText(scenario.steps.slice(0, step).join(' '));
      if (callerVoiceEnabled && prevVerdictRef.current !== 'danger') {
        speakCallerLine(scenario.steps[step - 1]);
      }
    }, 3200);
  }

  function handleTestGenuineCall() {
    stopListening();
    stopSimulation();
    resetTranscript();
    setAlertDismissed(false);
    setSimStep(0);
    prevVerdictRef.current = 'safe';
    setManualText(GENUINE_BANK_CALL);
    if (callerVoiceEnabled) speakCallerLine(GENUINE_BANK_CALL);
  }

  const displayedVerdict =
    analysis.verdict === 'danger' && alertDismissed ? 'caution' : analysis.verdict;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-emerald-50/40 text-slate-900 pb-10">
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur text-white px-4 sm:px-5 py-3.5 shadow-md">
        <div className="mx-auto max-w-2xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-sm shrink-0">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight leading-none">Hold On</h1>
              <p className="text-xs font-semibold text-slate-300 mt-1">{copy.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="inline-flex items-center rounded-full bg-slate-800 border border-slate-700 px-2 py-1">
              <Languages className="h-3.5 w-3.5 text-sky-400 mr-1 shrink-0" aria-hidden="true" />
              <select
                aria-label="Select language"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-transparent text-xs font-extrabold text-white focus:outline-none cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-slate-900 text-white">
                    {opt.short}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              aria-label={voiceEnabled ? 'Mute voice warning' : 'Enable voice warning'}
              title={voiceEnabled ? 'Voice warning ON' : 'Voice warning OFF'}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 border border-slate-700 transition"
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {voiceEnabled ? copy.voiceOn : copy.voiceMuted}
              </span>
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
                  backendStatus.state === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {backendStatus.state === 'online'
                  ? backendStatus.aiConfigured
                    ? copy.statusOnlineAi
                    : copy.statusOnlineRules
                  : copy.statusOffline}
              </span>
              <span className="sm:hidden">
                {backendStatus.state === 'online' ? copy.statusReadyShort : copy.statusOfflineShort}
              </span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-5 space-y-5">
        {/* Primary 1-Tap Panic-Proof Control */}
        <section className="rounded-3xl bg-white p-5 sm:p-6 shadow-md border border-slate-200/90 text-center space-y-4">
          <button
            type="button"
            onClick={handleToggleListening}
            className={`w-full min-h-[76px] rounded-2xl py-5 px-6 text-xl sm:text-3xl font-black shadow-lg transition-all flex items-center justify-center gap-3 sm:gap-4 active:scale-[0.99] ${
              isListening
                ? 'bg-slate-900 hover:bg-slate-800 text-white ring-4 ring-emerald-400/70'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white'
            }`}
          >
            {isListening ? (
              <>
                <ListeningWaveBars />
                <span>{copy.stopBtn}</span>
                <MicOff className="h-7 w-7 shrink-0 text-slate-300" aria-hidden="true" />
              </>
            ) : (
              <>
                <Mic className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" aria-hidden="true" />
                <span>{copy.startBtn}</span>
              </>
            )}
          </button>

          <p className="inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold text-slate-700">
            <Volume2 className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
            {copy.speakerHint}
          </p>

          {!isListening && !activeTranscript && (
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] sm:text-xs font-bold text-slate-600">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2 px-2">
                {copy.step1}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2 px-2">
                {copy.step2}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2 px-2">
                {copy.step3}
              </div>
            </div>
          )}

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

        {/* 5-Stage Scam Radar & Pressure Gauge */}
        <StageTracker stages={analysis.stages} pressureScore={analysis.pressure_score} lang={lang} />

        {/* Live Transcript + Inline Highlighted Quotes + 1930 Report Copy */}
        <EvidenceCard
          transcript={speechTranscript}
          manualText={manualText}
          onManualTextChange={(text) => {
            stopSimulation();
            setAlertDismissed(false);
            setManualText(text);
          }}
          quotedPhrases={analysis.quoted_phrases}
          stages={analysis.stages}
          pressureScore={analysis.pressure_score}
          detectionSource={analysis.detection_source}
          isAnalyzing={isAnalyzing}
          lang={lang}
          onReset={handleResetAll}
        />

        {/* Fake Warrant / Court Order AI Vision Scanner (#3) */}
        <WarrantCheckCard lang={lang} />

        {/* Family Contact Setup + Send to Parents (#4) */}
        <TrustedContactCard contact={trustedContact} onSave={handleSaveContact} lang={lang} />

        {/* Cleanly Separated Live Demo Controls (#1 Caller Voice) */}
        <DemoBar
          isSimulating={isSimulating}
          activeScenarioId={activeScenario.id}
          simStep={simStep}
          totalSteps={activeScenario.steps.length}
          callerVoiceEnabled={callerVoiceEnabled}
          lang={lang}
          onToggleCallerVoice={() => setCallerVoiceEnabled((v) => !v)}
          onStartScenario={handleStartScenario}
          onStopDemo={() => {
            stopSimulation();
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              window.speechSynthesis.cancel();
            }
          }}
          onTestGenuineCall={handleTestGenuineCall}
        />
      </main>
    </div>
  );
}
