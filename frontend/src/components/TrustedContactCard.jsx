import { useState } from 'react';
import { Users, Check, Pencil } from 'lucide-react';

/**
 * Stores one trusted family contact in localStorage (no login or backend DB needed)
 * so the 1-tap "Tell my family" button works immediately in an emergency.
 */
export default function TrustedContactCard({ contact, onSave }) {
  const [editing, setEditing] = useState(!contact.name && !contact.phone);
  const [name, setName] = useState(contact.name);
  const [phone, setPhone] = useState(contact.phone);

  function handleSubmit(e) {
    e.preventDefault();
    onSave({ name: name.trim(), phone: phone.trim() });
    setEditing(false);
  }

  return (
    <section className="rounded-3xl border-2 border-slate-300 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-800">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Trusted Family Contact</h3>
            <p className="text-sm font-medium text-slate-600">
              1-tap WhatsApp alert if a caller tries to isolate you
            </p>
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-300 px-3.5 py-2 text-sm font-bold text-slate-800 hover:bg-slate-100"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Change
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="block text-sm font-bold text-slate-800 mb-1">
              Name (e.g., Son, Daughter)
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Rohan"
              className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-medium text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="contact-phone" className="block text-sm font-bold text-slate-800 mb-1">
              WhatsApp Number (with 91)
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g., 919876543210"
              className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-medium text-slate-900"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-base font-bold text-white hover:bg-slate-800"
            >
              <Check className="h-5 w-5" aria-hidden="true" />
              Save Contact
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-3 rounded-2xl bg-slate-100 px-4 py-3 text-base font-bold text-slate-800">
          Ready to alert: {contact.name || 'Family Member'}
          {contact.phone ? ` (${contact.phone})` : ' (WhatsApp chooser)'}
        </p>
      )}
    </section>
  );
}
