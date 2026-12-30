'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { compileExportArtifact, parseBackupJson } from '@/lib/rule-engine';
import { CopyButton, SectionHeader } from '@/components/UiPrimitives';
import type { DnsProfile, ExportFormat, NullGateState } from '@/lib/types';

interface ExportViewProps {
  state: NullGateState;
  activeDns: DnsProfile;
  onRestoreBackup: (nextState: NullGateState) => void;
  onResetDefaults: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const FORMATS: { id: ExportFormat; label: string; note: string }[] = [
  {
    id: 'hosts',
    label: 'Hosts File',
    note: 'Standard 0.0.0.0 hosts format for AdAway (root or VPN mode) and local DNS sinkholes.',
  },
  {
    id: 'adguard',
    label: 'AdGuard Filter',
    note: 'Compatible with AdGuard for Android, RethinkDNS, AdGuard Home, and custom filter imports.',
  },
  {
    id: 'wildcard',
    label: 'Wildcard Domains',
    note: 'Plain *.domain lines covering rotating ad subdomains automatically.',
  },
  {
    id: 'autoskip-json',
    label: 'Auto-Skip JSON',
    note: 'Export active popup dismiss patterns and safety exclusion guards for MacroDroid or Tasker.',
  },
  {
    id: 'backup-json',
    label: 'Full Backup',
    note: 'Complete NullGate local workspace backup you can re-import on another browser or device.',
  },
];

export function ExportView({
  state,
  activeDns,
  onRestoreBackup,
  onResetDefaults,
  onNotify,
}: ExportViewProps) {
  const [format, setFormat] = useState<ExportFormat>('adguard');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const artifact = useMemo(
    () => compileExportArtifact(state, activeDns, format),
    [state, activeDns, format]
  );

  const activeMeta = FORMATS.find((f) => f.id === format) ?? FORMATS[0];
  const lineCount = artifact.content.split('\n').length;

  const handleDownload = () => {
    const liveArtifact = compileExportArtifact(
      state,
      activeDns,
      format,
      new Date().toISOString()
    );
    const blob = new Blob([liveArtifact.content], { type: liveArtifact.mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = liveArtifact.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${liveArtifact.filename}`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const { state: parsed, error } = parseBackupJson(content);
      if (error || !parsed) {
        setImportError(error || 'Failed to parse backup file.');
        return;
      }
      setImportError(null);
      onRestoreBackup(parsed);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = (e: React.FormEvent) => {
    e.preventDefault();
    const { state: parsed, error } = parseBackupJson(importText);
    if (error || !parsed) {
      setImportError(error || 'Failed to restore backup.');
      return;
    }
    setImportError(null);
    setImportText('');
    onRestoreBackup(parsed);
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Export & Backup"
        description="Compile your enabled blocklists, custom rules, allowlist overrides, and popup skip patterns into ready-to-import Android artifacts."
      />

      {/* Format Tabs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#1E293B] border border-slate-800 rounded-lg w-fit max-w-full">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                format === f.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-100">{artifact.filename}</p>
              <p className="text-xs text-slate-400 tabular-nums">
                {activeMeta.note} · {lineCount} lines
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <CopyButton
                value={artifact.content}
                label="Copy Output"
                onCopied={() => onNotify(`Copied ${activeMeta.label}`)}
              />
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download File</span>
              </button>
            </div>
          </div>

          <pre className="w-full max-h-[400px] overflow-auto p-4 rounded-lg bg-[#0F172A] border border-slate-800 font-mono text-xs text-slate-300 leading-relaxed">
            {artifact.content}
          </pre>
        </div>
      </div>

      {/* Restore & Reset Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handlePasteRestore}
          className="lg:col-span-8 p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Restore JSON Backup</h2>
              <p className="text-xs text-slate-400">
                Upload a saved NullGate backup file or paste its JSON contents below.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Backup</span>
              </button>
            </div>
          </div>

          <textarea
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              if (importError) setImportError(null);
            }}
            rows={4}
            placeholder='{"schema": "nullgate-backup-v1", ...}'
            className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />

          {importError ? <p className="text-xs text-red-400">{importError}</p> : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!importText.trim()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-700 text-slate-100 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
            >
              Restore from Paste
            </button>
          </div>
        </form>

        <div className="lg:col-span-4 p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-100">Reset Workspace</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Restore default Private DNS selection, verified blocklists, sample custom rules, and auto-skip patterns. This clears local browser changes.
            </p>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Defaults</span>
            </button>
          ) : (
            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-medium text-red-300">
                Confirm wiping local custom rules and preferences?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                >
                  Yes, Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
