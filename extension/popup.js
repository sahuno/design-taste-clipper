import {
  DEFAULT_TAGS,
  CATEGORIES,
  guessCategory,
  buildNoteMarkdown,
  slugify
} from './lib/format.js';
import {
  getHandle,
  getSettings,
  saveDesignToDisk
} from './lib/storage.js';

const state = {
  tabId: null,
  title: '',
  url: '',
  screenshotDataUrl: '',
  fonts: [],
  colors: [],
  pageTheme: 'light',
  sentiment: 'admired',
  category: 'landing-page',
  categoryTouched: false,
  allTags: [...DEFAULT_TAGS],
  selectedTags: [],
  vaultLabel: '',
  saving: false
};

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

function renderTags() {
  const wrap = $('tag-chips');
  wrap.innerHTML = '';
  for (const tag of state.allTags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (state.selectedTags.includes(tag) ? ' on' : '');
    btn.textContent = tag;
    btn.addEventListener('click', () => {
      const i = state.selectedTags.indexOf(tag);
      if (i === -1) state.selectedTags.push(tag);
      else state.selectedTags.splice(i, 1);
      if (!state.categoryTouched) state.category = guessCategory(state.selectedTags, state.url);
      renderTags();
      renderCategories();
    });
    wrap.appendChild(btn);
  }
}

function renderCategories() {
  const wrap = $('category-chips');
  wrap.innerHTML = '';
  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (state.category === cat.id ? ' on' : '');
    btn.textContent = cat.label;
    btn.addEventListener('click', () => {
      state.category = cat.id;
      state.categoryTouched = true;
      renderCategories();
    });
    wrap.appendChild(btn);
  }
}

function updateSentimentUI() {
  const adm = $('btn-admired');
  const dis = $('btn-disliked');
  const isAdmired = state.sentiment === 'admired';
  adm.className = isAdmired ? 'active-admired' : '';
  dis.className = isAdmired ? '' : 'active-disliked';
  adm.setAttribute('aria-pressed', String(isAdmired));
  dis.setAttribute('aria-pressed', String(!isAdmired));

  $('like-label').textContent = isAdmired ? 'What I like' : 'Why it failed';
  $('like-input').placeholder = isAdmired
    ? 'e.g. calm serif rhythm, clean dark contrast'
    : 'e.g. overused default theme, cramped spacing';
  $('borrow-label').textContent = isAdmired ? 'What to borrow' : 'What to avoid';
  $('borrow-input').placeholder = isAdmired
    ? 'e.g. Newsreader headings + IBM Plex Mono labels'
    : 'e.g. avoid heavy neon card borders';
  updateDestLabel();
}

function updateDestLabel() {
  if (!state.vaultLabel) {
    $('dest-label').textContent = 'Pick Obsidian folder in Settings';
    return;
  }
  const sync = $('sync-summary').checked;
  const file = state.sentiment === 'admired' ? 'admired-designs.md' : 'disliked-designs.md';
  $('dest-label').textContent = sync ? `${state.vaultLabel} + ${file}` : state.vaultLabel;
}

function renderTokens() {
  const wrap = $('auto-tokens');
  wrap.innerHTML = '';
  for (const font of state.fonts.slice(0, 3)) {
    const el = document.createElement('span');
    el.className = 'font-pill';
    el.textContent = font;
    el.title = `Detected font: ${font}`;
    wrap.appendChild(el);
  }
  for (const hex of state.colors.slice(0, 5)) {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'swatch';
    sw.style.background = hex;
    sw.title = `Copy ${hex}`;
    sw.setAttribute('aria-label', `Copy colour ${hex}`);
    sw.addEventListener('click', () => {
      navigator.clipboard?.writeText(hex).catch(() => {});
      $('swatch-hint').textContent = `Copied ${hex}`;
      setTimeout(() => { $('swatch-hint').textContent = 'Click a swatch to copy hex'; }, 1400);
    });
    wrap.appendChild(sw);
  }
}

function extractPageDesignTokens() {
  function rgbToHex(rgb) {
    if (!rgb || rgb === 'transparent') return null;
    const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) < 0.25) return null;
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
  }
  function luminance(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function primaryFont(fontFamily) {
    if (!fontFamily) return null;
    const first = fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (!first || /^(-apple-system|BlinkMacSystemFont|system-ui|sans-serif|serif|monospace)$/i.test(first)) {
      return null;
    }
    return first;
  }

  const fontSet = new Set();
  const colorCounts = new Map();
  const bumpColor = (hex, weight = 1) => {
    if (!hex) return;
    colorCounts.set(hex, (colorCounts.get(hex) || 0) + weight);
  };

  const bodyStyle = getComputedStyle(document.body);
  const htmlStyle = getComputedStyle(document.documentElement);
  const pageBg = rgbToHex(bodyStyle.backgroundColor) || rgbToHex(htmlStyle.backgroundColor) || '#ffffff';
  bumpColor(pageBg, 10);
  bumpColor(rgbToHex(bodyStyle.color), 6);

  for (const h of Array.from(document.querySelectorAll('h1, h2, h3')).slice(0, 8)) {
    const cs = getComputedStyle(h);
    const f = primaryFont(cs.fontFamily);
    if (f) fontSet.add(f);
    bumpColor(rgbToHex(cs.color), 3);
  }
  const bf = primaryFont(bodyStyle.fontFamily);
  if (bf) fontSet.add(bf);

  const codeEl = document.querySelector('code, pre');
  if (codeEl) {
    const cf = primaryFont(getComputedStyle(codeEl).fontFamily);
    if (cf) fontSet.add(cf);
  }

  for (const el of Array.from(document.querySelectorAll('header, nav, main, article, section, a, button')).slice(0, 60)) {
    const cs = getComputedStyle(el);
    bumpColor(rgbToHex(cs.backgroundColor), 2);
    if (el.tagName === 'A' || el.tagName === 'BUTTON') bumpColor(rgbToHex(cs.color), 2);
  }

  const colors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 6);

  return {
    fonts: Array.from(fontSet).slice(0, 4),
    colors,
    pageTheme: luminance(pageBg) < 0.35 ? 'dark' : 'light'
  };
}

function showBanner(kind, html) {
  const el = $('status-banner');
  el.className = 'status-banner ' + kind;
  el.innerHTML = html;
  el.hidden = false;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function downloadFallback(payload) {
  const date = new Date().toISOString().slice(0, 10);
  const stem = `${date}-${slugify(payload.title)}`;
  const md = buildNoteMarkdown({
    title: payload.title,
    date,
    sentiment: payload.sentiment,
    category: payload.category,
    url: payload.url,
    screenshotFile: payload.screenshotDataUrl ? `${stem}.png` : '',
    fonts: payload.fonts,
    colors: payload.colors,
    tags: payload.tags,
    whatILike: payload.whatILike,
    whatToBorrow: payload.whatToBorrow
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = `${stem}.md`;
  a.click();
  if (payload.screenshotDataUrl) {
    const imgA = document.createElement('a');
    imgA.href = payload.screenshotDataUrl;
    imgA.download = `${stem}.png`;
    imgA.click();
  }
}

async function saveDesign() {
  if (state.saving) return;
  state.saving = true;
  const saveBtn = $('save-btn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  const payload = {
    title: $('title-input').value.trim() || state.title,
    url: state.url,
    sentiment: state.sentiment,
    category: state.category,
    tags: state.selectedTags,
    fonts: state.fonts,
    colors: state.colors,
    whatILike: $('like-input').value.trim(),
    whatToBorrow: $('borrow-input').value.trim(),
    syncSummary: $('sync-summary').checked,
    screenshotDataUrl: state.screenshotDataUrl
  };

  try {
    const res = await saveDesignToDisk(payload);
    state.saving = false;
    saveBtn.disabled = false;

    if (!res.ok) {
      saveBtn.innerHTML = 'Save <kbd>&#8984;&#8629;</kbd>';
      if (res.reason === 'no-folder' || res.reason === 'needs-permission') {
        await chrome.storage.session.set({ pendingClip: payload });
        const label = res.reason === 'no-folder' ? 'Choose Obsidian folder' : 'Re-approve folder & finish save';
        showBanner(
          'err',
          `<strong>${escapeHtml(res.error)}</strong>` +
            `<div class="banner-actions">` +
              `<button type="button" class="banner-btn" id="open-setup-btn">${label}</button>` +
              `<button type="button" class="banner-btn" id="dl-fallback-btn">Download files instead</button>` +
            `</div>`
        );
        $('open-setup-btn')?.addEventListener('click', () => {
          chrome.tabs.create({ url: chrome.runtime.getURL('options.html?reauth=1') });
        });
        $('dl-fallback-btn')?.addEventListener('click', () => downloadFallback(payload));
        return;
      }
      showBanner('err', `<strong>Save failed:</strong> ${escapeHtml(res.error || 'Unknown error')}`);
      return;
    }

    saveBtn.classList.add('done');
    saveBtn.textContent = 'Saved ✓';
    chrome.runtime.sendMessage({ type: 'flash-badge', tabId: state.tabId }).catch(() => {});

    const openLink = res.obsidianUri
      ? `<a class="banner-btn" href="${escapeHtml(res.obsidianUri)}">Open in Obsidian</a>`
      : '';
    const extra = res.summaryUpdated ? ' + updated summary table' : '';
    showBanner('ok', `<strong>Saved ${escapeHtml(res.fileName)}</strong>${extra}.<div class="banner-actions">${openLink}</div>`);
  } catch (err) {
    state.saving = false;
    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Retry Save <kbd>&#8984;&#8629;</kbd>';
    showBanner('err', `<strong>Could not write file:</strong> ${escapeHtml(err?.message || String(err))}`);
  }
}

async function init() {
  initTheme();
  const settings = await getSettings();
  state.allTags = [...(settings.tags || DEFAULT_TAGS)];
  $('sync-summary').checked = Boolean(settings.syncSummary);

  const vault = await getHandle('vaultDir');
  state.vaultLabel = vault ? vault.name : '';
  updateSentimentUI();

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  state.tabId = tab.id;
  state.title = (tab.title || 'Untitled Design').trim();
  state.url = tab.url || '';

  $('page-title').textContent = state.title;
  $('title-input').value = state.title;
  try {
    const u = new URL(state.url);
    $('page-host').textContent = u.host + (u.pathname.length > 1 ? u.pathname : '');
  } catch {
    $('page-host').textContent = state.url;
  }

  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    state.screenshotDataUrl = dataUrl;
    const img = $('shot-img');
    img.src = dataUrl;
    img.classList.add('ready');
    $('shot-placeholder').style.display = 'none';
  } catch {
    $('shot-placeholder').textContent = 'No preview';
  }

  if (state.url && /^https?:|^file:/i.test(state.url)) {
    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractPageDesignTokens
      });
      if (result) {
        state.fonts = result.fonts || [];
        state.colors = result.colors || [];
        state.pageTheme = result.pageTheme || 'light';
        if (state.pageTheme === 'dark' && !state.selectedTags.includes('dark-mode')) {
          state.selectedTags.push('dark-mode');
        }
      }
    } catch {
      // Restricted pages skip live font/colour inspection
    }
  }

  state.category = guessCategory(state.selectedTags, state.url);
  renderTokens();
  renderTags();
  renderCategories();
}

function addCustomTag() {
  const raw = $('custom-tag-input').value.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-').replace(/[^a-z0-9/_-]/g, '');
  if (!raw) return;
  if (!state.allTags.includes(raw)) state.allTags.push(raw);
  if (!state.selectedTags.includes(raw)) state.selectedTags.push(raw);
  $('custom-tag-input').value = '';
  renderTags();
}

$('btn-admired').addEventListener('click', () => { state.sentiment = 'admired'; updateSentimentUI(); });
$('btn-disliked').addEventListener('click', () => { state.sentiment = 'disliked'; updateSentimentUI(); });
$('sync-summary').addEventListener('change', updateDestLabel);
$('settings-btn').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('theme-toggle').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  chrome.storage.local.set({ theme: next });
});
$('expand-btn').addEventListener('click', () => {
  const panel = $('optional-panel');
  const opening = panel.hidden;
  panel.hidden = !opening;
  $('expand-btn').setAttribute('aria-expanded', String(opening));
  if (opening) $('like-input').focus();
});
$('add-tag-btn').addEventListener('click', addCustomTag);
$('custom-tag-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    addCustomTag();
  }
});
$('save-btn').addEventListener('click', saveDesign);
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    saveDesign();
  }
});

init();
