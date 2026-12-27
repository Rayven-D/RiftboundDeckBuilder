#!/usr/bin/env bash
# H-1745: Playwright's Chromium on a GitHub machine, with a normal device font. Run from web/.
set -euo pipefail

npx playwright install --with-deps chromium

# The app's text is `system-ui`. Ubuntu's default is DejaVu Sans, far wider than any phone's or Windows' font, so
# layout tests see overflows nobody gets. Roboto is what `system-ui` is on Android.
sudo apt-get install -y -qq fonts-roboto > /dev/null
mkdir -p ~/.config/fontconfig
cat > ~/.config/fontconfig/fonts.conf <<'XML'
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <alias binding="same"><family>system-ui</family><prefer><family>Roboto</family></prefer></alias>
  <alias binding="same"><family>sans-serif</family><prefer><family>Roboto</family></prefer></alias>
  <alias binding="same"><family>sans</family><prefer><family>Roboto</family></prefer></alias>
</fontconfig>
XML
fc-cache -f
echo "system-ui is $(fc-match system-ui), sans is $(fc-match sans)"
