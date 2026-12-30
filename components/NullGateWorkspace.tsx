'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  FileCode2,
  FlaskConical,
  Layers,
  LayoutDashboard,
  Menu,
  MousePointerClick,
  Server,
  Shield,
  Smartphone,
  X,
} from 'lucide-react';
import { useNullGateStore } from '@/hooks/use-nullgate-store';
import { OverviewView } from '@/components/views/OverviewView';
import { PrivateDnsView } from '@/components/views/PrivateDnsView';
import { BlocklistsView } from '@/components/views/BlocklistsView';
import { RuleStudioView } from '@/components/views/RuleStudioView';
import { PopupAutoSkipView } from '@/components/views/PopupAutoSkipView';
import { SimulatorView } from '@/components/views/SimulatorView';
import { AndroidAppView } from '@/components/views/AndroidAppView';
import { ExportView } from '@/components/views/ExportView';
import { OfflineIndicator, PWAInstallButton } from '@/components/PwaControls';
import type { ViewId } from '@/lib/types';

const NAV_ITEMS: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'dns', label: 'Private DNS', icon: Server },
  { id: 'blocklists', label: 'Blocklists', icon: Layers },
  { id: 'rules', label: 'Custom Rules', icon: FileCode2 },
  { id: 'autoskip', label: 'Popup Auto-Skip', icon: MousePointerClick },
  { id: 'simulator', label: 'Simulator', icon: FlaskConical },
  { id: 'android', label: 'Android App', icon: Smartphone },
  { id: 'export', label: 'Export & Backup', icon: Download },
];

export function NullGateWorkspace() {
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const store = useNullGateStore();
  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Overview';

  const handleNavigate = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col border-r border-slate-800 bg-[#0F172A] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-800">
          <Shield className="h-5 w-5 text-emerald-400 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap">
            NullGate
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#1E293B] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400 space-y-3">
          <PWAInstallButton compact />
          <div className="space-y-0.5">
            <p className="font-medium text-slate-300 tabular-nums">
              {store.metrics.enabledListCount} lists · {store.metrics.activeBlockRules} rules
            </p>
            <p className="text-[11px] text-slate-500">Stored locally in this browser</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-64 max-w-[82vw] bg-[#0F172A] border-r border-slate-800 flex flex-col h-full z-10"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-emerald-400" />
                  <span className="text-base font-bold tracking-tight text-slate-100">
                    NullGate
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                        isActive
                          ? 'bg-[#1E293B] text-slate-100'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-slate-800">
                <PWAInstallButton compact />
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, max 2 primary compact actions on right */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-100 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('simulator')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#1E293B] text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Test Domain</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('export')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-[1280px] w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeView === 'overview' ? (
                <OverviewView
                  state={store.state}
                  activeDns={store.activeDns}
                  metrics={store.metrics}
                  onNavigate={handleNavigate}
                  onApplyPreset={store.applyAggressionPreset}
                  onNotify={(msg) => store.pushToast(msg)}
                />
              ) : null}

              {activeView === 'dns' ? (
                <PrivateDnsView
                  activeDns={store.activeDns}
                  nextDnsId={store.state.nextDnsId}
                  onSelectDns={store.setActiveDns}
                  onChangeNextDnsId={store.setNextDnsId}
                  onNotify={(msg) => store.pushToast(msg)}
                />
              ) : null}

              {activeView === 'blocklists' ? (
                <BlocklistsView
                  blocklists={store.state.blocklists}
                  aggressionPreset={store.state.aggressionPreset}
                  onToggle={store.toggleBlocklist}
                  onApplyPreset={store.applyAggressionPreset}
                  onAddCustom={store.addCustomBlocklist}
                  onDeleteCustom={store.deleteCustomBlocklist}
                  onNotify={(msg) => store.pushToast(msg)}
                />
              ) : null}

              {activeView === 'rules' ? (
                <RuleStudioView
                  rules={store.state.customRules}
                  onAddRule={store.addCustomRule}
                  onBulkImport={store.bulkAddDomains}
                  onToggleRule={store.toggleCustomRule}
                  onDeleteRule={store.deleteCustomRule}
                />
              ) : null}

              {activeView === 'autoskip' ? (
                <PopupAutoSkipView
                  popupRules={store.state.popupRules}
                  safetyExclusions={store.state.safetyExclusions}
                  onAddRule={store.addPopupRule}
                  onToggleRule={store.togglePopupRule}
                  onDeleteRule={store.deletePopupRule}
                  onAddExclusion={store.addSafetyExclusion}
                  onRemoveExclusion={store.removeSafetyExclusion}
                />
              ) : null}

              {activeView === 'simulator' ? (
                <SimulatorView
                  blocklists={store.state.blocklists}
                  customRules={store.state.customRules}
                  history={store.state.simulationHistory}
                  onRunSimulation={store.runSimulation}
                  onClearHistory={store.clearSimulationHistory}
                  onQuickBlockDomain={store.addCustomRule}
                />
              ) : null}

              {activeView === 'android' ? (
                <AndroidAppView
                  state={store.state}
                  activeDns={store.activeDns}
                  onUpdateConfig={store.updateAndroidConfig}
                  onNotify={store.pushToast}
                />
              ) : null}

              {activeView === 'export' ? (
                <ExportView
                  state={store.state}
                  activeDns={store.activeDns}
                  onRestoreBackup={store.replaceState}
                  onResetDefaults={store.resetDefaults}
                  onNotify={store.pushToast}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Inline Toast Notifications */}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        aria-live="polite"
      >
        <AnimatePresence>
          {store.toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-lg ${
                toast.tone === 'error'
                  ? 'bg-[#1E293B] border-red-500/60 text-red-300'
                  : toast.tone === 'info'
                    ? 'bg-[#1E293B] border-slate-600 text-slate-200'
                    : 'bg-[#1E293B] border-emerald-500/60 text-emerald-300'
              }`}
            >
              <span>{toast.title}</span>
              <button
                type="button"
                onClick={() => store.dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
