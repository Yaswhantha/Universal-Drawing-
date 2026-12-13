import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProjectSignature,
  formatBackupBytes,
  parseBackupProjectJson,
  serializeProjectBackup,
  shouldCreateAutoSnapshot,
  type LocalAutoSnapshotMeta,
} from './localFileBackup';
import { PROJECT_TEMPLATES } from './templates';

test('serializeProjectBackup and parseBackupProjectJson round-trip a UDSProject cleanly', () => {
  const sample = PROJECT_TEMPLATES[0].create();
  const json = serializeProjectBackup(sample);
  const restored = parseBackupProjectJson(json);

  assert.equal(restored.id, sample.id);
  assert.equal(restored.name, sample.name);
  assert.equal(restored.objects.length, sample.objects.length);
  assert.equal(restored.layers.length, sample.layers.length);
  assert.equal(restored.canvasSettings.unit, sample.canvasSettings.unit);
});

test('parseBackupProjectJson rejects malformed backup files', () => {
  assert.throws(() => parseBackupProjectJson('{"hello":"world"}'), /Invalid .uds.json backup/);
});

test('shouldCreateAutoSnapshot detects real project changes and throttles identical or too-frequent saves', () => {
  const proj = PROJECT_TEMPLATES[0].create();
  assert.equal(shouldCreateAutoSnapshot(null, proj, 20000, 100000), true);

  const meta: LocalAutoSnapshotMeta = {
    id: 'snap_1',
    projectId: proj.id,
    projectName: proj.name,
    savedAt: new Date(100000).toISOString(),
    objectCount: proj.objects.length,
    layerCount: proj.layers.length,
    byteSize: 1024,
    trigger: 'auto',
    signature: computeProjectSignature(proj),
  };

  // Same signature -> never duplicate
  assert.equal(shouldCreateAutoSnapshot(meta, proj, 20000, 150000), false);

  // Changed object -> respects minIntervalMs
  const modified = { ...proj, name: `${proj.name} v2` };
  assert.equal(shouldCreateAutoSnapshot(meta, modified, 20000, 105000), false);
  assert.equal(shouldCreateAutoSnapshot(meta, modified, 20000, 125000), true);
});

test('formatBackupBytes formats byte, kilobyte, and megabyte sizes cleanly', () => {
  assert.equal(formatBackupBytes(512), '512 B');
  assert.equal(formatBackupBytes(4096), '4.0 KB');
  assert.equal(formatBackupBytes(1572864), '1.50 MB');
});
