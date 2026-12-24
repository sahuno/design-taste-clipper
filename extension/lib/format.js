// Pure formatting & Markdown helpers (shared between popup, options, and Node tests)

export const DEFAULT_TAGS = [
  'typography',
  'layout',
  'landing-page',
  'colour',
  'dark-mode',
  'figure',
  'minimal',
  'ui'
];

export const CATEGORIES = [
  { id: 'text-layout', label: 'Text layouts', section: '## Text layouts' },
  { id: 'landing-page', label: 'Landing pages', section: '## Landing pages' },
  { id: 'colour', label: 'Colour & texture', section: '## Colour, texture and other' },
  { id: 'figure', label: 'Figures & slides', section: '## Colour, texture and other' }
];

export function slugify(text, maxLen = 48) {
  const s = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return s || 'design';
}

export function yamlQuote(value) {
  const clean = String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ')
    .trim();
  return `"${clean}"`;
}

export function mdCell(value) {
  return String(value || '')
    .replace(/\|/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

export function guessCategory(tags = [], url = '') {
  const set = new Set(tags);
  if (set.has('typography') || set.has('layout')) return 'text-layout';
  if (set.has('figure')) return 'figure';
  if (set.has('colour')) return 'colour';
  if (set.has('landing-page')) return 'landing-page';
  try {
    const u = new URL(url);
    if (u.pathname === '/' || u.pathname === '') return 'landing-page';
    if (u.pathname.endsWith('.pdf')) return 'text-layout';
    return 'text-layout';
  } catch {
    return 'colour';
  }
}

export function buildNoteMarkdown({
  title,
  date,
  sentiment = 'admired',
  category = 'colour',
  url = '',
  screenshotFile = '',
  fonts = [],
  colors = [],
  tags = [],
  whatILike = '',
  whatToBorrow = ''
}) {
  const normSentiment = sentiment === 'disliked' ? 'disliked' : 'admired';
  const normTags = ['design', `design/${normSentiment}`];
  for (const raw of tags) {
    const clean = String(raw || '').toLowerCase().replace(/^#/, '').replace(/[^a-z0-9/_-]/g, '');
    if (clean && !normTags.includes(clean)) normTags.push(clean);
  }

  const lines = [
    '---',
    `title: ${yamlQuote(title)}`,
    'type: design-reference',
    `date: ${date}`,
    `sentiment: ${normSentiment}`,
    `category: ${category}`,
    `url: ${yamlQuote(url)}`,
    screenshotFile
      ? `screenshot: "[[${screenshotFile}]]"`
      : `screenshot: "${colors[0] || '#2c5282'}"`,
    fonts.length ? 'fonts:\n' + fonts.map((f) => `  - ${yamlQuote(f)}`).join('\n') : 'fonts: []',
    colors.length ? 'colors:\n' + colors.map((c) => `  - ${yamlQuote(c)}`).join('\n') : 'colors: []',
    `what_i_like: ${yamlQuote(whatILike)}`,
    `what_to_borrow: ${yamlQuote(whatToBorrow)}`,
    'source: design-taste-clipper',
    'tags:',
    ...normTags.map((t) => `  - ${t}`),
    '---',
    '',
    `# ${title}`,
    ''
  ];

  if (screenshotFile) {
    lines.push(`![[${screenshotFile}]]`, '');
  }
  if (url) {
    lines.push(
      /^https?:\/\//i.test(url) ? `- **Link:** [${url}](${url})` : `- **Source:** \`${url}\``
    );
  }
  if (fonts.length) lines.push(`- **Fonts:** ${fonts.join(', ')}`);
  if (colors.length) lines.push(`- **Colours:** ${colors.map((c) => `\`${c}\``).join(' · ')}`);

  const likeHdr = normSentiment === 'admired' ? 'What I like' : 'Why it failed';
  const borrowHdr = normSentiment === 'admired' ? 'What to borrow' : 'What to avoid';
  if (whatILike) lines.push(`- **${likeHdr}:** ${whatILike}`);
  if (whatToBorrow) lines.push(`- **${borrowHdr}:** ${whatToBorrow}`);

  lines.push('', '## Related', '- [[Design Gallery.base]]', '');
  return lines.join('\n');
}

export function buildAdmiredTemplate() {
  return `# Designs I admire

Visual taste log for me and my AI coding agents. Read before choosing colours, typography, or layout.

## Text layouts

| Date seen | The design | Link or screenshot | What I like | What to borrow |
| --- | --- | --- | --- | --- |

## Landing pages

| Date seen | The design | Link or screenshot | What I like | What to borrow |
| --- | --- | --- | --- | --- |

## Colour, texture and other

| Date seen | The design | Link or screenshot | What I like | What to borrow |
| --- | --- | --- | --- | --- |
`;
}

export function buildDislikedTemplate() {
  return `# Designs I dislike

Visual looks and defaults to avoid when designing pages, slides, or apps.

## Add new ones here

| # | The design | Where | Why it failed | What to avoid | Source |
| --- | --- | --- | --- | --- | --- |
`;
}

export function insertAdmiredRow(existingText, {
  date,
  title,
  url = '',
  category = 'colour',
  screenshotRef = '',
  whatILike = '',
  whatToBorrow = '',
  fonts = [],
  colors = []
}) {
  const baseText = existingText && existingText.trim() ? existingText : buildAdmiredTemplate();
  if (url && /^https?:\/\//i.test(url) && baseText.includes(url)) {
    return { text: baseText, changed: false };
  }
  if (screenshotRef && baseText.includes(screenshotRef)) {
    return { text: baseText, changed: false };
  }

  const catObj = CATEGORIES.find((c) => c.id === category) || CATEGORIES[2];
  const section = catObj.section;

  const linkParts = [];
  if (url) linkParts.push(url);
  if (screenshotRef) linkParts.push(`screenshot \`${screenshotRef}\``);

  let borrow = String(whatToBorrow || '').trim();
  if (!borrow) {
    const bits = [];
    if (fonts.length) bits.push('Fonts: ' + fonts.slice(0, 3).join(', '));
    if (colors.length) bits.push('Colours: ' + colors.slice(0, 4).join(' '));
    borrow = bits.join(' · ');
  }

  const newRow = `| ${mdCell(date)} | ${mdCell(title)} | ${mdCell(linkParts.join(' · '))} | ${mdCell(whatILike)} | ${mdCell(borrow)} |`;

  const lines = baseText.split('\n');
  let secIdx = lines.findIndex((l) => l.trim() === section);
  if (secIdx === -1) {
    lines.push('', section, '', '| Date seen | The design | Link or screenshot | What I like | What to borrow |', '| --- | --- | --- | --- | --- |', newRow);
    return { text: lines.join('\n').trimEnd() + '\n', changed: true };
  }

  let sepIdx = -1;
  for (let i = secIdx + 1; i < lines.length; i++) {
    if (lines[i].startsWith('## ')) break;
    if (/^\|\s*:?-{2,}/.test(lines[i])) {
      sepIdx = i;
      break;
    }
  }
  if (sepIdx === -1) {
    lines.splice(secIdx + 1, 0, '', '| Date seen | The design | Link or screenshot | What I like | What to borrow |', '| --- | --- | --- | --- | --- |', newRow);
  } else {
    lines.splice(sepIdx + 1, 0, newRow);
  }
  return { text: lines.join('\n').trimEnd() + '\n', changed: true };
}

export function insertDislikedRow(existingText, {
  date,
  title,
  url = '',
  screenshotRef = '',
  whyFailed = '',
  whatToAvoid = ''
}) {
  const baseText = existingText && existingText.trim() ? existingText : buildDislikedTemplate();
  if (url && /^https?:\/\//i.test(url) && baseText.includes(url)) {
    return { text: baseText, changed: false };
  }
  if (screenshotRef && baseText.includes(screenshotRef)) {
    return { text: baseText, changed: false };
  }

  const lines = baseText.split('\n');
  let maxNum = 0;
  for (const l of lines) {
    const m = l.match(/^\|\s*(\d+)\s*\|/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }

  const where = [url, screenshotRef ? `screenshot \`${screenshotRef}\`` : ''].filter(Boolean).join(' · ');

  // Detect table column count from the last separator row (supports both 6-col default and 7-col custom tables)
  let colCount = 6;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/^\|\s*:?-{2,}/.test(lines[i])) {
      colCount = lines[i].split('|').length - 2;
      break;
    }
  }

  const rowNum = maxNum + 1;
  const newRow = colCount >= 7
    ? `| ${rowNum} | ${mdCell(title)} | ${mdCell(where)} | ${mdCell(whyFailed)} | ${mdCell(whatToAvoid)} |  | Clipped (${date}) |`
    : `| ${rowNum} | ${mdCell(title)} | ${mdCell(where)} | ${mdCell(whyFailed)} | ${mdCell(whatToAvoid)} | Clipped (${date}) |`;

  lines.push(newRow);
  return { text: lines.join('\n').trimEnd() + '\n', changed: true };
}

export function buildObsidianBaseYaml() {
  return `filters:
  and:
    - 'file.folder == this.file.folder'
    - 'file.ext == "md"'
    - not:
        - 'file.name.startsWith("_")'
    - not:
        - 'file.name == "admired-designs.md"'
    - not:
        - 'file.name == "disliked-designs.md"'

properties:
  note.date:
    displayName: "Date"
  note.sentiment:
    displayName: "Reaction"
  note.category:
    displayName: "Category"
  note.what_i_like:
    displayName: "What I like"
  note.what_to_borrow:
    displayName: "What to borrow"
  note.fonts:
    displayName: "Fonts"
  note.colors:
    displayName: "Colours"
  note.url:
    displayName: "Link"
  note.tags:
    displayName: "Tags"

views:
  - type: cards
    name: "Admired"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'sentiment == "admired"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_to_borrow
      - fonts
      - tags

  - type: cards
    name: "All Designs"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - sentiment
      - what_to_borrow
      - tags

  - type: cards
    name: "Text Layouts"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'category == "text-layout"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_to_borrow
      - fonts

  - type: cards
    name: "Landing Pages"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'category == "landing-page"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_to_borrow
      - tags

  - type: cards
    name: "Colour & Texture"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'category == "colour"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_to_borrow
      - colors

  - type: cards
    name: "Figures & Slides"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'category == "figure"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_to_borrow
      - tags

  - type: cards
    name: "Disliked"
    image: note.screenshot
    cardSize: 280
    imageFit: "cover"
    imageAspectRatio: 0.625
    filters:
      and:
        - 'sentiment == "disliked"'
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - what_i_like
      - what_to_borrow

  - type: table
    name: "Table"
    sort:
      - property: date
        direction: DESC
    order:
      - file.name
      - date
      - sentiment
      - category
      - what_i_like
      - what_to_borrow
      - fonts
      - url
`;
}
