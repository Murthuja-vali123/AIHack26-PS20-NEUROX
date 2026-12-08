import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useVoiceAssistant } from '../contexts/VoiceAssistantContext';
import { LanguageCode } from '../types';

const DEFAULT_PROMPTS: Record<LanguageCode, string[]> = {
  en: [
    'Is the air safe today?',
    'What does PM2.5 mean?',
    'Will air get better tomorrow?',
    'What is photosynthesis?',
  ],
  te: [
    'ఈ రోజు గాలి సురక్షితంగా ఉందా?',
    'PM2.5 అంటే ఏమిటి?',
    'రేపు గాలి ఎలా ఉండవచ్చు?',
  ],
  hi: [
    'क्या आज हवा सुरक्षित है?',
    'PM2.5 क्या होता है?',
    'कल हवा कैसी रहेगी?',
  ],
};

function shortVoiceLabel(v: SpeechSynthesisVoice): string {
  return v.name
    .replace(/^Microsoft\s+/i, '')
    .replace(/\s+Online\s*\(Natural\)/i, ' (Natural)')
    .replace(/\s+Desktop/i, '')
    .slice(0, 28);
}

export const VoiceAssistantWidget: React.FC = () => {
  const navigate = useNavigate();
  const {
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
    sendMessage,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
    clearHistory,
  } = useVoiceAssistant();

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || isLoading) return;
    void sendMessage(draftText);
  };

  const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const activePrompts =
    latestAssistant?.followUpPrompts && latestAssistant.followUpPrompts.length > 0
      ? latestAssistant.followUpPrompts
      : DEFAULT_PROMPTS[language];

  const widget = (
    <div
      style={{ position: 'fixed', bottom: '20px', right: '20px', zIndex: 1500 }}
      className="flex flex-col items-end gap-3 pointer-events-none"
    >
      {/* Expanded Voice Assistant Panel (Navy / Sky-Blue / Cyan System) */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="BreatheIQ Voice Assistant"
          className="pointer-events-auto w-[370px] max-w-[calc(100vw-24px)] h-[545px] max-h-[calc(100vh-100px)] flex flex-col rounded-2xl border border-sky-400/35 bg-[#0A192F]/95 text-[#F0F9FF] shadow-[0_24px_60px_rgba(2,12,27,0.8)] backdrop-blur-xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#0F2744] to-[#0B1D36] border-b border-sky-400/25">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-sky-300">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-white truncate">
                  BreatheIQ Voice Assistant
                </h2>
                <p className="text-[10px] text-sky-300/90 truncate">
                  {isListening
                    ? 'Listening to you...'
                    : isSpeaking
                    ? 'Speaking naturally...'
                    : 'Ask any question by voice or text'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                aria-label={isMuted ? 'Unmute voice replies' : 'Mute voice replies'}
                title={isMuted ? 'Unmute voice' : 'Mute voice'}
                className={`p-1.5 rounded-lg border transition-colors ${
                  isMuted
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                    : 'border-sky-400/20 text-sky-200 hover:bg-sky-400/15'
                }`}
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  aria-label="Stop speaking"
                  title="Stop speaking"
                  className="p-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              )}

              <button
                type="button"
                onClick={clearHistory}
                aria-label="Reset conversation"
                title="Clear conversation"
                className="p-1.5 rounded-lg text-sky-200/80 hover:text-white hover:bg-sky-400/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close voice assistant"
                className="p-1.5 rounded-lg text-sky-200/80 hover:text-white hover:bg-sky-400/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Language, Human Voice Picker & Hands-Free Controls */}
          <div className="px-3.5 py-2 bg-[#0D213D]/85 border-b border-sky-400/15 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-sky-200">
                <span>Lang:</span>
                <select
                  aria-label="Voice assistant language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="rounded-lg bg-[#081529] border border-sky-400/30 px-2 py-0.5 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="te">Telugu (తెలుగు)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </label>

              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-1 text-sky-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={voiceMode}
                    onChange={(e) => setVoiceMode(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-400"
                  />
                  <span>Speak</span>
                </label>
                <label
                  className="inline-flex items-center gap-1 text-sky-200 cursor-pointer select-none"
                  title="Automatically listen again after the assistant finishes speaking"
                >
                  <input
                    type="checkbox"
                    checked={handsFreeLoop}
                    onChange={(e) => setHandsFreeLoop(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-400"
                  />
                  <span>2-Way Loop</span>
                </label>
              </div>
            </div>

            {availableVoices.length > 0 && (
              <div className="flex items-center gap-1.5 text-sky-200/90">
                <span className="shrink-0">Voice:</span>
                <select
                  aria-label="Select human voice"
                  value={selectedVoiceUri}
                  onChange={(e) => setSelectedVoiceUri(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg bg-[#081529] border border-sky-400/30 px-2 py-0.5 text-[10px] text-white focus:border-cyan-400 focus:outline-none truncate"
                >
                  {availableVoices.slice(0, 12).map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {shortVoiceLabel(v)} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-sky-500 to-cyan-500 text-[#051526] font-medium'
                      : 'bg-[#12294A] border border-sky-400/25 text-sky-50'
                  }`}
                >
                  <p>{m.text}</p>

                  {m.role === 'assistant' && (
                    <div className="mt-2 pt-1.5 border-t border-sky-300/15 flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-200/80">
                      <span>{m.dataType}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakText(m.spokenText || m.text, m.language)}
                          className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                          aria-label="Play spoken answer"
                        >
                          <Volume2 className="h-3 w-3" />
                          Listen
                        </button>
                        {m.suggestedRoute && (
                          <button
                            type="button"
                            onClick={() => navigate(m.suggestedRoute!)}
                            className="inline-flex items-center gap-0.5 rounded-md bg-cyan-400/15 border border-cyan-400/40 px-1.5 py-0.5 text-cyan-200 hover:bg-cyan-400/25"
                          >
                            Open page
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start">
                <div className="rounded-2xl bg-[#12294A] border border-sky-400/25 px-3.5 py-2 text-xs text-sky-200 animate-pulse">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Dynamic Follow-up & Quick Question Chips */}
          <div className="px-3.5 pb-2 flex items-center gap-1.5 overflow-x-auto">
            {activePrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="shrink-0 rounded-full border border-sky-400/30 bg-[#102542] px-2.5 py-1 text-[10px] text-sky-100 hover:border-cyan-300 hover:bg-[#173359]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Mic Status / Error Notice */}
          {(micError || isListening) && (
            <div
              role="status"
              className={`mx-3.5 mb-2 rounded-xl px-3 py-1.5 text-[11px] border ${
                micError
                  ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                  : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
              }`}
            >
              {micError
                ? micError
                : `Listening (${language.toUpperCase()})... Speak naturally, I'll respond when you pause.`}
            </div>
          )}

          {/* Input & Microphone Controls */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#081426] border-t border-sky-400/20 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              aria-label={isListening ? 'Stop microphone' : 'Start voice input'}
              title={
                speechSupported
                  ? isListening
                    ? 'Stop listening'
                    : 'Tap to speak'
                  : 'Voice input unsupported in this browser — type below'
              }
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all ${
                isListening
                  ? 'border-cyan-300 bg-cyan-400 text-[#051526] animate-pulse'
                  : 'border-sky-400/35 bg-[#102542] text-sky-200 hover:border-cyan-400 hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Ask anything or tap mic to talk..."
              aria-label="Ask BreatheIQ Voice Assistant"
              className="flex-1 min-w-0 rounded-xl bg-[#0F223D] border border-sky-400/25 px-3 py-2 text-xs text-white placeholder:text-sky-300/60 focus:border-cyan-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!draftText.trim() || isLoading}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-cyan-400 text-[#051526] font-semibold hover:brightness-110 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      {/* Small Fixed Floating Button at Bottom-Right Corner (Never Scrolls) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close BreatheIQ Voice Assistant' : 'Open BreatheIQ Voice Assistant'}
        aria-expanded={isOpen}
        title="BreatheIQ Voice Assistant"
        className="pointer-events-auto group flex h-12 w-12 items-center justify-center rounded-full border border-sky-300/50 bg-gradient-to-br from-[#0F2B4D] via-[#0B2545] to-[#06B6D4] text-white shadow-[0_10px_28px_rgba(6,182,212,0.42)] hover:scale-105 active:scale-95 transition-transform"
      >
        {isOpen ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Mic className="h-5 w-5 text-cyan-200 group-hover:text-white" aria-hidden="true" />
        )}
      </button>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(widget, document.body) : null;
};
