import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  History,
  Mic,
  MicOff,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { AiAssistantResponse, WasteCategory, WasteItem } from '../types.ts';
import { CATEGORY_META, WASTE_CATEGORIES } from '../utils/waste.ts';
import { SpotlightCard } from './SpotlightCard.tsx';
import { WasteIllustration } from './WasteIllustration.tsx';

interface SmartSearchViewProps {
  initialQuery?: string;
  initialCategory?: 'All' | WasteCategory;
  allItems: WasteItem[];
  onSelectItem: (item: WasteItem) => void;
  onSuggestPrefill: (itemName: string) => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

const RECENT_STORAGE_KEY = 'ecoguide_recent_searches_v1';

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

export const SmartSearchView: React.FC<SmartSearchViewProps> = ({
  initialQuery = '',
  initialCategory = 'All',
  allItems,
  onSelectItem,
  onSuggestPrefill,
  onNotify,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<'All' | WasteCategory>(initialCategory);
  const [items, setItems] = useState<WasteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [fallbackEstimate, setFallbackEstimate] = useState<AiAssistantResponse | null>(null);

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      return saved ? JSON.parse(saved) : ['Banana Peel', 'Greasy Pizza Box', 'Used AA / AAA Battery'];
    } catch {
      return ['Banana Peel', 'Greasy Pizza Box'];
    }
  });

  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  };

  // Auto-suggestions matching name, keywords, or alternative_names
  const autoSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allItems
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.alternative_names.some((a) => a.toLowerCase().includes(q)) ||
          item.keywords.some((k) => k.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [allItems, query]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category !== 'All') params.set('category', category);

        const res = await fetch(`/api/waste-items?${params.toString()}`, {
          signal: controller.signal,
        });
        const data: WasteItem[] = res.ok ? await res.json() : [];
        setItems(data);

        if (data.length === 0 && query.trim().length >= 2) {
          const aiRes = await fetch('/api/ai-assistant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: query.trim() }),
            signal: controller.signal,
          });
          if (aiRes.ok) {
            setFallbackEstimate(await aiRes.json());
          } else {
            setFallbackEstimate(null);
          }
        } else {
          setFallbackEstimate(null);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setItems([]);
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, category]);

  const toggleVoiceSearch = () => {
    setVoiceMessage(null);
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
      const msg = 'Voice search requires Chrome or Edge Web Speech API. Type your waste item instead.';
      setVoiceMessage(msg);
      onNotify(msg, 'warning');
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const spokenText = event.results?.[0]?.[0]?.transcript || '';
        if (spokenText.trim()) {
          const clean = spokenText.trim();
          setQuery(clean);
          setCategory('All');
          saveRecentSearch(clean);
          onNotify(`Heard "${clean}"`, 'info');
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        const msg =
          event.error === 'not-allowed'
            ? 'Microphone permission denied. Allow mic access or type your query.'
            : 'Could not capture voice clearly. Please try again.';
        setVoiceMessage(msg);
        onNotify(msg, 'warning');
      };

      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage('Voice recognition could not start in this browser context.');
    }
  };

  const handleClearRecents = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    onNotify('Cleared recent searches', 'info');
  };

  return (
    <div className="space-y-6 view-transition">
      <section className="tech-card rounded-2xl p-6 space-y-5 relative z-20">
        <div>
          <h1 className="text-2xl font-bold text-[#E6EDF3]">Smart Waste Search</h1>
          <p className="mt-1 text-sm text-[#9BA7B4]">
            Search across item names, keywords, and alternative names with voice input and 13 category filters.
          </p>
        </div>

        {/* Search Bar + Auto-Suggestions Dropdown + Voice Button */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#9BA7B4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  saveRecentSearch(query);
                  setShowSuggestions(false);
                }
              }}
              placeholder="Search items, keywords, or local names (e.g., Banana Peel, kela chilka, PET bottle)..."
              aria-label="Search waste items"
              className="w-full pl-10 pr-10 py-3 rounded-xl border border-[#39FF88]/25 bg-[#080B10] text-[#E6EDF3] placeholder-[#9BA7B4]/60 text-sm focus:outline-none focus:border-[#39FF88] focus:ring-2 focus:ring-[#39FF88]/25"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#9BA7B4] hover:text-[#E6EDF3]"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Live Auto-Suggestions Dropdown */}
            {showSuggestions && query.trim().length > 0 && autoSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-[#00D9FF]/35 bg-[#171D26] shadow-2xl overflow-hidden z-30">
                {autoSuggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onMouseDown={() => {
                      setQuery(s.name);
                      saveRecentSearch(s.name);
                      setShowSuggestions(false);
                    }}
                    className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-white/5 border-b border-white/5 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#E6EDF3] truncate">{s.name}</p>
                      <p className="text-[11px] text-[#9BA7B4] truncate">
                        {s.alternative_names.slice(0, 2).join(', ')}
                      </p>
                    </div>
                    <span className={`text-[11px] font-semibold shrink-0 ${CATEGORY_META[s.category].textClass}`}>
                      {s.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleVoiceSearch}
            className={`relative inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
              listening
                ? 'bg-rose-500 text-white hover:bg-rose-600'
                : 'bg-[#39FF88] text-[#080B10] hover:bg-[#6dffaa]'
            }`}
          >
            {listening && (
              <span
                className="absolute inset-0 rounded-xl border-2 border-rose-400 radar-pulse-ring pointer-events-none"
                aria-hidden="true"
              />
            )}
            {listening ? (
              <>
                <MicOff className="w-4 h-4" aria-hidden="true" />
                Listening...
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                Voice Search
              </>
            )}
          </button>
        </div>

        {voiceMessage && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-950/35 px-4 py-3 text-xs text-amber-200">
            {voiceMessage}
          </div>
        )}

        {/* Recent Searches (localStorage) */}
        {recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9BA7B4]">
                <History className="w-3.5 h-3.5 text-[#00D9FF]" aria-hidden="true" />
                Recent:
              </span>
              {recentSearches.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setQuery(chip);
                    setCategory('All');
                  }}
                  className="px-3 py-1 rounded-lg text-xs font-medium border border-[#00D9FF]/25 bg-[#080B10] text-[#E6EDF3] hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
                >
                  {chip}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleClearRecents}
              className="inline-flex items-center gap-1 text-xs text-[#9BA7B4] hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        )}

        {/* 13 Category Filter Pills */}
        <div
          role="tablist"
          aria-label="Filter across 13 waste categories"
          className="flex flex-wrap items-center gap-1.5"
        >
          {WASTE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/45'
                    : 'bg-[#080B10]/70 text-[#9BA7B4] border border-white/10 hover:text-[#E6EDF3]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl border border-white/10 bg-[#171D26]/60 animate-pulse"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const meta = CATEGORY_META[item.category];
            return (
              <SpotlightCard
                key={item.id}
                onClick={() => {
                  saveRecentSearch(item.name);
                  onSelectItem(item);
                }}
                className="p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <WasteIllustration icon={item.icon} className="w-12 h-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                        <span className={`w-2 h-2 rounded-full ${meta.accentDotClass}`} aria-hidden="true" />
                        {item.category}
                      </span>
                      <span className="text-[#9BA7B4]/40" aria-hidden="true">·</span>
                      <span className="text-[#00D9FF]">{item.dustbin_type}</span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-[#E6EDF3] truncate">{item.name}</h2>
                    {item.alternative_names.length > 0 && (
                      <p className="text-[11px] text-[#00D9FF] mt-0.5 truncate">
                        AKA: {item.alternative_names.join(', ')}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-[#9BA7B4] line-clamp-2 leading-relaxed">
                      <span className="text-[#E6EDF3] font-medium">AI Summary:</span>{' '}
                      {item.short_summary}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA7B4]">
                  <span className="truncate">{item.source}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#39FF88] whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {item.verification_status}
                  </span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      ) : fallbackEstimate && !fallbackEstimate.verified ? (
        <div className="rounded-2xl border border-amber-400/45 bg-amber-950/30 backdrop-blur-md p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>Unverified – Not in Campus Database</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#00D9FF]">{fallbackEstimate.mode}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{fallbackEstimate.confidence}</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-[#E6EDF3]">
                No verified record for &ldquo;{query}&rdquo;
              </h2>
            </div>

            {fallbackEstimate.suggested_category && (
              <span className="text-xs font-semibold text-amber-200 px-3 py-1.5 rounded-lg border border-amber-400/35 bg-amber-950/60">
                Tentative Category: {fallbackEstimate.suggested_category}
              </span>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#E6EDF3]">{fallbackEstimate.spoken_reply}</p>
          <p className="text-xs text-amber-200 font-medium">
            Caution: {fallbackEstimate.warnings}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onSuggestPrefill(query.trim())}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Suggest &lsquo;{query.trim()}&rsquo; to Campus Database
            </button>
          </div>
        </div>
      ) : (
        <div className="tech-card rounded-2xl p-8 text-center text-sm text-[#9BA7B4]">
          No items match this category filter. Try switching back to &ldquo;All&rdquo;.
        </div>
      )}
    </div>
  );
};
