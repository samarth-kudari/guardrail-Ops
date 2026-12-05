import { useState } from 'react';
import {
  FileSearch,
  Upload,
  ShieldCheck,
  AlertTriangle,
  OctagonAlert,
  Link2,
  SearchCheck,
} from 'lucide-react';
import { analyzeDocumentImage, analyzeSmsMessage } from '../services/api.js';
import { UI_COPY } from '../data/translations.js';

const SAMPLE_SCAM_SMS =
  'Dear customer, your SBI YONO account will be blocked tonight. Update PAN KYC immediately at http://sbi-kyc-verify.xyz/login or download rto-challan.apk';

const SAMPLE_SAFE_SMS =
  'Your OTP for HDFC Bank txn of Rs. 450 is 482910. Do not share this OTP with anyone.';

/**
 * Unified 2-tab Safety Scanner:
 * 1) Fake Warrant / Court Order AI Vision Scanner
 * 2) Suspicious SMS & Phishing Link Checker (multilingual)
 */
export default function WarrantCheckCard({ lang = 'en' }) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const [activeTab, setActiveTab] = useState('sms'); // 'sms' | 'warrant'

  // Warrant image state
  const [scanningDoc, setScanningDoc] = useState(false);
  const [previewName, setPreviewName] = useState('');
  const [docResult, setDocResult] = useState(null);
  const [docError, setDocError] = useState('');

  // SMS & Link state
  const [smsText, setSmsText] = useState('');
  const [scanningSms, setScanningSms] = useState(false);
  const [smsResult, setSmsResult] = useState(null);
  const [smsError, setSmsError] = useState('');

  async function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.size > 5 * 1024 * 1024) {
      setDocError(copy.warrantSizeErr);
      return;
    }

    setDocError('');
    setDocResult(null);
    setPreviewName(file.name);
    setScanningDoc(true);

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const response = await analyzeDocumentImage(dataUrl, file.type || 'image/jpeg');
      setDocResult(response);
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('429')) {
        setDocError(copy.warrantErr429);
      } else if (msg.includes('400')) {
        setDocError(copy.warrantErr400);
      } else {
        setDocError(copy.warrantErrGeneric);
      }
    } finally {
      setScanningDoc(false);
    }
  }

  async function runSmsCheck(textToScan) {
    const trimmed = textToScan.trim();
    if (trimmed.length < 2) return;
    setSmsError('');
    setSmsResult(null);
    setScanningSms(true);
    try {
      const res = await analyzeSmsMessage(trimmed);
      setSmsResult(res);
    } catch (err) {
      const msg = String(err?.message || '');
      setSmsError(msg.includes('429') ? copy.warrantErr429 : copy.smsErrGeneric);
    } finally {
      setScanningSms(false);
    }
  }

  function renderVerdictBox(result, extraUrls = []) {
    return (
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
        {extraUrls.length > 0 && (
          <p className="text-xs font-bold opacity-80 pt-1 break-all">
            {copy.smsUrlsFound} {extraUrls.join(', ')}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
      {/* Clean 2-Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('sms')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-extrabold transition ${
            activeTab === 'sms'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {copy.tabSms}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('warrant')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-extrabold transition ${
            activeTab === 'warrant'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
          {copy.tabWarrant}
        </button>
      </div>

      {activeTab === 'sms' ? (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-black text-slate-900">{copy.smsTitle}</h3>
            <p className="text-xs font-medium text-slate-600">{copy.smsDesc}</p>
          </div>

          <textarea
            rows={2}
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
            placeholder={copy.smsPlaceholder}
            aria-label={copy.smsTitle}
            className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 focus:bg-white focus:border-slate-400 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSmsText(SAMPLE_SCAM_SMS);
                  runSmsCheck(SAMPLE_SCAM_SMS);
                }}
                className="rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 px-3 py-1.5 text-xs font-extrabold text-red-900 transition"
              >
                {copy.smsTestScam}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSmsText(SAMPLE_SAFE_SMS);
                  runSmsCheck(SAMPLE_SAFE_SMS);
                }}
                className="rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-900 transition"
              >
                {copy.smsTestSafe}
              </button>
            </div>

            <button
              type="button"
              onClick={() => runSmsCheck(smsText)}
              disabled={scanningSms || smsText.trim().length < 2}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition"
            >
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
              {scanningSms ? copy.smsChecking : copy.smsCheckBtn}
            </button>
          </div>

          {smsError && (
            <p className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-sm font-bold text-amber-950">
              {smsError}
            </p>
          )}

          {smsResult && renderVerdictBox(smsResult, smsResult.urls_found)}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-700 border border-red-200/70 shrink-0">
                <FileSearch className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">{copy.warrantTitle}</h3>
                <p className="text-xs font-medium text-slate-600">{copy.warrantDesc}</p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition">
              <Upload className="h-4 w-4" aria-hidden="true" />
              {scanningDoc ? copy.warrantChecking : copy.warrantBtn}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileSelect}
                disabled={scanningDoc}
                className="sr-only"
              />
            </label>
          </div>

          {previewName && (
            <p className="text-xs font-semibold text-slate-500">
              {copy.warrantCheckedFile} {previewName}
            </p>
          )}

          {docError && (
            <p className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-sm font-bold text-amber-950">
              {docError}
            </p>
          )}

          {docResult && renderVerdictBox(docResult)}
        </div>
      )}
    </section>
  );
}
