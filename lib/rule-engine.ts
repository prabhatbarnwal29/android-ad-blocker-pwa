import { FIRST_PARTY_APP_LAYER_PATTERNS } from './seed-data';
import type {
  BlocklistSource,
  CustomRule,
  DnsProfile,
  ExportFormat,
  NullGateState,
  PopupDismissRule,
  RuleAction,
  RuleSyntaxType,
  SimulationResult,
} from './types';

export function extractHostname(rawInput: string): string {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return '';

  // Strip AdGuard wrapper characters if user pastes a rule directly into simulator
  let candidate = trimmed
    .replace(/^@@/, '')
    .replace(/^\|\|/, '')
    .replace(/\^.*$/, '')
    .replace(/^\*\./, '');

  // If it looks like a full URL, parse hostname cleanly
  if (candidate.includes('://')) {
    try {
      const parsed = new URL(candidate);
      return parsed.hostname.toLowerCase().replace(/\.$/, '');
    } catch {
      candidate = candidate.replace(/^[a-z]+:\/\//, '');
    }
  }

  // Strip path, query, fragment, and port
  candidate = candidate.split('/')[0]?.split('?')[0]?.split('#')[0]?.split(':')[0] ?? '';
  return candidate.replace(/\.$/, '');
}

export function isValidDomain(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain);
}

export function detectRuleSyntax(
  input: string,
  preferredAction: RuleAction
): { syntax: RuleSyntaxType; action: RuleAction; normalized: string; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      syntax: 'domain',
      action: preferredAction,
      normalized: '',
      error: 'Enter a domain, wildcard, AdGuard filter, or regex pattern.',
    };
  }

  if (trimmed.startsWith('@@||')) {
    const cleanHost = extractHostname(trimmed);
    if (!isValidDomain(cleanHost)) {
      return {
        syntax: 'adguard-allow',
        action: 'allow',
        normalized: trimmed,
        error: 'Allowlist rule must contain a valid domain name (e.g. @@||example.com^).',
      };
    }
    return {
      syntax: 'adguard-allow',
      action: 'allow',
      normalized: `@@||${cleanHost}^`,
      error: null,
    };
  }

  if (trimmed.startsWith('||')) {
    const cleanHost = extractHostname(trimmed);
    if (!isValidDomain(cleanHost)) {
      return {
        syntax: 'adguard-block',
        action: 'block',
        normalized: trimmed,
        error: 'AdGuard rule must contain a valid domain name (e.g. ||ads.example.com^).',
      };
    }
    return {
      syntax: preferredAction === 'allow' ? 'adguard-allow' : 'adguard-block',
      action: preferredAction,
      normalized: preferredAction === 'allow' ? `@@||${cleanHost}^` : `||${cleanHost}^`,
      error: null,
    };
  }

  if (trimmed.startsWith('/') && trimmed.endsWith('/') && trimmed.length > 2) {
    const body = trimmed.slice(1, -1);
    try {
      new RegExp(body, 'i');
      return {
        syntax: 'regex',
        action: preferredAction,
        normalized: trimmed,
        error: null,
      };
    } catch {
      return {
        syntax: 'regex',
        action: preferredAction,
        normalized: trimmed,
        error: 'Invalid regular expression syntax between /.../.',
      };
    }
  }

  if (trimmed.startsWith('*.')) {
    const bare = trimmed.slice(2).toLowerCase();
    if (!isValidDomain(bare)) {
      return {
        syntax: 'wildcard',
        action: preferredAction,
        normalized: trimmed,
        error: 'Wildcard rule must follow *.domain.com format.',
      };
    }
    return {
      syntax: 'wildcard',
      action: preferredAction,
      normalized: `*.${bare}`,
      error: null,
    };
  }

  const host = extractHostname(trimmed);
  if (!isValidDomain(host)) {
    return {
      syntax: 'domain',
      action: preferredAction,
      normalized: trimmed,
      error: 'Enter a valid domain (e.g. ads.example.com), wildcard (*.example.com), or /regex/.',
    };
  }

  return {
    syntax: preferredAction === 'allow' ? 'adguard-allow' : 'adguard-block',
    action: preferredAction,
    normalized: preferredAction === 'allow' ? `@@||${host}^` : `||${host}^`,
    error: null,
  };
}

export function domainMatchesPattern(hostname: string, rawPattern: string): boolean {
  const host = hostname.toLowerCase();
  const pattern = rawPattern.trim();
  if (!host || !pattern) return false;

  if (pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2) {
    try {
      const re = new RegExp(pattern.slice(1, -1), 'i');
      return re.test(host);
    } catch {
      return false;
    }
  }

  const clean = extractHostname(pattern);
  if (!clean) return false;
  return host === clean || host.endsWith(`.${clean}`);
}

export function evaluateHost(
  rawInput: string,
  blocklists: BlocklistSource[],
  customRules: CustomRule[]
): SimulationResult {
  const hostname = extractHostname(rawInput);

  if (!hostname || !isValidDomain(hostname)) {
    return {
      input: rawInput.trim(),
      hostname: hostname || rawInput.trim(),
      verdict: 'unmatched',
      matchedRule: null,
      sourceName: null,
      layer: 'None',
      reason: 'Could not extract a valid domain name from this input.',
      remediation: 'Enter a domain like ads.example.com or a full request URL starting with https://.',
    };
  }

  const enabledRules = customRules.filter((r) => r.enabled);

  // 1. Allowlist overrides always take top priority
  for (const rule of enabledRules) {
    if (rule.action === 'allow' && domainMatchesPattern(hostname, rule.pattern)) {
      return {
        input: rawInput.trim(),
        hostname,
        verdict: 'allowed',
        matchedRule: rule.pattern,
        sourceName: 'Custom Allowlist',
        layer: 'Custom Override',
        reason: rule.note || 'Explicit allowlist override bypassed all DNS blocklists.',
        remediation: 'Traffic is permitted. Disable or delete this allowlist rule to resume blocking.',
      };
    }
  }

  // 2. Custom block rules take priority over community blocklists
  for (const rule of enabledRules) {
    if (rule.action === 'block' && domainMatchesPattern(hostname, rule.pattern)) {
      return {
        input: rawInput.trim(),
        hostname,
        verdict: 'blocked',
        matchedRule: rule.pattern,
        sourceName: 'Custom Rule',
        layer: 'Custom Override',
        reason:
          rule.note ||
          'Matched active custom block rule covering the domain and matching subdomains.',
        remediation:
          'Already blocked across all apps using Private DNS, AdAway, or RethinkDNS exports.',
      };
    }
  }

  // 3. Enabled upstream & bundled blocklists
  for (const list of blocklists) {
    if (!list.enabled) continue;
    for (const sample of list.sampleDomains) {
      if (domainMatchesPattern(hostname, sample)) {
        const formattedRule =
          list.format === 'Hosts'
            ? `0.0.0.0 ${sample}`
            : list.format === 'Wildcard'
              ? `*.${sample}`
              : `||${sample}^`;
        return {
          input: rawInput.trim(),
          hostname,
          verdict: 'blocked',
          matchedRule: formattedRule,
          sourceName: list.name,
          layer: 'DNS / Filter',
          reason: `Matched ${list.category.toLowerCase()} signature inside ${list.name}.`,
          remediation:
            'Stopped automatically at the DNS/VPN layer before any ad payload downloads.',
        };
      }
    }
  }

  // 4. First-party app-layer / video streaming boundary check
  for (const item of FIRST_PARTY_APP_LAYER_PATTERNS) {
    if (domainMatchesPattern(hostname, item.pattern)) {
      return {
        input: rawInput.trim(),
        hostname,
        verdict: 'app-layer',
        matchedRule: item.pattern,
        sourceName: 'Video & Interstitial Playbook',
        layer: 'App / Accessibility',
        reason: `${item.label} cannot be blocked safely at the DNS layer.`,
        remediation: item.remediation,
      };
    }
  }

  return {
    input: rawInput.trim(),
    hostname,
    verdict: 'unmatched',
    matchedRule: null,
    sourceName: null,
    layer: 'None',
    reason: 'No active custom rule or sampled blocklist entry matched this hostname.',
    remediation:
      'If this domain serves ads, click Block Domain to add it directly to your custom rules.',
  };
}

export function getResolvedDnsHostname(profile: DnsProfile, nextDnsId: string): string {
  if (profile.id === 'nextdns-custom') {
    const clean = nextDnsId.trim().replace(/[^a-zA-Z0-9]/g, '');
    return clean ? `${clean}.dns.nextdns.io` : '<id>.dns.nextdns.io';
  }
  return profile.hostname;
}

export function collectCompiledDomains(state: NullGateState): {
  blockedDomains: string[];
  allowedDomains: string[];
  regexRules: string[];
} {
  const blocked = new Set<string>();
  const allowed = new Set<string>();
  const regexRules: string[] = [];

  for (const list of state.blocklists) {
    if (!list.enabled) continue;
    for (const d of list.sampleDomains) {
      const host = extractHostname(d);
      if (host) blocked.add(host);
    }
  }

  for (const rule of state.customRules) {
    if (!rule.enabled) continue;
    if (rule.syntax === 'regex') {
      if (rule.action === 'block') regexRules.push(rule.pattern);
      continue;
    }
    const host = extractHostname(rule.pattern);
    if (!host) continue;
    if (rule.action === 'allow') {
      allowed.add(host);
      blocked.delete(host);
    } else {
      blocked.add(host);
    }
  }

  return {
    blockedDomains: Array.from(blocked).sort(),
    allowedDomains: Array.from(allowed).sort(),
    regexRules,
  };
}

export function compileExportArtifact(
  state: NullGateState,
  activeDns: DnsProfile,
  format: ExportFormat,
  isoTimestamp?: string
): { filename: string; mime: string; content: string } {
  const hostname = getResolvedDnsHostname(activeDns, state.nextDnsId);
  const { blockedDomains, allowedDomains, regexRules } = collectCompiledDomains(state);
  const enabledLists = state.blocklists.filter((b) => b.enabled);
  const resolvedIso = isoTimestamp || '2026-12-30T00:00:00.000Z';
  const stamp = resolvedIso.slice(0, 10);

  if (format === 'hosts') {
    const header = [
      `# NullGate Android Hosts Export`,
      `# Generated: ${stamp}`,
      `# Active Private DNS: ${hostname}`,
      `# Posture: ${state.aggressionPreset}`,
      `# Enabled Blocklists (${enabledLists.length}): ${enabledLists.map((b) => b.name).join(', ') || 'None'}`,
      `# Note: Import raw upstream URLs in AdAway/RethinkDNS for full 100k+ coverage.`,
      `# Upstream Sources:`,
      ...enabledLists.filter((b) => b.verifiedUpstream).map((b) => `#   ${b.url}`),
      ``,
      `127.0.0.1 localhost`,
      `::1 localhost`,
      ``,
    ];
    const body = blockedDomains.map((d) => `0.0.0.0 ${d}`);
    return {
      filename: `nullgate-android-${stamp}.hosts`,
      mime: 'text/plain;charset=utf-8',
      content: [...header, ...body].join('\n'),
    };
  }

  if (format === 'adguard') {
    const header = [
      `! Title: NullGate Aggressive Android Filter`,
      `! Last modified: ${stamp}`,
      `! Private DNS: ${hostname}`,
      `! Posture: ${state.aggressionPreset}`,
      `! Compatible with: AdGuard for Android, RethinkDNS, AdGuard Home, NextDNS`,
      `!`,
      `! --- Allowlist Overrides ---`,
      ...allowedDomains.map((d) => `@@||${d}^`),
      ``,
      `! --- Domain Rules ---`,
      ...blockedDomains.map((d) => `||${d}^`),
      ``,
      `! --- Regex Rules ---`,
      ...regexRules,
    ];
    return {
      filename: `nullgate-adguard-${stamp}.txt`,
      mime: 'text/plain;charset=utf-8',
      content: header.join('\n'),
    };
  }

  if (format === 'wildcard') {
    const header = [
      `# NullGate Wildcard Domain List (${stamp})`,
      `# Private DNS: ${hostname}`,
      ``,
      ...blockedDomains.map((d) => `*.${d}`),
    ];
    return {
      filename: `nullgate-wildcard-${stamp}.txt`,
      mime: 'text/plain;charset=utf-8',
      content: header.join('\n'),
    };
  }

  if (format === 'autoskip-json') {
    const payload = {
      schema: 'nullgate-autoskip-v1',
      exportedAt: resolvedIso,
      target: 'Android Accessibility / MacroDroid / Tasker',
      safetyExclusions: state.safetyExclusions,
      rules: state.popupRules.filter((r) => r.enabled),
    };
    return {
      filename: `nullgate-autoskip-${stamp}.json`,
      mime: 'application/json;charset=utf-8',
      content: JSON.stringify(payload, null, 2),
    };
  }

  return {
    filename: `nullgate-backup-${stamp}.json`,
    mime: 'application/json;charset=utf-8',
    content: JSON.stringify(
      {
        schema: 'nullgate-backup-v1',
        exportedAt: resolvedIso,
        state,
      },
      null,
      2
    ),
  };
}

export function matchPopupButton(
  buttonLabel: string,
  popupRules: PopupDismissRule[],
  safetyExclusions: string[]
): { decision: 'click' | 'blocked-by-safety' | 'ignore'; matchedRule: string | null } {
  const label = buttonLabel.trim();
  const lower = label.toLowerCase();

  for (const excl of safetyExclusions) {
    const clean = excl.trim().toLowerCase();
    if (clean && lower.includes(clean)) {
      return { decision: 'blocked-by-safety', matchedRule: excl };
    }
  }

  for (const rule of popupRules) {
    if (!rule.enabled) continue;
    if (rule.matchMode === 'exact' && lower === rule.matchText.trim().toLowerCase()) {
      return { decision: 'click', matchedRule: rule.label };
    }
    if (rule.matchMode === 'contains' && lower.includes(rule.matchText.trim().toLowerCase())) {
      return { decision: 'click', matchedRule: rule.label };
    }
    if (rule.matchMode === 'regex') {
      try {
        const re = new RegExp(rule.matchText, 'i');
        if (re.test(label)) {
          return { decision: 'click', matchedRule: rule.label };
        }
      } catch {
        continue;
      }
    }
  }

  return { decision: 'ignore', matchedRule: null };
}

export function parseBackupJson(raw: string): { state: NullGateState | null; error: string | null } {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.state ?? parsed;
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      !Array.isArray(candidate.blocklists) ||
      !Array.isArray(candidate.customRules) ||
      !Array.isArray(candidate.popupRules)
    ) {
      return {
        state: null,
        error: 'JSON file does not match NullGate backup schema (missing lists or rules).',
      };
    }
    return {
      state: candidate as NullGateState,
      error: null,
    };
  } catch {
    return {
      state: null,
      error: 'Invalid JSON syntax. Please paste or upload a valid NullGate backup file.',
    };
  }
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}k`;
  return String(num);
}
