# Design Taste Clipper

One-click Chrome extension for collecting visual designs — screenshots, fonts, colour palettes, and tags — straight into a local **Obsidian** visual card gallery and plain Markdown taste files for your AI coding agents.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/akejgmhdafkbokckfgmbjejkmdobmnkc)** · Zero accounts · Zero cloud lock-in · Zero Terminal setup · Works on macOS, Windows, and Linux in Chrome, Arc, Brave, and Edge.

![Minimal 1-click capture popup over an editorial webpage](docs/screenshots/screenshot_1_minimal_capture.png)

## What it does

- **Minimal first click:** click the toolbar icon (or press `⌘⇧D` / `Alt+Shift+D`) to see a live screenshot, the page's detected fonts, clickable colour swatches, an **Admired / Disliked** toggle, and quick tag chips. Hit **Save (`⌘↵`)** in one second.
- **Expand when you want more:** click **Add note, category & custom tags** to record *What I like* and *What to borrow* (or *Why it failed* and *What to avoid*), choose a category, or add custom tags.
- **Built-in Obsidian card gallery (zero Obsidian plugins needed):** on your first save, the extension automatically creates `Design Gallery.base` using Obsidian's built-in **Bases** card view (*Admired*, *All Designs*, *Text Layouts*, *Landing Pages*, *Colour & Texture*, *Figures & Slides*, *Disliked*, and *Table*).
- **AI coding agent taste tables:** optionally keeps `admired-designs.md` and `disliked-designs.md` updated automatically so Claude Code, Cursor, Codex, or Antigravity can read your real visual taste before choosing colours, typography, or layout.
- **Real-life designs too:** drops `_Template - Real-Life Design.md` beside the gallery so photos of book covers, posters, or slides from your phone (via Obsidian Sync) appear in the exact same visual board.

![Expanded dark-mode popup for recording what to borrow or avoid](docs/screenshots/screenshot_2_expanded_dark.png)

![Built-in Obsidian Bases card gallery alongside admired-designs.md](docs/screenshots/screenshot_3_obsidian_bases.png)

## Install (1 click)

1. Install **[Design Taste Clipper on the Chrome Web Store](https://chromewebstore.google.com/detail/akejgmhdafkbokckfgmbjejkmdobmnkc)**.
2. The Setup tab opens automatically: click **Choose Obsidian folder…** and pick your Obsidian vault (or any subfolder inside it).
3. Pin **Design Taste Clipper** to your toolbar and clip any webpage.

## Install from source (Developer Mode)

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top-right switch).
4. Click **Load unpacked** and choose the `extension/` folder.
5. Pick your Obsidian folder on the Setup tab that opens automatically.

## How to let AI coding agents read your taste

Add one line to your project or global agent instructions (`CLAUDE.md`, `AGENTS.md`, or `.cursorrules`):

> Before choosing colours, typography, or layout for a page, slide, or figure, read `designs/admired-designs.md` and `designs/disliked-designs.md` in my Obsidian vault.

## Folder layout created in your vault

```text
<your-vault>/designs/
├── Design Gallery.base                # Visual card grid (8 views, built-in Obsidian Bases)
├── _Template - Real-Life Design.md    # Quick template for phone photos
├── admired-designs.md                 # Auto-updated Markdown table for AI agents
├── disliked-designs.md                # Auto-updated Markdown table of looks to avoid
├── 2026-12-24-stripe-press.md         # One Markdown note per clipped design
└── assets/
    └── 2026-12-24-stripe-press.png    # Saved viewport screenshot
```

## License

MIT — see [LICENSE](LICENSE).
