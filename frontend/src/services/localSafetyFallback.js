/**
 * Ultra-lightweight browser emergency guard used ONLY if the FastAPI backend
 * is unreachable mid-call, so the user is never left unprotected offline.
 */

const EMERGENCY_CHECKS = [
  { stage: 'authority', regex: /\b(cbi|cyber cell|enforcement directorate|ncb|supreme court|police officer)\b/i },
  { stage: 'fear', regex: /\b(digital arrest|arrest warrant|money laundering|freeze.*account|drugs.*seized)\b/i },
  { stage: 'isolation', regex: /\b(do not tell|don't tell|do not hang up|secret investigation|stay on.*call)\b/i },
  { stage: 'documents', regex: /\b(court order|arrest order|stamp and seal|freeze order)\b/i },
  { stage: 'payment', regex: /\b(transfer.*money|rbi verification|safe account|rtgs|neft|break your fd|gift card)\b/i },
];

export function runOfflineBrowserGuard(transcript) {
  const stages = {
    authority: false,
    fear: false,
    isolation: false,
    documents: false,
    payment: false,
  };
  const quoted = [];

  for (const check of EMERGENCY_CHECKS) {
    const match = transcript.match(check.regex);
    if (match) {
      stages[check.stage] = true;
      quoted.push(match[0]);
    }
  }

  const activeCount = Object.values(stages).filter(Boolean).length;
  const highRisk = (stages.isolation && stages.payment) || activeCount >= 3;
  const pressure = Math.min(100, activeCount * 22 + (stages.isolation && stages.payment ? 25 : 0));

  const verdict = highRisk ? 'danger' : activeCount >= 1 ? 'caution' : 'safe';

  return {
    verdict,
    pressure_score: pressure,
    headline:
      verdict === 'danger'
        ? 'STOP. This is a scam. Hang up now.'
        : verdict === 'caution'
        ? 'Stay careful. Something sounds suspicious.'
        : 'You are safe. Offline guard active.',
    explanation:
      verdict === 'danger'
        ? 'Emergency offline guard detected scam pressure tactics. Hang up and call family.'
        : 'Backend unreachable — browser emergency guard is protecting you.',
    quoted_phrases: quoted,
    stages,
    detection_source: 'offline_browser_guard',
  };
}
