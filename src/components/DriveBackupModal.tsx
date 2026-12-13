import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Link2,
  LogOut,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { DriveBackupMetadata, UDSProject } from '../types/studio';
import {
  backupProjectToDrive,
  deleteDriveBackup,
  DriveAuthError,
  initDriveAuth,
  listDriveBackups,
  loadProjectFromDriveLink,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  type DriveFileSummary,
} from '../engine/googleDrive';

interface DriveBackupModalProps {
  open: boolean;
  project: UDSProject;
  onClose: () => void;
  onDriveBackupLinked: (meta: DriveBackupMetadata | undefined) => void;
  onLoadProjectFromDrive: (project: UDSProject) => void;
  onNotify: (msg: string) => void;
}

type PendingMutation =
  | { kind: 'overwrite'; fileId: string; fileName: string }
  | { kind: 'delete'; fileId: string; fileName: string }
  | null;

export const DriveBackupModal: React.FC<DriveBackupModalProps> = ({
  open,
  project,
  onClose,
  onDriveBackupLinked,
  onLoadProjectFromDrive,
  onNotify,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [makeShareable, setMakeShareable] = useState(true);
  const [linkInput, setLinkInput] = useState('');
  const [backups, setBackups] = useState<DriveFileSummary[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation>(null);

  const handleDriveError = useCallback((err: unknown, fallback: string) => {
    if (err instanceof DriveAuthError && err.requiresReauth) {
      setHasToken(false);
      setBackups([]);
    }
    setErrorMsg(err instanceof Error ? err.message : fallback);
  }, []);

  const refreshList = useCallback(async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const files = await listDriveBackups();
      setBackups(files);
    } catch (err) {
      handleDriveError(err, 'Unable to fetch Drive backups.');
    } finally {
      setIsBusy(false);
    }
  }, [handleDriveError]);

  useEffect(() => {
    const unsub = initDriveAuth(({ user: nextUser, hasToken: tokenReady }) => {
      setUser(nextUser);
      setHasToken(tokenReady);
      if (!tokenReady) {
        setBackups([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (open && hasToken) {
      refreshList();
    }
  }, [open, hasToken, refreshList]);

  if (!open) return null;

  const handleSignIn = async () => {
    setErrorMsg(null);
    setIsAuthBusy(true);
    try {
      const res = await signInWithGoogleDrive();
      setUser(res.user);
      setHasToken(true);
      onNotify(`Connected Google Drive as ${res.user.email || res.user.displayName || 'User'}`);
      await refreshList();
    } catch (err) {
      handleDriveError(err, 'Google Sign-In was cancelled or failed.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    await signOutGoogleDrive();
    setUser(null);
    setHasToken(false);
    setBackups([]);
    onNotify('Disconnected Google Drive');
  };

  const copyLink = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      onNotify('Copied Google Drive backup link');
      setTimeout(() => {
        setCopiedId((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      setErrorMsg('Clipboard access was denied. Copy the link directly from the field.');
    }
  };

  const handleSaveNewBackup = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const meta = await backupProjectToDrive(project, {
        makeShareableLink: makeShareable,
      });
      onDriveBackupLinked(meta);
      onNotify(`Backed up "${meta.fileName}" to Google Drive`);
      await refreshList();
    } catch (err) {
      handleDriveError(err, 'Backup upload failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    const mutation = pendingMutation;
    setPendingMutation(null);
    setErrorMsg(null);
    setIsBusy(true);

    try {
      if (mutation.kind === 'overwrite') {
        const meta = await backupProjectToDrive(project, {
          updateFileId: mutation.fileId,
          makeShareableLink: makeShareable,
        });
        onDriveBackupLinked(meta);
        onNotify(`Updated Google Drive backup "${meta.fileName}"`);
        await refreshList();
      } else if (mutation.kind === 'delete') {
        await deleteDriveBackup(mutation.fileId);
        if (project.driveBackup?.fileId === mutation.fileId) {
          onDriveBackupLinked(undefined);
        }
        onNotify(`Deleted "${mutation.fileName}" from Google Drive`);
        await refreshList();
      }
    } catch (err) {
      handleDriveError(err, 'Google Drive operation failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestoreFromLink = async (source: string) => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const { project: loaded } = await loadProjectFromDriveLink(source);
      onLoadProjectFromDrive(loaded);
      onNotify(`Restored "${loaded.name}" from Google Drive`);
      onClose();
    } catch (err) {
      handleDriveError(err, 'Failed to load Drive backup link.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      data-testid="uds-drive-modal"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-blue-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Google Drive Cloud Backup &amp; Link Restore
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Drive backup dialog"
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

          {/* Confirmation Dialog Box for Mutating / Destructive Drive Operations */}
          {pendingMutation && (
            <div
              role="alertdialog"
              aria-labelledby="drive-confirm-title"
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2.5"
            >
              <div id="drive-confirm-title" className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                {pendingMutation.kind === 'overwrite'
                  ? `Overwrite existing Google Drive backup "${pendingMutation.fileName}"?`
                  : `Delete "${pendingMutation.fileName}" from Google Drive?`}
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                {pendingMutation.kind === 'overwrite'
                  ? 'This replaces the file contents stored at your existing Google Drive backup link with your current studio canvas.'
                  : 'This permanently deletes the backup file from your Google Drive.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingMutation(null)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedMutation}
                  className={`px-3.5 py-1.5 rounded-lg text-white font-semibold ${
                    pendingMutation.kind === 'delete'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {pendingMutation.kind === 'overwrite' ? 'Confirm Overwrite' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}

          {/* Auth Section */}
          {!hasToken ? (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-col items-center text-center gap-3">
              <Cloud className="w-9 h-9 text-blue-600" />
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Connect Google Drive for Cloud Backups
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Back up your diagrams and Canva-style designs as <code>.uds.json</code> files in your Google Drive, copy a shareable Google Drive link, or restore any project link across devices. Access is scoped strictly to files created or opened by this studio.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isAuthBusy}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isAuthBusy ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                When Google prompts for permissions, make sure the Google Drive file access box is checked.
              </p>
            </div>
          ) : (
            <>
              {/* Connected User Strip */}
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <div className="truncate">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {user?.displayName || 'Google Drive Connected'}
                    </span>
                    {user?.email && (
                      <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                        ({user.email})
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>

              {/* Active Project Backup Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      Active Project: {project.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {project.objects.length} objects across {project.layers.length} layer(s)
                    </div>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={makeShareable}
                      onChange={(e) => setMakeShareable(e.target.checked)}
                    />
                    <span>Anyone with link can view</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleSaveNewBackup}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>{isBusy ? 'Syncing...' : 'Save New Backup to Drive'}</span>
                  </button>

                  {project.driveBackup?.fileId && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        setPendingMutation({
                          kind: 'overwrite',
                          fileId: project.driveBackup!.fileId,
                          fileName: project.driveBackup!.fileName,
                        })
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-semibold disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Update Linked Backup</span>
                    </button>
                  )}
                </div>

                {project.driveBackup?.webViewLink && (
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Linked Google Drive Backup URL</span>
                      <span>
                        Updated {new Date(project.driveBackup.lastBackedUpAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={project.driveBackup.webViewLink}
                        aria-label="Google Drive backup URL"
                        className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-[11px] select-all"
                      />
                      <button
                        type="button"
                        onClick={() => copyLink(project.driveBackup!.webViewLink, 'active')}
                        className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 font-medium"
                      >
                        {copiedId === 'active' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === 'active' ? 'Copied' : 'Copy Link'}</span>
                      </button>
                      <a
                        href={project.driveBackup.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 font-medium"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Restore from Google Drive Link */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Restore Backup from Google Drive Link or File ID</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="Paste https://drive.google.com/file/d/... link or file ID"
                    aria-label="Paste Google Drive link or file ID"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    disabled={isBusy || !linkInput.trim()}
                    onClick={() => handleRestoreFromLink(linkInput)}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold disabled:opacity-40 whitespace-nowrap"
                  >
                    Load Backup
                  </button>
                </div>
              </div>

              {/* Recent Cloud Backups List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Recent Cloud Backups (.uds.json)
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={refreshList}
                    className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                  >
                    <RefreshCw className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {backups.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500">
                    No <code>.uds.json</code> backups found in Google Drive yet.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto studio-scroll">
                    {backups.map((file) => {
                      const viewUrl =
                        file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
                      return (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {file.name}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Modified {new Date(file.modifiedTime).toLocaleString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRestoreFromLink(file.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 flex items-center gap-1"
                            >
                              <Download className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copyLink(viewUrl, file.id)}
                              title="Copy Drive link"
                              aria-label={`Copy Drive link for ${file.name}`}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {copiedId === file.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={viewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open in Google Drive"
                              aria-label={`Open ${file.name} in Google Drive`}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setPendingMutation({
                                  kind: 'delete',
                                  fileId: file.id,
                                  fileName: file.name,
                                })
                              }
                              title="Delete backup"
                              aria-label={`Delete Drive backup ${file.name}`}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
