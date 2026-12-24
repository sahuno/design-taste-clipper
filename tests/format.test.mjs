import test from 'node:test';
import assert from 'node:assert/strict';
import {
  slugify,
  guessCategory,
  buildNoteMarkdown,
  insertAdmiredRow,
  insertDislikedRow,
  buildObsidianBaseYaml
} from '../extension/lib/format.js';

test('slugify cleans punctuation and length', () => {
  assert.equal(slugify('Stripe Press — The Making of Prince!'), 'stripe-press-the-making-of-prince');
  assert.equal(slugify('   '), 'design');
});

test('guessCategory prioritizes tags then URL shape', () => {
  assert.equal(guessCategory(['typography'], 'https://example.com/'), 'text-layout');
  assert.equal(guessCategory(['figure'], 'https://example.com/'), 'figure');
  assert.equal(guessCategory([], 'https://apple.com/'), 'landing-page');
  assert.equal(guessCategory([], 'https://example.com/doc.pdf'), 'text-layout');
});

test('buildNoteMarkdown produces clean YAML frontmatter and Obsidian embeds', () => {
  const md = buildNoteMarkdown({
    title: 'Apple "Holiday" Page',
    date: '2026-12-24',
    sentiment: 'admired',
    category: 'landing-page',
    url: 'https://www.apple.com/',
    screenshotFile: '2026-12-24-apple.png',
    fonts: ['SF Pro Text'],
    colors: ['#ffffff', '#1d1d1f'],
    tags: ['minimal', '#dark-mode'],
    whatILike: 'Clean whitespace',
    whatToBorrow: 'Crisp product typography'
  });
  assert.match(md, /title: "Apple \\"Holiday\\" Page"/);
  assert.match(md, /screenshot: "\[\[2026-12-24-apple\.png\]\]"/);
  assert.match(md, /!\[\[2026-12-24-apple\.png\]\]/);
  assert.match(md, /  - design\/admired/);
  assert.match(md, /  - dark-mode/);
  assert.match(md, /- \[\[Design Gallery\.base\]\]/);
});

test('insertAdmiredRow creates template, inserts newest first, and deduplicates by URL', () => {
  const r1 = insertAdmiredRow('', {
    date: '2026-12-23',
    title: 'First Page',
    url: 'https://first.example.com/',
    category: 'landing-page',
    screenshotRef: 'assets/first.png',
    whatILike: 'Minimal hero',
    whatToBorrow: 'Hero spacing'
  });
  assert.equal(r1.changed, true);
  assert.match(r1.text, /\| 2026-12-23 \| First Page \|/);

  const r2 = insertAdmiredRow(r1.text, {
    date: '2026-12-24',
    title: 'Second Page',
    url: 'https://second.example.com/',
    category: 'landing-page',
    fonts: ['Inter'],
    colors: ['#0c1320']
  });
  assert.equal(r2.changed, true);
  assert.ok(r2.text.indexOf('Second Page') < r2.text.indexOf('First Page'));
  assert.match(r2.text, /Fonts: Inter/);

  const dup = insertAdmiredRow(r2.text, {
    date: '2026-12-24',
    title: 'Second Page Again',
    url: 'https://second.example.com/',
    category: 'landing-page'
  });
  assert.equal(dup.changed, false);
});

test('insertDislikedRow auto-increments row number and avoids duplicates', () => {
  const r1 = insertDislikedRow('', {
    date: '2026-12-24',
    title: 'Noisy Popup',
    url: 'https://noisy.example.com',
    whyFailed: 'Too many gradients',
    whatToAvoid: 'Glowing borders'
  });
  assert.equal(r1.changed, true);
  assert.match(r1.text, /\| 1 \| Noisy Popup \|/);

  const dup = insertDislikedRow(r1.text, {
    date: '2026-12-24',
    title: 'Noisy Popup',
    url: 'https://noisy.example.com'
  });
  assert.equal(dup.changed, false);
});

test('buildObsidianBaseYaml uses portable folder filter and excludes summary files', () => {
  const yml = buildObsidianBaseYaml();
  assert.match(yml, /file\.folder == this\.file\.folder/);
  assert.match(yml, /admired-designs\.md/);
  assert.match(yml, /image: note\.screenshot/);
});
