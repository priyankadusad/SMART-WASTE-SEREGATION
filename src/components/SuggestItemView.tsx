import React, { useEffect, useState } from 'react';
import { ImagePlus, RefreshCw, Send } from 'lucide-react';
import type { UserRole, WasteCategory, WasteSuggestion } from '../types.ts';
import { getNextSuggestionStatus, THIRTEEN_CATEGORIES } from '../utils/waste.ts';

interface SuggestItemViewProps {
  prefillItemName?: string;
  prefillPhoto?: string | null;
  suggestions: WasteSuggestion[];
  onSuggestionSaved: () => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const SuggestItemView: React.FC<SuggestItemViewProps> = ({
  prefillItemName = '',
  prefillPhoto = null,
  suggestions,
  onSuggestionSaved,
  onNotify,
}) => {
  const [role, setRole] = useState<UserRole>('Campus Resident');
  const [userId, setUserId] = useState('');
  const [itemName, setItemName] = useState(prefillItemName);
  const [categorySuggestion, setCategorySuggestion] = useState<WasteCategory>('Organic');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(prefillPhoto);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  useEffect(() => {
    if (prefillItemName) {
      setItemName(prefillItemName);
    }
  }, [prefillItemName]);

  useEffect(() => {
    if (prefillPhoto) {
      setPhotoDataUrl(prefillPhoto);
    }
  }, [prefillPhoto]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoDataUrl(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!itemName.trim()) {
      setError('Please enter the waste item name before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const submittedName = itemName.trim();
      const descWithCategory = description.trim()
        ? `[Suggested: ${categorySuggestion}] ${description.trim()}`
        : `[Suggested Category: ${categorySuggestion}]`;

      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          user_id: userId.trim() || 'Anonymous Campus User',
          item_name: submittedName,
          description: descWithCategory,
          photo: photoDataUrl,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        setError(errData.error || 'Could not submit item suggestion.');
        return;
      }

      setItemName('');
      setDescription('');
      setPhotoDataUrl(null);
      onNotify(`Submitted "${submittedName}" for housekeeping approval`, 'success');
      onSuggestionSaved();
    } catch {
      setError('Network error while saving suggestion.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCycleStatus = async (suggestion: WasteSuggestion) => {
    const nextStatus = getNextSuggestionStatus(suggestion.status);
    setUpdatingId(suggestion.id);
    try {
      const res = await fetch(`/api/suggestions/${suggestion.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        onNotify(`Updated "${suggestion.item_name}" status to ${nextStatus}`, 'info');
        onSuggestionSaved();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start view-transition">
      <section className="lg:col-span-6 tech-card rounded-2xl p-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#E6EDF3]">Suggest an Unlisted Item</h1>
          <p className="mt-1 text-sm text-[#9BA7B4]">
            Report missing or uncertain waste items so GLA housekeeping can verify and approve an official disposal route.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="suggest-role"
                className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
              >
                Role
              </label>
              <select
                id="suggest-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3]"
              >
                <option value="Campus Resident">Campus Resident</option>
                <option value="Housekeeping Volunteer">Housekeeping Volunteer</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="suggest-user"
                className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
              >
                User ID / Name (Optional)
              </label>
              <input
                id="suggest-user"
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g., Priyanka · CS26"
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3] placeholder-[#9BA7B4]/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="suggest-item-name"
                className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
              >
                Item Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="suggest-item-name"
                type="text"
                required
                value={itemName}
                onChange={(e) => {
                  setItemName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., Broken Ceramic Mug"
                className={`w-full px-3 py-2.5 rounded-xl border bg-[#080B10] text-sm text-[#E6EDF3] placeholder-[#9BA7B4]/60 ${
                  error
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-white/15 focus:border-[#39FF88]'
                }`}
              />
              {error && <p className="mt-1.5 text-xs text-rose-300">{error}</p>}
            </div>

            <div>
              <label
                htmlFor="suggest-category"
                className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
              >
                Category Suggestion
              </label>
              <select
                id="suggest-category"
                value={categorySuggestion}
                onChange={(e) => setCategorySuggestion(e.target.value as WasteCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3]"
              >
                {THIRTEEN_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="suggest-description"
              className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
            >
              Description / Uncertainty Context
            </label>
            <textarea
              id="suggest-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe where on campus you found it or why the bin category is unclear..."
              className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-sm text-[#E6EDF3] placeholder-[#9BA7B4]/60"
            />
          </div>

          <div>
            <label
              htmlFor="suggest-photo"
              className="block text-xs font-semibold text-[#E6EDF3] mb-1.5"
            >
              Optional Photo Upload
            </label>
            <label
              htmlFor="suggest-photo"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#00D9FF]/35 bg-[#080B10]/75 text-xs font-medium text-[#9BA7B4] hover:text-[#E6EDF3] hover:border-[#00D9FF] cursor-pointer transition-colors"
            >
              <ImagePlus className="w-4 h-4 text-[#00D9FF]" aria-hidden="true" />
              {photoDataUrl ? 'Replace uploaded photo' : 'Choose an item photo (PNG/JPG)'}
              <input
                id="suggest-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>

            {photoDataUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={photoDataUrl}
                  alt="Uploaded waste item preview"
                  className="w-20 h-20 rounded-xl object-cover border border-[#00D9FF]/35"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="text-xs text-rose-300 hover:underline"
                >
                  Remove photo
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#39FF88] text-[#080B10] text-sm font-bold hover:bg-[#6dffaa] disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'Saving to SQLite...' : 'Submit Item Suggestion'}
          </button>
        </form>
      </section>

      <section className="lg:col-span-6 tech-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#E6EDF3]">Submission &amp; Approval Status</h2>
            <p className="text-xs text-[#9BA7B4]">
              Housekeeping volunteers can cycle status between Pending, Reviewed, and Approved.
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-[#39FF88]">
            {suggestions.length} total
          </span>
        </div>

        {suggestions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#9BA7B4]">No suggestions submitted yet.</div>
        ) : (
          <div className="divide-y divide-white/10 max-h-[620px] overflow-y-auto">
            {suggestions.map((s) => {
              const statusColor =
                s.status === 'Approved'
                  ? 'text-[#39FF88]'
                  : s.status === 'Reviewed'
                  ? 'text-[#00D9FF]'
                  : 'text-amber-300';

              return (
                <div key={s.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    {s.photo && (
                      <img
                        src={s.photo}
                        alt={s.item_name}
                        className="w-12 h-12 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-semibold ${statusColor}`}>{s.status}</span>
                        <span className="text-[#9BA7B4]/40" aria-hidden="true">·</span>
                        <span className="text-[#9BA7B4]">{s.role}</span>
                        <span className="text-[#9BA7B4]/40" aria-hidden="true">·</span>
                        <span className="text-[#9BA7B4] truncate">{s.user_id}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#E6EDF3]">{s.item_name}</h3>
                      {s.description && (
                        <p className="text-xs text-[#9BA7B4] leading-relaxed">{s.description}</p>
                      )}
                      <p className="text-xs text-[#9BA7B4]">
                        Verification: <span className="text-[#E6EDF3]">{s.verification_status}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={updatingId === s.id}
                    onClick={() => handleCycleStatus(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#080B10] text-xs font-semibold text-[#E6EDF3] hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#00D9FF] ${updatingId === s.id ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    Cycle Status
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
