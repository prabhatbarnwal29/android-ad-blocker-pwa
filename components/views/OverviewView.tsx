'use client';

import {
  ArrowRight,
  Download,
  FlaskConical,
  Layers,
  MousePointerClick,
  Server,
  Shield,
  Video,
} from 'lucide-react';
import { formatCompactNumber, getResolvedDnsHostname } from '@/lib/rule-engine';
import { CopyButton, VerdictIndicator } from '@/components/UiPrimitives';
import type { AggressionPreset, DnsProfile, NullGateState, ViewId } from '@/lib/types';

interface OverviewViewProps {
  state: NullGateState;
  activeDns: DnsProfile;
  metrics: {
    enabledListCount: number;
    totalListCount: number;
    totalEstimatedEntries: number;
    activeBlockRules: number;
    activeAllowRules: number;
    activePopupRules: number;
    totalRules: number;
  };
  onNavigate: (view: ViewId) => void;
  onApplyPreset: (preset: Exclude<AggressionPreset, 'custom'>) => void;
  onNotify: (msg: string) => void;
}

const POSTURES: {
  id: Exclude<AggressionPreset, 'custom'>;
  title: string;
  summary: string;
  detail: string;
}[] = [
  {
    id: 'balanced',
    title: 'Balanced',
    summary: 'Core ads, trackers, and malicious redirects.',
    detail: 'Lowest risk of breaking everyday banking, shopping, or push notifications.',
  },
  {
    id: 'aggressive',
    title: 'Aggressive',
    summary: 'Adds game interstitial SDKs, video popunders, and HaGeZi PRO++.',
    detail: 'Recommended default for stopping full-screen popups across free Android apps.',
  },
  {
    id: 'zero-whitelist',
    title: 'Zero-Whitelist',
    summary: 'Enables every list including OEM telemetry and disables allowlists.',
    detail: 'Maximum blocking. Re-enable individual allowlist rules if an app login breaks.',
  },
];

export function OverviewView({
  state,
  activeDns,
  metrics,
  onNavigate,
  onApplyPreset,
  onNotify,
}: OverviewViewProps) {
  const resolvedHostname = getResolvedDnsHostname(activeDns, state.nextDnsId);

  return (
    <div className="space-y-8">
      {/* Hero Summary Band */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-8 border-b border-slate-800">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-medium text-emerald-400">
            Android Defense Workspace · Saved locally in this browser
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-100 leading-tight [text-wrap:balance]">
            Stop intrusive ads across every Android app
          </h1>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Combine encrypted Private DNS, aggressive mobile ad blocklists, custom filter overrides, and popup auto-skip rules—then verify any domain and export ready-to-install configs straight to your phone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-700 bg-slate-800/80 text-slate-100 hover:bg-slate-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <FlaskConical className="h-4 w-4 text-slate-300" />
            <span>Test Domain</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('android')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-700 bg-slate-800/80 text-slate-100 hover:bg-slate-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Layers className="h-4 w-4 text-emerald-400" />
            <span>Android APK Bundle</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('export')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Download className="h-4 w-4" />
            <span>Export Bundle</span>
          </button>
        </div>
      </section>

      {/* Primary KPI Strip (full width, single-level surface, tabular-nums) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-800 border border-slate-800 rounded-xl overflow-hidden">
        <div className="bg-[#1E293B] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-400">Compiled Coverage</p>
          <p className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {formatCompactNumber(metrics.totalEstimatedEntries)}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            {metrics.enabledListCount} of {metrics.totalListCount} blocklists active
          </p>
        </div>

        <div className="bg-[#1E293B] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-400">Custom Rules</p>
          <p className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {metrics.activeBlockRules}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            Blocks · {metrics.activeAllowRules} allowlist overrides
          </p>
        </div>

        <div className="bg-[#1E293B] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-400">Popup Auto-Skip</p>
          <p className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {metrics.activePopupRules}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            Active patterns · {state.safetyExclusions.length} safety guards
          </p>
        </div>

        <div className="bg-[#1E293B] p-5 space-y-2">
          <p className="text-xs font-medium text-slate-400">Active Private DNS</p>
          <p className="font-mono text-sm font-medium text-emerald-400 truncate" title={resolvedHostname}>
            {resolvedHostname}
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs text-slate-400 truncate">{activeDns.name}</span>
            <CopyButton
              value={resolvedHostname}
              label="Copy"
              onCopied={() => onNotify('Private DNS hostname copied')}
              className="!py-1 !px-2 !text-[11px]"
            />
          </div>
        </div>
      </section>

      {/* Aggression Posture Switcher */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Blocking Posture</h2>
            <p className="text-sm text-slate-400">
              Switch presets to bulk-configure blocklists and allowlist strictness.
              {state.aggressionPreset === 'custom' ? ' Currently using a custom mix.' : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {POSTURES.map((posture) => {
            const active = state.aggressionPreset === posture.id;
            return (
              <button
                key={posture.id}
                type="button"
                onClick={() => onApplyPreset(posture.id)}
                className={`text-left p-5 rounded-xl border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  active
                    ? 'bg-[#1E293B] border-emerald-500/70'
                    : 'bg-[#1E293B]/60 border-slate-800 hover:border-slate-600 hover:bg-[#1E293B]'
                }`}
              >
                <span className="flex items-center justify-between gap-2 mb-2 w-full">
                  <span className="text-base font-semibold text-slate-100">{posture.title}</span>
                  <span
                    className={`text-xs font-medium ${
                      active ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {active ? 'Active' : 'Apply'}
                  </span>
                </span>
                <span className="block text-sm text-slate-300 leading-snug mb-2">
                  {posture.summary}
                </span>
                <span className="block text-xs text-slate-400 leading-relaxed">
                  {posture.detail}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Three-Layer Architecture & Video Playbook */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Three-Layer Android Defense</h2>
            <p className="text-sm text-slate-400">
              How NullGate covers every ad surface—from background trackers to full-screen game popups.
            </p>
          </div>

          <div className="divide-y divide-slate-800 border-t border-b border-slate-800">
            <div className="py-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Server className="h-4 w-4 text-emerald-400 mt-1 shrink-0" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-100">
                    01. System-Wide Private DNS (DNS-over-TLS)
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Runs natively inside Android Settings with zero extra apps or battery impact. Silently drops ad-network domains and analytics beacons before connections leave your phone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dns')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 mt-0.5 cursor-pointer"
              >
                <span>Configure</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="py-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Layers className="h-4 w-4 text-emerald-400 mt-1 shrink-0" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-100">
                    02. Aggressive Hosts & Wildcard Blocklists
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Import HaGeZi Multi PRO++, OISD Big, AdAway Official Hosts, and game interstitial SDK packs into AdAway, RethinkDNS, or NextDNS for deep subdomain filtering.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('blocklists')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 mt-0.5 cursor-pointer"
              >
                <span>Manage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="py-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <MousePointerClick className="h-4 w-4 text-emerald-400 mt-1 shrink-0" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-100">
                    03. Popup Auto-Skip & Safety Guards
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Exports Accessibility-compatible rules for MacroDroid or Tasker that tap Skip Ad and overlay close controls while refusing deceptive buttons like Install Now or Buy.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('autoskip')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 mt-0.5 cursor-pointer"
              >
                <span>Preview</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Honest Video & Interstitial Playbook note */}
          <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-800 space-y-2">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-amber-400 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100">
                Video & First-Party Ad Playbook
              </h3>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              First-party video pre-rolls and sponsored feed cards (such as YouTube or Instagram in-app ads) travel over the exact same hostname as the content itself, so DNS alone cannot drop them without breaking playback. Pair NullGate with Firefox for Android plus uBlock Origin for ad-free video browsing, and keep Private DNS active for every third-party app and game.
            </p>
          </div>
        </div>

        {/* Recent Simulator Traces */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Recent Checks</h2>
              <p className="text-sm text-slate-400">Latest evaluations from your Rule Simulator.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Simulator
            </button>
          </div>

          <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
            {state.simulationHistory.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <Shield className="h-6 w-6 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-400">No requests tested yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('simulator')}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  Run First Check
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {state.simulationHistory.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="px-4 py-3.5 space-y-1 hover:bg-slate-800/40 transition-colors">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs text-slate-200 truncate" title={entry.hostname}>
                        {entry.hostname}
                      </span>
                      <VerdictIndicator verdict={entry.verdict} />
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {entry.sourceName || 'No matching source'}
                      {entry.matchedRule ? ` · ${entry.matchedRule}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
