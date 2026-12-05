/**
 * API client for Hold On backend.
 * Covers health check, live transcript analysis, and multimodal warrant image scanning.
 */

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';
const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '');

export async function checkBackendHealth() {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Backend returned status ${response.status}`);
  }

  return response.json();
}

export async function analyzeTranscript(transcript, signal) {
  const response = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ transcript }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Analysis failed with status ${response.status}`);
  }

  return response.json();
}

export async function analyzeDocumentImage(imageBase64, mimeType) {
  const response = await fetch(`${API_BASE_URL}/api/analyze-document`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ image_base64: imageBase64, mime_type: mimeType }),
  });

  if (!response.ok) {
    throw new Error(`Document scan failed with status ${response.status}`);
  }

  return response.json();
}

export async function analyzeSmsMessage(message) {
  const response = await fetch(`${API_BASE_URL}/api/analyze-sms`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    throw new Error(`SMS scan failed with status ${response.status}`);
  }

  return response.json();
}
