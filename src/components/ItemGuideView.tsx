import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import type { WasteCategory, WasteItem } from '../types.ts';
import { CATEGORY_META, WASTE_CATEGORIES } from '../utils/waste.ts';
import { SpotlightCard } from './SpotlightCard.tsx';
import { WasteIllustration } from './WasteIllustration.tsx';

interface ItemGuideViewProps {
  items: WasteItem[];
  onSelectItem: (item: WasteItem) => void;
}

export const ItemGuideView: React.FC<ItemGuideViewProps> = ({ items, onSelectItem }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | WasteCategory>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = category === 'All' || item.category === category;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.alternative_names.some((a) => a.toLowerCase().includes(q)) ||
        item.keywords.some((k) => k.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [items, search, category]);

  return (
    <div className="space-y-6 view-transition">
      <section className="tech-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#E6EDF3]">Campus Item Guide</h1>
            <p className="mt-1 text-sm text-[#9BA7B4]">
              Illustrated directory spanning all 13 waste categories. Click any card to view its AI Summary and matching bin zones.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-[#9BA7B4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter catalog..."
              aria-label="Filter item guide"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3] placeholder-[#9BA7B4]/60 focus:outline-none focus:border-[#39FF88]"
            />
          </div>
        </div>

        <div
          role="tablist"
          aria-label="13-category filter"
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

      {filtered.length === 0 ? (
        <div className="tech-card rounded-2xl p-8 text-center text-sm text-[#9BA7B4]">
          No catalog items match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const meta = CATEGORY_META[item.category];
            return (
              <SpotlightCard
                key={item.id}
                onClick={() => onSelectItem(item)}
                className="p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <WasteIllustration icon={item.icon} className="w-12 h-12 shrink-0" />
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}>
                      <span className={`w-2 h-2 rounded-full ${meta.accentDotClass}`} aria-hidden="true" />
                      {item.category}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#E6EDF3]">{item.name}</h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9BA7B4] line-clamp-2">
                      {item.short_summary}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-[#9BA7B4]">
                  <span className="truncate">{item.dustbin_type}</span>
                  <span className="inline-flex items-center gap-1 text-[#39FF88] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified
                  </span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
