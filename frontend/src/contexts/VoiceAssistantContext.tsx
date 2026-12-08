import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';
import { LanguageCode, TrafficEmissionsResult, WhatIfScenarioResult } from '../types';

export interface VoiceMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenText?: string;
  language: LanguageCode;
  dataType?: string;
  disclaimer?: string;
  suggestedRoute?: string | null;
  followUpPrompts?: string[];
  timestamp: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceAssistantContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  messages: VoiceMessage[];
  draftText: string;
  setDraftText: (t: string) => void;
  isListening: boolean;
  isSpeaking: boolean;
  isLoading: boolean;
  isMuted: boolean;
  setIsMuted: (m: boolean) => void;
  voiceMode: boolean;
  setVoiceMode: (v: boolean) => void;
  handsFreeLoop: boolean;
  setHandsFreeLoop: (v: boolean) => void;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceUri: string;
  setSelectedVoiceUri: (uri: string) => void;
  micError: string | null;
  speechSupported: boolean;
  ttsSupported: boolean;
  setTrafficContext: (res: TrafficEmissionsResult | null) => void;
  setWhatIfContext: (res: WhatIfScenarioResult | null) => void;
  sendMessage: (
    text: string,
    overrideContext?: Record<string, unknown>
  ) => Promise<void>;
  explainMetricWithVoice: (metricKey: string, label: string) => Promise<void>;
  startListening: () => void;
  stopListening: () => void;
  speakText: (text: string, lang?: LanguageCode) => void;
  stopSpeaking: () => void;
  clearHistory: () => void;
}

const VoiceAssistantContext = createContext<VoiceAssistantContextValue | undefined>(undefined);

const LANG_LOCALES: Record<LanguageCode, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

const INITIAL_GREETING: Record<LanguageCode, string> = {
  en: 'Hi there! I am the BreatheIQ Voice Assistant. Ask me anything—check today’s air in any city, understand health risks, forecast tomorrow, or ask general questions.',
  te: 'నమస్కారం! నేను BreatheIQ వాయిస్ అసిస్టెంట్. ఏ నగరపు గాలి నాణ్యతైనా, ఆరోగ్య సూచనలైనా, రేపటి అంచనా లేదా ఇతర ప్రశ్నలైనా నన్ను అడగండి.',
  hi: 'नमस्ते! मैं BreatheIQ वॉइस असिस्टेंट हूँ। मुझसे किसी भी शहर की हवा, स्वास्थ्य सुझाव, कल का पूर्वानुमान या कोई भी सवाल पूछें।',
};

/** Score OS/browser voices so Natural / Neural / Google human voices are picked first. */
function scoreHumanVoice(v: SpeechSynthesisVoice, lang: LanguageCode): number {
  const name = v.name.toLowerCase();
  const vLang = v.lang.toLowerCase();
  let score = 0;

  if (vLang.startsWith(lang)) score += 120;
  else if (lang === 'en' && vLang.startsWith('en')) score += 100;
  else if (vLang.includes('en')) score += 20;

  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 150;
  if (name.includes('google')) score += 90;
  if (
    name.includes('aria') ||
    name.includes('jenny') ||
    name.includes('neerja') ||
    name.includes('swara') ||
    name.includes('shruti') ||
    name.includes('mohan') ||
    name.includes('samantha') ||
    name.includes('ava')
  ) {
    score += 40;
  }
  if (vLang.includes('en-in') && lang === 'en') score += 25;
  if (name.includes('espeak') || name.includes('robot')) score -= 100;
  return score;
}

export const VoiceAssistantProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { selectedCity, profile } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>(profile?.language || 'en');
  const [messages, setMessages] = useState<VoiceMessage[]>([
    {
      id: 'welcome-voice',
      role: 'assistant',
      text: INITIAL_GREETING[profile?.language || 'en'],
      spokenText: INITIAL_GREETING[profile?.language || 'en'],
      language: profile?.language || 'en',
      dataType: 'Voice Assistant ready',
      followUpPrompts: [
        'Is the air safe today?',
        'What does PM2.5 mean?',
        'What will tomorrow look like?',
      ],
      timestamp: new Date().toISOString(),
    },
  ]);

  const [draftText, setDraftText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [voiceMode, setVoiceMode] = useState(true);
  const [handsFreeLoop, setHandsFreeLoop] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [micError, setMicError] = useState<string | null>(null);

  const [trafficContext, setTrafficContext] = useState<TrafficEmissionsResult | null>(null);
  const [whatIfContext, setWhatIfContext] = useState<WhatIfScenarioResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const latestTranscriptRef = useRef<string>('');
  const speakCancelledRef = useRef<boolean>(false);
  const startListeningRef = useRef<() => void>(() => {});
  const sendMessageRef = useRef<(t: string) => Promise<void>>(async () => {});

  const SpeechRecCtor =
    typeof window !== 'undefined'
      ? (window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
        }).SpeechRecognition ||
        (window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
        }).webkitSpeechRecognition
      : undefined;

  const speechSupported = Boolean(SpeechRecCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Load & rank natural human voices asynchronously when browser populates them
  useEffect(() => {
    if (!ttsSupported) return;
    const refreshVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (!list.length) return;
      const sorted = [...list].sort(
        (a, b) => scoreHumanVoice(b, language) - scoreHumanVoice(a, language)
      );
      setAvailableVoices(sorted);
      setSelectedVoiceUri((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) return prev;
        return sorted[0]?.voiceURI || '';
      });
    };

    refreshVoices();
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
    };
  }, [ttsSupported, language]);

  // Re-pick best natural voice whenever language changes
  useEffect(() => {
    if (!availableVoices.length) return;
    const sorted = [...availableVoices].sort(
      (a, b) => scoreHumanVoice(b, language) - scoreHumanVoice(a, language)
    );
    setAvailableVoices(sorted);
    if (sorted[0]) setSelectedVoiceUri(sorted[0].voiceURI);
  }, [language]);

  useEffect(() => {
    if (profile?.language && profile.language !== language) {
      setLanguage(profile.language);
    }
  }, [profile?.language]);

  const stopSpeaking = useCallback(() => {
    speakCancelledRef.current = true;
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [ttsSupported]);

  /** Speak sentence-by-sentence using the top-ranked human voice for natural prosody. */
  const speakText = useCallback(
    (text: string, lang: LanguageCode = language, onDone?: () => void) => {
      if (!ttsSupported || isMuted || !text.trim()) {
        onDone?.();
        return;
      }
      try {
        speakCancelledRef.current = false;
        window.speechSynthesis.cancel();

        const voices = window.speechSynthesis.getVoices();
        const chosenVoice =
          voices.find((v) => v.voiceURI === selectedVoiceUri) ||
          [...voices].sort((a, b) => scoreHumanVoice(b, lang) - scoreHumanVoice(a, lang))[0];

        const chunks = text
          .split(/(?<=[.!?।])\s+/)
          .map((c) => c.trim())
          .filter(Boolean);
        if (!chunks.length) chunks.push(text.trim());

        let idx = 0;
        const speakNext = () => {
          if (speakCancelledRef.current || idx >= chunks.length) {
            setIsSpeaking(false);
            if (!speakCancelledRef.current) onDone?.();
            return;
          }
          const utterance = new SpeechSynthesisUtterance(chunks[idx]);
          utterance.lang = chosenVoice?.lang || LANG_LOCALES[lang] || 'en-IN';
          if (chosenVoice) utterance.voice = chosenVoice;
          // Conversational human cadence (slight pitch warmth & relaxed rate)
          utterance.rate = 0.96;
          utterance.pitch = 1.03;

          utterance.onstart = () => setIsSpeaking(true);
          utterance.onend = () => {
            idx += 1;
            speakNext();
          };
          utterance.onerror = () => {
            setIsSpeaking(false);
          };
          window.speechSynthesis.speak(utterance);
        };

        speakNext();
      } catch {
        setIsSpeaking(false);
      }
    },
    [ttsSupported, isMuted, language, selectedVoiceUri]
  );

  useEffect(() => {
    if (isMuted) stopSpeaking();
  }, [isMuted, stopSpeaking]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setMicError(null);
    stopSpeaking();
    latestTranscriptRef.current = '';

    if (!SpeechRecCtor) {
      setMicError(
        'Voice input is not supported in this browser. Please type your question below.'
      );
      return;
    }

    try {
      const rec = new SpeechRecCtor();
      rec.lang = LANG_LOCALES[language] || 'en-IN';
      rec.continuous = false;
      rec.interimResults = true;

      rec.onresult = (ev) => {
        let transcript = '';
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0].transcript;
        }
        const cleaned = transcript.trim();
        latestTranscriptRef.current = cleaned;
        setDraftText(cleaned);
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        latestTranscriptRef.current = '';
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setMicError(
            'Microphone permission was denied. Allow mic access in your browser or type your question below.'
          );
        } else if (ev.error === 'no-speech') {
          setMicError('No speech was heard. Tap the microphone again or type your question.');
        } else {
          setMicError(`Microphone unavailable (${ev.error}). You can type your question below.`);
        }
      };

      rec.onend = () => {
        setIsListening(false);
        const spoken = latestTranscriptRef.current.trim();
        latestTranscriptRef.current = '';
        // In interactive voice mode, automatically send what the user spoke!
        if (spoken && voiceMode) {
          void sendMessageRef.current(spoken);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setMicError('Unable to access microphone. Please type your question below.');
    }
  }, [SpeechRecCtor, language, stopSpeaking, voiceMode]);

  startListeningRef.current = startListening;

  const sendMessage = useCallback(
    async (text: string, overrideContext?: Record<string, unknown>) => {
      const clean = text.trim();
      if (!clean) return;

      stopListening();
      stopSpeaking();

      const userMsg: VoiceMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
        language,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setDraftText('');
      setIsLoading(true);

      try {
        const res = await api.askVoiceAssistant({
          message: clean,
          language,
          city: selectedCity.name,
          latitude: selectedCity.latitude,
          longitude: selectedCity.longitude,
          context_snapshot: {
            traffic_result: trafficContext,
            what_if_result: whatIfContext,
            ...(overrideContext || {}),
          },
        });

        const botMsg: VoiceMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          spokenText: res.spoken_text,
          language,
          dataType: res.data_type,
          disclaimer: res.disclaimer,
          suggestedRoute: res.suggested_route,
          followUpPrompts: res.follow_up_prompts,
          timestamp: res.timestamp,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (voiceMode && !isMuted) {
          speakText(res.spoken_text || res.reply, language, () => {
            if (handsFreeLoop && speechSupported) {
              setTimeout(() => startListeningRef.current(), 350);
            }
          });
        }
      } catch (err) {
        const errText =
          err instanceof Error
            ? `I could not reach the BreatheIQ service right now (${err.message}). Please check the backend server or try again.`
            : 'I could not reach the BreatheIQ service right now. Please try again.';
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: errText,
            spokenText: errText,
            language,
            dataType: 'Connection fallback',
            timestamp: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [
      language,
      selectedCity,
      trafficContext,
      whatIfContext,
      voiceMode,
      isMuted,
      handsFreeLoop,
      speechSupported,
      speakText,
      stopListening,
      stopSpeaking,
    ]
  );

  sendMessageRef.current = sendMessage;

  const explainMetricWithVoice = useCallback(
    async (metricKey: string, label: string) => {
      setIsOpen(true);
      await sendMessage(`Explain ${label} for ${selectedCity.name}`, {
        explain_metric: metricKey,
      });
    },
    [selectedCity.name, sendMessage]
  );

  const clearHistory = useCallback(() => {
    stopSpeaking();
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: INITIAL_GREETING[language],
        spokenText: INITIAL_GREETING[language],
        language,
        dataType: 'Voice Assistant ready',
        followUpPrompts: [
          'Is the air safe today?',
          'What does PM2.5 mean?',
          'What will tomorrow look like?',
        ],
        timestamp: new Date().toISOString(),
      },
    ]);
  }, [language, stopSpeaking]);

  return (
    <VoiceAssistantContext.Provider
      value={{
        isOpen,
        setIsOpen,
        language,
        setLanguage,
        messages,
        draftText,
        setDraftText,
        isListening,
        isSpeaking,
        isLoading,
        isMuted,
        setIsMuted,
        voiceMode,
        setVoiceMode,
        handsFreeLoop,
        setHandsFreeLoop,
        availableVoices,
        selectedVoiceUri,
        setSelectedVoiceUri,
        micError,
        speechSupported,
        ttsSupported,
        setTrafficContext,
        setWhatIfContext,
        sendMessage,
        explainMetricWithVoice,
        startListening,
        stopListening,
        speakText,
        stopSpeaking,
        clearHistory,
      }}
    >
      {children}
    </VoiceAssistantContext.Provider>
  );
};

export function useVoiceAssistant() {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) throw new Error('useVoiceAssistant must be used inside VoiceAssistantProvider');
  return ctx;
}
