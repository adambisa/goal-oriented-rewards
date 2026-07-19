# Goal Oriented Rewards

A small, static, client-side tool that renders a single printable quest card
— a **Player**, a **Goal**, and a **Reward**, split by a divider — stamped
with a procedurally generated ink stain (blood or wine) so every card is
unique. Strictly black-and-white except for the stain itself, gothic
broadsheet look. No backend, no database, no accounts.

Inspired by Matt Colville's
["Toward Better Rewards"](https://www.youtube.com/watch?v=zwpQwCWdhL8).

## Stack

Vite + React + TypeScript, plain CSS, no UI kit. The card itself is rendered
entirely as native SVG (`<text>`, `<path>`, `<circle>`) rather than HTML —
this keeps it self-contained and exportable as PNG/SVG without the
canvas-tainting issues that `<foreignObject>`-based text would introduce.

## Develop

```sh
pnpm install
pnpm dev
```

## Build

```sh
pnpm build
pnpm preview   # serve the production build locally
```

`vite.config.ts` uses a relative `base: './'`, so the build works unmodified
from any path — a GitHub Pages project page, a user/org page, or a custom
domain — without needing to know the repo name ahead of time.

## Deploy to GitHub Pages

A workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
builds and deploys automatically on every push to `main`.

One-time setup in the GitHub repo:

1. Push this project to a GitHub repository.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the **Actions** tab).

The site will be published at `https://<username>.github.io/<repo>/`.

## How it works

- **`src/lib/rng.ts`** — `mulberry32`, a small seeded PRNG. Every random
  choice in a card (stain shape, droplet placement, streak angles) flows
  from one internal numeric seed, so `(seed, mode)` fully determines the
  stain. The seed isn't shown in the UI — "Reroll stain" just picks a new
  one — but it's still what makes the generation deterministic under the
  hood.
- **`src/lib/spatter.ts`** — generates the stain: a main ink pool plus 0–2
  smaller companion blots, cast-off satellite droplets, elongated velocity
  streaks, fine background spatter, and (blood mode only) tapering drips.
  Also decides where on the card the stain lands — biased toward a corner or
  across the divider, away from the text.
- **`src/components/Stain.tsx`** — renders that data as SVG, wrapped in a
  `feTurbulence` + `feDisplacementMap` filter so vector edges read as ink
  feathering into paper rather than crisp shapes. Colored deep red for
  blood, dark burgundy for wine — the one spot of color on an otherwise
  black-and-white card.
- **`src/components/Card.tsx`** — the card itself: paper texture, hairline
  frame, divider, and the Player/Goal/Reward text. Text is wrapped with real
  canvas font-metrics (`src/lib/wrapText.ts`) and shrinks to fit its zone on
  long input (`src/lib/useFittedText.ts`, `src/lib/useFittedLine.ts`) rather
  than overflowing.
- **`src/lib/exportSvg.ts`** — PNG/SVG export. Inlines the three webfonts as
  base64 `data:` URIs directly into a serialized copy of the SVG, so the
  exported file is fully self-contained regardless of where it's opened.

## Notes

- **Print / Save as PDF** uses the browser's native print dialog via a
  print stylesheet sized to the exact physical card dimensions (`@page`).
  Choose "Save as PDF" as the print destination for a print-ready file.
- Card size defaults to Tarot (70 × 120mm); Poker (63 × 88mm) is also
  available.
- Player, goal/reward text, stain mode, and card size persist to
  `localStorage` between visits.
