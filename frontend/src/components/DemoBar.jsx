import { Play, ShieldCheck, Square, Volume2, VolumeX } from 'lucide-react';
import { SCENARIOS } from '../data/demoScenarios.js';
import { UI_COPY } from '../data/translations.js';

/**
 * Cleanly separated Hackathon Demo bar (multilingual).
 * Speaks scammer lines aloud and streams through the REAL /api/analyze pipeline.
 */
export default function DemoBar({
  isSimulating = false,
  activeScenarioId = '',
  simStep = 0,
  totalSteps = 5,
  callerVoiceEnabled = true,
  lang = 'en',
  onToggleCallerVoice,
  onStartScenario,
  onStopDemo,
  onTestGenuineCall,
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;

  return (
    <section
      aria-label="Demo controls"
      className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/90 p-5 shadow-sm space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
            {copy.demoTitle}
          </h3>
          <p className="text-xs font-medium text-slate-500 mt-0.5">{copy.demoDesc}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleCallerVoice}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold border transition ${
              callerVoiceEnabled
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-100 text-slate-600 border-slate-300'
            }`}
          >
            {callerVoiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copy.callerAudio} {callerVoiceEnabled ? copy.audioOn : copy.audioOff}
          </button>

          {isSimulating && (
            <span className="rounded-full bg-red-100 border border-red-200 px-3 py-1 text-xs font-extrabold text-red-800">
              {copy.stageProgress(simStep, totalSteps)}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {Object.values(SCENARIOS).map((scenario) => {
          const runningThis = isSimulating && activeScenarioId === scenario.id;
          const label = copy.scenarioTitles?.[scenario.id] || scenario.title;
          return runningThis ? (
            <button
              key={scenario.id}
              type="button"
              onClick={onStopDemo}
              className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 px-4 py-3 text-sm font-extrabold text-white transition shadow-sm"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              {copy.stopDemoPrefix} {label}
            </button>
          ) : (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onStartScenario(scenario)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.99]"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onTestGenuineCall}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-900 transition active:scale-[0.99]"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {copy.safeBankBtn}
        </button>
      </div>
    </section>
  );
}
