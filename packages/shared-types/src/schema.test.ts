import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StoreCatalogSchema, HttpsUrlSchema, Sha256Schema } from './schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('validates data/catalog.example.json with 5 real apps', () => {
  const catalogPath = resolve(__dirname, '../../../data/catalog.example.json');
  const raw = JSON.parse(readFileSync(catalogPath, 'utf-8'));
  const parsed = StoreCatalogSchema.parse(raw);

  assert.equal(parsed.apps.length, 5);
  const winOnly = parsed.apps.filter((a) => a.platforms.windows && !a.platforms.android);
  const multi = parsed.apps.filter((a) => a.platforms.windows && a.platforms.android);

  assert.ok(winOnly.length >= 2, 'Expected at least 2 Windows-only apps (CanonMonitor, CacheCleaner)');
  assert.ok(multi.length >= 3, 'Expected at least 3 multiplatform apps');
});

test('rejects insecure HTTP URLs', () => {
  const res = HttpsUrlSchema.safeParse('http://example.com/app.exe');
  assert.equal(res.success, false);
});

test('rejects invalid SHA-256 hashes', () => {
  const res = Sha256Schema.safeParse('abc123');
  assert.equal(res.success, false);
});
