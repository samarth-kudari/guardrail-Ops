import { ShieldCheck, AlertTriangle, OctagonAlert, PhoneCall, MessageCircle, X } from 'lucide-react';

/**
 * Panic-proof status display & full-screen Red intervention overlay.
 * Shows exact quoted phrases so non-technical users trust why the call was flagged.
 */
export default function StatusBanner({
  level = 'safe', // 'safe' | 'caution' | 'danger'
  isListening = false,
  headline = '',
  explanation = '',
  quotedPhrases = [],
  trustedContact = { name: '', phone: '' },
  onDismissAlert,
}) {
  const cleanPhone = trustedContact.phone.replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    'URGENT: I am on a suspicious call right now where someone may be trying to scam me. Please call me immediately.'
  );
  const whatsappHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${whatsappText}`
    : `https://wa.me/?text=${whatsappText}`;

  if (level === 'danger') {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="scam-stop-heading"
        className="fixed inset-0 z-50 flex flex-col justify-between bg-red-700 text-white p-6 sm:p-10 overflow-y-auto"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDismissAlert}
            className="inline-flex items-center gap-2 rounded-xl bg-red-900/70 px-4 py-3 text-base font-bold text-white hover:bg-red-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            I Have Hung Up
          </button>
        </div>

        <div className="mx-auto max-w-xl text-center space-y-5 my-auto py-4">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white text-red-700 shadow-lg">
            <OctagonAlert className="h-14 w-14" aria-hidden="true" />
          </div>

          <h2
            id="scam-stop-heading"
            className="text-4xl sm:text-5xl font-black tracking-tight leading-tight"
          >
            STOP. This is a scam.
          </h2>

          <p className="text-2xl sm:text-3xl font-extrabold text-red-100 leading-snug">
            Hang up now. Do not send money.
          </p>

          {quotedPhrases.length > 0 && (
            <div className="rounded-2xl bg-red-900/70 border-2 border-red-300/60 p-4 text-left space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-red-200">
                Why Hold On Stopped This Call:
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

          <p className="text-lg font-medium text-white/95 bg-red-800/80 rounded-2xl p-4 border-2 border-red-400">
            Real Police, CBI, ED, or Courts NEVER arrest you on a video call or ask for money to verify your account.
          </p>

          <div className="grid gap-4 pt-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xl sm:text-2xl py-5 px-6 shadow-xl transition"
            >
              <MessageCircle className="h-7 w-7 shrink-0" aria-hidden="true" />
              {trustedContact.name
                ? `Tell ${trustedContact.name} on WhatsApp`
                : 'Tell My Family on WhatsApp'}
            </a>

            <a
              href="tel:1930"
              className="flex items-center justify-center gap-3 w-full rounded-2xl bg-white hover:bg-slate-100 text-red-800 font-black text-xl sm:text-2xl py-5 px-6 shadow-xl transition"
            >
              <PhoneCall className="h-7 w-7 shrink-0" aria-hidden="true" />
              Call Cyber Helpline: 1930
            </a>
          </div>
        </div>

        <p className="text-center text-sm font-semibold text-red-100/90">
          You are not in trouble. Cut the call and breathe.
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
              Be Careful
            </p>
            <h2 className="text-2xl font-black mt-1">
              {headline || 'Something sounds suspicious.'}
            </h2>
            <p className="text-lg font-medium mt-2 text-amber-900">
              {explanation || 'Do not share OTPs, bank details, or stay secret from family. Keep listening.'}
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
            {isListening ? 'Listening & Protecting' : 'Safe & Ready'}
          </p>
          <h2 className="text-2xl font-black mt-1">
            {headline || (isListening ? 'No scam signs right now.' : 'You are safe.')}
          </h2>
          <p className="text-lg font-medium mt-2 text-emerald-900">
            {explanation ||
              (isListening
                ? 'Keep your phone on speaker. Hold On will warn you loudly if the caller tries to scare or rush you.'
                : 'When you get an unknown or scary call, put it on speaker and tap the big button above.')}
          </p>
        </div>
      </div>
    </section>
  );
}
