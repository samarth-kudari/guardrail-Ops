import { MessageSquareText, RotateCcw } from 'lucide-react';

/**
 * Shows live call words, exact phrases that triggered a warning (explainability),
 * and a simple text fallback if the user cannot use the microphone.
 */
export default function EvidenceCard({
  transcript = '',
  manualText = '',
  onManualTextChange,
  quotedPhrases = [],
  detectionSource = 'rules_only',
  isAnalyzing = false,
  onReset,
}) {
  return (
    <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <h3 className="text-base font-extrabold text-slate-900">
            What Hold On Hears
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {isAnalyzing && (
            <span className="text-xs font-bold text-slate-500">Checking...</span>
          )}
          {(transcript || manualText) && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Live spoken transcript */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 min-h-[72px] max-h-36 overflow-y-auto text-sm font-medium text-slate-800 leading-relaxed">
        {transcript || manualText ? (
          <span>{transcript || manualText}</span>
        ) : (
          <span className="text-slate-500">
            Words from the call will appear here automatically once you tap Start Listening...
          </span>
        )}
      </div>

      {/* Exact phrase evidence */}
      {quotedPhrases.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-red-700">
            Exact Warning Phrases Heard:
          </p>
          <div className="flex flex-wrap gap-2">
            {quotedPhrases.map((phrase) => (
              <span
                key={phrase}
                className="rounded-full bg-red-100 border border-red-300 px-3 py-1 text-xs font-extrabold text-red-900"
              >
                "{phrase}"
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Simple Type/Paste Fallback for browsers without Web Speech or quick check */}
      <div className="pt-1 border-t border-slate-200">
        <label htmlFor="manual-call-input" className="block text-xs font-bold text-slate-700 mb-1.5">
          No mic? Type or paste what the caller is saying:
        </label>
        <textarea
          id="manual-call-input"
          rows={2}
          value={manualText}
          onChange={(e) => onManualTextChange(e.target.value)}
          placeholder="Example: This is CBI Cyber Cell, there is an arrest warrant on your Aadhaar. Do not tell your family..."
          className="w-full rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400"
        />
        <p className="mt-1 text-[11px] font-semibold text-slate-500">
          Protection engine: {detectionSource === 'ai+rules' ? 'Live AI + Instant Rules' : 'Offline Instant Rules'}
        </p>
      </div>
    </section>
  );
}
