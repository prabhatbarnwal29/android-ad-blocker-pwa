'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { MOCK_INTERSTITIALS } from '@/lib/seed-data';
import { matchPopupButton } from '@/lib/rule-engine';
import { SectionHeader, SwitchToggle } from '@/components/UiPrimitives';
import type { PopupDismissRule } from '@/lib/types';

interface PopupAutoSkipViewProps {
  popupRules: PopupDismissRule[];
  safetyExclusions: string[];
  onAddRule: (payload: Omit<PopupDismissRule, 'id' | 'enabled'>) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onAddExclusion: (word: string) => void;
  onRemoveExclusion: (word: string) => void;
}

export function PopupAutoSkipView({
  popupRules,
  safetyExclusions,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onAddExclusion,
  onRemoveExclusion,
}: PopupAutoSkipViewProps) {
  // Add rule form
  const [label, setLabel] = useState('');
  const [matchText, setMatchText] = useState('');
  const [matchMode, setMatchMode] = useState<PopupDismissRule['matchMode']>('contains');
  const [appScope, setAppScope] = useState<PopupDismissRule['appScope']>('All Apps');
  const [delayMs, setDelayMs] = useState('250');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Safety exclusion input
  const [newExclusion, setNewExclusion] = useState('');

  // Interactive mock phone interstitial demo
  const [mockIndex, setMockIndex] = useState(0);
  const [demoPhase, setDemoPhase] = useState<'idle' | 'scanning' | 'dismissed' | 'no-match'>(
    'idle'
  );
  const [scanLog, setScanLog] = useState<
    { label: string; decision: 'click' | 'blocked-by-safety' | 'ignore'; matchedRule: string | null }[]
  >([]);

  const activeMock = MOCK_INTERSTITIALS[mockIndex];

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const handleSelectMock = (idx: number) => {
    clearTimers();
    setMockIndex(idx);
    setDemoPhase('idle');
    setScanLog([]);
  };

  const handleRunDemo = () => {
    clearTimers();
    setDemoPhase('scanning');
    setScanLog([]);

    const evaluations = activeMock.buttons.map((btn) => ({
      label: btn.label,
      ...matchPopupButton(btn.label, popupRules, safetyExclusions),
    }));

    evaluations.forEach((ev, idx) => {
      const timerId = window.setTimeout(() => {
        setScanLog((prev) => [...prev, ev]);
        if (idx === evaluations.length - 1) {
          const hit = evaluations.some((e) => e.decision === 'click');
          setDemoPhase(hit ? 'dismissed' : 'no-match');
        }
      }, 320 * (idx + 1));
      timersRef.current.push(timerId);
    });
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !matchText.trim()) {
      setFormError('Enter both a rule name and the text or regex pattern to match.');
      return;
    }
    if (matchMode === 'regex') {
      try {
        new RegExp(matchText.trim(), 'i');
      } catch {
        setFormError('Invalid regular expression pattern.');
        return;
      }
    }
    onAddRule({
      label: label.trim(),
      matchText: matchText.trim(),
      matchMode,
      appScope,
      delayMs: Math.max(50, Math.min(5000, Number(delayMs) || 250)),
      description: description.trim() || 'Custom Android Accessibility dismiss trigger.',
    });
    setLabel('');
    setMatchText('');
    setDescription('');
    setFormError(null);
  };

  const handleAddExclusion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExclusion.trim()) return;
    onAddExclusion(newExclusion);
    setNewExclusion('');
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Popup Auto-Skip"
        description="Configure Accessibility-ready dismissal rules for MacroDroid or Tasker to close full-screen ads automatically while blocking deceptive install or purchase traps."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Rule Configuration & Safety Guards */}
        <div className="xl:col-span-7 space-y-6">
          {/* Add Auto-Skip Rule Form */}
          <form
            onSubmit={handleCreateRule}
            className="p-5 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-100">Add Dismiss Pattern</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="skip-label" className="text-xs text-slate-400">
                  Rule name
                </label>
                <input
                  id="skip-label"
                  type="text"
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Close video overlay"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="skip-match" className="text-xs text-slate-400">
                  Button text or regex
                </label>
                <input
                  id="skip-match"
                  type="text"
                  value={matchText}
                  onChange={(e) => {
                    setMatchText(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Close ad or ^Skip$"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="skip-mode" className="text-xs text-slate-400">
                  Match mode
                </label>
                <select
                  id="skip-mode"
                  value={matchMode}
                  onChange={(e) => setMatchMode(e.target.value as PopupDismissRule['matchMode'])}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="contains">Contains</option>
                  <option value="exact">Exact match</option>
                  <option value="regex">Regex</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="skip-scope" className="text-xs text-slate-400">
                  App scope
                </label>
                <select
                  id="skip-scope"
                  value={appScope}
                  onChange={(e) => setAppScope(e.target.value as PopupDismissRule['appScope'])}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="All Apps">All Apps</option>
                  <option value="Games">Games</option>
                  <option value="Browsers">Browsers</option>
                  <option value="Social">Social</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="skip-delay" className="text-xs text-slate-400">
                  Click delay (ms)
                </label>
                <input
                  id="skip-delay"
                  type="number"
                  min={50}
                  max={5000}
                  step={50}
                  value={delayMs}
                  onChange={(e) => setDelayMs(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note on where this popup appears"
                className="flex-1 px-3 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Pattern</span>
              </button>
            </div>

            {formError ? <p className="text-xs text-red-400">{formError}</p> : null}
          </form>

          {/* Active Patterns List */}
          <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Active Auto-Skip Rules</h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {popupRules.filter((r) => r.enabled).length} of {popupRules.length} enabled
              </span>
            </div>

            {popupRules.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No auto-skip rules configured. Add a pattern above to begin.
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {popupRules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-800/30 transition-colors ${
                      rule.enabled ? '' : 'opacity-60'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h3 className="text-sm font-semibold text-slate-100">{rule.label}</h3>
                        <span className="text-xs text-slate-400 tabular-nums">
                          {rule.appScope} · {rule.matchMode} · {rule.delayMs} ms
                        </span>
                      </div>
                      <p className="font-mono text-xs text-emerald-400 truncate">
                        {rule.matchText}
                      </p>
                      <p className="text-xs text-slate-400">{rule.description}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <SwitchToggle
                        checked={rule.enabled}
                        onChange={() => onToggleRule(rule.id)}
                        label={`Toggle ${rule.label}`}
                      />
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={`Delete ${rule.label}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Safety Exclusion Guard Keywords */}
          <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                <h2 className="text-sm font-semibold text-slate-100">Safety Exclusion Guards</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Any button containing these words is strictly ignored so automation never clicks Install, Buy, or Claim buttons disguised as close prompts.
              </p>
            </div>

            <form onSubmit={handleAddExclusion} className="flex gap-2 max-w-sm">
              <input
                type="text"
                value={newExclusion}
                onChange={(e) => setNewExclusion(e.target.value)}
                placeholder="Add blocked word (e.g. Upgrade)"
                className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
              >
                Add Guard
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {safetyExclusions.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => onRemoveExclusion(word)}
                  title="Click to remove safety guard"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md bg-[#0F172A] border border-slate-700 text-slate-300 hover:border-red-500/50 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <span>{word}</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Mock Android Interstitial Demo */}
        <div className="xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-100">Interstitial Test Phone</h2>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-800 rounded-lg">
              {MOCK_INTERSTITIALS.map((mock, idx) => (
                <button
                  key={mock.id}
                  type="button"
                  onClick={() => handleSelectMock(idx)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    mockIndex === idx ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#0F172A] border border-slate-700 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{activeMock.appName}</span>
              <span>{activeMock.adType}</span>
            </div>

            {/* Simulated phone viewport screen */}
            <div className="rounded-xl bg-[#1E293B] border border-slate-700 p-5 min-h-[270px] flex flex-col justify-between relative overflow-hidden">
              {demoPhase === 'dismissed' ? (
                <div className="my-auto text-center space-y-3 py-6">
                  <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto" />
                  <h3 className="text-base font-semibold text-slate-100">
                    Ad overlay dismissed safely
                  </h3>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                    Your active rules skipped every trap button and tapped the legitimate dismiss control.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-700/70">
                    <span className="text-xs font-medium text-amber-400">
                      Simulated Ad Popup
                    </span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      00:0{activeMock.countdownSeconds}
                    </span>
                  </div>

                  <div className="py-5 space-y-2 text-center">
                    <h3 className="text-lg font-bold text-slate-100">{activeMock.headline}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
                      {activeMock.subcopy}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {activeMock.buttons.map((btn) => {
                      const entry = scanLog.find((s) => s.label === btn.label);
                      return (
                        <div
                          key={btn.id}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors ${
                            entry?.decision === 'click'
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                              : entry?.decision === 'blocked-by-safety'
                                ? 'border-red-500/60 bg-red-500/10 text-red-300'
                                : 'border-slate-700 bg-[#0F172A] text-slate-200'
                          }`}
                        >
                          <span>{btn.label}</span>
                          <span className="text-[11px] opacity-85">
                            {entry?.decision === 'click'
                              ? 'Matched dismiss'
                              : entry?.decision === 'blocked-by-safety'
                                ? 'Blocked by guard'
                                : entry?.decision === 'ignore'
                                  ? 'Ignored'
                                  : btn.role === 'dismiss'
                                    ? 'Close control'
                                    : 'Ad trap'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRunDemo}
                disabled={demoPhase === 'scanning'}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {demoPhase === 'scanning' ? 'Scanning buttons...' : 'Run Interstitial Demo'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  setDemoPhase('idle');
                  setScanLog([]);
                }}
                aria-label="Reset demo"
                className="px-3 py-2.5 rounded-lg border border-slate-700 bg-[#1E293B] text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {scanLog.length > 0 ? (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <p className="text-xs font-medium text-slate-400">Rule Evaluation Trace</p>
                <div className="space-y-1.5">
                  {scanLog.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 text-xs font-mono"
                    >
                      <span className="text-slate-200 truncate">&ldquo;{item.label}&rdquo;</span>
                      <span
                        className={
                          item.decision === 'click'
                            ? 'text-emerald-400 whitespace-nowrap'
                            : item.decision === 'blocked-by-safety'
                              ? 'text-red-400 whitespace-nowrap'
                              : 'text-slate-500 whitespace-nowrap'
                        }
                      >
                        {item.decision === 'click'
                          ? `TAP (${item.matchedRule})`
                          : item.decision === 'blocked-by-safety'
                            ? `GUARD (${item.matchedRule})`
                            : 'SKIP'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {demoPhase === 'no-match' ? (
              <p className="text-xs text-amber-400 leading-relaxed">
                No enabled rule matched the dismiss button on this screen. Enable or add a matching pattern on the left and re-run.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
