import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DriveBackupMetadata, UDSProject } from '../types/studio';
import {
  buildDriveBackupFileName,
  extractDriveFileId,
  hasDriveScope,
  isInsufficientScopeResponse,
} from './driveUtils';

export { extractDriveFileId };

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

export interface DriveFileSummary {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime: string;
  size?: string;
}

export class DriveAuthError extends Error {
  readonly requiresReauth: boolean;

  constructor(message: string, requiresReauth = true) {
    super(message);
    this.name = 'DriveAuthError';
    this.requiresReauth = requiresReauth;
  }
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

function createDriveAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  // Force consent prompt so Google always surfaces the Drive scope checkbox
  // rather than silently reusing a basic openid/email/profile token.
  provider.setCustomParameters({
    prompt: 'select_account consent',
    include_granted_scopes: 'true',
  });
  return provider;
}

// Keep OAuth access token strictly in memory (never in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function getInMemoryDriveToken(): string | null {
  return cachedAccessToken;
}

export function initDriveAuth(
  onAuthChange: (state: { user: User | null; hasToken: boolean }) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      onAuthChange({ user: null, hasToken: false });
      return;
    }
    if (cachedAccessToken) {
      onAuthChange({ user, hasToken: true });
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthChange({ user, hasToken: false });
    }
  });
}

async function verifyTokenHasDriveScope(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
        accessToken
      )}`
    );
    if (!res.ok) {
      return true;
    }
    const info = (await res.json()) as { scope?: string };
    if (typeof info.scope === 'string') {
      return hasDriveScope(info.scope);
    }
    return true;
  } catch {
    return true;
  }
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const provider = createDriveAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new DriveAuthError('Google Drive access token was not returned. Please try again.');
    }

    const grantedDriveScope = await verifyTokenHasDriveScope(credential.accessToken);
    if (!grantedDriveScope) {
      cachedAccessToken = null;
      throw new DriveAuthError(
        'Google Drive permission was not checked on the sign-in screen. Click "Sign in with Google" again and allow Google Drive file access.',
        true
      );
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!cachedAccessToken) {
    throw new DriveAuthError('Please sign in with Google to connect Google Drive.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${cachedAccessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError('Google Drive session expired. Please sign in again.');
  }
  if (res.status === 403) {
    const preview = await res.clone().text();
    if (isInsufficientScopeResponse(res.status, preview)) {
      cachedAccessToken = null;
      throw new DriveAuthError(
        'Google Drive permission was missing from this sign-in session. Click "Sign in with Google" and check the Google Drive permission box.',
        true
      );
    }
  }
  return res;
}

export async function backupProjectToDrive(
  project: UDSProject,
  options: { updateFileId?: string; makeShareableLink?: boolean } = {}
): Promise<DriveBackupMetadata> {
  const fileName = buildDriveBackupFileName(project.name);
  const payload = JSON.stringify(project, null, 2);

  const boundary = `uds_boundary_${Date.now()}`;
  const metadata = options.updateFileId
    ? { name: fileName, mimeType: 'application/json' }
    : {
        name: fileName,
        mimeType: 'application/json',
        description: 'Universal Drawing Studio backup project file',
      };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${payload}\r\n` +
    `--${boundary}--`;

  const uploadUrl = options.updateFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        options.updateFileId
      )}?uploadType=multipart&fields=id,name,webViewLink,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,modifiedTime';

  const res = await driveFetch(uploadUrl, {
    method: options.updateFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Drive upload failed (${res.status}): ${text.slice(0, 180)}`);
  }

  const file = (await res.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
    modifiedTime?: string;
  };

  let sharedPublicly = false;
  if (options.makeShareableLink) {
    const permRes = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/permissions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    );
    sharedPublicly = permRes.ok;
  }

  const webViewLink =
    file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;

  return {
    fileId: file.id,
    webViewLink,
    fileName: file.name || fileName,
    lastBackedUpAt: file.modifiedTime || new Date().toISOString(),
    sharedPublicly,
  };
}

export async function listDriveBackups(): Promise<DriveFileSummary[]> {
  const q = encodeURIComponent("trashed = false and name contains '.uds.json'");
  const fields = encodeURIComponent('files(id,name,webViewLink,modifiedTime,size)');
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=${fields}`
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to list Drive backups (${res.status}): ${text.slice(0, 160)}`);
  }
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function loadProjectFromDriveLink(
  linkOrId: string
): Promise<{ project: UDSProject; meta: DriveBackupMetadata }> {
  const fileId = extractDriveFileId(linkOrId);
  if (!fileId) {
    throw new Error('Enter a valid Google Drive file link or file ID.');
  }

  const metaRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,webViewLink,modifiedTime`
  );
  if (!metaRes.ok) {
    throw new Error(`Could not access Drive file (${metaRes.status}). Check link or permissions.`);
  }
  const metaJson = (await metaRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
    modifiedTime?: string;
  };

  const mediaRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
  );
  if (!mediaRes.ok) {
    throw new Error(`Failed to download Drive backup content (${mediaRes.status}).`);
  }

  const parsed = (await mediaRes.json()) as UDSProject;
  if (!parsed || !Array.isArray(parsed.layers) || !Array.isArray(parsed.objects)) {
    throw new Error('Selected Google Drive file is not a valid UDS project backup (.uds.json).');
  }

  const meta: DriveBackupMetadata = {
    fileId: metaJson.id,
    webViewLink: metaJson.webViewLink || `https://drive.google.com/file/d/${metaJson.id}/view`,
    fileName: metaJson.name,
    lastBackedUpAt: metaJson.modifiedTime || new Date().toISOString(),
  };

  return {
    project: {
      ...parsed,
      driveBackup: meta,
    },
    meta,
  };
}

export async function deleteDriveBackup(fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to delete Drive backup (${res.status}): ${text.slice(0, 140)}`);
  }
}
