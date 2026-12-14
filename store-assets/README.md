# ZeePrep Google Play Store Phone Assets

## Folder Structure
- `store-assets/raw/` — Place the 6 real Android screenshots here:
  - `home.png`
  - `exam.png`
  - `report.png`
  - `resources.png`
  - `leaderboard.png`
  - `teacher.png`
- `store-assets/phone/` — Generated 1080×1920 24-bit RGB PNGs (`01-hero.png` … `06-teachers.png`) and `_preview.png`.
- `store-assets/breakouts.json` — Headline config and optional normalized `[x, y, w, h]` (`0..1`) breakout crop boxes per screenshot.
- `store-assets/_build/generate.py` — HTML/CSS + Playwright generator script.

## Re-generate after adding real screenshots
```powershell
python store-assets/_build/generate.py
```
