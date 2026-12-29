import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releaseNotes } from './release.ts';

const CHANGELOG = '# Changelog\n\n## Unreleased\n\n## 1.2.0 (2026-03-02)\n\n### Added\n\n- A thing.\n\n## 1.1.0 (2026-01-01)\n\n- An older thing.\n';
const given = { tag: 'v1.2.0', version: '1.2.0', changelog: CHANGELOG, onMain: true };

test('the notes of a release are the part of the changelog for its version', () => {
  assert.equal(releaseNotes(given), '### Added\n\n- A thing.\n');
  assert.equal(releaseNotes({ ...given, tag: 'v1.1.0', version: '1.1.0' }), '- An older thing.\n');
  assert.equal(releaseNotes({ ...given, changelog: CHANGELOG.replaceAll('\n', '\r\n') }), '### Added\n\n- A thing.\n');
});

test('a release stops at a tag of another version, a commit that is not on main and a version without its part', () => {
  assert.throws(() => releaseNotes({ ...given, tag: 'v1.3.0' }), /the tag v1\.3\.0 is not v1\.2\.0, the version in package\.json/);
  assert.throws(() => releaseNotes({ ...given, tag: '1.2.0' }), /is not v1\.2\.0/);
  assert.throws(() => releaseNotes({ ...given, onMain: false }), /not on origin\/main/);
  for (const changelog of [CHANGELOG.replace('## 1.2.0', '## 1.2.00'), '## 1.2.0 (2026-03-02)\n\n## 1.1.0 (2026-01-01)\n\n- x\n', '## Unreleased\n\n- x\n']) {
    assert.throws(() => releaseNotes({ ...given, changelog }), /CHANGELOG\.md has no part for 1\.2\.0/);
  }
});
