'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Upload } from 'lucide-react';
import { detectRuleSyntax } from '@/lib/rule-engine';
import { SectionHeader, SwitchToggle } from '@/components/UiPrimitives';
import type { CustomRule, RuleAction } from '@/lib/types';

interface RuleStudioViewProps {
  rules: CustomRule[];
  onAddRule: (
    rawPattern: string,
    action: RuleAction,
    category: string,
    note: string
  ) => string | null;
  onBulkImport: (
    rawText: string,
    action: RuleAction,
    category: string
  ) => { added: number; skipped: number };
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
}

const RULE_CATEGORIES = [
  'Core Ads',
  'Mobile Games',
  'Trackers',
  'OEM Telemetry',
  'Interstitial & Video',
  'App Compatibility',
];

export function RuleStudioView({
  rules,
  onAddRule,
  onBulkImport,
  onToggleRule,
  onDeleteRule,
}: RuleStudioViewProps) {
  const [pattern, setPattern] = useState('');
  const [action, setAction] = useState<RuleAction>('block');
  const [category, setCategory] = useState('Core Ads');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkAction, setBulkAction] = useState<RuleAction>('block');

  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState<'all' | RuleAction>('all');

  const livePreview = useMemo(() => {
    if (!pattern.trim()) return null;
    return detectRuleSyntax(pattern, action);
  }, [pattern, action]);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      if (filterAction !== 'all' && r.action !== filterAction) return false;
      if (!q) return true;
      return (
        r.pattern.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q)
      );
    });
  }, [rules, search, filterAction]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddRule(pattern, action, category, note);
    if (err) {
      setError(err);
      return;
    }
    setPattern('');
    setNote('');
    setError(null);
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { added } = onBulkImport(bulkText, bulkAction, category);
    if (added > 0) {
      setBulkText('');
      setBulkOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Custom Rules"
        description="Author exact AdGuard domain blocks, allowlist overrides, wildcards, or regex filters. Allowlist rules always override blocks and upstream lists."
        actions={
          <button
            type="button"
            onClick={() => setBulkOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#1E293B] text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{bulkOpen ? 'Hide Bulk Import' : 'Bulk Import'}</span>
          </button>
        }
      />

      {/* Single Rule Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-100">Add Filter Rule</h2>
          <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setAction('block')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                action === 'block'
                  ? 'bg-red-600/90 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Block
            </button>
            <button
              type="button"
              onClick={() => setAction('allow')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                action === 'allow'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Allow Override
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 space-y-1">
            <label htmlFor="rule-pattern" className="text-xs text-slate-400">
              Domain, wildcard, AdGuard syntax, or /regex/
            </label>
            <input
              id="rule-pattern"
              type="text"
              value={pattern}
              onChange={(e) => {
                setPattern(e.target.value);
                if (error) setError(null);
              }}
              placeholder={action === 'allow' ? '@@||api.bank.example^' : 'ads.example.com or ||ads.example.com^'}
              className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label htmlFor="rule-category" className="text-xs text-slate-400">
              Category
            </label>
            <select
              id="rule-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {RULE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="rule-note" className="text-xs text-slate-400">
              Reason / app note (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="rule-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Stops puzzle game banners"
                className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live syntax feedback */}
        {error ? (
          <p className="text-xs text-red-400">{error}</p>
        ) : livePreview ? (
          livePreview.error ? (
            <p className="text-xs text-amber-400">{livePreview.error}</p>
          ) : (
            <p className="text-xs text-slate-400">
              Will save as{' '}
              <span className="font-mono text-emerald-400">{livePreview.normalized}</span> ·{' '}
              {livePreview.syntax.replace('-', ' ')} ·{' '}
              {livePreview.action === 'allow' ? 'Allow override' : 'Block rule'}
            </p>
          )
        ) : (
          <p className="text-xs text-slate-500">
            Supports raw domains (<span className="font-mono">ads.game.com</span>), wildcards (
            <span className="font-mono">*.adnetwork.net</span>), AdGuard syntax (
            <span className="font-mono">||domain.com^</span>), and regex (
            <span className="font-mono">/^ads[0-9]+\./</span>).
          </p>
        )}
      </form>

      {/* Bulk Paste Importer */}
      {bulkOpen ? (
        <form
          onSubmit={handleBulkSubmit}
          className="p-6 rounded-xl bg-[#1E293B] border border-slate-700 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Bulk Paste Domains</h2>
              <p className="text-xs text-slate-400">
                Paste one domain or filter rule per line. Comments starting with # or ! are ignored.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-slate-800 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setBulkAction('block')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  bulkAction === 'block' ? 'bg-red-600/90 text-white' : 'text-slate-400'
                }`}
              >
                Block All
              </button>
              <button
                type="button"
                onClick={() => setBulkAction('allow')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  bulkAction === 'allow' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                }`}
              >
                Allow All
              </button>
            </div>
          </div>

          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={5}
            placeholder={'ads.example.com\n*.tracker.example.net\n||popups.example.org^'}
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
            >
              Import Lines
            </button>
          </div>
        </form>
      ) : null}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rules or notes..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-[#1E293B] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-800 rounded-lg self-start">
          {(
            [
              { id: 'all', label: `All (${rules.length})` },
              {
                id: 'block',
                label: `Block (${rules.filter((r) => r.action === 'block').length})`,
              },
              {
                id: 'allow',
                label: `Allow (${rules.filter((r) => r.action === 'allow').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterAction(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                filterAction === tab.id
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rules Data Table */}
      <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
        {filteredRules.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">No custom rules found.</p>
            <p className="text-xs text-slate-400">
              Add your first domain rule above or clear the active search filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0F172A]/40">
                  <th className="py-3 px-5">Rule Pattern</th>
                  <th className="py-3 px-4">Effect</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 hidden md:table-cell">Note</th>
                  <th className="py-3 px-5 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {filteredRules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={`hover:bg-slate-800/35 transition-colors ${
                      rule.enabled ? '' : 'opacity-60'
                    }`}
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-100 whitespace-nowrap">
                      {rule.pattern}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          rule.action === 'allow' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {rule.action === 'allow' ? 'Allow' : 'Block'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {rule.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400 max-w-xs truncate hidden md:table-cell">
                      {rule.note || '—'}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-3">
                        <SwitchToggle
                          checked={rule.enabled}
                          onChange={() => onToggleRule(rule.id)}
                          label={`Toggle rule ${rule.pattern}`}
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteRule(rule.id)}
                          aria-label={`Delete rule ${rule.pattern}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
