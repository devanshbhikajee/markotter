# Markotter

Handy marketing tools in one Chrome extension. Pick a color, find a font, check a page's SEO, build a UTM link and make a QR code, without leaving the page.

[markotter.app](https://markotter.app)

![Markotter](docs/images/markotter-marquee.png)

## What it does

| Tool          | What it does                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Color picker  | Picks any pixel on screen and copies it as HEX, RGB or HSL                                     |
| Font finder   | Hover over text to see its font, size, weight and spacing                                      |
| SEO check     | Shows the page's title, description, heading outline, image alt text and links in a side panel |
| UTM builder   | Builds tagged campaign links, with reusable presets                                            |
| QR code maker | Turns a link into a QR code you can download as PNG or SVG                                     |

![The Markotter popup](docs/images/markotter-overview.png)

There's no account, no analytics and no server. Markotter only looks at a page when you click a tool, and everything stays on your computer.

## Why I built it

I'm a marketer. Before anything goes live I check the same small things: the exact brand color, the font on a competitor's page, whether the title and headings make sense, whether the campaign link is tagged properly, whether the QR code on the poster actually scans. Each one meant a different website, extension or spreadsheet, so I put them in one popup.

## Get it

Markotter is free on the [Chrome Web Store](https://chromewebstore.google.com/detail/markotter/iiejicfpeclpeclagjnnkfhhmblolfmp). You can also run it from the code, below.

## Run it, or build your own

The code is MIT licensed, so you can fork it, swap in the tools you need and ship your own extension. The Markotter name and the otter aren't part of that (see the licence).

You'll need Node 24 and pnpm 11.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build          # builds .output/chrome-mv3
pnpm check          # types, lint, format, unit tests, build and package checks
pnpm test:browser   # Playwright tests in a disposable Chrome profile
```

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `.output/chrome-mv3`. It needs Chrome 155 or newer.

Where things are:

- [`src/lib`](src/lib) has the logic for each tool (UTM, QR, colors, SEO, fonts, storage) with no interface code in it, so it's the easiest part to lift into another project.
- [`src/ui`](src/ui) is the popup and the side panel, in React.
- [`entrypoints`](entrypoints) is what [WXT](https://wxt.dev) turns into the extension: the background worker, the popup and the side panel.
- [`docs/architecture.md`](docs/architecture.md) and [`docs/security.md`](docs/security.md) explain how it reads a page without asking for access to every site.

It's React and TypeScript on Manifest V3, with three runtime dependencies: React, React DOM and a QR encoder.

## How it was built

I built Markotter with [Claude Code](https://claude.com/claude-code), working from a written brief. [`CLAUDE.md`](CLAUDE.md) has the standing rules I gave it, if you want to build something the same way.

The landing page is in its own repo, [markotter-landing](https://github.com/devanshbhikajee/markotter-landing).

## Licence

The code is available under the [MIT licence](LICENSE). The Markotter name, the otter illustrations, the icons and the Store images are © Markotter and are not covered by that licence. The fonts in [`assets/store/brand`](assets/store/brand) are under the SIL Open Font License, and third-party notices for the packaged dependencies are in [`public/THIRD_PARTY_NOTICES.txt`](public/THIRD_PARTY_NOTICES.txt).
