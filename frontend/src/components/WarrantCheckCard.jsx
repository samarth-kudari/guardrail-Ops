import { useState } from 'react';
import { FileSearch, Upload, ShieldCheck, AlertTriangle, OctagonAlert } from 'lucide-react';
import { analyzeDocumentImage } from '../services/api.js';

/**
 * Multimodal scanner for fake CBI/Court/ED arrest orders sent on WhatsApp (#3).
 */
export default function WarrantCheckCard() {
  const [scanning, setScanning] = useState(false);
  const [previewName, setPreviewName] = useState('');
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 5 MB.');
      return;
    }

    setErrorMsg('');
    setResult(null);
    setPreviewName(file.name);
    setScanning(true);

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const response = await analyzeDocumentImage(dataUrl, file.type || 'image/jpeg');
      setResult(response);
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('429')) {
        setErrorMsg('Too many scans right now. Please wait a few seconds and try again.');
      } else if (msg.includes('400')) {
        setErrorMsg('Please upload a valid PNG, JPEG, or WebP screenshot image.');
      } else {
        setErrorMsg(
          'Could not scan image right now. Remember: Police, CBI, and Courts NEVER send arrest orders on WhatsApp.'
        );
      }
    } finally {
      setScanning(false);
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-700 border border-red-200/70 shrink-0">
            <FileSearch className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">
              Fake Warrant / Court Order Scanner
            </h3>
            <p className="text-xs font-medium text-slate-600">
              Got an arrest or RBI freeze photo on WhatsApp? Check it with AI Vision.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition">
          <Upload className="h-4 w-4" aria-hidden="true" />
          {scanning ? 'Checking...' : 'Check Warrant Image'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileSelect}
            disabled={scanning}
            className="sr-only"
          />
        </label>
      </div>

      {previewName && (
        <p className="text-xs font-semibold text-slate-500">Checked file: {previewName}</p>
      )}

      {errorMsg && (
        <p className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-sm font-bold text-amber-950">
          {errorMsg}
        </p>
      )}

      {result && (
        <div
          className={`rounded-2xl border-2 p-4 space-y-2 ${
            result.verdict === 'danger'
              ? 'border-red-500 bg-red-50 text-red-950'
              : result.verdict === 'caution'
              ? 'border-amber-400 bg-amber-50 text-amber-950'
              : 'border-emerald-500 bg-emerald-50 text-emerald-950'
          }`}
        >
          <div className="flex items-center gap-2 font-black text-base">
            {result.verdict === 'danger' ? (
              <OctagonAlert className="h-5 w-5 text-red-700 shrink-0" aria-hidden="true" />
            ) : result.verdict === 'caution' ? (
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
            )}
            <span>{result.headline}</span>
          </div>
          <p className="text-sm font-medium">{result.explanation}</p>
          {result.red_flags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {result.red_flags.map((flag) => (
                <span
                  key={flag}
                  className="rounded-full bg-white/90 border border-current/20 px-2.5 py-0.5 text-xs font-bold"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
