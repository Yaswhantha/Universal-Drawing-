import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  History,
  Keyboard,
  Layers,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectVersionSnapshot, UDSProject } from '../types/studio';
import type { ExportFormat, ExportOptions } from '../engine/exportImport';
import { PROJECT_TEMPLATES, type ProjectTemplate } from '../engine/templates';
import { BrandLogo } from './BrandLogo';

interface ExportModalProps {
  open: boolean;
  projectName: string;
  hasSelection: boolean;
  defaultBg: string;
  onClose: () => void;
  onConfirmExport: (opts: ExportOptions) => Promise<void>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  projectName,
  hasSelection,
  defaultBg,
  onClose,
  onConfirmExport,
}) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [transparentBg, setTransparentBg] = useState(false);
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [fileName, setFileName] = useState(projectName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirmExport({
        format,
        selectedOnly: hasSelection && selectedOnly,
        transparentBg,
        scale,
        backgroundColor: defaultBg || '#ffffff',
        fileName: fileName.trim() || projectName,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Export Drawing & Project
          </h2>
          <button type="button" onClick={onClose} aria-label="Close export dialog" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              File Name
            </label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Format
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['png', 'jpg', 'svg', 'pdf', 'webp', 'json'] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`py-2 rounded-lg border text-xs font-semibold uppercase ${
                    format === fmt
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {fmt === 'json' ? 'UDS JSON' : fmt}
                </button>
              ))}
            </div>
          </div>

          {format !== 'json' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`py-1.5 rounded-lg border text-xs font-medium ${
                      scale === s
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {s}x Resolution
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between text-xs">
                  <span>Transparent Background (PNG / SVG / WebP)</span>
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                  />
                </label>
                {hasSelection && (
                  <label className="flex items-center justify-between text-xs">
                    <span>Export Selected Objects Only</span>
                    <input
                      type="checkbox"
                      checked={selectedOnly}
                      onChange={(e) => setSelectedOnly(e.target.checked)}
                    />
                  </label>
                )}
              </div>
            </>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busy ? 'Exporting...' : `Export ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface TemplateModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTemplate: (tpl: ProjectTemplate) => void;
}

export const TemplateModal: React.FC<TemplateModalProps> = ({
  open,
  onClose,
  onSelectTemplate,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} />
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white leading-tight">
                Start from Diagram or Circuit Template
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Universal Drawing Studio starter workspaces
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close templates dialog" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 grid sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto">
          {PROJECT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelectTemplate(tpl);
                onClose();
              }}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-600 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors space-y-1.5"
            >
              <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                {tpl.category}
              </div>
              <div className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                {tpl.name}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tpl.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ProjectsModalProps {
  open: boolean;
  projects: UDSProject[];
  activeProjectId: string;
  activeSnapshots?: ProjectVersionSnapshot[];
  onClose: () => void;
  onOpenProject: (proj: UDSProject) => void;
  onDeleteProject: (id: string) => void;
  onDuplicateProject?: (proj: UDSProject) => void;
  onToggleFavorite?: (id: string) => void;
  onToggleArchive?: (id: string) => void;
  onSetFolder?: (id: string, folder: string) => void;
  onSaveSnapshot?: (label?: string) => void;
  onRestoreSnapshot?: (snapId: string) => void;
  onSaveAsNew: () => void;
  onOpenLocalBackup?: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  open,
  projects,
  activeProjectId,
  activeSnapshots = [],
  onClose,
  onOpenProject,
  onDeleteProject,
  onDuplicateProject,
  onToggleFavorite,
  onToggleArchive,
  onSetFolder,
  onSaveSnapshot,
  onRestoreSnapshot,
  onSaveAsNew,
  onOpenLocalBackup,
}) => {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<'all' | 'starred' | 'archived' | string>('all');
  const [snapshotLabel, setSnapshotLabel] = useState('');

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      if (p.folder?.trim()) set.add(p.folder.trim());
    }
    return Array.from(set).sort();
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (folderFilter === 'archived') {
        if (!p.archived) return false;
      } else {
        if (p.archived && folderFilter !== 'all') return false;
      }
      if (folderFilter === 'starred' && !p.favorite) return false;
      if (
        folderFilter !== 'all' &&
        folderFilter !== 'starred' &&
        folderFilter !== 'archived' &&
        (p.folder || '') !== folderFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.folder || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, folderFilter]);

  if (!open) return null;

  return (
    <div
      data-testid="uds-projects-modal"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-blue-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Project Manager &amp; Version History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close projects dialog"
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Folder Filter */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/30">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name or folder..."
              aria-label="Search projects"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => setFolderFilter('all')}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                folderFilter === 'all'
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              All ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setFolderFilter('starred')}
              className={`px-2.5 py-1 rounded-md border inline-flex items-center gap-1 cursor-pointer ${
                folderFilter === 'starred'
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className="w-3 h-3" />
              <span>Starred</span>
            </button>
            <button
              type="button"
              onClick={() => setFolderFilter('archived')}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                folderFilter === 'archived'
                  ? 'border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Archived ({projects.filter((p) => p.archived).length})
            </button>
            {folders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setFolderFilter(folder)}
                className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                  folderFilter === folder
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {folder}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto studio-scroll flex-1">
          {filteredProjects.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              No matching projects found.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredProjects.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                    p.id === activeProjectId
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(p.id)}
                      aria-label={p.favorite ? `Unstar ${p.name}` : `Star ${p.name}`}
                      className={`p-1 rounded cursor-pointer ${
                        p.favorite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'
                      }`}
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenProject(p);
                      onClose();
                    }}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {p.objects.length} objects · {p.folder || 'General'} · Updated{' '}
                      {new Date(p.updatedAt).toLocaleString()}
                    </div>
                  </button>
                  {onSetFolder && (
                    <input
                      type="text"
                      aria-label={`Folder for ${p.name}`}
                      defaultValue={p.folder || ''}
                      placeholder="Folder..."
                      onBlur={(e) => onSetFolder(p.id, e.target.value)}
                      className="w-24 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    />
                  )}
                  {onDuplicateProject && (
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(p)}
                      title={`Duplicate ${p.name}`}
                      aria-label={`Duplicate project ${p.name}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                  {onToggleArchive && p.id !== activeProjectId && (
                    <button
                      type="button"
                      onClick={() => onToggleArchive(p.id)}
                      className="px-2 py-1 rounded text-[10px] font-medium border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {p.archived ? 'Restore' : 'Archive'}
                    </button>
                  )}
                  {p.id !== activeProjectId && (
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      aria-label={`Delete project ${p.name}`}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Active Project Version History Snapshots */}
          {onSaveSnapshot && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <History className="w-3.5 h-3.5 text-blue-600" />
                  <span>Active Project Version Snapshots ({activeSnapshots.length})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={snapshotLabel}
                    onChange={(e) => setSnapshotLabel(e.target.value)}
                    placeholder="Snapshot label..."
                    className="w-36 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveSnapshot(snapshotLabel.trim() || undefined);
                      setSnapshotLabel('');
                    }}
                    className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
                  >
                    Save Snapshot
                  </button>
                </div>
              </div>

              {activeSnapshots.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {activeSnapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {snap.label}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-2 font-mono-num">
                          {snap.objectCount} objects · {new Date(snap.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      {onRestoreSnapshot && (
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreSnapshot(snap.id);
                            onClose();
                          }}
                          className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveAsNew();
                onClose();
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Save Copy As New Project</span>
            </button>
            {onOpenLocalBackup && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLocalBackup();
                }}
                className="px-3.5 py-2 rounded-lg border border-emerald-600/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Local Backups</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  if (!open) return null;

  const shortcuts = [
    ['V', 'Select & Transform tool'],
    ['A', 'Vector Anchor & Bezier Handle Editor'],
    ['I', 'Eyedropper Color Sample'],
    ['Shift+M', 'Interactive Shape Builder'],
    ['H / Space+Drag', 'Pan infinite canvas'],
    ['T', 'Insert Text & Math box'],
    ['L / W', 'Connector / Electrical Wire tool'],
    ['C', 'Crop image or shape'],
    ['G', 'Toggle grid'],
    ['F8 / F10', 'Toggle CAD Ortho / Polar Tracking'],
    ['Ctrl/Cmd + Shift + P', 'Open Global Command Palette'],
    ['Ctrl/Cmd + Alt + S', 'Capture screenshot & open editor'],
    ['Ctrl/Cmd + Z / Y', 'Undo / Redo'],
    ['Ctrl/Cmd + C / V / D', 'Copy / Paste / Duplicate'],
    ['Ctrl/Cmd + G / Shift+G', 'Group / Ungroup'],
    ['Ctrl/Cmd + S', 'Save project locally'],
    ['Delete / Backspace', 'Delete selected objects'],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-blue-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Shortcuts & Studio Guide
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close help dialog" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto text-xs">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <BrandLogo size={40} />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Universal Drawing Studio
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                Vector Design, Image Editing, CAD &amp; DXF, Diagrams &amp; AI Design Studio
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            {shortcuts.map(([key, desc]) => (
              <div
                key={key}
                className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/70"
              >
                <span className="text-slate-700 dark:text-slate-300">{desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-num text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                  {key}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
