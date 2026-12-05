import { useState } from 'react';
import { MessageSquareText, RotateCcw, Sparkles, ClipboardCheck, FileText } from 'lucide-react';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedTranscript({ text, phrases }) {
  if (!phrases || phrases.length === 0) {
    return <span>{text}</span>;
  }

  const valid = [...phrases]
    .filter((p) => p && p.trim().length >= 3)
    .sort((a, b) => b.length - a.length);
  if (valid.length === 0) {
    return <span>{text}</span>;
  }

  const pattern = new RegExp(`(${valid.map(escapeRegex).join('|')})`, 'gi');
  const parts = text.split(pattern);
  const lowerSet = new Set(valid.map((p) => p.toLowerCase()));

  return (
    <>
      {parts.map((part, idx) =>
        lowerSet.has(part.toLowerCase()) ? (
          <mark
            key={`${idx}-${part}`}
            className="rounded-md bg-red-200/90 px-1.5 py-0.5 font-extrabold text-red-950"
          >
            {part}
          </mark>
        ) : (
          <span key={`${idx}-${part}`}>{part}</span>
        )
      )}
    </>
  );
}

/**
 * Shows live call words with inline highlighted phrases, exact phrase pills,
 * a 1-click "Copy 1930 Police Report" button (#2), and a text fallback box.
 */
export default function EvidenceCard({
  transcript = '',
  manualText = '',
  onManualTextChange,
  quotedPhrases = [],
  stages = {},
  pressureScore = 0,
  detectionSource = 'rules_only',
  isAnalyzing = false,
  onReset,
}) {
  const [reportCopied, setReportCopied] = useState(false);
  const displayText = transcript || manualText;

  async function handleCopy1930Report() {
    const activeStages = Object.entries(stages)
      .filter(([, active]) => active)
      .map(([name]) => name.toUpperCase())
      .join(', ');

    const reportText = [
      '=== HOLD ON: SCAM CALL EVIDENCE SUMMARY (FOR 1930 / CYBERCRIME.GOV.IN) ===',
      `Time: ${new Date().toLocaleString('en-IN')}`,
      `Risk Score: ${pressureScore}/100`,
      `Tactics Spotted: ${activeStages || 'Suspicious pressure'}`,
      `Exact Phrases Quoted: ${quotedPhrases.map((q) => `"${q}"`).join(', ') || 'N/A'}`,
      `Transcript Snippet: ${displayText.slice(0, 500)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(reportText);
      setReportCopied(true);
      setTimeout(() => setReportCopied(false), 3000);
    } catch {
      // Ignore clipboard restriction cleanly
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">What Hold On Hears</h3>
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              {detectionSource === 'ai+rules'
                ? 'Live AI + Instant Rules'
                : detectionSource === 'offline_browser_guard'
                ? 'Browser Emergency Guard'
                : 'Offline Rules + Trained Lexicon'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAnalyzing && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
              Checking...
            </span>
          )}
          {displayText && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Live spoken transcript with inline phrase highlights */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 min-h-[80px] max-h-40 overflow-y-auto text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
        {displayText ? (
          <HighlightedTranscript text={displayText} phrases={quotedPhrases} />
        ) : (
          <span className="text-slate-400">
            Words from the call will appear here automatically once you tap Start Listening...
          </span>
        )}
      </div>

      {/* Exact phrase evidence + 1-tap 1930 Complaint Copy (#2) */}
      {quotedPhrases.length > 0 && (
        <div className="space-y-3 rounded-2xl bg-red-50/70 border border-red-200 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-red-800">
              Exact Warning Phrases Flagged:
            </p>
            <button
              type="button"
              onClick={handleCopy1930Report}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-extrabold text-white transition"
            >
              {reportCopied ? (
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {reportCopied ? 'Copied Report for 1930!' : 'Copy 1930 / Police Report'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {quotedPhrases.map((phrase) => (
              <span
                key={phrase}
                className="rounded-full bg-white border border-red-300 px-3 py-1 text-xs font-extrabold text-red-900 shadow-sm"
              >
                "{phrase}"
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Simple Type/Paste Fallback */}
      <div className="pt-2 border-t border-slate-100">
        <label htmlFor="manual-call-input" className="block text-xs font-bold text-slate-600 mb-1.5">
          No mic? Type or paste what the caller is saying:
        </label>
        <textarea
          id="manual-call-input"
          rows={2}
          value={manualText}
          onChange={(e) => onManualTextChange(e.target.value)}
          placeholder="Example: This is CBI Cyber Cell, there is an arrest warrant on your Aadhaar. Do not tell your family..."
          className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 focus:bg-white focus:border-slate-400 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition"
        />
      </div>
    </section>
  );
}
