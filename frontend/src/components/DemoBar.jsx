import { Play, ShieldCheck, Square } from 'lucide-react';
import { SCENARIOS } from '../data/demoScenarios.js';

/**
 * Cleanly separated Hackathon Demo bar.
 * Feeds realistic multi-scam Indian scenarios into the REAL /api/analyze pipeline.
 */
export default function DemoBar({
  isSimulating = false,
  activeScenarioId = '',
  simStep = 0,
  totalSteps = 5,
  onStartScenario,
  onStopDemo,
  onTestGenuineCall,
}) {
  return (
    <section
      aria-label="Demo controls"
      className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
            Live Demo Scenarios (Real AI + Rules Pipeline)
          </h3>
          <p className="text-xs font-medium text-slate-600 mt-0.5">
            Test 3 real Indian scam scripts (English & Hinglish) or verify the Safe Bank Call guard.
          </p>
        </div>

        {isSimulating && (
          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-extrabold text-red-800">
            Stage {simStep} of {totalSteps}
          </span>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {Object.values(SCENARIOS).map((scenario) => {
          const runningThis = isSimulating && activeScenarioId === scenario.id;
          return runningThis ? (
            <button
              key={scenario.id}
              type="button"
              onClick={onStopDemo}
              className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 px-4 py-3 text-sm font-extrabold text-white transition"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop {scenario.title}
            </button>
          ) : (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onStartScenario(scenario)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              {scenario.title}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onTestGenuineCall}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-900 transition"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          4. Safe Bank Call (Green)
        </button>
      </div>
    </section>
  );
}
