import React, { useCallback, useEffect, useState } from 'react';
import { Leaf, Menu, X } from 'lucide-react';
import type {
  CampusBin,
  DatabaseSummary,
  WasteCategory,
  WasteItem,
  WasteSuggestion,
} from './types.ts';
import { AiAssistantView } from './components/AiAssistantView.tsx';
import { CameraScannerView } from './components/CameraScannerView.tsx';
import { DatabaseViewerView } from './components/DatabaseViewerView.tsx';
import { DustbinMapView } from './components/DustbinMapView.tsx';
import { type AppView, HomeDashboard } from './components/HomeDashboard.tsx';
import { ItemDetailModal } from './components/ItemDetailModal.tsx';
import { ItemGuideView } from './components/ItemGuideView.tsx';
import { SmartSearchView } from './components/SmartSearchView.tsx';
import { SuggestItemView } from './components/SuggestItemView.tsx';
import { ToastContainer, type ToastItem } from './components/ToastContainer.tsx';

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'dashboard', label: 'Home' },
  { id: 'scanner', label: 'AI Scanner' },
  { id: 'search', label: 'Smart Search' },
  { id: 'assistant', label: 'AI Voice' },
  { id: 'map', label: 'GLA Bin Map' },
  { id: 'guide', label: 'Item Guide' },
  { id: 'suggest', label: 'Suggest' },
  { id: 'database', label: 'Database' },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [summary, setSummary] = useState<DatabaseSummary | null>(null);
  const [wasteItems, setWasteItems] = useState<WasteItem[]>([]);
  const [bins, setBins] = useState<CampusBin[]>([]);
  const [suggestions, setSuggestions] = useState<WasteSuggestion[]>([]);

  const [selectedItem, setSelectedItem] = useState<WasteItem | null>(null);
  const [searchSeedQuery, setSearchSeedQuery] = useState<string>('');
  const [searchSeedCategory, setSearchSeedCategory] = useState<'All' | WasteCategory>('All');
  const [suggestPrefill, setSuggestPrefill] = useState<string>('');
  const [suggestPrefillPhoto, setSuggestPrefillPhoto] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, tone: 'success' | 'warning' | 'info' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const loadAllData = useCallback(async () => {
    try {
      const [sumRes, itemsRes, binsRes, sugRes] = await Promise.all([
        fetch('/api/database/summary'),
        fetch('/api/waste-items'),
        fetch('/api/bins'),
        fetch('/api/suggestions'),
      ]);

      if (sumRes.ok) setSummary(await sumRes.json());
      if (itemsRes.ok) setWasteItems(await itemsRes.json());
      if (binsRes.ok) setBins(await binsRes.json());
      if (sugRes.ok) setSuggestions(await sugRes.json());
    } catch {
      // Keep existing state on transient error
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickDemoBananaPeel = () => {
    setSearchSeedQuery('Banana Peel');
    setSearchSeedCategory('All');
    handleNavigate('search');
    notify('Quick Demo: Loaded verified Organic / Wet Waste lookup for Banana Peel', 'success');
  };

  const handleSelectCategory = (category: WasteCategory) => {
    setSearchSeedQuery('');
    setSearchSeedCategory(category);
    handleNavigate('search');
  };

  const handleSuggestPrefill = (itemName: string) => {
    setSuggestPrefill(itemName);
    setSuggestPrefillPhoto(null);
    handleNavigate('suggest');
  };

  const handleSuggestWithPhoto = (itemName: string, photoDataUrl: string | null) => {
    setSuggestPrefill(itemName);
    setSuggestPrefillPhoto(photoDataUrl);
    handleNavigate('suggest');
  };

  return (
    <div className="min-h-screen bg-[#080B10] text-[#E6EDF3] flex flex-col">
      {/* Glassmorphic Sticky Top Navigation Bar across all 8 Views */}
      <header className="sticky top-0 z-40 border-b border-[#39FF88]/18 bg-[#080B10]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#39FF88] flex items-center justify-center text-[#080B10]">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#E6EDF3] whitespace-nowrap shrink-0">
              EcoGuide AI
            </span>
          </button>

          <nav aria-label="Primary sections" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((nav) => {
              const active = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => handleNavigate(nav.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/40'
                      : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleQuickDemoBananaPeel}
              className="px-3.5 py-2 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] transition-colors whitespace-nowrap shrink-0"
            >
              Banana Peel Demo
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden p-2 rounded-lg border border-white/15 text-[#E6EDF3]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-white/10 bg-[#171D26] px-4 py-3 grid grid-cols-2 gap-2"
          >
            {NAV_ITEMS.map((nav) => {
              const active = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => handleNavigate(nav.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors ${
                    active
                      ? 'bg-[#39FF88]/20 text-[#39FF88] border border-[#39FF88]/40'
                      : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1 px-4 sm:px-6 py-7 max-w-7xl w-full mx-auto">
        {activeView === 'dashboard' && (
          <HomeDashboard
            summary={summary}
            onNavigate={handleNavigate}
            onSelectCategory={handleSelectCategory}
            onQuickDemoBananaPeel={handleQuickDemoBananaPeel}
          />
        )}

        {activeView === 'search' && (
          <SmartSearchView
            initialQuery={searchSeedQuery}
            initialCategory={searchSeedCategory}
            allItems={wasteItems}
            onSelectItem={(item) => setSelectedItem(item)}
            onSuggestPrefill={handleSuggestPrefill}
            onNotify={notify}
          />
        )}

        {activeView === 'assistant' && (
          <AiAssistantView
            onSuggestPrefill={handleSuggestPrefill}
            onOpenMap={() => handleNavigate('map')}
            onNotify={notify}
          />
        )}

        {activeView === 'scanner' && (
          <CameraScannerView
            allItems={wasteItems}
            onNavigateMap={() => handleNavigate('map')}
            onSuggestWithPhoto={handleSuggestWithPhoto}
            onNotify={notify}
          />
        )}

        {activeView === 'map' && (
          <DustbinMapView
            bins={bins}
            onBinUpdated={loadAllData}
            onNotify={notify}
          />
        )}

        {activeView === 'guide' && (
          <ItemGuideView
            items={wasteItems}
            onSelectItem={(item) => setSelectedItem(item)}
          />
        )}

        {activeView === 'suggest' && (
          <SuggestItemView
            prefillItemName={suggestPrefill}
            prefillPhoto={suggestPrefillPhoto}
            suggestions={suggestions}
            onSuggestionSaved={() => {
              setSuggestPrefillPhoto(null);
              loadAllData();
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'database' && (
          <DatabaseViewerView
            wasteItems={wasteItems}
            bins={bins}
            suggestions={suggestions}
            onRefresh={loadAllData}
            onNotify={notify}
          />
        )}
      </main>

      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onOpenMap={() => handleNavigate('map')}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
