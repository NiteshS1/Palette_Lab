# Palette Lab

**A colour palette studio: generate, edit, test and export palettes that actually work in an interface.**

![Palette Lab: five full-height colour columns with hex codes and colour names](docs/demo.png)

## What it is

Palette Lab helps you build a colour palette and check it before you use it:

- **Generate** palettes from a starting colour using colour harmonies (analogous, complementary, triadic and more), or shuffle until something clicks.
- **Edit** every colour by lightness, chroma and hue, lock the ones you like, reorder them, and pull shades from any of them.
- **Test** the palette on a sample website, dashboard and phone card, check text contrast, and see it through colour-blind eyes.
- **Export** it as CSS variables, SCSS, Tailwind (v3 and v4), JSON or SVG, or save an animated gradient as a wallpaper.

It all runs in the browser. Palettes live in the page URL, so sharing a palette is just sharing a link.

## Why it exists

Most palette generators stop at "here are five nice colours". The hard part comes next: which colour goes on the background, can you read text on it, does it still work for people with colour blindness, and how do you get it into your code? Palette Lab covers that whole path in one place.

It works in **OKLCH**, a colour space where "lightness 70%" actually looks equally light for every hue. That makes generated palettes, and the 50–950 shade scales, much more even than ones built in plain RGB or HSL.

## Who it's for

- **Front-end developers** who need a palette as CSS variables or a Tailwind config, with accessible contrast.
- **Designers** exploring colour ideas, building shade scales or checking accessibility.
- **Students and hobbyists** learning colour theory: the wheel view shows harmonies visually.

## Features

### Build
- 2 to 8 colours, generated from a base colour with 6 harmonies: Analogous, Complementary, Split, Triadic, Tetradic and Mono.
- **Shuffle** (`Space`) regenerates every colour you haven't locked.
- Per colour:
  - lock it
  - adjust it with lightness, chroma and hue sliders, or type a hex code
  - see its 11 shades, from 50 to 950
  - copy it, drag it to reorder, or delete it
  - insert a new colour between two others (it takes the midpoint colour)
- **Your own palette:** paste colour codes from anywhere (CSS, a list, a Coolors link) or add colours one by one.
- **From an image:** drop a photo and its main colours become the palette (k-means clustering in OKLab).
- Undo and redo, a saved library, and share links.

### Wheel

![Hue and chroma wheel with draggable palette dots and a lightness chart](docs/wheel.png)

- Drag each colour around an OKLCH hue/chroma wheel. Hatched areas are colours a normal screen can't show.
- Drag the lightness bars to spread the palette from light to dark.
- Rotate every hue at once.

### Preview and roles

![Sample website, dashboard and phone card using the palette, with role pickers](docs/preview.png)

- The palette applied to a sample landing page, revenue dashboard and phone card, in light or dark mode.
- **Choose each colour's job:** background, cards, text, buttons, highlights and badges. Pick any colour or one of its shades for each, or leave it on Auto. You can also set roles from a colour column with **Use as**.
- Live contrast scores (AA / AAA) for text and buttons, plus a full contrast grid.
- **Colour-vision preview:** see everything as someone with protanopia, deuteranopia, tritanopia or achromatopsia would.

### Gradient and export

![Animated mesh gradient poster with style and download options](docs/gradient.png)

- An animated WebGL mesh gradient in four styles (Silk, Paint, Blobs, Film). Download it as a PNG at desktop, phone or square size, or copy a CSS fallback.
- Code export as CSS variables, SCSS, Tailwind v4 `@theme`, Tailwind v3 config, JSON or SVG. Choose named or numbered colours, with or without shade scales. Copy or download.

## Tech stack

| Technology | What it's used for |
|---|---|
| [React 19](https://react.dev) + TypeScript | UI and app state |
| [Vite 6](https://vite.dev) | Dev server and production build |
| [culori](https://culorijs.org) | Colour conversions (OKLCH, OKLab, sRGB), gamut mapping, WCAG contrast, nearest colour names |
| Raw WebGL (GLSL) | The animated mesh gradient and PNG export |
| Canvas 2D | Drawing the OKLCH wheel pixel by pixel, and reading image pixels for extraction |
| [Motion](https://motion.dev) | Column reordering (`Reorder`), panel and popup animations |
| Clipboard, File and Drag-and-drop APIs | Copying, image import and downloads |
| `localStorage` + URL | Saved library and colour roles; the current palette lives in the URL |

Fonts: Instrument Serif, Schibsted Grotesk and DM Mono (Google Fonts).

## How it works (short version)

- **Harmonies:** hue offsets from the base colour (for example, triadic is 0°, 120°, 240°), with lightness spread from light to dark so every palette has usable backgrounds and text colours.
- **Shades:** lightness steps from 97.5% to 18.5% at the same hue, with chroma reduced near the extremes where screens can't show it.
- **Colour-blind simulation:** Machado et al. (2009) matrices applied in linear RGB.
- **Image palettes:** the image is shrunk to about 96 px, then pixels are grouped with k-means (k-means++ start, 12 rounds) in OKLab.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static files in dist/
```

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Shuffle unlocked colours |
| `←` `→` | Select a colour |
| `L` | Lock or unlock it |
| `C` | Copy its hex |
| `+` `−` | More or fewer colours |
| `H` | Next harmony |
| `B` | Next colour-vision mode |
| `Ctrl Z` / `Ctrl Shift Z` | Undo / redo |
| `S` | Save to library |
| `1`–`5` | Switch view |
| `?` | Show all shortcuts |

## Project structure

```
src/
  App.tsx            shell, dock, library, shortcuts, image drop
  color.ts           harmonies, shades, contrast, names, colour-blind sim, k-means
  roles.ts           background/text/button roles
  store.ts           palette state with undo/redo and URL sync
  MeshGradient.tsx   WebGL gradient
  views/             PaletteView, WheelView, PreviewView, GradientView, ExportView
  ui/                CustomPalette dialog, icons
```
