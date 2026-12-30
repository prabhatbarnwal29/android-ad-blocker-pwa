'use client';

import { useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import { APP_SCENARIOS } from '@/lib/seed-data';
import { evaluateHost } from '@/lib/rule-engine';
import { SectionHeader, VerdictIndicator } from '@/components/UiPrimitives';
import type {
  BlocklistSource,
  CustomRule,
  RuleAction,
  SimulationEntry,
  SimulationResult,
} from '@/lib/types';

interface SimulatorViewProps {
  blocklists: BlocklistSource[];
  customRules: CustomRule[];
  history: SimulationEntry[];
  onRunSimulation: (input: string) => SimulationEntry;
  onClearHistory: () => void;
  onQuickBlockDomain: (
    rawPattern: string,
    action: RuleAction,
    category: string,
    note: string
  ) => string | null;
}

export function SimulatorView({
  blocklists,
  customRules,
  history,
  onRunSimulation,
  onClearHistory,
  onQuickBlockDomain,
}: SimulatorViewProps) {
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [query, setQuery] = useState('https://ms.applovin.com/1.0/ad?slot=interstitial');
  const [latestResult, setLatestResult] = useState<SimulationResult | null>(null);

  const [batchText, setBatchText] = useState(
    'ms.applovin.com\nsecurepubads.g.doubleclick.net\nauction.unityads.unity3d.com\napi.ad.xiaomi.com\nrr2---sn-4g5ednsd.googlevideo.com\nfirebaseinstallations.googleapis.com'
  );
  const [batchResults, setBatchResults] = useState<SimulationResult[]>([]);

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const entry = onRunSimulation(query);
    setLatestResult(entry);
  };

  const handleScenarioClick = (target: string) => {
    setMode('single');
    setQuery(target);
    const entry = onRunSimulation(target);
    setLatestResult(entry);
  };

  const handleBatchRun = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 60);
    const next = lines.map((line) => evaluateHost(line, blocklists, customRules));
    setBatchResults(next);
  };

  const handleBlockMissed = (hostname: string) => {
    const err = onQuickBlockDomain(
      hostname,
      'block',
      'Core Ads',
      'Added from Simulator trace'
    );
    if (!err) {
      // Re-evaluate immediately using updated view expectations
      setLatestResult({
        input: hostname,
        hostname,
        verdict: 'blocked',
        matchedRule: `||${hostname}^`,
        sourceName: 'Custom Rule',
        layer: 'Custom Override',
        reason: 'Added from Simulator trace',
        remediation:
          'Already blocked across all apps using Private DNS, AdAway, or RethinkDNS exports.',
      });
      setBatchResults((prev) =>
        prev.map((row) =>
          row.hostname === hostname
            ? {
                ...row,
                verdict: 'blocked',
                matchedRule: `||${hostname}^`,
                sourceName: 'Custom Rule',
                layer: 'Custom Override',
              }
            : row
        )
      );
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Rule Simulator"
        description="Test any ad domain or full request URL against your active allowlists, custom rules, and enabled blocklists before deploying to your phone."
        actions={
          <div className="flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'single' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Single Trace
            </button>
            <button
              type="button"
              onClick={() => setMode('batch')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'batch' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Batch Test
            </button>
          </div>
        }
      />

      {mode === 'single' ? (
        <div className="space-y-6">
          {/* Input Bar */}
          <form
            onSubmit={handleSingleSubmit}
            className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4"
          >
            <label htmlFor="sim-input" className="block text-sm font-medium text-slate-200">
              Domain or ad request URL
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="sim-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"
                className="flex-1 px-4 py-2.5 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                <span>Evaluate Request</span>
              </button>
            </div>

            {/* One-Click Scenarios */}
            <div className="pt-2 space-y-2">
              <p className="text-xs text-slate-400">Quick app scenarios:</p>
              <div className="flex flex-wrap gap-2">
                {APP_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleScenarioClick(sc.target)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#0F172A] text-slate-300 hover:border-emerald-500/60 hover:text-white transition-colors cursor-pointer"
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Latest Result Panel */}
          {latestResult ? (
            <section className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-800">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-slate-400">Evaluated Hostname</p>
                  <p className="font-mono text-base font-semibold text-slate-100 break-all">
                    {latestResult.hostname}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <VerdictIndicator verdict={latestResult.verdict} />
                  {latestResult.verdict === 'unmatched' && latestResult.hostname.includes('.') ? (
                    <button
                      type="button"
                      onClick={() => handleBlockMissed(latestResult.hostname)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Block Domain</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">Matched Rule</p>
                  <p className="font-mono text-xs text-slate-200 break-all">
                    {latestResult.matchedRule || 'None'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">Source</p>
                  <p className="text-xs font-medium text-slate-200">
                    {latestResult.sourceName || 'No matching list'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">Protection Layer</p>
                  <p className="text-xs font-medium text-slate-200">{latestResult.layer}</p>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800">
                <p className="text-sm text-slate-300 leading-relaxed">{latestResult.reason}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{latestResult.remediation}</p>
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        /* Batch Testing Panel */
        <div className="space-y-6">
          <form
            onSubmit={handleBatchRun}
            className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4"
          >
            <div className="space-y-1">
              <label htmlFor="batch-input" className="text-sm font-medium text-slate-200">
                Paste up to 60 domains or URLs (one per line)
              </label>
              <p className="text-xs text-slate-400">
                Evaluate an entire app capture log at once and block any missed ad endpoints.
              </p>
            </div>
            <textarea
              id="batch-input"
              rows={6}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              className="w-full px-4 py-3 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Run Batch Evaluation</span>
            </button>
          </form>

          {batchResults.length > 0 ? (
            <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                <span>{batchResults.length} evaluated</span>
                <span>
                  {batchResults.filter((r) => r.verdict === 'blocked').length} blocked ·{' '}
                  {batchResults.filter((r) => r.verdict === 'allowed').length} allowed ·{' '}
                  {batchResults.filter((r) => r.verdict === 'app-layer').length} app layer ·{' '}
                  {batchResults.filter((r) => r.verdict === 'unmatched').length} unmatched
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0F172A]/40">
                      <th className="py-3 px-5">Hostname</th>
                      <th className="py-3 px-4">Verdict</th>
                      <th className="py-3 px-4">Source / Rule</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs">
                    {batchResults.map((row, idx) => (
                      <tr key={`${row.hostname}-${idx}`} className="hover:bg-slate-800/30">
                        <td className="py-3 px-5 font-mono text-slate-200">{row.hostname}</td>
                        <td className="py-3 px-4">
                          <VerdictIndicator verdict={row.verdict} />
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {row.sourceName || 'None'}
                          {row.matchedRule ? ` · ${row.matchedRule}` : ''}
                        </td>
                        <td className="py-3 px-5 text-right">
                          {row.verdict === 'unmatched' && row.hostname.includes('.') ? (
                            <button
                              type="button"
                              onClick={() => handleBlockMissed(row.hostname)}
                              className="text-xs font-medium text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              Block Domain
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Persistent History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">Evaluation History</h2>
          {history.length > 0 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          ) : null}
        </div>

        <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
          {history.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No checks recorded yet. Run a domain trace above.
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {history.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-800/30"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-mono text-xs text-slate-200 truncate">{item.hostname}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.sourceName || 'No matching source'}
                      {item.matchedRule ? ` · ${item.matchedRule}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className="font-mono text-[11px] text-slate-500 tabular-nums"
                      suppressHydrationWarning
                    >
                      {new Date(item.timestamp).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'UTC',
                      })}
                    </span>
                    <VerdictIndicator verdict={item.verdict} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
