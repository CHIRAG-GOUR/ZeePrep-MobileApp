"""Play Store feature graphic (1024x500, no alpha) in the same style as the phone screenshots.
Run: python store-assets/_build/feature.py  ->  store-assets/feature-graphic-1024x500.png"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image
from playwright.sync_api import sync_playwright

from generate import BUILD_DIR, FONTS_CSS_PATH, RAW_DIR, STORE_DIR, build_logo_svg, file_to_data_uri, find_chromium_executable

W, H = 1024, 500
OUT = STORE_DIR / "feature-graphic-1024x500.png"

html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@import url("../fonts/fonts.css");
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{ width: {W}px; height: {H}px; font-family: 'Plus Jakarta Sans', Inter, sans-serif; }}
.canvas {{ position: relative; width: {W}px; height: {H}px; overflow: hidden;
  background: linear-gradient(135deg, #4F46E5 0%, #4338CA 38%, #2B2475 72%, #1E1B4B 100%); }}
.orb {{ position: absolute; border-radius: 50%; }}
.o1 {{ width: 620px; height: 620px; left: -220px; top: -260px; background: radial-gradient(circle, rgba(129,140,248,.40), transparent 70%); }}
.o2 {{ width: 420px; height: 420px; right: 40px; top: -120px; background: radial-gradient(circle, rgba(245,158,11,.30), transparent 70%); }}
.o3 {{ width: 520px; height: 520px; right: -60px; bottom: -300px; background: radial-gradient(circle, rgba(165,180,252,.35), transparent 70%); }}
.dots {{ position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.14) 1.4px, transparent 1.4px); background-size: 24px 24px;
  -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,.8), transparent 70%); }}
.copy {{ position: absolute; left: 56px; top: 70px; width: 500px; z-index: 5; }}
.pill {{ display: inline-flex; align-items: center; gap: 12px; background: #fff; padding: 8px 22px 8px 10px; border-radius: 20px;
  box-shadow: 0 12px 28px rgba(15,23,42,.3); }}
.pill svg {{ width: 56px; height: 56px; }}
.word {{ font-size: 42px; font-weight: 800; letter-spacing: -1px; }} .zee {{ color: #4F46E5; }} .prep {{ color: #0F172A; }}
h1 {{ margin-top: 26px; font-size: 64px; line-height: 1.02; font-weight: 800; letter-spacing: -1.5px; color: #fff; }}
h1 span {{ color: #F59E0B; }}
p {{ margin-top: 16px; font-size: 22px; font-weight: 600; color: rgba(255,255,255,.82); letter-spacing: -.2px; }}
.phone {{ position: absolute; left: 700px; top: 54px; width: 270px; height: 560px; border-radius: 40px; padding: 9px;
  background: linear-gradient(155deg, #334155, #0F172A 35%, #1E293B 70%, #0F172A); transform: rotate(7deg);
  box-shadow: 0 40px 80px -10px rgba(10,12,32,.8); z-index: 3; }}
.screen {{ width: 100%; height: 100%; border-radius: 32px; overflow: hidden; background: #E2E8F0; }}
.screen img {{ width: 100%; display: block; }}
.mascot {{ position: absolute; left: 520px; bottom: -6px; height: 455px; z-index: 6; filter: drop-shadow(0 18px 26px rgba(10,12,32,.55)); }}
</style></head><body><div class="canvas">
<div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div><div class="dots"></div>
<div class="copy">
  <div class="pill">{build_logo_svg()}<div class="word"><span class="zee">Zee</span><span class="prep">Prep</span></div></div>
  <h1>Ace Your<br><span>Board Exams</span></h1>
  <p>Pre-boards, practice and progress in one app</p>
</div>
<div class="phone"><div class="screen"><img src="{file_to_data_uri(RAW_DIR / 'report.png')}"></div></div>
<img class="mascot" src="{file_to_data_uri(BUILD_DIR / 'mascot-happy.png')}">
</div></body></html>"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=find_chromium_executable())
    page = browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    page_path = BUILD_DIR / "html" / "feature.html"  # next to fonts/, so relative font URLs resolve
    page_path.write_text(html, encoding="utf-8")
    page.goto(page_path.as_uri(), wait_until="load")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(800)
    page.screenshot(path=str(OUT), clip={"x": 0, "y": 0, "width": W, "height": H})
    browser.close()

im = Image.open(OUT).convert("RGB")  # Play rejects alpha channels
assert im.size == (W, H), im.size
im.save(OUT, optimize=True)
print(OUT.name, im.size, im.mode, OUT.stat().st_size, "bytes")
