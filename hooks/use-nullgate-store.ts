'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { DNS_PROFILES, INITIAL_STATE, STORAGE_KEY } from '@/lib/seed-data';
import { detectRuleSyntax, evaluateHost } from '@/lib/rule-engine';
import type {
  AggressionPreset,
  AndroidBuildConfig,
  BlocklistCategory,
  BlocklistSource,
  DnsProfile,
  NullGateState,
  PopupDismissRule,
  RuleAction,
  SimulationEntry,
  ToastMessage,
} from '@/lib/types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useNullGateStore() {
  const [state, setState] = useState<NullGateState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((title: string, tone: ToastMessage['tone'] = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<NullGateState>;
          if (
            parsed &&
            Array.isArray(parsed.blocklists) &&
            Array.isArray(parsed.customRules) &&
            Array.isArray(parsed.popupRules)
          ) {
            setState({
              activeDnsId: parsed.activeDnsId || INITIAL_STATE.activeDnsId,
              nextDnsId: parsed.nextDnsId || '',
              aggressionPreset: parsed.aggressionPreset || INITIAL_STATE.aggressionPreset,
              blocklists: parsed.blocklists,
              customRules: parsed.customRules,
              popupRules: parsed.popupRules,
              safetyExclusions: Array.isArray(parsed.safetyExclusions)
                ? parsed.safetyExclusions
                : INITIAL_STATE.safetyExclusions,
              simulationHistory: Array.isArray(parsed.simulationHistory)
                ? parsed.simulationHistory
                : INITIAL_STATE.simulationHistory,
              androidConfig:
                parsed.androidConfig && typeof parsed.androidConfig === 'object'
                  ? { ...INITIAL_STATE.androidConfig, ...parsed.androidConfig }
                  : INITIAL_STATE.androidConfig,
            });
          }
        }
      } catch {
        // Ignore corrupt storage and stay on defaults
      } finally {
        setHydrated(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state, hydrated]);

  const activeDns: DnsProfile = useMemo(() => {
    return DNS_PROFILES.find((p) => p.id === state.activeDnsId) ?? DNS_PROFILES[0];
  }, [state.activeDnsId]);

  const setActiveDns = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, activeDnsId: id }));
      const found = DNS_PROFILES.find((p) => p.id === id);
      if (found) pushToast(`Active DNS set to ${found.name}`, 'success');
    },
    [pushToast]
  );

  const setNextDnsId = useCallback((nextDnsId: string) => {
    setState((prev) => ({ ...prev, nextDnsId }));
  }, []);

  const applyAggressionPreset = useCallback(
    (preset: Exclude<AggressionPreset, 'custom'>) => {
      setState((prev) => {
        const nextLists = prev.blocklists.map((list) => {
          if (list.isCustom) return list;
          if (preset === 'balanced') {
            return { ...list, enabled: list.aggressionTier === 'Balanced' };
          }
          if (preset === 'aggressive') {
            return {
              ...list,
              enabled:
                list.aggressionTier === 'Balanced' || list.aggressionTier === 'Aggressive',
            };
          }
          return { ...list, enabled: true };
        });

        const nextRules = prev.customRules.map((rule) => {
          if (preset === 'zero-whitelist' && rule.action === 'allow') {
            return { ...rule, enabled: false };
          }
          if (preset === 'zero-whitelist' && rule.action === 'block') {
            return { ...rule, enabled: true };
          }
          return rule;
        });

        return {
          ...prev,
          aggressionPreset: preset,
          blocklists: nextLists,
          customRules: nextRules,
        };
      });

      const labels = {
        balanced: 'Balanced posture applied',
        aggressive: 'Aggressive posture applied',
        'zero-whitelist': 'Zero-Whitelist posture applied',
      };
      pushToast(labels[preset], 'info');
    },
    [pushToast]
  );

  const toggleBlocklist = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      aggressionPreset: 'custom',
      blocklists: prev.blocklists.map((b) =>
        b.id === id ? { ...b, enabled: !b.enabled } : b
      ),
    }));
  }, []);

  const addCustomBlocklist = useCallback(
    (payload: {
      name: string;
      url: string;
      category: BlocklistCategory;
      format: BlocklistSource['format'];
      description: string;
      estimatedEntries: number;
    }) => {
      const next: BlocklistSource = {
        id: makeId('list'),
        name: payload.name.trim(),
        url: payload.url.trim(),
        category: payload.category,
        aggressionTier: 'Aggressive',
        format: payload.format,
        estimatedEntries: Math.max(1, payload.estimatedEntries || 1500),
        description:
          payload.description.trim() || 'Custom upstream blocklist added by user.',
        sampleDomains: [],
        enabled: true,
        isCustom: true,
        verifiedUpstream: false,
        lastUpdatedLabel: 'Added locally',
      };
      setState((prev) => ({
        ...prev,
        aggressionPreset: 'custom',
        blocklists: [next, ...prev.blocklists],
      }));
      pushToast(`Added blocklist ${next.name}`);
    },
    [pushToast]
  );

  const deleteCustomBlocklist = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        aggressionPreset: 'custom',
        blocklists: prev.blocklists.filter((b) => b.id !== id),
      }));
      pushToast('Custom blocklist removed', 'info');
    },
    [pushToast]
  );

  const addCustomRule = useCallback(
    (
      rawPattern: string,
      action: RuleAction,
      category: string,
      note: string
    ): string | null => {
      const check = detectRuleSyntax(rawPattern, action);
      if (check.error) return check.error;

      let duplicate = false;
      setState((prev) => {
        if (prev.customRules.some((r) => r.pattern.toLowerCase() === check.normalized.toLowerCase())) {
          duplicate = true;
          return prev;
        }
        return {
          ...prev,
          customRules: [
            {
              id: makeId('rule'),
              pattern: check.normalized,
              syntax: check.syntax,
              action: check.action,
              category: category.trim() || 'Custom',
              note: note.trim(),
              enabled: true,
              createdAt: new Date().toISOString(),
            },
            ...prev.customRules,
          ],
        };
      });

      if (duplicate) return 'This exact rule already exists in your list.';
      pushToast(`Saved rule ${check.normalized}`);
      return null;
    },
    [pushToast]
  );

  const bulkAddDomains = useCallback(
    (rawText: string, action: RuleAction, category: string) => {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && !l.startsWith('!'));

      let added = 0;
      let skipped = 0;

      setState((prev) => {
        const existing = new Set(prev.customRules.map((r) => r.pattern.toLowerCase()));
        const nextRules = [...prev.customRules];
        for (const line of lines) {
          const check = detectRuleSyntax(line, action);
          if (check.error || existing.has(check.normalized.toLowerCase())) {
            skipped += 1;
            continue;
          }
          existing.add(check.normalized.toLowerCase());
          nextRules.unshift({
            id: makeId('rule'),
            pattern: check.normalized,
            syntax: check.syntax,
            action: check.action,
            category: category || 'Bulk Import',
            note: 'Added via bulk import',
            enabled: true,
            createdAt: new Date().toISOString(),
          });
          added += 1;
        }
        return { ...prev, customRules: nextRules };
      });

      if (added > 0) {
        pushToast(`Imported ${added} rules${skipped ? ` (${skipped} skipped)` : ''}`);
      } else {
        pushToast('No valid new rules found to import', 'error');
      }
      return { added, skipped };
    },
    [pushToast]
  );

  const toggleCustomRule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customRules: prev.customRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  }, []);

  const deleteCustomRule = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customRules: prev.customRules.filter((r) => r.id !== id),
      }));
      pushToast('Rule deleted', 'info');
    },
    [pushToast]
  );

  const addPopupRule = useCallback(
    (payload: Omit<PopupDismissRule, 'id' | 'enabled'>) => {
      const next: PopupDismissRule = {
        ...payload,
        id: makeId('skip'),
        enabled: true,
      };
      setState((prev) => ({
        ...prev,
        popupRules: [next, ...prev.popupRules],
      }));
      pushToast(`Added auto-skip rule ${next.label}`);
    },
    [pushToast]
  );

  const togglePopupRule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      popupRules: prev.popupRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  }, []);

  const deletePopupRule = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        popupRules: prev.popupRules.filter((r) => r.id !== id),
      }));
      pushToast('Auto-skip rule removed', 'info');
    },
    [pushToast]
  );

  const addSafetyExclusion = useCallback(
    (word: string) => {
      const clean = word.trim();
      if (!clean) return;
      setState((prev) => {
        if (prev.safetyExclusions.some((w) => w.toLowerCase() === clean.toLowerCase())) {
          return prev;
        }
        return {
          ...prev,
          safetyExclusions: [...prev.safetyExclusions, clean],
        };
      });
      pushToast(`Added safety guard "${clean}"`);
    },
    [pushToast]
  );

  const removeSafetyExclusion = useCallback((word: string) => {
    setState((prev) => ({
      ...prev,
      safetyExclusions: prev.safetyExclusions.filter((w) => w !== word),
    }));
  }, []);

  const runSimulation = useCallback(
    (rawInput: string) => {
      const res = evaluateHost(rawInput, state.blocklists, state.customRules);
      const entry: SimulationEntry = {
        ...res,
        id: makeId('sim'),
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        simulationHistory: [entry, ...prev.simulationHistory].slice(0, 25),
      }));
      return entry;
    },
    [state.blocklists, state.customRules]
  );

  const clearSimulationHistory = useCallback(() => {
    setState((prev) => ({ ...prev, simulationHistory: [] }));
    pushToast('Cleared simulation history', 'info');
  }, [pushToast]);

  const updateAndroidConfig = useCallback((patch: Partial<AndroidBuildConfig>) => {
    setState((prev) => ({
      ...prev,
      androidConfig: { ...prev.androidConfig, ...patch },
    }));
  }, []);

  const replaceState = useCallback(
    (nextState: NullGateState) => {
      setState({
        ...INITIAL_STATE,
        ...nextState,
        androidConfig: nextState.androidConfig
          ? { ...INITIAL_STATE.androidConfig, ...nextState.androidConfig }
          : INITIAL_STATE.androidConfig,
      });
      pushToast('Workspace backup restored');
    },
    [pushToast]
  );

  const resetDefaults = useCallback(() => {
    setState(INITIAL_STATE);
    pushToast('Reset workspace to default settings', 'info');
  }, [pushToast]);

  const metrics = useMemo(() => {
    const enabledLists = state.blocklists.filter((b) => b.enabled);
    const totalEstimatedEntries = enabledLists.reduce(
      (sum, item) => sum + item.estimatedEntries,
      0
    );
    const activeBlockRules = state.customRules.filter(
      (r) => r.enabled && r.action === 'block'
    ).length;
    const activeAllowRules = state.customRules.filter(
      (r) => r.enabled && r.action === 'allow'
    ).length;
    const activePopupRules = state.popupRules.filter((r) => r.enabled).length;

    return {
      enabledListCount: enabledLists.length,
      totalListCount: state.blocklists.length,
      totalEstimatedEntries,
      activeBlockRules,
      activeAllowRules,
      activePopupRules,
      totalRules: state.customRules.length,
    };
  }, [state]);

  return {
    state,
    hydrated,
    activeDns,
    metrics,
    toasts,
    pushToast,
    dismissToast,
    setActiveDns,
    setNextDnsId,
    applyAggressionPreset,
    toggleBlocklist,
    addCustomBlocklist,
    deleteCustomBlocklist,
    addCustomRule,
    bulkAddDomains,
    toggleCustomRule,
    deleteCustomRule,
    addPopupRule,
    togglePopupRule,
    deletePopupRule,
    addSafetyExclusion,
    removeSafetyExclusion,
    runSimulation,
    clearSimulationHistory,
    updateAndroidConfig,
    replaceState,
    resetDefaults,
  };
}
