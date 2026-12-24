import {
  saveHandle,
  getHandle,
  deleteHandle,
  getSettings,
  updateSettings,
  ensurePermission,
  ensureGalleryFiles,
  saveDesignToDisk
} from './lib/storage.js';
import { DEFAULT_TAGS } from './lib/format.js';

const $ = (id) => document.getElementById(id);

function initTheme() {
  chrome.storage.local.get(['theme'], (res) => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(res.theme || (prefersDark ? 'dark' : 'light'));
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  $('theme-toggle').title = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
}

async function refreshStatus() {
  const vault = await getHandle('vaultDir');
  const agent = await getHandle('agentDir');
  const settings = await getSettings();

  if (vault) {
    const perm = await ensurePermission(vault, false);
    const pill = $('vault-status');
    pill.textContent = perm === 'granted' ? `Connected: ${vault.name}` : `Selected: ${vault.name} (click to re-allow)`;
    pill.className = 'status-pill' + (perm === 'granted' ? ' ok' : '');
  } else {
    $('vault-status').textContent = 'Not chosen yet';
    $('vault-status').className = 'status-pill';
  }

  if (agent) {
    const perm = await ensurePermission(agent, false);
    const pill = $('agent-status');
    pill.textContent = perm === 'granted' ? `Connected: ${agent.name}` : `Selected: ${agent.name} (click to re-allow)`;
    pill.className = 'status-pill' + (perm === 'granted' ? ' ok' : '');
    $('clear-agent-btn').hidden = false;
  } else {
    $('agent-status').textContent = 'Using Obsidian designs folder';
    $('agent-status').className = 'status-pill';
    $('clear-agent-btn').hidden = true;
  }

  $('subfolder-input').value = settings.subfolder ?? 'designs';
  $('vault-name-input').value = settings.vaultName || (vault ? vault.name : '');
  $('sync-summary-default').checked = Boolean(settings.syncSummary);
  $('tags-input').value = (settings.tags || DEFAULT_TAGS).join(', ');
}

async function checkPendingSave() {
  const params = new URLSearchParams(location.search);
  if (!params.get('reauth')) return;
  const res = await chrome.storage.session.get(['pendingClip']);
  if (!res.pendingClip) return;
  $('pending-desc').textContent = `Pending clip: "${res.pendingClip.title}". Click once to allow folder access and finish saving.`;
  $('pending-banner').hidden = false;
}

$('finish-pending-btn').addEventListener('click', async () => {
  const res = await chrome.storage.session.get(['pendingClip']);
  if (!res.pendingClip) return;
  const out = await saveDesignToDisk(res.pendingClip);
  if (out.ok) {
    await chrome.storage.session.remove(['pendingClip']);
    $('pending-banner').hidden = true;
    $('gallery-msg').textContent = `Saved ${out.fileName}! You can close this tab.`;
    await refreshStatus();
  } else {
    $('pending-desc').textContent = out.error || 'Could not access folder — try picking your Obsidian folder below.';
  }
});

$('pick-vault-btn').addEventListener('click', async () => {
  try {
    const handle = await window.showDirectoryPicker({ id: 'obsidian-vault', mode: 'readwrite' });
    await saveHandle('vaultDir', handle);
    const settings = await getSettings();
    if (!settings.vaultName) {
      await updateSettings({ vaultName: handle.name });
    }
    await refreshStatus();
  } catch {
    // User cancelled picker
  }
});

$('pick-agent-btn').addEventListener('click', async () => {
  try {
    const handle = await window.showDirectoryPicker({ id: 'agent-taste-dir', mode: 'readwrite' });
    await saveHandle('agentDir', handle);
    await refreshStatus();
  } catch {
    // User cancelled picker
  }
});

$('clear-agent-btn').addEventListener('click', async () => {
  await deleteHandle('agentDir');
  await refreshStatus();
});

$('init-gallery-btn').addEventListener('click', async () => {
  const vault = await getHandle('vaultDir');
  if (!vault) {
    $('gallery-msg').textContent = 'Pick your Obsidian folder first.';
    return;
  }
  const perm = await ensurePermission(vault, true);
  if (perm !== 'granted') {
    $('gallery-msg').textContent = 'Folder permission was not granted.';
    return;
  }
  const sub = $('subfolder-input').value.trim();
  await updateSettings({ subfolder: sub });
  await ensureGalleryFiles(vault, sub);
  $('gallery-msg').textContent = `Created Design Gallery.base in ${vault.name}${sub ? '/' + sub : ''}!`;
  await refreshStatus();
});

$('save-settings-btn').addEventListener('click', async () => {
  const tags = $('tags-input').value
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-').replace(/[^a-z0-9/_-]/g, ''))
    .filter(Boolean);
  await updateSettings({
    subfolder: $('subfolder-input').value.trim(),
    vaultName: $('vault-name-input').value.trim(),
    syncSummary: $('sync-summary-default').checked,
    tags: tags.length ? tags : DEFAULT_TAGS
  });
  $('settings-msg').textContent = 'Saved.';
  setTimeout(() => { $('settings-msg').textContent = ''; }, 2000);
});

$('theme-toggle').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  chrome.storage.local.set({ theme: next });
});

initTheme();
refreshStatus();
checkPendingSave();
