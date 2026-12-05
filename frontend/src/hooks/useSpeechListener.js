import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Wraps the browser Web Speech API for continuous live call transcription.
 * Uses en-IN for Indian English accents and auto-restarts across brief silences.
 */
export function useSpeechListener(lang = 'en-IN') {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSupported = Boolean(SpeechRecognition);
  const [isListening, setIsListening] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState('');

  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);
  const langRef = useRef(lang);
  langRef.current = lang;

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore if recognition already ended
      }
    }
  }, []);

  const startListening = useCallback(() => {
    if (!SpeechRecognition) {
      setSpeechError('Live microphone listening works best in Google Chrome or Microsoft Edge. You can type what the caller says below.');
      return;
    }

    setSpeechError('');
    shouldListenRef.current = true;
    setIsListening(true);

    const createAndStart = () => {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = langRef.current;

      recognition.onresult = (event) => {
        let nextFinal = '';
        let nextInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            nextFinal += `${piece} `;
          } else {
            nextInterim += piece;
          }
        }
        if (nextFinal) {
          setFinalTranscript((prev) => `${prev}${nextFinal}`.trimStart());
        }
        setInterimTranscript(nextInterim);
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError('Microphone access was blocked. Allow the microphone in your browser or type what the caller says below.');
          shouldListenRef.current = false;
          setIsListening(false);
        } else if (event.error === 'no-speech') {
          // Normal pause on call; onend will restart cleanly
        } else if (event.error !== 'aborted') {
          setSpeechError('Could not hear clearly. Make sure your phone is on speaker.');
        }
      };

      recognition.onend = () => {
        if (shouldListenRef.current) {
          try {
            recognition.start();
          } catch {
            shouldListenRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        shouldListenRef.current = false;
        setIsListening(false);
      }
    };

    createAndStart();
  }, [SpeechRecognition]);

  const resetTranscript = useCallback(() => {
    setFinalTranscript('');
    setInterimTranscript('');
    setSpeechError('');
  }, []);

  useEffect(() => {
    if (shouldListenRef.current && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // onend will restart with the updated langRef.current
      }
    }
  }, [lang]);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Cleanup safely
        }
      }
    };
  }, []);

  const combinedTranscript = `${finalTranscript} ${interimTranscript}`.trim();

  return {
    isSupported,
    isListening,
    transcript: combinedTranscript,
    speechError,
    startListening,
    stopListening,
    resetTranscript,
  };
}
