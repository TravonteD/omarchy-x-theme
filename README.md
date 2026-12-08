# omarchy-x-theme

Make the X web app follow your [Omarchy](https://omarchy.org) theme, and keep following it every time you switch themes. X recolors live, no reload needed, and the dark/light mode follows Omarchy too.

Inspired by [omarchy-telegram-theme](https://github.com/gmickel/omarchy-telegram-theme). Siblings: [omarchy-slack-theme](https://github.com/GruperTal/omarchy-slack-theme), [omarchy-discord-theme](https://github.com/GruperTal/omarchy-discord-theme).

## Install

```bash
git clone https://github.com/TravonteD/omarchy-x-theme
cd omarchy-x-theme
./install.sh
```

Then, once, in your browser (Chrome, Chromium, Brave… whichever runs your Omarchy web apps):

1. Open `chrome://extensions` and turn on **Developer mode**
2. Drag the folder `~/.local/share/omarchy-x-theme/extension` (opened for you in Folio by the installer) onto the page
3. Reload x.com

## How it works

X paints its UI from CSS custom properties (`--x-neutral-*`, `--x-blue-*`, …) — but the logged-in app paints literal colours in four places: atomic/emotion CSS rules, inline styles React renders, SVG `fill` attributes and gradients.

- **`omarchy-x-theme`** reads the active theme's palette through Omarchy's own `omarchy-theme-color` (so third-party themes that only define `color0`–`color15` or short names like `bg`/`fg` work too) and writes `theme.json` into the extension folder: grays re-anchored onto Omarchy's background/foreground (text fitted to 4.5:1), colour ramps keeping X's lightness but taking Omarchy's hues, and brand/button colours fitted for contrast.
- **The extension** runs on `x.com` and `twitter.com` only, with no permissions. It overrides the tokens on `:root`, pins `data-theme` to Omarchy's mode, and rewrites the literal colours in place (keeping X's cascade intact) using `theme.json`. It caches the last CSS so the first paint is already themed, re-reads `theme.json` every 2 seconds, and makes no network requests.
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

- Media (images, video, banners) stays stock; X's own accent setting is overridden by Omarchy's accent.
- X can rename or restructure its tokens in any release; parts that stop following the theme mean the mapping needs an update.
