import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Mic,
  MicOff,
  PlusCircle,
  Send,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AiAssistantResponse } from '../types.ts';

interface AiAssistantViewProps {
  onSuggestPrefill: (itemName: string) => void;
  onOpenMap: () => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  response?: AiAssistantResponse;
}

const SUGGESTED_QUESTIONS = [
  'Where do I throw a banana peel?',
  'How should I dispose of a greasy pizza box?',
  'Where do I throw a broken ceramic mug?',
  'What do I do with expired tablets?',
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  onSuggestPrefill,
  onOpenMap,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello! Ask or speak any waste disposal question for GLA University, Mathura. Verified SQLite items appear in neon green; unknown queries show a clearly labelled Mock AI estimate.',
    },
  ]);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text: string) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-IN';
      utterance.rate = 1.02;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || thinking) return;

    // Handle special follow-up shortcut directly
    if (trimmed.toLowerCase().startsWith('suggest this item')) {
      const lastUnknown = [...messages].reverse().find((m) => m.response && !m.response.verified);
      onSuggestPrefill(lastUnknown?.response?.query || '');
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    try {
      const [res] = await Promise.all([
        fetch('/api/ai-assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: trimmed }),
        }),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);
      const data: AiAssistantResponse = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: data.spoken_reply,
          response: data,
        },
      ]);

      speakText(data.spoken_reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: 'Unable to reach the EcoGuide server right now. Please try again.',
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const toggleMicInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      onNotify('Web Speech API is unavailable in this browser. Type your question instead.', 'warning');
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          askQuestion(transcript.trim());
        }
      };
      recognition.onerror = () => {
        setListening(false);
        onNotify('Could not hear voice clearly. Try typing or check mic permissions.', 'warning');
      };
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const toggleMute = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    onNotify(next ? 'Spoken AI replies enabled' : 'Spoken AI replies muted', 'info');
  };

  const orbActive = thinking || speaking || listening;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch view-transition">
      {/* Left Panel: Glowing AI Orb + Waveform + Suggested Questions */}
      <aside className="lg:col-span-4 tech-card rounded-2xl p-5 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#E6EDF3]">AI Voice Assistant</h1>
              <p className="text-xs text-[#9BA7B4] mt-0.5">
                Text + Speech-to-Text + Spoken Replies
              </p>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={voiceEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                voiceEnabled
                  ? 'border-[#00D9FF]/45 bg-[#00D9FF]/15 text-[#00D9FF]'
                  : 'border-white/15 bg-[#080B10] text-[#9BA7B4]'
              }`}
            >
              {voiceEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Speak On
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  Muted
                </>
              )}
            </button>
          </div>

          {/* Glowing Animated AI Orb + Voice Waveform */}
          <div className="rounded-2xl border border-[#00D9FF]/25 bg-[#080B10]/90 p-5 flex flex-col items-center gap-4">
            <div
              className={`w-20 h-20 rounded-full bg-gradient-to-br from-[#39FF88] via-[#00D9FF] to-[#0891b2] flex items-center justify-center transition-transform ${
                orbActive ? 'ai-orb-active' : 'shadow-[0_0_20px_rgba(0,217,255,0.22)]'
              }`}
            >
              <Bot className="w-9 h-9 text-[#080B10]" aria-hidden="true" />
            </div>

            {/* Animated Voice Waveform Bars */}
            <div className="flex items-center justify-center gap-1.5 h-6" aria-hidden="true">
              {[0, 120, 240, 80, 180, 60, 200].map((delay, idx) => (
                <span
                  key={idx}
                  style={{ animationDelay: `${delay}ms` }}
                  className={`w-1 rounded-full bg-[#00D9FF] transition-all ${
                    orbActive ? 'h-5 waveform-bar' : 'h-1.5 opacity-40'
                  }`}
                />
              ))}
            </div>

            <p className="text-xs font-mono-tabular text-[#9BA7B4]">
              {listening
                ? 'Listening for voice query...'
                : thinking
                ? 'Searching campus SQLite...'
                : speaking
                ? 'Speaking disposal guidance...'
                : 'Ready · Click mic or type below'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#9BA7B4]">Suggested Questions</p>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                disabled={thinking}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#080B10]/70 text-xs font-medium text-[#E6EDF3] hover:border-[#39FF88]/60 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Chat Panel */}
      <section className="lg:col-span-8 tech-card rounded-2xl flex flex-col min-h-[580px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[620px]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.sender === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-[#00D9FF]/15 border border-[#00D9FF]/35 flex items-center justify-center shrink-0 text-[#00D9FF]">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-sm space-y-3 ${
                  msg.sender === 'user'
                    ? 'bg-[#39FF88] text-[#080B10] font-semibold'
                    : 'border border-white/10 bg-[#080B10]/90 text-[#E6EDF3]'
                }`}
              >
                {msg.response && (
                  <div className="flex flex-wrap items-center gap-2 text-xs pb-2 border-b border-white/10">
                    {msg.response.verified ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#39FF88]">
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        {msg.response.verification_status}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        {msg.response.verification_status}
                      </span>
                    )}
                    <span className="text-[#9BA7B4]/40" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-[#00D9FF]">{msg.response.confidence}</span>
                  </div>
                )}

                <p className="leading-relaxed">{msg.text}</p>

                {msg.response && (
                  <>
                    {/* Step-by-step disposal guidance */}
                    {msg.response.step_by_step.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-xs font-semibold text-[#00D9FF]">Step-by-Step Guidance</p>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-[#9BA7B4]">
                          {msg.response.step_by_step.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    <p className="text-xs text-amber-200/90">
                      <span className="font-semibold">Warnings:</span> {msg.response.warnings}
                    </p>

                    {msg.response.matching_bins.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#E6EDF3]">
                            Campus Zones ({msg.response.matching_bins.length})
                          </span>
                          <button
                            type="button"
                            onClick={onOpenMap}
                            className="text-[#39FF88] font-semibold hover:underline"
                          >
                            View on Map
                          </button>
                        </div>
                        <p className="text-xs text-[#9BA7B4]">
                          {msg.response.matching_bins.map((b) => b.location_name).join(' · ')}
                        </p>
                      </div>
                    )}

                    {/* Follow-up Question Chips */}
                    {msg.response.follow_up_questions.length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-1.5">
                        {msg.response.follow_up_questions.map((fq) => (
                          <button
                            key={fq}
                            type="button"
                            onClick={() => askQuestion(fq)}
                            className="px-2.5 py-1 rounded-lg border border-[#00D9FF]/30 bg-[#171D26] text-[11px] font-medium text-[#00D9FF] hover:border-[#00D9FF] transition-colors"
                          >
                            {fq}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA7B4]">
                      <span>Source: {msg.response.source}</span>
                      {!msg.response.verified && (
                        <button
                          type="button"
                          onClick={() => onSuggestPrefill(msg.response!.query)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 transition-colors"
                        >
                          <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Suggest this item
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {msg.sender === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-[#39FF88]/15 border border-[#39FF88]/30 flex items-center justify-center shrink-0 text-[#39FF88]">
                  <User className="w-4 h-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {thinking && (
            <div className="flex items-center gap-3 pl-11">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#00D9FF]/25 bg-[#080B10]/90 px-4 py-2.5 text-xs text-[#9BA7B4]">
                <span>EcoGuide AI is thinking</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-[#00D9FF]" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-[#00D9FF]" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-[#00D9FF]" />
                </span>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="p-4 border-t border-white/10 flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={toggleMicInput}
            aria-label={listening ? 'Stop voice input' : 'Speak question'}
            className={`relative p-2.5 rounded-xl border transition-colors shrink-0 ${
              listening
                ? 'bg-rose-500 border-rose-400 text-white'
                : 'bg-[#080B10] border-[#00D9FF]/35 text-[#00D9FF] hover:border-[#00D9FF]'
            }`}
          >
            {listening && (
              <span
                className="absolute inset-0 rounded-xl border-2 border-rose-400 radar-pulse-ring pointer-events-none"
                aria-hidden="true"
              />
            )}
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask or speak (e.g., Where do I throw a broken ceramic mug?)..."
            aria-label="Ask AI Voice Assistant"
            className="flex-1 px-4 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3] placeholder-[#9BA7B4]/60 focus:outline-none focus:border-[#00D9FF]"
          />

          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] text-sm font-bold hover:bg-[#6dffaa] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
};
