import { BadgeAlert, AlertOctagon, LockKeyhole, FileWarning, IndianRupee, CheckCircle2 } from 'lucide-react';

const STAGES_META = [
  { id: 'authority', label: 'Fake Police', sub: 'Authority', Icon: BadgeAlert },
  { id: 'fear', label: 'Arrest Threat', sub: 'Fear', Icon: AlertOctagon },
  { id: 'isolation', label: 'Keep Secret', sub: 'Isolation', Icon: LockKeyhole },
  { id: 'documents', label: 'Fake Warrant', sub: 'Documents', Icon: FileWarning },
  { id: 'payment', label: 'Send Money', sub: 'Payment', Icon: IndianRupee },
];

/**
 * Visual 5-stage digital-arrest ladder + gradient pressure gauge.
 */
export default function StageTracker({ stages = {}, pressureScore = 0 }) {
  const activeCount = STAGES_META.filter((s) => Boolean(stages[s.id])).length;

  const meterColor =
    pressureScore >= 65
      ? 'from-amber-500 via-orange-500 to-red-600'
      : pressureScore >= 25
      ? 'from-emerald-500 to-amber-500'
      : 'from-emerald-400 to-emerald-600';

  const badgeStyle =
    pressureScore >= 65
      ? 'bg-red-100 text-red-900 border-red-300'
      : pressureScore >= 25
      ? 'bg-amber-100 text-amber-950 border-amber-300'
      : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  const pressureLabel =
    pressureScore >= 65
      ? `High Danger (${pressureScore}%)`
      : pressureScore >= 25
      ? `Pressure Rising (${pressureScore}%)`
      : 'Calm (0 Signs)';

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-slate-900">
            5-Stage Scam Pattern Radar
          </h3>
          <p className="text-xs font-medium text-slate-500">
            {activeCount === 0
              ? 'Watching for pressure, secrecy, or money demands'
              : `${activeCount} of 5 scam tactics spotted in this call`}
          </p>
        </div>

        <span className={`text-xs font-extrabold px-3 py-1 rounded-full border ${badgeStyle}`}>
          {pressureLabel}
        </span>
      </div>

      {/* Smooth Gradient Pressure Bar */}
      <div
        className="h-3.5 w-full rounded-full bg-slate-100 border border-slate-200 overflow-hidden p-0.5"
        role="progressbar"
        aria-valuenow={pressureScore}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Call pressure level"
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${meterColor}`}
          style={{ width: `${Math.max(5, pressureScore)}%` }}
        />
      </div>

      {/* 5-Stage Visual Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {STAGES_META.map(({ id, label, Icon }) => {
          const active = Boolean(stages[id]);
          return (
            <div
              key={id}
              className={`rounded-2xl border-2 px-2.5 py-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-300 ${
                active
                  ? 'border-red-500 bg-red-50 text-red-900 shadow-sm scale-[1.02]'
                  : 'border-slate-200/80 bg-slate-50/70 text-slate-600'
              }`}
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  active ? 'bg-red-600 text-white' : 'bg-white text-slate-400 border border-slate-200'
                }`}
              >
                {active ? (
                  <Icon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
              <span className="text-xs font-extrabold leading-tight">{label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
