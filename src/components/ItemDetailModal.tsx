import React, { useEffect, useState } from 'react';
import { MapPin, ShieldCheck, X } from 'lucide-react';
import type { CampusBin, WasteItem } from '../types.ts';
import { CATEGORY_META } from '../utils/waste.ts';
import { AiSummaryCard } from './AiSummaryCard.tsx';
import { WasteIllustration } from './WasteIllustration.tsx';

interface ItemDetailModalProps {
  item: WasteItem | null;
  onClose: () => void;
  onOpenMap: () => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  onClose,
  onOpenMap,
}) => {
  const [matchingBins, setMatchingBins] = useState<CampusBin[]>([]);
  const [loadingBins, setLoadingBins] = useState(false);

  useEffect(() => {
    if (!item) return;
    let active = true;
    setLoadingBins(true);
    fetch(`/api/waste-items/${encodeURIComponent(item.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.matching_bins) {
          setMatchingBins(data.matching_bins);
        }
      })
      .catch(() => {
        if (active) setMatchingBins([]);
      })
      .finally(() => {
        if (active) setLoadingBins(false);
      });

    return () => {
      active = false;
    };
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const meta = CATEGORY_META[item.category];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-modal-title"
      onClick={onClose}
    >
      <div
        className="view-transition w-full max-w-2xl rounded-2xl border border-[#39FF88]/25 bg-[#171D26] text-[#E6EDF3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-4 min-w-0">
            <WasteIllustration icon={item.icon} className="w-14 h-14 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BA7B4]">
                <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                  <span className={`w-2 h-2 rounded-full ${meta.accentDotClass}`} aria-hidden="true" />
                  {item.category}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#00D9FF] font-medium">{item.dustbin_type}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#39FF88] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {item.verification_status}
                </span>
              </div>
              <h2 id="item-modal-title" className="mt-1 text-xl font-bold tracking-tight truncate">
                {item.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="p-2 rounded-lg text-[#9BA7B4] hover:text-[#E6EDF3] hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Interactive 3-Tab AI Summarization Card */}
          <AiSummaryCard
            summary={{
              short_summary: item.short_summary,
              detailed_explanation: item.instructions,
              warnings: item.warnings,
              mode: 'Rule-Based Campus Summary',
            }}
          />

          {/* Smart Eco Guidance & Alternative Names */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#080B10]/70 p-3.5">
              <p className="font-semibold text-[#39FF88]">Recycling &amp; Reuse</p>
              <p className="mt-1 text-[#E6EDF3] font-medium">
                Recyclable: {item.recycling_possibility}
              </p>
              <p className="mt-1 text-[#9BA7B4]">{item.reuse_suggestions}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080B10]/70 p-3.5">
              <p className="font-semibold text-[#00D9FF]">Impact &amp; Eco Alternative</p>
              <p className="mt-1 text-[#9BA7B4]">{item.environmental_impact}</p>
              <p className="mt-1 text-[#39FF88]">Try instead: {item.eco_alternative}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080B10]/70 p-3.5">
              <p className="font-semibold text-[#E6EDF3]">Also Known As</p>
              <p className="mt-1 text-[#9BA7B4]">
                {item.alternative_names.length > 0 ? item.alternative_names.join(' · ') : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080B10]/70 p-3.5">
              <p className="font-semibold text-[#E6EDF3]">Search Keywords</p>
              <p className="mt-1 text-[#9BA7B4]">
                {item.keywords.length > 0 ? item.keywords.join(' · ') : '—'}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-[#E6EDF3] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#39FF88]" aria-hidden="true" />
                Matching GLA Campus Bin Zones
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMap();
                }}
                className="text-xs font-semibold text-[#00D9FF] hover:underline whitespace-nowrap shrink-0"
              >
                Open Dustbin Map
              </button>
            </div>

            {loadingBins ? (
              <p className="mt-3 text-sm text-[#9BA7B4]">Loading matching campus zones...</p>
            ) : matchingBins.length === 0 ? (
              <p className="mt-3 text-sm text-[#9BA7B4]">
                No matching bin zones listed for this category yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#080B10]/75">
                {matchingBins.map((bin) => (
                  <div key={bin.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#E6EDF3] truncate">{bin.location_name}</p>
                      <p className="text-xs text-[#9BA7B4] truncate">
                        {bin.bin_category} · {bin.campus_area}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono-tabular whitespace-nowrap shrink-0 ${
                        bin.verification_status === 'Verified by Admin' && !bin.is_test_data
                          ? 'text-[#39FF88]'
                          : 'text-amber-300'
                      }`}
                    >
                      {bin.verification_status === 'Verified by Admin' && !bin.is_test_data
                        ? 'Verified by Admin'
                        : bin.is_test_data
                        ? 'Test Data – Unverified'
                        : bin.verification_status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA7B4]">
            <span>Source: {item.source}</span>
            <span>Status: {item.verification_status}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
