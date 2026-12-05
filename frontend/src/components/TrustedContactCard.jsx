import { useState } from 'react';
import { Users, Check, Pencil, Share2 } from 'lucide-react';
import { UI_COPY } from '../data/translations.js';

/**
 * Stores one trusted family contact in localStorage and lets users
 * share Hold On with parents on WhatsApp in 1 tap (multilingual).
 */
export default function TrustedContactCard({ contact, onSave, lang = 'en' }) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const [editing, setEditing] = useState(!contact.name && !contact.phone);
  const [name, setName] = useState(contact.name);
  const [phone, setPhone] = useState(contact.phone);
  const [formError, setFormError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const digitsOnly = phone.replace(/\D/g, '');
    if (phone.trim() && (digitsOnly.length < 7 || digitsOnly.length > 15)) {
      setFormError(copy.contactPhoneError);
      return;
    }
    setFormError('');
    onSave({ name: name.trim().slice(0, 40), phone: digitsOnly });
    setEditing(false);
  }

  const shareText = encodeURIComponent(
    `Save this safety tool on your phone: Hold On protects against fake CBI/Police "digital arrest" scam calls. Put unknown scary calls on speaker and tap Start Listening: ${
      typeof window !== 'undefined' ? window.location.origin : ''
    }`
  );

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-800">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">{copy.contactTitle}</h3>
            <p className="text-xs font-medium text-slate-600">{copy.contactDesc}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.sendParents}
          </a>

          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.changeBtn}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 pt-1">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-bold text-slate-700 mb-1">
              {copy.contactNameLabel}
            </label>
            <input
              id="contact-name"
              type="text"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={copy.contactNamePlaceholder}
              className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="contact-phone" className="block text-xs font-bold text-slate-700 mb-1">
              {copy.contactPhoneLabel}
            </label>
            <input
              id="contact-phone"
              type="tel"
              maxLength={18}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={copy.contactPhonePlaceholder}
              className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-900"
            />
          </div>
          {formError && (
            <p className="sm:col-span-2 text-xs font-bold text-red-700">{formError}</p>
          )}
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-slate-800"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {copy.saveContactBtn}
            </button>
          </div>
        </form>
      ) : (
        <p className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-sm font-bold text-slate-800">
          {copy.readyToAlert} {contact.name || copy.familyMemberFallback}
          {contact.phone ? ` (${contact.phone})` : ` (${copy.whatsappChooser})`}
        </p>
      )}
    </section>
  );
}
