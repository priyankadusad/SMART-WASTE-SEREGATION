import React, { useState } from 'react';
import { Database, RefreshCw } from 'lucide-react';
import type { CampusBin, WasteItem, WasteSuggestion } from '../types.ts';

interface DatabaseViewerViewProps {
  wasteItems: WasteItem[];
  bins: CampusBin[];
  suggestions: WasteSuggestion[];
  onRefresh: () => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

type DbTableTab = 'waste_items' | 'bins' | 'suggestions';

export const DatabaseViewerView: React.FC<DatabaseViewerViewProps> = ({
  wasteItems,
  bins,
  suggestions,
  onRefresh,
  onNotify,
}) => {
  const [activeTable, setActiveTable] = useState<DbTableTab>('waste_items');

  return (
    <div className="space-y-6 view-transition">
      <section className="tech-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#E6EDF3] flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#00D9FF]" aria-hidden="true" />
              Live SQLite Database Viewer
            </h1>
            <p className="mt-1 text-sm text-[#9BA7B4]">
              Direct view of <span className="font-mono-tabular text-[#39FF88]">ecoguide.db</span> tables powering all REST endpoints.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onRefresh();
              onNotify('Refreshed live SQLite tables', 'info');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#00D9FF]/35 bg-[#080B10] text-xs font-semibold text-[#00D9FF] hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh Tables
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Database tables"
          className="mt-5 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#080B10] border border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTable === 'waste_items'}
            onClick={() => setActiveTable('waste_items')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTable === 'waste_items'
                ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/35'
                : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
            }`}
          >
            waste_items ({wasteItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTable === 'bins'}
            onClick={() => setActiveTable('bins')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTable === 'bins'
                ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/35'
                : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
            }`}
          >
            bins ({bins.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTable === 'suggestions'}
            onClick={() => setActiveTable('suggestions')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTable === 'suggestions'
                ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/35'
                : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
            }`}
          >
            suggestions ({suggestions.length})
          </button>
        </div>
      </section>

      <section className="tech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {activeTable === 'waste_items' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#080B10]/85 text-[#9BA7B4]">
                  <th className="py-3 px-4 font-mono-tabular font-semibold">id</th>
                  <th className="py-3 px-4 font-semibold">name</th>
                  <th className="py-3 px-4 font-semibold">category</th>
                  <th className="py-3 px-4 font-semibold">dustbin_type</th>
                  <th className="py-3 px-4 font-semibold">recyclable</th>
                  <th className="py-3 px-4 font-semibold">short_summary</th>
                  <th className="py-3 px-4 font-semibold">verification_status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {wasteItems.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="py-3 px-4 font-mono-tabular text-[#9BA7B4] whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#E6EDF3] whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="py-3 px-4 text-[#00D9FF] whitespace-nowrap">
                      {row.category}
                    </td>
                    <td className="py-3 px-4 text-[#E6EDF3]/90 whitespace-nowrap">
                      {row.dustbin_type}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#9BA7B4] whitespace-nowrap">
                      {row.recycling_possibility}
                    </td>
                    <td className="py-3 px-4 text-[#9BA7B4] max-w-md">{row.short_summary}</td>
                    <td className="py-3 px-4 text-[#39FF88] whitespace-nowrap">
                      {row.verification_status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTable === 'bins' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#080B10]/85 text-[#9BA7B4]">
                  <th className="py-3 px-4 font-mono-tabular font-semibold">id</th>
                  <th className="py-3 px-4 font-semibold">location_name</th>
                  <th className="py-3 px-4 font-semibold">campus_area</th>
                  <th className="py-3 px-4 font-semibold">bin_category</th>
                  <th className="py-3 px-4 font-semibold">bin_type</th>
                  <th className="py-3 px-4 font-semibold">accepted_materials</th>
                  <th className="py-3 px-4 font-mono-tabular font-semibold text-right">latitude</th>
                  <th className="py-3 px-4 font-mono-tabular font-semibold text-right">longitude</th>
                  <th className="py-3 px-4 font-semibold">verification_status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {bins.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="py-3 px-4 font-mono-tabular text-[#9BA7B4] whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#E6EDF3] whitespace-nowrap">
                      {row.location_name}
                    </td>
                    <td className="py-3 px-4 text-[#9BA7B4] whitespace-nowrap">
                      {row.campus_area}
                    </td>
                    <td className="py-3 px-4 text-[#00D9FF] whitespace-nowrap">
                      {row.bin_category}
                    </td>
                    <td className="py-3 px-4 text-[#E6EDF3]/90 whitespace-nowrap">
                      {row.bin_type}
                    </td>
                    <td className="py-3 px-4 text-[#9BA7B4] max-w-md">
                      {row.accepted_materials || row.accepted_waste_types.join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#E6EDF3] whitespace-nowrap">
                      {row.latitude !== null ? row.latitude.toFixed(6) : 'NULL'}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#E6EDF3] whitespace-nowrap">
                      {row.longitude !== null ? row.longitude.toFixed(6) : 'NULL'}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${
                        row.verification_status === 'Verified by Admin' && !row.is_test_data
                          ? 'text-[#39FF88]'
                          : 'text-amber-300'
                      }`}
                    >
                      {row.verification_status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTable === 'suggestions' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#080B10]/85 text-[#9BA7B4]">
                  <th className="py-3 px-4 font-mono-tabular font-semibold text-right">id</th>
                  <th className="py-3 px-4 font-semibold">item_name</th>
                  <th className="py-3 px-4 font-semibold">role</th>
                  <th className="py-3 px-4 font-semibold">user_id</th>
                  <th className="py-3 px-4 font-semibold">status</th>
                  <th className="py-3 px-4 font-semibold">verification_status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {suggestions.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#9BA7B4]">
                      {row.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#E6EDF3] whitespace-nowrap">
                      {row.item_name}
                    </td>
                    <td className="py-3 px-4 text-[#E6EDF3]/90 whitespace-nowrap">{row.role}</td>
                    <td className="py-3 px-4 text-[#9BA7B4] whitespace-nowrap">{row.user_id}</td>
                    <td className="py-3 px-4 font-semibold text-amber-300 whitespace-nowrap">
                      {row.status}
                    </td>
                    <td className="py-3 px-4 text-[#9BA7B4] whitespace-nowrap">
                      {row.verification_status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
