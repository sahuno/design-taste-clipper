import {
  DEFAULT_TAGS,
  slugify,
  buildNoteMarkdown,
  buildObsidianBaseYaml,
  insertAdmiredRow,
  insertDislikedRow
} from './format.js';

const DB_NAME = 'design-taste-clipper-fs';
const STORE_NAME = 'handles';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS = {
  subfolder: 'designs',
  vaultName: '',
  syncSummary: true,
  tags: DEFAULT_TAGS
};

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveHandle(key, handle) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getHandle(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteHandle(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(DEFAULT_SETTINGS, (res) => resolve(res));
  });
}

export async function updateSettings(patch) {
  return new Promise((resolve) => {
    chrome.storage.local.set(patch, () => resolve());
  });
}

export async function ensurePermission(handle, requestIfNeeded = true) {
  if (!handle) return 'missing';
  const opts = { mode: 'readwrite' };
  const current = await handle.queryPermission(opts);
  if (current === 'granted') return 'granted';
  if (!requestIfNeeded) return current;
  try {
    return await handle.requestPermission(opts);
  } catch {
    return 'prompt';
  }
}

async function getSubdir(rootHandle, relPath, create = true) {
  const parts = String(relPath || '')
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p && p !== '.' && p !== '..');
  let cur = rootHandle;
  for (const part of parts) {
    cur = await cur.getDirectoryHandle(part, { create });
  }
  return cur;
}

async function fileExists(dirHandle, name) {
  try {
    await dirHandle.getFileHandle(name);
    return true;
  } catch {
    return false;
  }
}

async function readTextIfExists(dirHandle, name) {
  try {
    const fh = await dirHandle.getFileHandle(name);
    const file = await fh.getFile();
    return await file.text();
  } catch {
    return '';
  }
}

async function writeFile(dirHandle, name, data) {
  const fh = await dirHandle.getFileHandle(name, { create: true });
  const writable = await fh.createWritable();
  await writable.write(data);
  await writable.close();
}

function dataUrlToBytes(dataUrl) {
  if (!dataUrl || !dataUrl.includes(',')) return null;
  const base64 = dataUrl.split(',')[1];
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const REAL_LIFE_TEMPLATE = `---
title: "{{title}}"
type: design-reference
date: {{date}}
sentiment: admired
category: colour
url: ""
screenshot: ""
fonts: []
colors: []
what_i_like: ""
what_to_borrow: ""
source: real-life
tags:
  - design
  - design/admired
  - real-life
---

# {{title}}

Drop a photo here (book cover, poster, slide, packaging) and put its filename inside \`screenshot: "[[filename.jpg]]"\` above so it appears as the card cover in \`Design Gallery.base\`.

- **Where seen:** 
- **What I like:** 
- **What to borrow:** 

## Related
- [[Design Gallery.base]]
`;

export async function ensureGalleryFiles(vaultHandle, subfolder) {
  const designsDir = await getSubdir(vaultHandle, subfolder, true);
  if (!(await fileExists(designsDir, 'Design Gallery.base'))) {
    await writeFile(designsDir, 'Design Gallery.base', buildObsidianBaseYaml());
  }
  if (!(await fileExists(designsDir, '_Template - Real-Life Design.md'))) {
    await writeFile(designsDir, '_Template - Real-Life Design.md', REAL_LIFE_TEMPLATE);
  }
  return designsDir;
}

export async function saveDesignToDisk(payload) {
  const vaultHandle = await getHandle('vaultDir');
  if (!vaultHandle) {
    return { ok: false, reason: 'no-folder', error: 'Choose your Obsidian vault folder first.' };
  }

  const vaultPerm = await ensurePermission(vaultHandle, true);
  if (vaultPerm !== 'granted') {
    return { ok: false, reason: 'needs-permission', error: 'Re-approve folder access to save.' };
  }

  const settings = await getSettings();
  const subfolder = (settings.subfolder || '').trim();
  const designsDir = await ensureGalleryFiles(vaultHandle, subfolder);
  const assetsDir = await designsDir.getDirectoryHandle('assets', { create: true });

  const date = payload.date || new Date().toISOString().slice(0, 10);
  const baseSlug = `${date}-${slugify(payload.title)}`;
  let stem = baseSlug;
  let n = 2;
  while (await fileExists(designsDir, `${stem}.md`)) {
    stem = `${baseSlug}-${n}`;
    n += 1;
  }

  const pngBytes = dataUrlToBytes(payload.screenshotDataUrl);
  let screenshotFile = '';
  if (pngBytes) {
    await writeFile(assetsDir, `${stem}.png`, pngBytes);
    screenshotFile = `${stem}.png`;
  }

  const noteMd = buildNoteMarkdown({
    title: payload.title,
    date,
    sentiment: payload.sentiment,
    category: payload.category,
    url: payload.url,
    screenshotFile,
    fonts: payload.fonts || [],
    colors: payload.colors || [],
    tags: payload.tags || [],
    whatILike: payload.whatILike || '',
    whatToBorrow: payload.whatToBorrow || ''
  });
  await writeFile(designsDir, `${stem}.md`, noteMd);

  // Update AI-agent summary table (either in separate agentDir or inside designsDir)
  let summaryUpdated = false;
  let summaryTarget = '';
  if (payload.syncSummary) {
    const agentHandle = await getHandle('agentDir');
    let targetDir = designsDir;
    let screenshotRef = screenshotFile ? `assets/${screenshotFile}` : '';
    summaryTarget = 'summary table';

    if (agentHandle) {
      const agentPerm = await ensurePermission(agentHandle, true);
      if (agentPerm === 'granted') {
        targetDir = agentHandle;
        summaryTarget = agentHandle.name;
        if (pngBytes) {
          const refsDir = await agentHandle.getDirectoryHandle('design-refs', { create: true });
          await writeFile(refsDir, `${stem}.png`, pngBytes);
          screenshotRef = `design-refs/${stem}.png`;
        }
      }
    }

    const fileName = payload.sentiment === 'disliked' ? 'disliked-designs.md' : 'admired-designs.md';
    const existing = await readTextIfExists(targetDir, fileName);
    const updated = payload.sentiment === 'disliked'
      ? insertDislikedRow(existing, {
          date,
          title: payload.title,
          url: payload.url,
          screenshotRef,
          whyFailed: payload.whatILike,
          whatToAvoid: payload.whatToBorrow
        })
      : insertAdmiredRow(existing, {
          date,
          title: payload.title,
          url: payload.url,
          category: payload.category,
          screenshotRef,
          whatILike: payload.whatILike,
          whatToBorrow: payload.whatToBorrow,
          fonts: payload.fonts || [],
          colors: payload.colors || []
        });

    if (updated.changed) {
      await writeFile(targetDir, fileName, updated.text);
      summaryUpdated = true;
    }
  }

  const vaultName = (settings.vaultName || vaultHandle.name || '').trim();
  const relPath = subfolder ? `${subfolder.replace(/\/+$/, '')}/${stem}` : stem;
  const obsidianUri = vaultName
    ? `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(relPath)}`
    : '';

  return {
    ok: true,
    fileName: `${stem}.md`,
    obsidianUri,
    summaryUpdated,
    summaryTarget
  };
}
