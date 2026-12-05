/**
 * Visualizes the 5 fixed digital-arrest scam stages and overall pressure level
 * in plain, non-technical language.
 */
const DEFAULT_STAGES = [
  { id: 'authority', label: 'Fake Police / CBI' },
  { id: 'fear', label: 'Arrest Threat' },
  { id: 'isolation', label: 'Keep Secret' },
  { id: 'documents', label: 'Fake Warrant' },
  { id: 'payment', label: 'Send Money' },
];

export default function StageTracker({ stages = {}, pressureScore = 0 }) {
  const meterColor =
    pressureScore >= 65
      ? 'bg-red-600'
      : pressureScore >= 25
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const pressureLabel =
    pressureScore >= 65
      ? 'High Danger — Scam Pattern'
      : pressureScore >= 25
      ? 'Pressure Rising'
      : 'Calm';

  return (
    <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900">
          What Hold On Watches For
        </h3>
        <span
          className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
            pressureScore >= 65
              ? 'bg-red-100 text-red-800'
              : pressureScore >= 25
              ? 'bg-amber-100 text-amber-900'
              : 'bg-emerald-100 text-emerald-900'
          }`}
        >
          {pressureLabel}
        </span>
      </div>

      {/* Simple Pressure Meter */}
      <div
        className="h-3 w-full rounded-full bg-slate-200 overflow-hidden"
        role="progressbar"
        aria-valuenow={pressureScore}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Call pressure level"
      >
        <div
          className={`h-full transition-all duration-300 ${meterColor}`}
          style={{ width: `${Math.max(4, pressureScore)}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {DEFAULT_STAGES.map((stage) => {
          const active = Boolean(stages[stage.id]);
          return (
            <div
              key={stage.id}
              className={`rounded-xl border-2 px-3 py-2.5 text-center text-xs font-extrabold transition ${
                active
                  ? 'border-red-600 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {active ? `⚠ ${stage.label}` : stage.label}
            </div>
          );
        })}
      </div>
    </section>
  );
}
