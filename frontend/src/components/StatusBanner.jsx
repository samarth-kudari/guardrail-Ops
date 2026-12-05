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
 * High-contrast, minimal cognitive load, bilingual EN/HI, and 1-tap emergency exits.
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
        className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-red-700 via-red-700 to-red-800 text-white p-5 sm:p-8 overflow-y-auto"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDismissAlert}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-950/60 hover:bg-red-950 border border-red-400/30 px-4 py-2.5 text-sm sm:text-base font-bold text-white transition"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            {copy.hungUpBtn}
          </button>
        </div>

        <div className="mx-auto max-w-xl text-center space-y-4 my-auto py-3">
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <span
              className="absolute inset-0 rounded-full bg-white/30 animate-ping"
              aria-hidden="true"
            />
            <div className="relative flex h-22 w-22 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-white text-red-700 shadow-2xl">
              <OctagonAlert className="h-12 w-12 sm:h-14 sm:w-14" aria-hidden="true" />
            </div>
          </div>

          <h2
            id="scam-stop-heading"
            className="text-3xl sm:text-5xl font-black tracking-tight leading-tight drop-shadow-sm"
          >
            {copy.dangerTitle}
          </h2>

          <p className="text-xl sm:text-3xl font-extrabold text-red-100 leading-snug">
            {copy.dangerSubtitle}
          </p>

          {/* Calming 1-line shield script */}
          <div className="rounded-2xl bg-amber-300 text-slate-950 p-4 text-left shadow-lg border-2 border-amber-200">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              {copy.replyPrompt}
            </p>
            <p className="text-base sm:text-lg font-black mt-0.5 leading-snug">{copy.replyScript}</p>
          </div>

          {quotedPhrases.length > 0 && (
            <div className="rounded-2xl bg-red-950/50 border border-red-300/40 p-4 text-left space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-red-200">
                {copy.whyStopped}
              </p>
              <div className="flex flex-wrap gap-2">
                {quotedPhrases.slice(0, 4).map((phrase) => (
                  <span
                    key={phrase}
                    className="rounded-full bg-white text-red-900 px-3 py-1 text-sm font-black shadow-sm"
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

          <p className="text-sm sm:text-base font-semibold text-white/95 bg-red-900/50 rounded-2xl p-3.5 border border-red-400/50">
            {copy.dangerTruth}
          </p>

          <div className="grid gap-3 pt-1">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xl sm:text-2xl py-4 sm:py-5 px-6 shadow-2xl transition active:scale-[0.99]"
            >
              <MessageCircle className="h-7 w-7 shrink-0" aria-hidden="true" />
              {whatsappLabel}
            </a>

            <a
              href="tel:1930"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-white hover:bg-slate-100 text-red-800 font-black text-xl sm:text-2xl py-4 sm:py-5 px-6 shadow-2xl transition active:scale-[0.99]"
            >
              <PhoneCall className="h-7 w-7 shrink-0" aria-hidden="true" />
              {copy.helpline}
            </a>

            <button
              type="button"
              onClick={handleCopySos}
              className="inline-flex items-center justify-center gap-2 mx-auto rounded-xl bg-red-950/50 hover:bg-red-950/80 px-4 py-2 text-xs font-bold text-red-100 transition"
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
        className="rounded-3xl border-4 border-amber-400 bg-gradient-to-br from-amber-50 to-orange-50/70 p-6 text-amber-950 shadow-sm"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white shrink-0 shadow-sm">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
              {copy.cautionBadge}
            </p>
            <h2 className="text-2xl font-black mt-0.5 leading-snug">
              {lang === 'en' && headline ? headline : copy.cautionTitle}
            </h2>
            <p className="text-base sm:text-lg font-medium mt-1.5 text-amber-900">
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
      className="rounded-3xl border-2 border-emerald-500/80 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-6 text-emerald-950 shadow-sm"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shrink-0 shadow-sm">
          <ShieldCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            {isListening ? copy.listeningBadge : copy.safeBadge}
          </p>
          <h2 className="text-2xl font-black mt-0.5 leading-snug">
            {lang === 'en' && headline
              ? headline
              : isListening
              ? copy.listeningTitle
              : copy.safeTitle}
          </h2>
          <p className="text-base sm:text-lg font-medium mt-1.5 text-emerald-900/90">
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
