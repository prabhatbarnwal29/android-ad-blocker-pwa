'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { formatCompactNumber } from '@/lib/rule-engine';
import { CopyButton, SectionHeader, SwitchToggle } from '@/components/UiPrimitives';
import type { AggressionPreset, BlocklistCategory, BlocklistSource } from '@/lib/types';

interface BlocklistsViewProps {
  blocklists: BlocklistSource[];
  aggressionPreset: AggressionPreset;
  onToggle: (id: string) => void;
  onApplyPreset: (preset: Exclude<AggressionPreset, 'custom'>) => void;
  onAddCustom: (payload: {
    name: string;
    url: string;
    category: BlocklistCategory;
    format: BlocklistSource['format'];
    description: string;
    estimatedEntries: number;
  }) => void;
  onDeleteCustom: (id: string) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: ('All' | BlocklistCategory)[] = [
  'All',
  'Core Ads',
  'Trackers',
  'Mobile Games',
  'Interstitial & Video',
  'OEM Telemetry',
  'Malware',
];

export function BlocklistsView({
  blocklists,
  aggressionPreset,
  onToggle,
  onApplyPreset,
  onAddCustom,
  onDeleteCustom,
  onNotify,
}: BlocklistsViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | BlocklistCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);

  // Add custom list form state
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [formCategory, setFormCategory] = useState<BlocklistCategory>('Core Ads');
  const [formFormat, setFormFormat] = useState<BlocklistSource['format']>('Domains');
  const [description, setDescription] = useState('');
  const [entriesInput, setEntriesInput] = useState('5000');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blocklists.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      );
    });
  }, [blocklists, search, category]);

  const activeTotal = useMemo(
    () =>
      blocklists
        .filter((b) => b.enabled)
        .reduce((acc, b) => acc + b.estimatedEntries, 0),
    [blocklists]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Give this blocklist a descriptive name.');
      return;
    }
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setFormError('List URL must start with https:// or http://.');
        return;
      }
    } catch {
      setFormError('Enter a valid raw blocklist URL (e.g. https://example.com/hosts.txt).');
      return;
    }

    onAddCustom({
      name,
      url,
      category: formCategory,
      format: formFormat,
      description,
      estimatedEntries: Number(entriesInput) || 1500,
    });

    setName('');
    setUrl('');
    setDescription('');
    setEntriesInput('5000');
    setFormError(null);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Blocklists"
        description="Toggle verified upstream DNS lists and specialized mobile ad-SDK packs. Enabled sources compile into your exports and simulator."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add List URL</span>
          </button>
        }
      />

      {/* Toolbar: Search, Presets & Totals */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search blocklists or raw URLs..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-[#1E293B] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-800 rounded-lg">
            {(
              [
                { id: 'balanced', label: 'Balanced' },
                { id: 'aggressive', label: 'Aggressive' },
                { id: 'zero-whitelist', label: 'Zero-Whitelist' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onApplyPreset(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  aggressionPreset === p.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            Active coverage: <span className="font-mono text-slate-200">{formatCompactNumber(activeTotal)}</span> entries
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-slate-800 text-slate-100 border border-slate-600'
                : 'text-slate-400 hover:text-slate-200 border border-transparent hover:bg-slate-800/50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Blocklist Table */}
      <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">No blocklists match your filter.</p>
            <p className="text-xs text-slate-400">Try clearing the search query or switching category tabs.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-800/30 transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <h3 className="text-sm font-semibold text-slate-100">{item.name}</h3>
                    <span className="text-xs text-slate-400">
                      {item.category} · {item.format} · {item.aggressionTier}
                      {item.verifiedUpstream ? ' · Verified upstream' : item.isCustom ? ' · Custom URL' : ' · Bundled pack'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed max-w-3xl">
                    {item.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="font-mono text-xs text-slate-400 truncate max-w-full sm:max-w-lg" title={item.url}>
                      {item.url}
                    </span>
                    <CopyButton
                      value={item.url}
                      label="Copy URL"
                      onCopied={() => onNotify(`Copied URL for ${item.name}`)}
                      className="!py-1 !px-2 !text-[11px]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-800">
                  <div className="text-left lg:text-right">
                    <p className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                      {item.estimatedEntries.toLocaleString('en-US')}
                    </p>
                    <p className="text-xs text-slate-400">{item.lastUpdatedLabel}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    {item.isCustom ? (
                      <button
                        type="button"
                        onClick={() => onDeleteCustom(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}

                    <SwitchToggle
                      checked={item.enabled}
                      onChange={() => onToggle(item.id)}
                      label={`Toggle ${item.name}`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Custom List Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-list-title"
        >
          <div className="w-full max-w-lg rounded-xl bg-[#1E293B] border border-slate-700 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="add-list-title" className="text-lg font-semibold text-slate-100">
                Add Custom Blocklist URL
              </h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setFormError(null);
                }}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="list-name" className="text-xs font-medium text-slate-300">
                  Display name
                </label>
                <input
                  id="list-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. HaGeZi Ultimate"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="list-url" className="text-xs font-medium text-slate-300">
                  Raw list URL
                </label>
                <input
                  id="list-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/..."
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="list-cat" className="text-xs font-medium text-slate-300">
                    Category
                  </label>
                  <select
                    id="list-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as BlocklistCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="list-fmt" className="text-xs font-medium text-slate-300">
                    Format
                  </label>
                  <select
                    id="list-fmt"
                    value={formFormat}
                    onChange={(e) => setFormFormat(e.target.value as BlocklistSource['format'])}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Domains">Domains</option>
                    <option value="Hosts">Hosts</option>
                    <option value="AdGuard">AdGuard</option>
                    <option value="Wildcard">Wildcard</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="list-count" className="text-xs font-medium text-slate-300">
                    Est. entries
                  </label>
                  <input
                    id="list-count"
                    type="number"
                    min={1}
                    value={entriesInput}
                    onChange={(e) => setEntriesInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="list-desc" className="text-xs font-medium text-slate-300">
                  Notes (optional)
                </label>
                <input
                  id="list-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note about what this list blocks"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {formError ? <p className="text-xs text-red-400">{formError}</p> : null}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setFormError(null);
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Add Blocklist
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
