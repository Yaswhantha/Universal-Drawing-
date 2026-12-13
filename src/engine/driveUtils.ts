export function extractDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const pathMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathMatch?.[1]) return pathMatch[1];

  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (queryMatch?.[1]) return queryMatch[1];

  if (/^[a-zA-Z0-9_-]{15,80}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function buildDriveBackupFileName(projectName: string): string {
  const safeBase = projectName.replace(/[^\w\- ]+/g, '').trim() || 'uds-project';
  return `${safeBase}.uds.json`;
}

const ACCEPTED_DRIVE_SCOPES = new Set([
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.readonly',
]);

export function hasDriveScope(scopeString: string | undefined | null): boolean {
  if (!scopeString || typeof scopeString !== 'string') return false;
  const scopes = scopeString
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return scopes.some((s) => ACCEPTED_DRIVE_SCOPES.has(s));
}

export function isInsufficientScopeResponse(status: number, responseBody: string): boolean {
  if (status !== 403) return false;
  const lower = responseBody.toLowerCase();
  return (
    lower.includes('insufficient authentication scopes') ||
    lower.includes('insufficientpermissions') ||
    lower.includes('insufficient permission') ||
    lower.includes('access_token_scope_insufficient')
  );
}
