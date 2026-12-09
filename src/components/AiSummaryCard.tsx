import React, { useState } from 'react';
import { AlertTriangle, Cpu, FileText, Zap } from 'lucide-react';
import type { AiSummaryCardData } from '../types.ts';

interface AiSummaryCardProps {
  summary: AiSummaryCardData;
  compact?: boolean;
}

type SummaryTab = 'short' | 'detailed' | 'warnings';

export const AiSummaryCard: React.FC<AiSummaryCardProps> = ({
  summary,
  compact = false,
}) => {
  const [tab, setTab] = useState<SummaryTab>('short');

  return (
    <div className="rounded-xl border border-[#00D9FF]/30 bg-[#080B10]/85 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D9FF]">
          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
          AI Summarization
        </span>
        <span className="text-[11px] font-mono-tabular text-[#9BA7B4]">{summary.mode}</span>
      </div>

      <div
        role="tablist"
        aria-label="AI Summary formats"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#171D26] border border-[#00D9FF]/20"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'short'}
          onClick={() => setTab('short')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'short'
              ? 'bg-[#39FF88]/20 text-[#39FF88]'
              : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
          }`}
        >
          <Zap className="w-3 h-3" aria-hidden="true" />
          Short Summary
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'detailed'}
          onClick={() => setTab('detailed')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'detailed'
              ? 'bg-[#00D9FF]/20 text-[#00D9FF]'
              : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
          }`}
        >
          <FileText className="w-3 h-3" aria-hidden="true" />
          Detailed Explanation
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'warnings'}
          onClick={() => setTab('warnings')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'warnings'
              ? 'bg-amber-500/20 text-amber-300'
              : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
          }`}
        >
          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
          Warnings
        </button>
      </div>

      <div className={compact ? 'text-xs leading-relaxed' : 'text-sm leading-relaxed'}>
        {tab === 'short' && <p className="text-[#E6EDF3] font-medium">{summary.short_summary}</p>}
        {tab === 'detailed' && <p className="text-[#9BA7B4]">{summary.detailed_explanation}</p>}
        {tab === 'warnings' && <p className="text-amber-200">{summary.warnings}</p>}
      </div>
    </div>
  );
};
