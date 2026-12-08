# omarchy-x-theme

Make the X web app (x.com) follow your [Omarchy](https://omarchy.org) theme, and keep following it every time you switch themes. X recolors live, no reload needed. The mode follows Omarchy too: dark Omarchy gets dark X, light gets light.

Inspired by [omarchy-telegram-theme](https://github.com/gmickel/omarchy-telegram-theme). Siblings: [omarchy-slack-theme](https://github.com/GruperTal/omarchy-slack-theme), [omarchy-discord-theme](https://github.com/GruperTal/omarchy-discord-theme).

## Install

```bash
git clone <this repo>
cd omarchy-x-theme
./install.sh
```

Then, once, in your browser (Chrome, Chromium, Brave… whichever runs your Omarchy web apps):

1. Open `chrome://extensions` and turn on **Developer mode**
2. **Load unpacked** → `~/.local/share/omarchy-x-theme/extension`
3. Reload x.com

No manual theme picking: the extension pins X's dark/light mode to Omarchy's on every page load.

## How it works

X paints its whole UI from CSS custom properties: one shared neutral ramp (`--x-neutral-000..1100`), nine colour ramps (`--x-blue-000..1100`, …) and `--x-black`/`--x-white`, with every semantic token (`--x-bg-primary`, `--x-fg-brand`, …) chained to them by `var()`. Alpha overlays (`--x-black-04`, `--x-white-08`, …) are literal black/white and stay stock.

- **`omarchy-x-theme`** reads the active theme's palette through Omarchy's own `omarchy-theme-color` (so third-party themes that only define `color0`–`color15` or short names like `bg`/`fg` work too) and writes `theme.json` into the extension folder:
  - the neutral ramp re-anchored so X's backgrounds land on Omarchy's backgrounds and its text on Omarchy's foreground (secondary text fitted to 4.5:1, tertiary to 3.5:1)
  - colour ramps that keep X's own lightness steps but take the Omarchy hue/saturation (blue → accent, red → red, …); purple and plum have no Omarchy twin, magenta stands in
  - brand/link colours fitted for contrast, and button text picked as whichever of background/foreground reads on the accent
- **The extension** runs on `x.com` and `twitter.com` only, with no permissions. It injects one stylesheet overriding the primitives on `:root` and pins `data-theme` to Omarchy's mode, caching the last CSS in localStorage so the palette is right from the first paint. The logged-in app paints literal colours in four places — CSSOM rules (atomic classes, emotion resets, body), inline styles React renders, SVG `fill`/`stroke` attributes, and gradients/shadows — so the extension rewrites those in place (keeping X's cascade intact) using the atomic data in `theme.json`: grays interpolate through the same anchors, colours snap to the nearest X brand hue and take that family's Omarchy hue. It re-reads `theme.json` every 2 seconds (unpacked extensions serve files straight from disk, so a theme switch shows up live) and makes no other network requests.
- **`install.sh`** copies the extension and generator into place and adds an Omarchy `theme-set.d` hook that regenerates `theme.json` on every theme switch.

## Requirements

- Omarchy 4 (theme hooks + `colors.toml`)
- A Chromium-based browser
- Python 3.11+

## Uninstall

Remove the extension in `chrome://extensions`, then:

```bash
rm -r ~/.local/share/omarchy-x-theme
rm ~/.local/bin/omarchy-x-theme ~/.config/omarchy/hooks/theme-set.d/omarchy-x-theme
```

## Test

`./test.sh` checks that every installed Omarchy theme generates a full token set with readable text, brand colour and button text on X's backgrounds.

## Caveats

- Media (images, video, avatars, ad cards) stays stock — only UI colours change.
- X hard-codes a few colours outside its variables (e.g. some promo/illustration colours); those stay stock.
- X can rename or restructure its tokens in any release; parts that stop following the theme mean the mapping needs an update.
- X's own accent-colour setting (Settings → Display → Color) is overridden by Omarchy's accent.
