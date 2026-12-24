# Chrome Web Store Submission Pack

Ready-to-paste text for the Chrome Web Store Developer Dashboard (`https://chrome.google.com/webstore/devconsole`).

## Upload package

`dist/design-taste-clipper-v1.0.0.zip`

## Store listing fields

- **Name:** `Design Taste Clipper — Obsidian & AI Agents`
- **Short summary (128 / 132 chars):**
  `One-click save web designs (screenshot, fonts, colours, tags) to a local Obsidian Bases gallery and AI agent taste Markdown.`
- **Category:** `Productivity` (or `Developer Tools`)
- **Language:** `English`

### Detailed description

Design Taste Clipper lets you build a private, local-first library of visual designs you admire — and looks you dislike — straight from Chrome into your Obsidian vault.

How it works:
• Minimal 1-click capture (⌘⇧D / Alt+Shift+D): automatically grabs a screenshot of what is on screen, reads the page's live font families and main hex colour swatches (click any swatch to copy), and lets you toggle Admired or Disliked plus quick tag chips.
• Expandable details: keep it fast on first click, or expand to record "What I like", "What to borrow", category, and custom tags.
• Built-in Obsidian visual gallery: automatically creates Design Gallery.base using Obsidian's native Bases card view — zero third-party Obsidian plugins required.
• Ready for AI coding agents: optionally keeps admired-designs.md and disliked-designs.md updated in plain Markdown so tools like Claude Code, Cursor, Codex, or Antigravity can read your actual visual preferences before styling pages, slides, or apps.
• 100% local and private: no account, no subscription, no servers, and no tracking.

## Permission justifications (for the Privacy tab)

- **Single purpose:** Save visual web design references (screenshots, fonts, colour palettes, and notes) directly into a user-chosen local Obsidian folder.
- **`activeTab`:** Needed only when the user clicks the toolbar icon or shortcut, to read the active tab's title, URL, and visible viewport screenshot.
- **`scripting`:** Needed only on the active tab when the popup opens, to read computed font families and dominant colour hex codes from visible elements on the page.
- **`storage`:** Stores the user's light/dark theme choice, custom quick-tag chips, and folder preferences locally on the device.
- **Host permissions:** None requested.
- **Remote code:** None. All JavaScript is bundled inside the extension package.
- **Privacy policy URL:** Link to `PRIVACY.md` in your public GitHub repository (e.g. `https://github.com/<your-handle>/design-taste-clipper/blob/main/PRIVACY.md`).

## Assets needed in Dashboard

- **Extension icon:** `extension/icons/icon128.png` (already 128×128 PNG)
- **Screenshots (1–3 recommended, 1280×800 PNG):**
  1. Minimal popup open over a clean website (showing screenshot preview, detected fonts, swatches, and tags)
  2. Expanded popup showing "What I like" and "What to borrow"
  3. Obsidian `Design Gallery.base` card grid showing saved designs side by side
