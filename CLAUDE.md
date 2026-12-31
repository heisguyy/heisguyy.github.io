# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Oluwatosin Olajide's portfolio: a static Astro site with Preact for the interactive parts. It is hosted on Brimble from the `redesign` branch, with a separate Remark42 server for comments (`remark42-comments`).

**`main` still holds the old Jekyll site, which GitHub Pages serves at heisguyy.github.io. Do not merge `redesign` into `main` until the owner launches the new site.**

## Commands

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # into dist/
npm run check      # types
npm test           # unit tests
npm run test:e2e   # browser tests; run `npx playwright install chromium webkit` once first
```

The browser tests reuse whatever is on port 4329, so stop an old preview after changing code.

## Architecture

- **`src/config.ts`**: resume, booking links, email, transcription service, comments server and launch switch. Build settings are listed in `.env.example`.
- **`src/pages/`**: thin pages. Static sections are `.astro` components. Stateful parts are `.jsx`: `Hero` (parrots and call), `KnightsTour`, `Essay` (reading page), `Transcriber`.
- **`src/lib/call.ts`**: the scripted parrot calls (sound, captions, moving bars, recording). `Hero` and `Essay` only decide what is said next. Lines play from `public/media/voices.json`, keyed by their exact text. A line without a recording falls back to the browser's voice, then to silent captions.
- **`src/lib/tone.ts`**: works out every color from one gray, saved in localStorage as `tone`. `Base.astro` also inlines `paint()` in `<head>`, so that function must not use anything outside itself.
- **`src/components/Comments.jsx`** and **`src/lib/comments.ts`**: the comments box. It uses Remark42's API, because Brimble blocks Remark42's own iframe. The server is in `remark42-comments/`, which has its own guide.
- **`src/lib/remark-essay.mjs`**: the extra essay syntax below.
- **`src/data/`**: projects and news. A project's `art` names a file in `src/components/art/`.
- Styles came from the design files. Several rules depend on direct children (`main>section`, `#top>*`), so check the layout tests after changing page structure.

## Writing an essay

Add `src/content/essays/my-essay.md`. It is published at `/blog/my-essay/` and appears on the home page, Writing and the feed.

```markdown
---
title: Demystifying Loss Functions
subtitle: Cross Entropy            # optional
date: 2020-11-21
summary: One sentence for lists and search results.
colors: N=white, t_{i,j}=blue      # optional tints for equation symbols: white, gray, blue, black
---
```

Beyond ordinary Markdown and `$math$`:

- `==a passage=={id}` marks words the parrot can light up.
- A `parrot` code block holds what is said in that section, one line each: `you: Why?` or `parrot: Because. {id}`.
- A `figure` code block names an interactive figure registered in `src/figures/index.js`.
- `<!-- contents: Title -->` adds the next block to the contents list.
- `![alt](/media/moving.gif "still: /media/still.jpg")` gives a still picture for reduced motion. Any other title becomes a caption.

Astro caches rendered essays. After changing `remark-essay.mjs` or the math packages, delete `node_modules/.astro` before building. `package.json` pins every copy of KaTeX to one version, because equation markup and styles must match.

## Rules to keep

- Never say or imply where the owner works now. "Some of the places I have worked" has no dates or roles.
- Black, white and gray with one blue accent. Red is only for the parrots' tails.
- Respect `prefers-reduced-motion`, and keep keyboard focus, labels and captions working.
