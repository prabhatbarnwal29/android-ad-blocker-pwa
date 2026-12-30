'use client';

import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Download,
  FileCode2,
  FolderArchive,
  Smartphone,
  Terminal,
} from 'lucide-react';
import {
  DNS_UPSTREAM_IPS,
  generateAndroidProject,
  isValidPackageId,
} from '@/lib/android-generator';
import { CopyButton, SectionHeader, SwitchToggle } from '@/components/UiPrimitives';
import { PWAInstallButton } from '@/components/PwaControls';
import type {
  AndroidBuildConfig,
  DnsProfile,
  GeneratedProjectFile,
  NullGateState,
  OemId,
} from '@/lib/types';

interface AndroidAppViewProps {
  state: NullGateState;
  activeDns: DnsProfile;
  onUpdateConfig: (patch: Partial<AndroidBuildConfig>) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const FILE_CATEGORIES: ('All' | GeneratedProjectFile['category'])[] = [
  'All',
  'Kotlin',
  'Gradle',
  'Manifest & XML',
  'Baked Assets',
  'ADB Scripts',
  'Guide',
];

const OEM_OPTIONS: { id: OemId; label: string }[] = [
  { id: 'xiaomi', label: 'Xiaomi / MIUI' },
  { id: 'samsung', label: 'Samsung' },
  { id: 'oneplus', label: 'OnePlus / Oppo' },
  { id: 'pixel', label: 'Pixel / Stock' },
];

export function AndroidAppView({
  state,
  activeDns,
  onUpdateConfig,
  onNotify,
}: AndroidAppViewProps) {
  const cfg = state.androidConfig;
  const [category, setCategory] = useState<'All' | GeneratedProjectFile['category']>('All');
  const [selectedPath, setSelectedPath] = useState<string>('app/src/main/java/com/nullgate/blocker/NullGateVpnService.kt');
  const [zipping, setZipping] = useState(false);

  const files = useMemo(
    () => generateAndroidProject(state, activeDns),
    [state, activeDns]
  );

  const filteredFiles = useMemo(() => {
    if (category === 'All') return files;
    return files.filter((f) => f.category === category);
  }, [files, category]);

  const activeFile = useMemo(() => {
    return (
      filteredFiles.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      files[0]
    );
  }, [filteredFiles, files, selectedPath]);

  const packageInvalid = cfg.packageId.trim().length > 0 && !isValidPackageId(cfg.packageId);

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (cfg.appName.trim() || 'nullgate-android')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const filename = `${slug || 'nullgate-android'}-studio-project.zip`;
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify(`Downloaded ${filename}`);
    } catch {
      onNotify('Failed to generate project ZIP archive.', 'error');
    } finally {
      setZipping(false);
    }
  };

  const handleDownloadSingleFile = (file: GeneratedProjectFile) => {
    const basename = file.path.split('/').pop() || 'file.txt';
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = basename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${basename}`);
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Android App & APK Bundle"
        description="Install NullGate as an offline PWA on your phone, or download a complete Kotlin Android Studio project with your live rules, local VpnService DNS sinkhole, popup auto-skip Accessibility engine, and OEM ADB debloat scripts."
        actions={
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipping || packageInvalid}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="h-4 w-4" />
            <span>{zipping ? 'Packing ZIP...' : 'Download Studio Project (.zip)'}</span>
          </button>
        }
      />

      {/* PWA Install Card */}
      <section className="p-5 rounded-xl bg-[#1E293B] border border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-100">
              Install NullGate PWA (Offline Companion)
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Pin this hub to your Android home screen for instant offline access to your rule studio, simulator, and export tools. On Chrome for Android, tap Install App or open the menu (⋮) → Install app.
          </p>
        </div>
        <div className="shrink-0 w-full md:w-auto min-w-[160px]">
          <PWAInstallButton compact />
        </div>
      </section>

      {/* Native App Configuration Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">APK Project Identity</h2>
            <p className="text-xs text-slate-400">
              Changes update every generated Kotlin file, Gradle script, and Android manifest immediately.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="apk-name" className="text-xs font-medium text-slate-300">
                App name
              </label>
              <input
                id="apk-name"
                type="text"
                value={cfg.appName}
                onChange={(e) => onUpdateConfig({ appName: e.target.value })}
                placeholder="NullGate Blocker"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="apk-version" className="text-xs font-medium text-slate-300">
                Version label
              </label>
              <input
                id="apk-version"
                type="text"
                value={cfg.versionName}
                onChange={(e) => onUpdateConfig({ versionName: e.target.value })}
                placeholder="1.0.0"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="apk-pkg" className="text-xs font-medium text-slate-300">
                Package ID (applicationId)
              </label>
              <input
                id="apk-pkg"
                type="text"
                value={cfg.packageId}
                onChange={(e) => onUpdateConfig({ packageId: e.target.value })}
                placeholder="com.nullgate.blocker"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              {packageInvalid ? (
                <p className="text-xs text-red-400">
                  Use lowercase reverse-domain syntax (e.g. com.nullgate.blocker).
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="apk-dns-ip" className="text-xs font-medium text-slate-300">
                Upstream DNS IPv4 (fallback)
              </label>
              <input
                id="apk-dns-ip"
                type="text"
                value={cfg.upstreamDnsIp}
                onChange={(e) => onUpdateConfig({ upstreamDnsIp: e.target.value })}
                placeholder={DNS_UPSTREAM_IPS[activeDns.id] || '94.140.14.14'}
                className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-medium text-slate-300">Target OEM for ADB Debloat Script</p>
            <div className="flex flex-wrap gap-1.5 p-1 bg-[#0F172A] border border-slate-800 rounded-lg w-fit">
              {OEM_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateConfig({ selectedOem: opt.id })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    cfg.selectedOem === opt.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Native Modules Toggle Panel */}
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4">
          <h2 className="text-base font-semibold text-slate-100">Native Android Modules</h2>

          <div className="divide-y divide-slate-800">
            <div className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-slate-100">Local VpnService DNS Sinkhole</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Intercepts UDP/53 queries rootlessly and returns NXDOMAIN for blocked ad hosts.
                </p>
              </div>
              <SwitchToggle
                checked={cfg.enableVpnDns}
                onChange={() => onUpdateConfig({ enableVpnDns: !cfg.enableVpnDns })}
                label="Toggle VpnService module"
              />
            </div>

            <div className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-slate-100">AccessibilityService Auto-Skip</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Taps Skip/Close overlays using your saved safety exclusion guards.
                </p>
              </div>
              <SwitchToggle
                checked={cfg.enableAutoSkip}
                onChange={() => onUpdateConfig({ enableAutoSkip: !cfg.enableAutoSkip })}
                label="Toggle AccessibilityService module"
              />
            </div>

            <div className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-slate-100">Auto-Start on Boot</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Restarts the DNS sinkhole automatically after phone restart.
                </p>
              </div>
              <SwitchToggle
                checked={cfg.startOnBoot}
                onChange={() => onUpdateConfig({ startOnBoot: !cfg.startOnBoot })}
                label="Toggle start on boot"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>Generated project files</span>
            <span className="font-mono text-slate-200">{files.length} files ready</span>
          </div>
        </div>
      </section>

      {/* Live Project Source & ADB Script Inspector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-lg font-semibold text-slate-100">Project Source & ADB Inspector</h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  category === cat
                    ? 'bg-slate-800 text-slate-100 border border-slate-600'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent hover:bg-slate-800/50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4 bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden max-h-[520px] overflow-y-auto">
            <div className="divide-y divide-slate-800">
              {filteredFiles.map((file) => {
                const isActive = activeFile?.path === file.path;
                const shortName = file.path.split('/').pop() || file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium truncate text-slate-100">
                        {shortName}
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">{file.category}</span>
                    </span>
                    <span className="block font-mono text-[11px] text-slate-500 truncate mt-0.5">
                      {file.path}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#1E293B] border border-slate-800 rounded-xl flex flex-col overflow-hidden min-h-[420px]">
            {activeFile ? (
              <>
                <div className="px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-mono text-xs font-semibold text-slate-100 truncate">
                      {activeFile.path}
                    </p>
                    <p className="text-xs text-slate-400">{activeFile.summary}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <CopyButton
                      value={activeFile.content}
                      label="Copy"
                      onCopied={() => onNotify(`Copied ${activeFile.path.split('/').pop()}`)}
                    />
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleFile(activeFile)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>

                <pre className="flex-1 max-h-[460px] overflow-auto p-4 bg-[#0F172A] font-mono text-xs text-slate-300 leading-relaxed">
                  {activeFile.content}
                </pre>
              </>
            ) : null}
          </div>
        </div>
      </section>

      {/* Android Studio Build & Sideload Guide */}
      <section className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <h2 className="text-base font-semibold text-slate-100">
            Build & Sideload APK via Android Studio
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 text-xs text-slate-300 leading-relaxed">
          <li className="space-y-1">
            <span className="font-mono font-semibold text-emerald-400 block">01. Download ZIP</span>
            Click Download Studio Project and extract the folder on your computer.
          </li>
          <li className="space-y-1">
            <span className="font-mono font-semibold text-emerald-400 block">02. Open Project</span>
            Launch Android Studio → Open → pick the extracted project directory.
          </li>
          <li className="space-y-1">
            <span className="font-mono font-semibold text-emerald-400 block">03. Sync & Build</span>
            Wait for Gradle Sync, then Build → Build Bundle(s)/APK(s) → Build APK(s).
          </li>
          <li className="space-y-1">
            <span className="font-mono font-semibold text-emerald-400 block">04. Sideload APK</span>
            Copy <span className="font-mono">app-debug.apk</span> to your phone and tap to install.
          </li>
          <li className="space-y-1">
            <span className="font-mono font-semibold text-emerald-400 block">05. Run ADB Script</span>
            Optionally run <span className="font-mono">debloat-oem-ads</span> over USB to silence OEM promos.
          </li>
        </ol>
      </section>
    </div>
  );
}
