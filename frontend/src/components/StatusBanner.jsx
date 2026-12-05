import { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  OctagonAlert,
  PhoneCall,
  MessageCircle,
  Copy,
  Check,
  X,
} from 'lucide-react';
import { UI_COPY } from '../data/translations.js';

/**
 * Panic-proof status display & full-screen Red intervention overlay.
 * Supports English & Hindi, exact phrase quoting, 1-line "what to say" reply, and 1-tap SOS actions.
 */
export default function StatusBanner({
  level = 'safe', // 'safe' | 'caution' | 'danger'
  lang = 'en',
  isListening = false,
  headline = '',
  explanation = '',
  quotedPhrases = [],
  trustedContact = { name: '', phone: '' },
  onDismissAlert,
}) {
  const [copied, setCopied] = useState(false);
  const copy = UI_COPY[lang] || UI_COPY.en;

  const sosMessage =
    'URGENT: I am on a suspicious call right now where someone may be trying to scam me. Please call me immediately.';
  const cleanPhone = trustedContact.phone.replace(/\D/g, '');
  const whatsappText = encodeURIComponent(sosMessage);
  const whatsappHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${whatsappText}`
    : `https://wa.me/?text=${whatsappText}`;

  async function handleCopySos() {
    try {
      await navigator.clipboard.writeText(sosMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  }

  if (level === 'danger') {
    const whatsappLabel = trustedContact.name
      ? lang === 'hi'
        ? `${trustedContact.name} ${copy.whatsappSuffix}`
        : `${copy.whatsappPrefix} ${trustedContact.name} ${copy.whatsappSuffix}`
      : copy.whatsappDefault;

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="scam-stop-heading"
        className="fixed inset-0 z-50 flex flex-col justify-between bg-red-700 text-white p-5 sm:p-8 overflow-y-auto"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDismissAlert}
            className="inline-flex items-center gap-2 rounded-xl bg-red-900/80 px-4 py-3 text-base font-bold text-white hover:bg-red-950"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            {copy.hungUpBtn}
          </button>
        </div>

        <div className="mx-auto max-w-xl text-center space-y-4 my-auto py-3">
          <div className="mx-auto flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-white text-red-700 shadow-lg">
            <OctagonAlert className="h-12 w-12 sm:h-14 sm:w-14" aria-hidden="true" />
          </div>

          <h2
            id="scam-stop-heading"
            className="text-3xl sm:text-5xl font-black tracking-tight leading-tight"
          >
            {copy.dangerTitle}
          </h2>

          <p className="text-xl sm:text-3xl font-extrabold text-red-100 leading-snug">
            {copy.dangerSubtitle}
          </p>

          {/* Calming 1-line shield script */}
          <div className="rounded-2xl bg-amber-300 text-slate-950 p-3.5 text-left shadow-md">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              {copy.replyPrompt}
            </p>
            <p className="text-base sm:text-lg font-black mt-0.5">{copy.replyScript}</p>
          </div>

          {quotedPhrases.length > 0 && (
            <div className="rounded-2xl bg-red-900/70 border-2 border-red-300/60 p-4 text-left space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-red-200">
                {copy.whyStopped}
              </p>
              <div className="flex flex-wrap gap-2">
                {quotedPhrases.slice(0, 4).map((phrase) => (
                  <span
                    key={phrase}
                    className="rounded-full bg-white text-red-900 px-3 py-1 text-sm font-black"
                  >
                    "{phrase}"
                  </span>
                ))}
              </div>
              {explanation && (
                <p className="text-sm font-semibold text-red-100 pt-1">{explanation}</p>
              )}
            </div>
          )}

          <p className="text-base sm:text-lg font-medium text-white/95 bg-red-800/80 rounded-2xl p-3.5 border-2 border-red-400">
            {copy.dangerTruth}
          </p>

          <div className="grid gap-3 pt-1">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xl sm:text-2xl py-4 sm:py-5 px-6 shadow-xl transition"
            >
              <MessageCircle className="h-7 w-7 shrink-0" aria-hidden="true" />
              {whatsappLabel}
            </a>

            <a
              href="tel:1930"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-white hover:bg-slate-100 text-red-800 font-black text-xl sm:text-2xl py-4 sm:py-5 px-6 shadow-xl transition"
            >
              <PhoneCall className="h-7 w-7 shrink-0" aria-hidden="true" />
              {copy.helpline}
            </a>

            <button
              type="button"
              onClick={handleCopySos}
              className="inline-flex items-center justify-center gap-2 mx-auto rounded-xl bg-red-800/80 hover:bg-red-900 px-4 py-2 text-xs font-bold text-red-100"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? copy.copiedSos : copy.copySos}
            </button>
          </div>
        </div>

        <p className="text-center text-sm font-semibold text-red-100/90 pt-2">
          {copy.dangerFooter}
        </p>
      </div>
    );
  }

  if (level === 'caution') {
    return (
      <section
        aria-live="polite"
        className="rounded-3xl border-4 border-amber-500 bg-amber-50 p-6 text-amber-950 shadow-sm"
      >
        <div className="flex items-start gap-4">
          <AlertTriangle className="h-10 w-10 shrink-0 text-amber-600 mt-1" aria-hidden="true" />
          <div>
            <p className="text-sm font-extrabold uppercase tracking-wider text-amber-700">
              {copy.cautionBadge}
            </p>
            <h2 className="text-2xl font-black mt-1">
              {lang === 'en' && headline ? headline : copy.cautionTitle}
            </h2>
            <p className="text-lg font-medium mt-2 text-amber-900">
              {lang === 'en' && explanation ? explanation : copy.cautionDesc}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-live="polite"
      className="rounded-3xl border-4 border-emerald-600 bg-emerald-50 p-6 text-emerald-950 shadow-sm"
    >
      <div className="flex items-start gap-4">
        <ShieldCheck className="h-10 w-10 shrink-0 text-emerald-700 mt-1" aria-hidden="true" />
        <div>
          <p className="text-sm font-extrabold uppercase tracking-wider text-emerald-800">
            {isListening ? copy.listeningBadge : copy.safeBadge}
          </p>
          <h2 className="text-2xl font-black mt-1">
            {lang === 'en' && headline
              ? headline
              : isListening
              ? copy.listeningTitle
              : copy.safeTitle}
          </h2>
          <p className="text-lg font-medium mt-2 text-emerald-900">
            {lang === 'en' && explanation
              ? explanation
              : isListening
              ? copy.listeningDesc
              : copy.safeDesc}
          </p>
        </div>
      </div>
    </section>
  );
}
