import React, { useEffect, useState } from 'react';
import {
  Camera,
  ClipboardPaste,
  Cloud,
  Copy,
  CopyPlus,
  Download,
  FilePlus2,
  FolderOpen,
  Group,
  HardDrive,
  HelpCircle,
  LayoutTemplate,
  Moon,
  MoreHorizontal,
  Palette,
  Printer,
  Redo2,
  Save,
  Search,
  Sun,
  Trash2,
  Undo2,
  Ungroup,
  Upload,
} from 'lucide-react';
import type { AccentTheme, ThemeMode } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface TopMenuBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  canGroup: boolean;
  canUngroup: boolean;
  theme: ThemeMode;
  accent: AccentTheme;
  onToggleTheme: () => void;
  onChangeAccent: (accent: AccentTheme) => void;
  onUndo: () => void;
  onRedo: () => void;
  onNewBlank: () => void;
  onOpenTemplates: () => void;
  onOpenProjects: () => void;
  onSaveProject: () => void;
  onOpenLocalBackup: () => void;
  hasLocalAutosave?: boolean;
  onOpenDrive: () => void;
  hasDriveBackup?: boolean;
  onOpenCapture: () => void;
  onTriggerImport: () => void;
  onOpenExport: () => void;
  onPrint: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onOpenHelp: () => void;
  onOpenCommandPalette?: () => void;
  lastSavedText: string;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  projectName,
  onProjectNameChange,
  canUndo,
  canRedo,
  hasSelection,
  canGroup,
  canUngroup,
  theme,
  accent,
  onToggleTheme,
  onChangeAccent,
  onUndo,
  onRedo,
  onNewBlank,
  onOpenTemplates,
  onOpenProjects,
  onSaveProject,
  onOpenLocalBackup,
  hasLocalAutosave,
  onOpenDrive,
  hasDriveBackup,
  onOpenCapture,
  onTriggerImport,
  onOpenExport,
  onPrint,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onOpenHelp,
  onOpenCommandPalette,
  lastSavedText,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showAccentMenu, setShowAccentMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <header
      data-testid="uds-desktop-header"
      className="hidden md:flex items-center justify-between gap-1.5 xl:gap-2 h-12 px-2 xl:px-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 z-40 w-full min-w-0"
    >
      {/* Left Zone: Brand Logo + Responsive Name + Project Title + File Actions */}
      <div className="flex items-center gap-1.5 xl:gap-2 min-w-0 flex-1">
        <div
          data-testid="uds-brand-block"
          className="flex items-center gap-1.5 xl:gap-2 shrink-0"
          title="Universal Drawing Studio"
        >
          <BrandLogo size={26} className="w-[26px] h-[26px] shrink-0" />
          <span
            data-testid="uds-brand-text-full"
            className="font-display font-bold text-[13px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap hidden xl:inline"
          >
            Universal Drawing Studio
          </span>
          <span
            data-testid="uds-brand-text-medium"
            className="font-display font-bold text-[13px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap hidden lg:inline xl:hidden"
          >
            UDS Studio
          </span>
          <span
            data-testid="uds-brand-text-compact"
            className="font-display font-bold text-[13px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap lg:hidden"
          >
            UDS
          </span>
        </div>

        <span className="text-slate-300 dark:text-slate-700 shrink-0 hidden lg:inline" aria-hidden="true">
          /
        </span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          aria-label="Project name"
          className="px-2 py-1 text-xs font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-transparent focus:border-blue-500 outline-none w-20 lg:w-24 xl:w-28 2xl:w-36 min-w-[60px] shrink truncate"
        />

        <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap hidden 2xl:inline shrink-0">
          {lastSavedText}
        </span>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0 hidden lg:block" />

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onNewBlank}
            title="New Blank Canvas"
            aria-label="New Blank Canvas"
            className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">New</span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            title="Diagram & Circuit Templates"
            aria-label="Open Templates"
            className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Templates</span>
          </button>
          <button
            type="button"
            onClick={onOpenProjects}
            title="Saved & Recent Projects"
            aria-label="Open Saved Projects"
            className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Projects</span>
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            title="Save Project (Ctrl+S)"
            aria-label="Save Project"
            className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Save</span>
          </button>
        </div>
      </div>

      {/* Center Zone: History & Selection Quick Actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden lg:block" />

        <div className="hidden lg:flex items-center gap-0.5">
          <button
            type="button"
            onClick={onCopy}
            disabled={!hasSelection}
            title="Copy (Ctrl+C)"
            aria-label="Copy selection"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPaste}
            title="Paste (Ctrl+V)"
            aria-label="Paste"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            disabled={!hasSelection}
            title="Duplicate (Ctrl+D)"
            aria-label="Duplicate selection"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <CopyPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGroup}
            disabled={!canGroup}
            title="Group (Ctrl+G)"
            aria-label="Group selection"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Group className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onUngroup}
            disabled={!canUngroup}
            title="Ungroup (Ctrl+Shift+G)"
            aria-label="Ungroup selection"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Ungroup className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onDelete}
          disabled={!hasSelection}
          title="Delete (Del)"
          aria-label="Delete selection"
          className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-35"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        {/* Compact More Edit Actions Popover for 768px-1023px windows */}
        <div className="relative lg:hidden">
          <button
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            aria-label="More edit actions"
            title="More edit & print actions"
            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {showMoreMenu && (
            <div className="absolute right-0 mt-1 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-50 text-xs space-y-0.5">
              <button
                type="button"
                disabled={!hasSelection}
                onClick={() => {
                  onCopy();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-left"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onPaste();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste</span>
              </button>
              <button
                type="button"
                disabled={!hasSelection}
                onClick={() => {
                  onDuplicate();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-left"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                disabled={!canGroup}
                onClick={() => {
                  onGroup();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-left"
              >
                <Group className="w-3.5 h-3.5" />
                <span>Group</span>
              </button>
              <button
                type="button"
                disabled={!canUngroup}
                onClick={() => {
                  onUngroup();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-left"
              >
                <Ungroup className="w-3.5 h-3.5" />
                <span>Ungroup</span>
              </button>
              <div className="h-px bg-slate-200 dark:bg-slate-800 my-1" />
              <button
                type="button"
                onClick={() => {
                  onPrint();
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Drawing</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Zone: Local Backup / Drive / Capture / Import / Export / Print / Theme / Help */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenLocalBackup}
          title="Local File Autosave & Backup"
          aria-label="Local file autosave backup"
          className="relative flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="hidden 2xl:inline">Backup</span>
          {hasLocalAutosave && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenDrive}
          title="Google Drive Cloud Backup & Link Restore"
          aria-label="Google Drive backup"
          className="relative flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Cloud className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="hidden 2xl:inline">Drive</span>
          {hasDriveBackup && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenCapture}
          title="Capture Screenshot (Ctrl+Alt+S)"
          aria-label="Capture screenshot"
          className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden 2xl:inline">Capture</span>
        </button>
        <button
          type="button"
          onClick={onTriggerImport}
          title="Import PNG, JPG, SVG, WebP, PDF, or JSON"
          aria-label="Import file"
          className="flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Import</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          title="Export PNG, JPG, SVG, PDF, WebP, JSON"
          aria-label="Export drawing"
          className="flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-md text-xs font-semibold text-white whitespace-nowrap shadow-xs"
          style={{ backgroundColor: 'var(--uds-accent)' }}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Export</span>
        </button>
        <button
          type="button"
          onClick={onPrint}
          title="Print Drawing"
          aria-label="Print drawing"
          className="hidden lg:inline-flex p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Printer className="w-4 h-4" />
        </button>

        {!isInstalled && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="hidden xl:inline-flex px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
          >
            Install App
          </button>
        )}

        {/* Custom Accent Theme Picker */}
        <div className="relative hidden lg:block">
          <button
            type="button"
            onClick={() => setShowAccentMenu((v) => !v)}
            title="Custom Studio Theme"
            aria-label="Custom Studio Theme"
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Palette className="w-4 h-4" />
          </button>
          {showAccentMenu && (
            <div className="absolute right-0 mt-1 w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-50">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Accent Theme
              </div>
              {(
                [
                  { id: 'cobalt', label: 'Precision Cobalt', swatch: '#2563eb' },
                  { id: 'blueprint', label: 'Blueprint Cyan', swatch: '#0284c7' },
                  { id: 'emerald', label: 'Lab Emerald', swatch: '#059669' },
                  { id: 'amber', label: 'Amber Drafting', swatch: '#d97706' },
                ] as { id: AccentTheme; label: string; swatch: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChangeAccent(item.id);
                    setShowAccentMenu(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-left ${
                    accent === item.id
                      ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Light/Dark theme"
          className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {onOpenCommandPalette && (
          <button
            type="button"
            data-testid="uds-open-command-palette-btn"
            onClick={onOpenCommandPalette}
            title="Command Palette (Ctrl+Shift+P)"
            aria-label="Open Command Palette"
            className="hidden lg:inline-flex items-center gap-1 px-1.5 xl:px-2 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">Commands</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenHelp}
          title="Keyboard Shortcuts & Manual"
          aria-label="Help and shortcuts"
          className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

