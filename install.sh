#!/bin/bash
# Make the X web app follow the Omarchy theme. No sudo needed.
set -euo pipefail
cd "$(dirname "$(realpath "$0")")"

ext=~/.local/share/omarchy-x-theme/extension
mkdir -p "$ext"
cp extension/manifest.json extension/content.js "$ext/"
install -Dm755 omarchy-x-theme ~/.local/bin/omarchy-x-theme

hook=~/.config/omarchy/hooks/theme-set.d/omarchy-x-theme
cat >"$hook" <<'EOF'
#!/bin/bash
# Regenerate X colours; the extension picks them up live. Never fail the theme switch.
~/.local/bin/omarchy-x-theme || logger -t omarchy-x-theme "failed to generate X theme for ${1:-unknown}"
exit 0
EOF
chmod +x "$hook"

~/.local/bin/omarchy-x-theme

cat <<EOF
Installed. Final step in your browser:
  1. Turn on Developer mode in chrome://extensions
  2. Drag the folder Folio just opened onto the page
     (or Load unpacked -> $ext)
EOF
# chrome:// has no xdg scheme handler, hence Omarchy's launcher first.
omarchy-launch-browser chrome://extensions 2>/dev/null || xdg-open chrome://extensions 2>/dev/null || true
setsid -f folio "${ext%/*}" 2>/dev/null || true
