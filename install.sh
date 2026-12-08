#!/bin/bash
# Make the X web app follow the Omarchy theme. No sudo needed.
set -euo pipefail
cd "$(dirname "$(realpath "$0")")"

ext=~/.local/share/omarchy-x-theme/extension
mkdir -p "$ext"
cp extension/manifest.json extension/content.js "$ext/"
install -Dm755 omarchy-x-theme ~/.local/bin/omarchy-x-theme

hook=~/.config/omarchy/hooks/theme-set.d/omarchy-x-theme
repo_ext="$(pwd)/extension"
cat >"$hook" <<EOF
#!/bin/bash
# Regenerate X colours; the extension picks them up live. Never fail the theme switch.
~/.local/bin/omarchy-x-theme || logger -t omarchy-x-theme "failed to generate X theme for \${1:-unknown}"
# Keep the repo copy in sync too (the unpacked extension may be loaded from there).
[ -d "$repo_ext" ] && cp ~/.local/share/omarchy-x-theme/extension/theme.json "$repo_ext/theme.json"
exit 0
EOF
chmod +x "$hook"

~/.local/bin/omarchy-x-theme
cp ~/.local/share/omarchy-x-theme/extension/theme.json extension/theme.json

cat <<EOF
Installed. One-time step in your browser:
  1. Open chrome://extensions and turn on Developer mode
  2. Load unpacked -> $ext
  3. Reload x.com
EOF
