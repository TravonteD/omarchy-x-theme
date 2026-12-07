#!/bin/bash
# Every installed Omarchy theme, plus legacy-format themes, must generate a full
# token set with readable text, brand colour and button text on X's backgrounds.
set -euo pipefail
python3 - "$(dirname "$(realpath "$0")")/omarchy-x-theme" <<'EOF'
import colorsys, glob, json, os, re, sys, tempfile, types
gen = types.ModuleType("gen")
exec(open(sys.argv[1]).read(), gen.__dict__)

def color(value):
    if value.startswith("#"):
        h = value.lstrip("#")
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    h, s, l = (float(x) for x in re.findall(r"[\d.]+", value))
    return tuple(round(v * 255) for v in colorsys.hls_to_rgb(h / 360, l / 100, s / 100))

def contrast(a, b):
    def lum(c):
        ch = [v / 255 for v in c]
        ch = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in ch]
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)

# Third-party themes in the wild: ANSI-only palettes (no accent, muted or shades) and short names.
LEGACY = {
    "ansi": 'background = "#1b2d40"\nforeground = "#d6e2ee"\n'
            + "".join(f'color{i} = "#{v}"\n' for i, v in enumerate(
                "1b2d40 4d86b0 5e95bc 6fa4c9 6fb8e3 8bc9eb b4e4f6 d6e2ee 4a6b80 4d86b0 5e95bc 6fa4c9 6fb8e3 8bc9eb b4e4f6 fff".split())),
    "short-names": 'accent = "#808b40"\nbg = "#0D1319"\nfg = "#F2ECCD"\nlighter_bg = "#172532"\nmuted = "#7b8a8e"\n'
                   'red = "#cf5a44"\ngreen = "#dbc66f"\nyellow = "#fff38a"\nblue = "#808b40"\nmagenta = "#e0a154"\ncyan = "#ebe36c"\n',
}
tmp = tempfile.mkdtemp()
fixtures = []
for name, body in LEGACY.items():
    fixtures.append(os.path.join(tmp, f"{name}.toml"))
    open(fixtures[-1], "w").write(body)

themes = glob.glob("/usr/share/omarchy/themes/*/colors.toml") + glob.glob(os.path.expanduser("~/.config/omarchy/themes/*/colors.toml")) + fixtures
for path in themes:
    data = json.loads(json.dumps(gen.build(gen.palette(path))))
    tokens = dict(d.split(": ", 1) for d in data["decls"])
    # every primitive the site builds on, plus the brand and button text tokens
    for prop in ["--x-black", "--x-white"] + [f"--x-neutral-{s}" for s in gen.STEPS] \
            + [f"--x-{fam}-{s}" for fam in gen.FAMILY_COLOR for s in gen.STEPS] \
            + ["--x-fg-brand", "--x-btn-brand", "--x-btn-brand-hover", "--x-btn-brand-pressed",
               "--x-fg-on-color", "--x-fg-on-brand", "--x-bg-primary", "--x-fg-primary",
               "--x-fg-secondary", "--x-fg-tertiary"]:
        assert prop in tokens, (path, prop)
    at = lambda prop: color(tokens[prop])
    bg = at("--x-bg-primary")
    assert contrast(at("--x-fg-primary"), bg) >= 4.5, (path, "text")
    assert contrast(at("--x-fg-secondary"), bg) >= 4.5, (path, "secondary text")
    assert contrast(at("--x-fg-tertiary"), bg) >= 3.5, (path, "tertiary text")
    assert contrast(at("--x-fg-brand"), bg) >= 4.5, (path, "brand")
    assert contrast(at("--x-fg-on-color"), at("--x-btn-brand")) >= 3, (path, "button text")
print(f"generator OK on {len(themes)} themes ({len(fixtures)} legacy-format)")
EOF
