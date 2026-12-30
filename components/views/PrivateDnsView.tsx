'use client';

import { useState } from 'react';
import { Check, Server, Smartphone } from 'lucide-react';
import { DNS_PROFILES, OEM_SETUP_GUIDES } from '@/lib/seed-data';
import { getResolvedDnsHostname } from '@/lib/rule-engine';
import { CopyButton, SectionHeader } from '@/components/UiPrimitives';
import type { DnsProfile, OemId } from '@/lib/types';

interface PrivateDnsViewProps {
  activeDns: DnsProfile;
  nextDnsId: string;
  onSelectDns: (id: string) => void;
  onChangeNextDnsId: (id: string) => void;
  onNotify: (msg: string) => void;
}

const OEM_TABS: { id: OemId; label: string }[] = [
  { id: 'pixel', label: 'Pixel / Stock' },
  { id: 'samsung', label: 'Samsung' },
  { id: 'xiaomi', label: 'Xiaomi / MIUI' },
  { id: 'oneplus', label: 'OnePlus / Oppo' },
];

export function PrivateDnsView({
  activeDns,
  nextDnsId,
  onSelectDns,
  onChangeNextDnsId,
  onNotify,
}: PrivateDnsViewProps) {
  const [selectedOem, setSelectedOem] = useState<OemId>('pixel');
  const resolvedHostname = getResolvedDnsHostname(activeDns, nextDnsId);
  const resolvedDohUrl =
    activeDns.id === 'nextdns-custom'
      ? `https://dns.nextdns.io/${nextDnsId.trim().replace(/[^a-zA-Z0-9]/g, '') || '<id>'}`
      : activeDns.dohUrl;

  const isNextDnsInvalid =
    activeDns.id === 'nextdns-custom' &&
    nextDnsId.trim().length > 0 &&
    !/^[a-zA-Z0-9]{4,16}$/.test(nextDnsId.trim());

  const oemGuide = OEM_SETUP_GUIDES[selectedOem];

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Private DNS Setup"
        description="Android's built-in Private DNS uses encrypted DNS-over-TLS to block ad and tracker domains across every app without running a VPN or draining battery."
      />

      {/* Active Hostname Deployment Strip */}
      <section className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-400">
              Selected profile · {activeDns.provider} · {activeDns.strictness}
            </p>
            <h2 className="text-lg font-semibold text-slate-100">{activeDns.name}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              value={resolvedHostname}
              label="Copy Android Hostname"
              onCopied={() => onNotify(`Copied ${resolvedHostname}`)}
            />
            <CopyButton
              value={resolvedDohUrl}
              label="Copy DoH URL"
              onCopied={() => onNotify('Copied DNS-over-HTTPS URL')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Android Private DNS Hostname (DoT)</label>
            <div className="px-3.5 py-2.5 rounded-lg bg-[#0F172A] border border-slate-700 font-mono text-sm text-emerald-300 select-all break-all">
              {resolvedHostname}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Browser / RethinkDNS DoH Endpoint</label>
            <div className="px-3.5 py-2.5 rounded-lg bg-[#0F172A] border border-slate-700 font-mono text-sm text-slate-300 select-all break-all">
              {resolvedDohUrl}
            </div>
          </div>
        </div>

        {activeDns.id === 'nextdns-custom' ? (
          <div className="pt-2 space-y-2 max-w-md">
            <label htmlFor="nextdns-id" className="block text-xs font-medium text-slate-300">
              Your NextDNS Configuration ID
            </label>
            <input
              id="nextdns-id"
              type="text"
              value={nextDnsId}
              onChange={(e) => onChangeNextDnsId(e.target.value)}
              placeholder="e.g. a1b2c3"
              className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#0F172A] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
            {isNextDnsInvalid ? (
              <p className="text-xs text-red-400">
                Use 4–16 letters or numbers from your NextDNS Setup page (no dots or spaces).
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                NextDNS lets you attach HaGeZi Multi PRO++ directly inside your private resolver.
              </p>
            )}
          </div>
        ) : null}
      </section>

      {/* Provider Catalog */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Choose a Resolver</h2>
          <p className="text-sm text-slate-400">
            All listed endpoints are verified public encrypted DNS servers. Select one to update your exports and setup steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DNS_PROFILES.map((profile) => {
            const isSelected = profile.id === activeDns.id;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectDns(profile.id)}
                className={`text-left p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isSelected
                    ? 'bg-[#1E293B] border-emerald-500/70'
                    : 'bg-[#1E293B]/60 border-slate-800 hover:border-slate-600 hover:bg-[#1E293B]'
                }`}
              >
                <span className="block space-y-2.5 w-full">
                  <span className="flex items-start justify-between gap-3">
                    <span className="block space-y-0.5 min-w-0">
                      <span className="block text-base font-semibold text-slate-100">
                        {profile.name}
                      </span>
                      <span className="block text-xs text-slate-400">
                        {profile.provider} · {profile.strictness}
                        {profile.recommended ? ' · Recommended' : ''}
                      </span>
                    </span>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                        <Check className="h-3.5 w-3.5" />
                        Active
                      </span>
                    ) : (
                      <Server className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    )}
                  </span>

                  <span className="block text-sm text-slate-400 leading-relaxed">
                    {profile.description}
                  </span>
                </span>

                <span className="block space-y-2 pt-3 border-t border-slate-800/80 w-full">
                  <span className="block font-mono text-xs text-slate-200 truncate">
                    {profile.hostname}
                  </span>
                  <span className="block text-xs text-slate-400 truncate">
                    {profile.blockingFocus.join(' · ')}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* OEM Setup Instructions */}
      <section className="p-6 rounded-xl bg-[#1E293B] border border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-emerald-400 shrink-0" />
            <h2 className="text-lg font-semibold text-slate-100">Phone Setup Guide</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-slate-800 rounded-lg">
            {OEM_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedOem(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedOem === tab.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <ol className="space-y-3">
          {oemGuide.path.map((step, index) => (
            <li key={step} className="flex items-start gap-3 text-sm text-slate-300 leading-relaxed">
              <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums mt-0.5 w-5 shrink-0">
                0{index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <p className="pt-3 border-t border-slate-800 text-xs text-slate-400 leading-relaxed">
          {oemGuide.note}
        </p>
      </section>
    </div>
  );
}
