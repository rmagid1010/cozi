import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VERSION } from '../public/version.js';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
const news = fs.readFileSync(new URL('../news.md', import.meta.url), 'utf8');

test('version is semver and matches package.json', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.version, VERSION);
});

test('news.md has an entry for the current version', () => {
  assert.ok(news.includes(`## ${VERSION}`), `news.md needs a "## ${VERSION}" heading`);
});
