export type ViewId =
  | 'overview'
  | 'dns'
  | 'blocklists'
  | 'rules'
  | 'autoskip'
  | 'simulator'
  | 'android'
  | 'export';

export type AggressionPreset = 'balanced' | 'aggressive' | 'zero-whitelist' | 'custom';

export type BlocklistCategory =
  | 'Core Ads'
  | 'Trackers'
  | 'Mobile Games'
  | 'Interstitial & Video'
  | 'OEM Telemetry'
  | 'Malware';

export type RuleAction = 'block' | 'allow';

export type RuleSyntaxType = 'adguard-block' | 'adguard-allow' | 'wildcard' | 'regex' | 'domain';

export type VerdictType = 'blocked' | 'allowed' | 'app-layer' | 'unmatched';

export type ExportFormat = 'hosts' | 'adguard' | 'wildcard' | 'autoskip-json' | 'backup-json';

export type OemId = 'pixel' | 'samsung' | 'xiaomi' | 'oneplus';

export interface DnsProfile {
  id: string;
  name: string;
  provider: string;
  hostname: string;
  dohUrl: string;
  strictness: 'Standard' | 'Strict' | 'Maximum' | 'Custom';
  blockingFocus: string[];
  description: string;
  isCustom?: boolean;
  recommended?: boolean;
}

export interface BlocklistSource {
  id: string;
  name: string;
  category: BlocklistCategory;
  aggressionTier: 'Balanced' | 'Aggressive' | 'Zero-Whitelist';
  url: string;
  format: 'AdGuard' | 'Hosts' | 'Wildcard' | 'Domains';
  estimatedEntries: number;
  description: string;
  sampleDomains: string[];
  enabled: boolean;
  isCustom?: boolean;
  verifiedUpstream?: boolean;
  lastUpdatedLabel: string;
}

export interface CustomRule {
  id: string;
  pattern: string;
  syntax: RuleSyntaxType;
  action: RuleAction;
  category: string;
  note: string;
  enabled: boolean;
  createdAt: string;
}

export interface PopupDismissRule {
  id: string;
  label: string;
  matchText: string;
  matchMode: 'exact' | 'contains' | 'regex';
  appScope: 'All Apps' | 'Games' | 'Browsers' | 'Social';
  delayMs: number;
  description: string;
  enabled: boolean;
}

export interface SimulationResult {
  input: string;
  hostname: string;
  verdict: VerdictType;
  matchedRule: string | null;
  sourceName: string | null;
  layer: 'DNS / Filter' | 'Custom Override' | 'App / Accessibility' | 'None';
  reason: string;
  remediation: string;
}

export interface SimulationEntry extends SimulationResult {
  id: string;
  timestamp: string;
}

export interface AndroidBuildConfig {
  appName: string;
  packageId: string;
  versionName: string;
  enableVpnDns: boolean;
  enableAutoSkip: boolean;
  startOnBoot: boolean;
  upstreamDnsIp: string;
  selectedOem: OemId;
}

export interface GeneratedProjectFile {
  path: string;
  category: 'Kotlin' | 'Gradle' | 'Manifest & XML' | 'Baked Assets' | 'ADB Scripts' | 'Guide';
  language: string;
  content: string;
  summary: string;
}

export interface NullGateState {
  activeDnsId: string;
  nextDnsId: string;
  aggressionPreset: AggressionPreset;
  blocklists: BlocklistSource[];
  customRules: CustomRule[];
  popupRules: PopupDismissRule[];
  safetyExclusions: string[];
  simulationHistory: SimulationEntry[];
  androidConfig: AndroidBuildConfig;
}

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'info';
}

export interface AppScenario {
  id: string;
  label: string;
  appContext: string;
  target: string;
  note: string;
}

export interface MockInterstitial {
  id: string;
  appName: string;
  adType: string;
  headline: string;
  subcopy: string;
  countdownSeconds: number;
  buttons: {
    id: string;
    label: string;
    role: 'dismiss' | 'trap' | 'cta';
  }[];
}
