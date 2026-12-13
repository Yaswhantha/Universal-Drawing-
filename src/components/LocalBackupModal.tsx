import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCode2,
  FolderSync,
  HardDrive,
  Link2Off,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UDSProject } from '../types/studio';
import {
  deleteLocalSnapshot,
  downloadLocalBackupFile,
  formatBackupBytes,
  isDiskFileSyncSupported,
  linkLocalBackupFile,
  listLocalSnapshots,
  parseBackupProjectJson,
  restoreFromLocalBackupFile,
  saveLocalSnapshot,
  unlinkLocalBackupFile,
  writeProjectToLinkedBackupFile,
  type LocalAutoSnapshot,
  type LocalBackupPrefs,
} from '../engine/localFileBackup';

interface LocalBackupModalProps {
  open: boolean;
  project: UDSProject;
  prefs: LocalBackupPrefs;
  onUpdatePrefs: (next: LocalBackupPrefs) => void;
  onClose: () => void;
  onRestoreProject: (project: UDSProject) => void;
  onNotify: (msg: string) => void;
}

export const LocalBackupModal: React.FC<LocalBackupModalProps> = ({
  open,
  project,
  prefs,
  onUpdatePrefs,
  onClose,
  onRestoreProject,
  onNotify,
}) => {
  const [snapshots, setSnapshots] = useState<LocalAutoSnapshot[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LocalAutoSnapshot | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const diskSupported = typeof window !== 'undefined' && isDiskFileSyncSupported();

  const refreshSnapshots = useCallback(async () => {
    try {
      const list = await listLocalSnapshots();
      setSnapshots(list);
    } catch {
      // keep existing list
    }
  }, []);

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setPendingDelete(null);
      refreshSnapshots();
    }
  }, [open, refreshSnapshots]);

  if (!open) return null;

  const handleSaveSnapshotNow = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const snap = await saveLocalSnapshot(project, 'manual');
      onUpdatePrefs({
        ...prefs,
        lastSnapshotAt: snap.savedAt,
      });
      await refreshSnapshots();
      onNotify(`Saved local backup snapshot for "${project.name}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save local snapshot.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleLinkDiskFile = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const linked = await linkLocalBackupFile(project);
      onUpdatePrefs({
        ...prefs,
        linkedFileName: linked.fileName,
        linkedNativePath: linked.nativePath,
        lastDiskSyncAt: new Date().toISOString(),
      });
      onNotify(`Linked local disk autosave file "${linked.fileName}"`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not link local disk file.';
      if (!message.toLowerCase().includes('cancelled')) {
        setErrorMsg(message);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleSyncDiskNow = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const res = await writeProjectToLinkedBackupFile(project, prefs, true);
      if (!res.ok) {
        setErrorMsg(res.reason || 'Failed to sync linked disk file.');
        return;
      }
      onUpdatePrefs({
        ...prefs,
        lastDiskSyncAt: res.syncedAt || new Date().toISOString(),
      });
      onNotify(`Synced backup to "${prefs.linkedFileName || 'linked file'}"`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlinkDisk = async () => {
    setErrorMsg(null);
    await unlinkLocalBackupFile();
    onUpdatePrefs({
      ...prefs,
      linkedFileName: undefined,
      linkedNativePath: undefined,
    });
    onNotify('Unlinked local disk backup file');
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const restored = await restoreFromLocalBackupFile(file);
      onRestoreProject(restored);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup file.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestoreSnapshot = (snap: LocalAutoSnapshot) => {
    setErrorMsg(null);
    try {
      const restored = parseBackupProjectJson(snap.projectJson);
      onRestoreProject(restored);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse snapshot backup.');
    }
  };

  const confirmDeleteSnapshot = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    await deleteLocalSnapshot(target.id);
    await refreshSnapshots();
    onNotify(`Deleted local snapshot for "${target.projectName}"`);
  };

  return (
    <div
      data-testid="uds-local-backup-modal"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <input
        ref={restoreInputRef}
        type="file"
        accept=".uds.json,.json"
        className="hidden"
        onChange={handleRestoreFileChange}
      />

      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Local File Autosave &amp; Backup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close local backup dialog"
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {pendingDelete && (
            <div
              role="alertdialog"
              aria-labelledby="local-snap-delete-title"
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2.5"
            >
              <div
                id="local-snap-delete-title"
                className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>
                  Delete local snapshot &ldquo;{pendingDelete.projectName}&rdquo; from{' '}
                  {new Date(pendingDelete.savedAt).toLocaleString()}?
                </span>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                This removes only this saved backup snapshot from local storage. Your active canvas stays untouched.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteSnapshot}
                  className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}

          {/* Autosave Schedule Card */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    prefs.autoSnapshotsEnabled ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    Automatic Local Backup Snapshots
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Periodically saves versioned <code>.uds.json</code> recovery points inside IndexedDB.
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoSnapshotsEnabled}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, autoSnapshotsEnabled: e.target.checked })
                  }
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-slate-600 dark:text-slate-300 font-medium">Interval:</span>
                {([15, 30, 60] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdatePrefs({ ...prefs, intervalSeconds: sec })}
                    className={`px-2.5 py-1 rounded-md border font-semibold ${
                      prefs.intervalSeconds === sec
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                {prefs.lastSnapshotAt
                  ? `Last snapshot: ${new Date(prefs.lastSnapshotAt).toLocaleTimeString()}`
                  : 'No snapshots saved yet'}
              </span>
            </div>
          </div>

          {/* Direct Disk File Sync + Manual File Actions */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FolderSync className="w-4 h-4 text-blue-600" />
                  <span>Local Disk File Autosave &amp; Manual Backup</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {prefs.linkedFileName
                    ? `Linked to "${prefs.linkedFileName}"${
                        prefs.lastDiskSyncAt
                          ? ` · Synced ${new Date(prefs.lastDiskSyncAt).toLocaleTimeString()}`
                          : ''
                      }`
                    : 'Link a .uds.json file on your computer for automatic disk writes, or download/restore anytime.'}
                </p>
              </div>
              {prefs.linkedFileName && (
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.autoDiskSyncEnabled}
                    onChange={(e) =>
                      onUpdatePrefs({ ...prefs, autoDiskSyncEnabled: e.target.checked })
                    }
                  />
                  <span>Auto-sync changes</span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {diskSupported && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleLinkDiskFile}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-semibold disabled:opacity-50"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{prefs.linkedFileName ? 'Change Linked File' : 'Link Disk File'}</span>
                </button>
              )}

              {prefs.linkedFileName && (
                <>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleSyncDiskNow}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync Disk File Now</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleUnlinkDisk}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    <Link2Off className="w-3.5 h-3.5" />
                    <span>Unlink</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  downloadLocalBackupFile(project, project.name);
                  onNotify(`Downloaded .uds.json backup for "${project.name}"`);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .uds.json Backup</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => restoreInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore Backup File</span>
              </button>
            </div>
          </div>

          {/* Saved Snapshots List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                  Saved Local Autosave Snapshots ({snapshots.length})
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Stores up to 15 local recovery points across edits and projects.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleSaveSnapshotNow}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Snapshot Now</span>
              </button>
            </div>

            {snapshots.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500">
                No local autosave snapshots yet. Click <strong>Save Snapshot Now</strong> or draw on the canvas to create one automatically.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto studio-scroll">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {snap.projectName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            snap.trigger === 'manual'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {snap.trigger}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono-num">
                        {new Date(snap.savedAt).toLocaleString()} · {snap.objectCount} objects ·{' '}
                        {formatBackupBytes(snap.byteSize)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestoreSnapshot(snap)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          downloadLocalBackupFile(snap.projectJson, snap.projectName);
                          onNotify(`Downloaded snapshot for "${snap.projectName}"`);
                        }}
                        title="Download snapshot .uds.json"
                        aria-label={`Download snapshot ${snap.projectName} from ${new Date(snap.savedAt).toLocaleTimeString()}`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(snap)}
                        title="Delete snapshot"
                        aria-label={`Delete snapshot ${snap.projectName} from ${new Date(snap.savedAt).toLocaleTimeString()}`}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
