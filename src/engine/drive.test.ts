import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDriveBackupFileName,
  extractDriveFileId,
  hasDriveScope,
  isInsufficientScopeResponse,
} from './driveUtils';

test('extractDriveFileId extracts ID from share links, query links, and raw IDs', () => {
  assert.equal(
    extractDriveFileId('https://drive.google.com/file/d/1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345/view?usp=sharing'),
    '1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'
  );
  assert.equal(
    extractDriveFileId('https://drive.google.com/open?id=1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'),
    '1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'
  );
  assert.equal(
    extractDriveFileId('1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'),
    '1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'
  );
  assert.equal(extractDriveFileId(''), null);
  assert.equal(extractDriveFileId('https://example.com/not-a-drive-link'), null);
});

test('buildDriveBackupFileName sanitizes project titles into .uds.json filenames', () => {
  assert.equal(buildDriveBackupFileName('My Cloud Architecture'), 'My Cloud Architecture.uds.json');
  assert.equal(buildDriveBackupFileName('///'), 'uds-project.uds.json');
});

test('hasDriveScope verifies drive.file scope presence and rejects profile-only tokens', () => {
  assert.equal(
    hasDriveScope('openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/drive.file'),
    true
  );
  assert.equal(
    hasDriveScope('openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile'),
    false
  );
  assert.equal(hasDriveScope(''), false);
});

test('isInsufficientScopeResponse detects Google Drive 403 insufficient scope responses', () => {
  assert.equal(
    isInsufficientScopeResponse(
      403,
      '{"error":{"code":403,"message":"Request had insufficient authentication scopes."}}'
    ),
    true
  );
  assert.equal(isInsufficientScopeResponse(404, '{"error":{"code":404,"message":"File not found"}}'), false);
});
