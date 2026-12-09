import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Camera,
  Lightbulb,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { DatabaseSummary, WasteCategory } from '../types.ts';
import { CATEGORY_META, THIRTEEN_CATEGORIES } from '../utils/waste.ts';
import { SpotlightCard } from './SpotlightCard.tsx';
import { WasteIllustration } from './WasteIllustration.tsx';

export type AppView =
  | 'dashboard'
  | 'search'
  | 'assistant'
  | 'scanner'
  | 'map'
  | 'guide'
  | 'suggest'
  | 'database';

interface HomeDashboardProps {
  summary: DatabaseSummary | null;
  onNavigate: (view: AppView) => void;
  onSelectCategory: (category: WasteCategory) => void;
  onQuickDemoBananaPeel: () => void;
}

const HERO_IMAGE_SRC = '/assets/gla-campus.jpg';

const RECYCLING_TIPS = [
  'Empty and rinse food or drink residue before recycling plastic, glass, or metal.',
  'Flatten corrugated boxes so campus bins hold up to 3x more volume.',
  'Separate batteries, cables, and medical items from hostel bins to protect housekeeping staff.',
];

function useCountUp(target: number | undefined, durationMs = 450): string {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (target === undefined) return;
    if (target === 0) {
      setDisplay(0);
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return target === undefined ? '—' : String(display);
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  summary,
  onNavigate,
  onSelectCategory,
  onQuickDemoBananaPeel,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [tipOffset, setTipOffset] = useState(0);

  const wasteCountText = useCountUp(summary?.waste_items_count);
  const binsCountText = useCountUp(summary?.bins_count);
  const verifiedBinsText = useCountUp(summary?.verified_bins_count);
  const suggestionsCountText = useCountUp(summary?.suggestions_count);

  const tipsList = summary?.eco_tips && summary.eco_tips.length > 0 ? summary.eco_tips : [];
  const activeTip =
    tipsList.length > 0
      ? tipsList[tipOffset % tipsList.length]
      : summary?.daily_eco_tip ||
        'Rinse and crush PET bottles before placing them in campus recycling bins.';

  const handleExploreClick = () => {
    const featuresEl = document.getElementById('ecoguide-features-hub');
    if (featuresEl) {
      featuresEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigate('search');
    }
  };

  return (
    <div className="space-y-8 view-transition">
      {/* Authentic GLA University Campus Hero Banner directly below top navigation */}
      <section
        aria-label="GLA University Campus Hero"
        className="relative overflow-hidden rounded-[18px] border border-[rgba(57,255,136,0.35)] bg-[#171D26] shadow-[0_0_32px_rgba(57,255,136,0.14)] min-h-[340px] sm:min-h-[400px] lg:min-h-[440px] flex items-end sm:items-center"
      >
        {!heroImgError ? (
          <img
            src={HERO_IMAGE_SRC}
            alt="GLA University, Mathura campus aerial view showing the main academic complex and green lawns"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-[#171D26] flex items-end justify-end p-5">
            <p className="text-xs font-mono-tabular text-[#9BA7B4]">
              Campus photo missing — add an official photo at public/assets/gla-campus.jpg
            </p>
          </div>
        )}

        {/* Smooth dark gradient overlay for WCAG AA text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(8, 11, 16, 0.88) 0%, rgba(8, 11, 16, 0.68) 52%, rgba(8, 11, 16, 0.48) 100%)',
          }}
        />

        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs sm:text-sm font-medium text-[#00D9FF]">
              GLA University, Mathura · NH-19 Chaumuhan · Campus Center 27.605837, 77.594537
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight text-[#E6EDF3] text-balance">
              Welcome to GLA University
            </h1>
            <p className="text-base sm:text-lg text-[#E6EDF3]/90 leading-relaxed max-w-xl">
              Building a Cleaner and Greener Campus with EcoGuide AI.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExploreClick}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#39FF88] text-[#080B10] font-bold text-sm shadow-[0_0_24px_rgba(57,255,136,0.42)] hover:bg-[#6dffaa] hover:shadow-[0_0_32px_rgba(57,255,136,0.65)] transition-all whitespace-nowrap shrink-0"
              >
                Explore EcoGuide AI
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#080B10]/80 border border-[#00D9FF]/45 text-[#00D9FF] font-semibold text-sm hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                Campus Bin Map
              </button>
            </div>
          </div>

          <p className="text-xs font-mono-tabular text-[#9BA7B4] lg:text-right shrink-0">
            Official Campus View · Smart Segregation Portal
          </p>
        </div>
      </section>

      {/* Main EcoGuide AI Features Hub + Banana Peel Quick Demo */}
      <section
        id="ecoguide-features-hub"
        aria-label="Core EcoGuide AI modules"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch scroll-mt-20"
      >
        <div className="lg:col-span-7 tech-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-[#00D9FF]">
              Core Campus Waste Intelligence Modules
            </p>
            <h2 className="mt-1.5 text-xl font-bold text-[#E6EDF3]">
              Sort campus waste with verified precision and visible AI uncertainty.
            </h2>
            <p className="mt-2 text-sm text-[#9BA7B4] leading-relaxed">
              Look up items across 13 waste categories, talk to the AI Voice Assistant, test the
              Live AI Camera Scanner, or explore the GLA Campus-Only Bin Map with zero GPS prompts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] font-bold text-sm hover:bg-[#6dffaa] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Smart Waste Search
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#080B10]/85 border border-[#00D9FF]/45 text-[#00D9FF] font-semibold text-sm hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              AI Camera Scanner
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#080B10]/70 border border-[#39FF88]/30 text-[#E6EDF3] font-semibold text-sm hover:border-[#39FF88] transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-4 h-4 text-[#39FF88]" aria-hidden="true" />
              AI Voice Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#080B10]/60 border border-white/15 text-[#9BA7B4] hover:text-[#E6EDF3] font-medium text-sm hover:border-[#00D9FF]/50 transition-colors whitespace-nowrap shrink-0"
            >
              <MapPin className="w-4 h-4 text-[#00D9FF]" aria-hidden="true" />
              Campus Bin Map
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 flex">
          <SpotlightCard onClick={onQuickDemoBananaPeel} className="group p-6 w-full flex flex-col justify-center">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <WasteIllustration icon="banana" className="w-14 h-14 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#39FF88] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Demo: Look up Banana Peel
                  </p>
                  <p className="text-base font-bold text-[#E6EDF3] mt-0.5 truncate">
                    Organic / Wet Waste Route
                  </p>
                  <p className="text-xs text-[#9BA7B4] mt-1 leading-relaxed">
                    One-click evaluation flow with AI Summary &amp; campus bin zones
                  </p>
                </div>
              </div>
              <ArrowRight
                className="w-5 h-5 text-[#39FF88] shrink-0 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* Animated Count-Up KPI Grid */}
      <section aria-label="Campus database metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard className="p-5">
          <p className="text-xs font-medium text-[#9BA7B4]">Catalogued Waste Items</p>
          <p className="mt-2 text-3xl font-bold font-mono-tabular text-[#39FF88]">
            {wasteCountText}
          </p>
          <p className="mt-1 text-xs text-[#9BA7B4]">
            Across {summary?.categories_count ?? 13} waste categories
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <p className="text-xs font-medium text-[#9BA7B4]">GLA Campus Bin Zones</p>
          <p className="mt-2 text-3xl font-bold font-mono-tabular text-[#E6EDF3]">
            {binsCountText}
          </p>
          <p className="mt-1 text-xs text-[#9BA7B4]">Academic, hostel &amp; canteen zones</p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <p className="text-xs font-medium text-[#9BA7B4]">Admin-Verified Bins</p>
          <p className="mt-2 text-3xl font-bold font-mono-tabular text-[#00D9FF]">
            {summary ? `${verifiedBinsText} / ${binsCountText}` : '—'}
          </p>
          <p className="mt-1 text-xs text-[#9BA7B4]">Confirmed via Campus Admin Panel</p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <p className="text-xs font-medium text-[#9BA7B4]">Community Suggestions</p>
          <p className="mt-2 text-3xl font-bold font-mono-tabular text-[#E6EDF3]">
            {suggestionsCountText}
          </p>
          <p className="mt-1 text-xs text-[#9BA7B4]">Pending or reviewed by staff</p>
        </SpotlightCard>
      </section>

      {/* Interactive Eco Widgets: Daily Eco Tip + Recycling Tips Strip + Uncertainty Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <SpotlightCard className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#39FF88]">
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
                Daily Eco Tip
              </span>
              <button
                type="button"
                onClick={() => setTipOffset((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#39FF88]/30 bg-[#080B10] text-xs font-semibold text-[#E6EDF3] hover:border-[#39FF88] transition-colors"
              >
                <RefreshCw className="w-3 h-3 text-[#39FF88]" aria-hidden="true" />
                Next Eco Tip
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#E6EDF3]">{activeTip}</p>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2">
            <p className="text-xs font-semibold text-[#00D9FF]">Quick Recycling Reminders</p>
            <ul className="space-y-1.5 text-xs text-[#9BA7B4]">
              {RECYCLING_TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <span className="text-[#39FF88] mt-0.5" aria-hidden="true">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </SpotlightCard>

        <div className="lg:col-span-7 tech-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              Uncertainty &amp; Transparency Policy
            </div>
            <h2 className="text-lg font-bold text-[#E6EDF3]">
              Every Mock AI Feature and Demo Seed Is Clearly Labelled
            </h2>
            <p className="text-sm text-[#9BA7B4] leading-relaxed">
              Verified campus items are sourced directly from SQLite (<span className="font-mono-tabular text-[#E6EDF3]">Demo Seed – Campus Waste Guidelines</span>).
              When you search or scan an unknown item, EcoGuide AI displays an explicit{' '}
              <span className="text-amber-300 font-semibold">Unverified – Mock AI Mode</span> label
              with a confidence score instead of guessing silently. Seeded campus map pins display an explicit{' '}
              <span className="font-mono-tabular text-amber-300">Test Data – Unverified</span> badge until confirmed as{' '}
              <span className="font-mono-tabular text-[#39FF88]">Verified by Admin</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="px-3.5 py-2 rounded-xl border border-[#00D9FF]/35 bg-[#080B10] text-xs font-semibold text-[#00D9FF] hover:border-[#00D9FF] transition-colors"
            >
              Test Unknown Query in Voice AI
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-3.5 py-2 rounded-xl border border-[#39FF88]/30 bg-[#080B10] text-xs font-semibold text-[#39FF88] hover:border-[#39FF88] transition-colors"
            >
              Try AI Scanner (Mock Mode)
            </button>
          </div>
        </div>
      </section>

      {/* Futuristic 13-Category Grid */}
      <section className="tech-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-[#E6EDF3]">
              13 Waste Categories Supported
            </h2>
            <p className="text-sm text-[#9BA7B4] mt-0.5">
              Click any category to explore matching campus items and disposal rules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            className="text-sm font-semibold text-[#39FF88] hover:underline whitespace-nowrap shrink-0"
          >
            Open Full Item Guide
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
          {THIRTEEN_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const count = summary?.category_counts?.[cat] ?? 0;
            return (
              <SpotlightCard
                key={cat}
                onClick={() => onSelectCategory(cat)}
                className="p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <WasteIllustration icon={meta.iconKey} className="w-10 h-10 shrink-0" />
                  <span className="text-xs font-mono-tabular text-[#9BA7B4]">{count} items</span>
                </div>
                <div>
                  <h3 className={`text-sm font-bold ${meta.textClass}`}>{meta.label}</h3>
                  <p className="mt-1 text-[11px] text-[#9BA7B4] leading-snug line-clamp-2">
                    {meta.shortRule}
                  </p>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </section>
    </div>
  );
};
