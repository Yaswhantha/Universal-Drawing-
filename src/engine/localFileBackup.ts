import type { UDSProject } from '../types/studio';
import { buildDriveBackupFileName } from './driveUtils';
import { createDefaultSettings } from './templates';

const BACKUP_DB_NAME = 'uds_local_file_backup_db_v1';
const BACKUP_DB_VERSION = 1;
const SNAPSHOTS_STORE = 'snapshots';
const HANDLES_STORE = 'handles';
const LINKED_HANDLE_KEY = 'linked_backup_file';
const LOCAL_BACKUP_PREFS_KEY = 'uds_local_backup_prefs_v1';
const FALLBACK_SNAPSHOTS_KEY = 'uds_local_snapshots_fallback_v1';
const MAX_SNAPSHOTS = 15;

export interface LocalBackupPrefs {
  autoSnapshotsEnabled: boolean;
  autoDiskSyncEnabled: boolean;
  intervalSeconds: 15 | 30 | 60;
  linkedFileName?: string;
  linkedNativePath?: string;
  lastDiskSyncAt?: string;
  lastSnapshotAt?: string;
}

export interface LocalAutoSnapshot {
  id: string;
  projectId: string;
  projectName: string;
  savedAt: string;
  objectCount: number;
  layerCount: number;
  byteSize: number;
  trigger: 'auto' | 'manual';
  signature: string;
  projectJson: string;
}

export type LocalAutoSnapshotMeta = Omit<LocalAutoSnapshot, 'projectJson'>;

export interface LinkBackupResult {
  mode: 'electron' | 'fsa';
  fileName: string;
  nativePath?: string;
}

export interface DiskWriteResult {
  ok: boolean;
  syncedAt?: string;
  fileName?: string;
  needsPermission?: boolean;
  reason?: string;
}

interface UdsDesktopBackupBridge {
  pickBackupFile?: (defaultName: string) => Promise<{ canceled: boolean; filePath?: string; fileName?: string }>;
  writeNativeFilePath?: (filePath: string, content: string) => Promise<{ ok: boolean; reason?: string }>;
}

interface FsaHandleLike {
  name: string;
  queryPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

export function defaultLocalBackupPrefs(): LocalBackupPrefs {
  return {
    autoSnapshotsEnabled: true,
    autoDiskSyncEnabled: true,
    intervalSeconds: 30,
  };
}

export function loadLocalBackupPrefs(): LocalBackupPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_PREFS_KEY);
    if (!raw) return defaultLocalBackupPrefs();
    const parsed = JSON.parse(raw) as Partial<LocalBackupPrefs>;
    const interval =
      parsed.intervalSeconds === 15 || parsed.intervalSeconds === 60
        ? parsed.intervalSeconds
        : 30;
    return {
      autoSnapshotsEnabled: parsed.autoSnapshotsEnabled ?? true,
      autoDiskSyncEnabled: parsed.autoDiskSyncEnabled ?? true,
      intervalSeconds: interval,
      linkedFileName: parsed.linkedFileName,
      linkedNativePath: parsed.linkedNativePath,
      lastDiskSyncAt: parsed.lastDiskSyncAt,
      lastSnapshotAt: parsed.lastSnapshotAt,
    };
  } catch {
    return defaultLocalBackupPrefs();
  }
}

export function saveLocalBackupPrefs(prefs: LocalBackupPrefs): void {
  try {
    localStorage.setItem(LOCAL_BACKUP_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function serializeProjectBackup(project: UDSProject): string {
  return JSON.stringify(
    {
      ...project,
      version: project.version || '1.0.0',
      updatedAt: project.updatedAt || new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseBackupProjectJson(rawText: string): UDSProject {
  const parsed = JSON.parse(rawText) as Partial<UDSProject>;
  if (!parsed || !Array.isArray(parsed.layers) || !Array.isArray(parsed.objects)) {
    throw new Error('Invalid .uds.json backup file structure.');
  }
  return {
    version: parsed.version || '1.0.0',
    id: parsed.id || `proj_${Date.now().toString(36)}`,
    name: parsed.name || 'Restored Backup Project',
    createdAt: parsed.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    driveBackup: parsed.driveBackup,
    layers: parsed.layers,
    objects: parsed.objects,
    canvasSettings: {
      ...createDefaultSettings(),
      ...(parsed.canvasSettings ?? {}),
      guides: Array.isArray(parsed.canvasSettings?.guides)
        ? parsed.canvasSettings.guides
        : [],
    },
  };
}

export function computeProjectSignature(project: UDSProject): string {
  const payload = JSON.stringify({
    id: project.id,
    name: project.name,
    layers: project.layers,
    objects: project.objects,
    canvasSettings: project.canvasSettings,
  });
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${project.id}:${(hash >>> 0).toString(16)}:${project.objects.length}`;
}

export function shouldCreateAutoSnapshot(
  latest: LocalAutoSnapshotMeta | null,
  project: UDSProject,
  minIntervalMs = 20000,
  nowMs = Date.now()
): boolean {
  const nextSig = computeProjectSignature(project);
  if (!latest) return true;
  if (latest.signature === nextSig) return false;
  const elapsed = nowMs - new Date(latest.savedAt).getTime();
  return Number.isNaN(elapsed) || elapsed >= minIntervalMs;
}

export function formatBackupBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function openBackupDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(BACKUP_DB_NAME, BACKUP_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
        db.createObjectStore(SNAPSHOTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(HANDLES_STORE)) {
        db.createObjectStore(HANDLES_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open backup database'));
  });
}

function loadFallbackSnapshots(): LocalAutoSnapshot[] {
  try {
    const raw = localStorage.getItem(FALLBACK_SNAPSHOTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as LocalAutoSnapshot[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveFallbackSnapshots(list: LocalAutoSnapshot[]): void {
  try {
    localStorage.setItem(FALLBACK_SNAPSHOTS_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // ignore quota errors
  }
}

export async function listLocalSnapshots(): Promise<LocalAutoSnapshot[]> {
  try {
    const db = await openBackupDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(SNAPSHOTS_STORE, 'readonly');
      const store = tx.objectStore(SNAPSHOTS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as LocalAutoSnapshot[]) || [];
        items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return loadFallbackSnapshots().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
}

export async function saveLocalSnapshot(
  project: UDSProject,
  trigger: 'auto' | 'manual'
): Promise<LocalAutoSnapshot> {
  const projectJson = serializeProjectBackup(project);
  const byteSize = new TextEncoder().encode(projectJson).length;
  const snapshot: LocalAutoSnapshot = {
    id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    projectId: project.id,
    projectName: project.name || 'Untitled Project',
    savedAt: new Date().toISOString(),
    objectCount: project.objects.length,
    layerCount: project.layers.length,
    byteSize,
    trigger,
    signature: computeProjectSignature(project),
    projectJson,
  };

  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOTS_STORE, 'readwrite');
      const store = tx.objectStore(SNAPSHOTS_STORE);
      store.put(snapshot);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = ((getAllReq.result as LocalAutoSnapshot[]) || []).sort((a, b) =>
          b.savedAt.localeCompare(a.savedAt)
        );
        for (const stale of all.slice(MAX_SNAPSHOTS)) {
          store.delete(stale.id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = loadFallbackSnapshots().filter((s) => s.id !== snapshot.id);
    saveFallbackSnapshots([snapshot, ...existing]);
  }

  return snapshot;
}

export async function deleteLocalSnapshot(id: string): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOTS_STORE, 'readwrite');
      tx.objectStore(SNAPSHOTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const remaining = loadFallbackSnapshots().filter((s) => s.id !== id);
    saveFallbackSnapshots(remaining);
  }
}

async function storeFileHandle(handle: FsaHandleLike | null): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLES_STORE, 'readwrite');
      const store = tx.objectStore(HANDLES_STORE);
      if (handle) {
        store.put({ key: LINKED_HANDLE_KEY, handle });
      } else {
        store.delete(LINKED_HANDLE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if IDB unavailable
  }
}

async function getStoredFileHandle(): Promise<FsaHandleLike | null> {
  try {
    const db = await openBackupDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(HANDLES_STORE, 'readonly');
      const req = tx.objectStore(HANDLES_STORE).get(LINKED_HANDLE_KEY);
      req.onsuccess = () => resolve((req.result?.handle as FsaHandleLike) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function isDiskFileSyncSupported(): boolean {
  const bridge = (window as unknown as { udsDesktop?: UdsDesktopBackupBridge }).udsDesktop;
  if (bridge?.pickBackupFile && bridge?.writeNativeFilePath) return true;
  return typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
}

export async function linkLocalBackupFile(project: UDSProject): Promise<LinkBackupResult> {
  const suggestedName = buildDriveBackupFileName(`${project.name || 'uds-project'}_autosave`);
  const bridge = (window as unknown as { udsDesktop?: UdsDesktopBackupBridge }).udsDesktop;

  if (bridge?.pickBackupFile && bridge?.writeNativeFilePath) {
    const res = await bridge.pickBackupFile(suggestedName);
    if (res.canceled || !res.filePath) {
      throw new Error('File selection cancelled.');
    }
    const writeRes = await bridge.writeNativeFilePath(
      res.filePath,
      serializeProjectBackup(project)
    );
    if (!writeRes.ok) {
      throw new Error(writeRes.reason || 'Failed to write backup file.');
    }
    return {
      mode: 'electron',
      fileName: res.fileName || suggestedName,
      nativePath: res.filePath,
    };
  }

  const picker = (
    window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<FsaHandleLike>;
    }
  ).showSaveFilePicker;

  if (!picker) {
    throw new Error(
      'Direct disk file linking requires Chrome/Edge (top-level window) or the desktop app. Automatic IndexedDB snapshots and manual .uds.json downloads work in all browsers.'
    );
  }

  let handle: FsaHandleLike;
  try {
    handle = await picker({
      suggestedName,
      types: [
        {
          description: 'Universal Drawing Studio Backup (.uds.json)',
          accept: { 'application/json': ['.uds.json', '.json'] },
        },
      ],
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('File selection cancelled.');
    }
    if (err instanceof DOMException && err.name === 'SecurityError') {
      throw new Error(
        'Direct disk picker is blocked inside an embedded preview frame. Use Local Auto-Snapshots below or Download .uds.json Backup instead.'
      );
    }
    throw err;
  }

  await storeFileHandle(handle);
  const writable = await handle.createWritable();
  await writable.write(serializeProjectBackup(project));
  await writable.close();

  return {
    mode: 'fsa',
    fileName: handle.name || suggestedName,
  };
}

export async function unlinkLocalBackupFile(): Promise<void> {
  await storeFileHandle(null);
}

export async function writeProjectToLinkedBackupFile(
  project: UDSProject,
  prefs: LocalBackupPrefs,
  requestPermission = false
): Promise<DiskWriteResult> {
  const bridge = (window as unknown as { udsDesktop?: UdsDesktopBackupBridge }).udsDesktop;
  const content = serializeProjectBackup(project);

  if (prefs.linkedNativePath && bridge?.writeNativeFilePath) {
    const res = await bridge.writeNativeFilePath(prefs.linkedNativePath, content);
    if (!res.ok) {
      return { ok: false, reason: res.reason || 'Failed writing native backup file.' };
    }
    return {
      ok: true,
      syncedAt: new Date().toISOString(),
      fileName: prefs.linkedFileName,
    };
  }

  const handle = await getStoredFileHandle();
  if (!handle) {
    return { ok: false, reason: 'No local disk backup file linked.' };
  }

  try {
    if (handle.queryPermission) {
      let perm = await handle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && requestPermission && handle.requestPermission) {
        perm = await handle.requestPermission({ mode: 'readwrite' });
      }
      if (perm !== 'granted') {
        return {
          ok: false,
          needsPermission: true,
          reason: 'Browser permission needed to resume writing to your linked file.',
        };
      }
    }
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return {
      ok: true,
      syncedAt: new Date().toISOString(),
      fileName: handle.name || prefs.linkedFileName,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Unable to write linked backup file.',
    };
  }
}

export function downloadLocalBackupFile(
  projectOrJson: UDSProject | string,
  fileNameBase: string
): void {
  const json =
    typeof projectOrJson === 'string'
      ? projectOrJson
      : serializeProjectBackup(projectOrJson);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildDriveBackupFileName(`${fileNameBase || 'uds-project'}_backup`);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function restoreFromLocalBackupFile(file: File): Promise<UDSProject> {
  const text = await file.text();
  return parseBackupProjectJson(text);
}
