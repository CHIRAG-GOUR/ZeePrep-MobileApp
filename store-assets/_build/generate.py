"""Generate 6 Google Play Store phone screenshots (1080x1920, 24-bit RGB PNG)
and a side-by-side contact sheet (_preview.png).

Usage:
    python store-assets/_build/generate.py
"""
from __future__ import annotations

import base64
import html
import io
import json
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STORE_DIR = ROOT / "store-assets"
RAW_DIR = STORE_DIR / "raw"
OUT_DIR = STORE_DIR / "phone"
BUILD_DIR = STORE_DIR / "_build"
HTML_DIR = BUILD_DIR / "html"
FONTS_CSS_PATH = BUILD_DIR / "fonts" / "fonts.css"
CONFIG_PATH = STORE_DIR / "breakouts.json"

CANVAS_W = 1080
CANVAS_H = 1920
PHONE_W = 840
PHONE_H = 1720
PHONE_BEZEL = 13
SCREEN_W = PHONE_W - PHONE_BEZEL * 2  # 814px
MAX_FILE_BYTES = 8 * 1024 * 1024


def file_to_data_uri(path: Path) -> str:
    data = path.read_bytes()
    b64 = base64.b64encode(data).decode("ascii")
    return f"data:image/png;base64,{b64}"


def pil_to_data_uri(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def crop_breakout(raw_path: Path, crop: list[float] | None) -> tuple[str, int, int] | None:
    """Crop normalized [x, y, w, h] from raw_path and return (data_uri, target_w, target_h)
    scaled at 1.15x relative to the in-phone screen width (814px), clamped inside 64px safe margins.
    """
    if not crop or len(crop) != 4:
        return None
    nx, ny, nw, nh = [float(v) for v in crop]
    if nw <= 0 or nh <= 0:
        return None
    with Image.open(raw_path) as im:
        im = im.convert("RGB")
        rw, rh = im.size
        left = max(0, min(rw - 1, int(round(nx * rw))))
        top = max(0, min(rh - 1, int(round(ny * rh))))
        right = max(left + 1, min(rw, int(round((nx + nw) * rw))))
        bottom = max(top + 1, min(rh, int(round((ny + nh) * rh))))
        cropped = im.crop((left, top, right, bottom))
        cw, ch = cropped.size
        # In-phone rendered width of this crop = (cw / rw) * SCREEN_W
        # Breakout card target width = 1.15x in-phone width, clamped to max safe width
        in_phone_w = (cw / rw) * SCREEN_W
        target_w = int(round(in_phone_w * 1.15))
        max_card_content_w = 952 - 32  # 1080 - 2*64 safe margin - 2*16 card padding
        if target_w > max_card_content_w:
            target_w = max_card_content_w
        target_h = int(round(target_w * (ch / cw)))
        return pil_to_data_uri(cropped), target_w, target_h


def build_logo_svg() -> str:
    # Matches web/src/app/icon.svg + ZeePrepLaunchScreen.tsx:
    # Rounded indigo square (#4F46E5 -> #4338CA), amber graduation cap (#F59E0B -> #D97706), navy "Z" (#1E1B4B)
    return """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="76" height="76" aria-hidden="true">
      <defs>
        <linearGradient id="zpBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4F46E5"/>
          <stop offset="60%" stop-color="#4338CA"/>
          <stop offset="100%" stop-color="#3730A3"/>
        </linearGradient>
        <linearGradient id="zpAmberGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#D97706"/>
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="472" height="472" rx="118" fill="url(#zpBgGrad)"/>
      <rect x="28" y="28" width="456" height="456" rx="110" fill="none" stroke="#818CF8" stroke-width="8" stroke-opacity="0.45"/>
      <polygon points="256,104 406,180 256,256 106,180" fill="url(#zpAmberGrad)"/>
      <path d="M164,216 L164,282 C164,324 204,350 256,350 C308,350 348,324 348,282 L348,216 L256,262 Z" fill="#FFFFFF" fill-opacity="0.96"/>
      <path d="M198,166 L314,166 L222,248 L314,248" fill="none" stroke="#1E1B4B" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M396,98 C396,120 412,136 434,136 C412,136 396,152 396,174 C396,152 380,136 358,136 C380,136 396,120 396,98 Z" fill="#FFFFFF" fill-opacity="0.92"/>
    </svg>
    """.strip()


def render_slide_html(slide: dict, fonts_css: str) -> str:
    raw_file = slide["rawFile"]
    raw_path = RAW_DIR / raw_file
    raw_exists = raw_path.is_file()

    headline_html = "<br>".join(slide["headlineLines"])
    subline_html = html.escape(slide["subline"])
    tilt = float(slide["tiltDeg"])
    offset_x = int(slide["phoneOffsetX"])
    phone_left = (CANVAS_W - PHONE_W) // 2 + offset_x

    # Header block
    if slide.get("showBrandHeader"):
        brand_html = f"""
        <div class="brand-pill">
          {build_logo_svg()}
          <div class="wordmark">
            <span class="zee">Zee</span><span class="prep">Prep</span>
          </div>
        </div>
        """
        header_class = "header-zone has-brand"
    else:
        brand_html = ""
        header_class = "header-zone"

    # Phone screen content: real screenshot OR clearly labelled grey placeholder
    if raw_exists:
        raw_uri = file_to_data_uri(raw_path)
        screen_inner_html = f'<img class="raw-screen" src="{raw_uri}" alt="{html.escape(slide["screenName"])}"/>'
    else:
        screen_inner_html = f"""
        <div class="placeholder-screen">
          <div class="ph-top-strip">
            <span class="ph-tag">REAL APP SCREEN SLOT</span>
            <span class="ph-file-chip">store-assets/raw/{html.escape(raw_file)}</span>
          </div>
          <div class="ph-center-guide">
            <div class="ph-dashed-area">
              <div class="ph-icon-box">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="5" y="2" width="14" height="20" rx="2.5"></rect>
                  <line x1="12" y1="18" x2="12.01" y2="18"></line>
                  <path d="M8.5 11.5L11 9l2.5 2.5L16 9"></path>
                </svg>
              </div>
              <div class="ph-badge">MISSING SCREENSHOT</div>
              <div class="ph-title">{html.escape(slide["screenName"])}</div>
              <div class="ph-filename">store-assets/raw/{html.escape(raw_file)}</div>
              <div class="ph-desc">{html.escape(slide["screenHint"])}</div>
              <div class="ph-specs">Portrait PNG &bull; Phone Screen Capture &bull; No Mock UI</div>
            </div>
          </div>
        </div>
        """

    # Breakout card content: exact pixel crop at 1.15x OR clearly labelled grey placeholder
    bo = slide["breakout"]
    side = bo["side"]  # "left" or "right"
    bo_top = int(bo["topPx"])
    side_rule = f"{side}: 64px;"
    bo_tilt = "-1.5deg" if side == "left" else "1.5deg"

    crop_result = crop_breakout(raw_path, bo.get("crop")) if raw_exists else None
    if crop_result is not None:
        crop_uri, crop_w, crop_h = crop_result
        card_style = f"top: {bo_top}px; {side_rule} width: {crop_w + 24}px; transform: rotate({bo_tilt});"
        breakout_html = f"""
        <div class="breakout-card breakout-real" style="{card_style}">
          <img src="{crop_uri}" width="{crop_w}" height="{crop_h}" alt="{html.escape(bo['label'])}"/>
        </div>
        """
    else:
        bo_w = int(bo["widthPx"])
        bo_h = int(bo["placeholderHeightPx"])
        status_note = (
            f"Set crop coords in breakouts.json for {raw_file}"
            if raw_exists
            else f"Lifted 1.15x from {raw_file}"
        )
        card_style = f"top: {bo_top}px; {side_rule} width: {bo_w}px; min-height: {bo_h}px; transform: rotate({bo_tilt});"
        breakout_html = f"""
        <div class="breakout-card breakout-placeholder" style="{card_style}">
          <div class="bo-ph-inner">
            <div class="bo-ph-top">
              <span class="bo-ph-pill">BREAKOUT &bull; 1.15x</span>
              <span class="bo-ph-file">{html.escape(raw_file)}</span>
            </div>
            <div class="bo-ph-title">{html.escape(bo["label"])}</div>
            <div class="bo-ph-desc">{html.escape(status_note)}</div>
          </div>
        </div>
        """

    mascot_png = BUILD_DIR / f"mascot-{slide.get('mascot', 'happy')}.png"
    mascot_html = f'<img class="mascot" src="{file_to_data_uri(mascot_png)}" alt=""/>' if mascot_png.is_file() else ""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=1080, initial-scale=1.0">
<title>{html.escape(slide["id"])}</title>
<style>
{fonts_css}

* {{
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}}

html, body {{
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: #1E1B4B;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}}

.canvas {{
  position: relative;
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  background: linear-gradient(148deg, #4F46E5 0%, #4338CA 34%, #2B2475 68%, #1E1B4B 100%);
}}

/* Atmospheric layered glows */
.orb {{
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}}

.orb-indigo-top {{
  width: 820px;
  height: 820px;
  top: -240px;
  left: -180px;
  background: radial-gradient(circle, rgba(129, 140, 248, 0.38) 0%, rgba(79, 70, 229, 0.14) 48%, transparent 72%);
}}

.orb-amber-top {{
  width: 720px;
  height: 720px;
  top: -120px;
  right: -210px;
  background: radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, rgba(217, 119, 6, 0.10) 45%, transparent 72%);
}}

.orb-amber-low {{
  width: 680px;
  height: 680px;
  bottom: 140px;
  left: -200px;
  background: radial-gradient(circle, rgba(245, 158, 11, 0.20) 0%, rgba(217, 119, 6, 0.06) 46%, transparent 74%);
}}

.orb-phone-halo {{
  width: 1040px;
  height: 1180px;
  top: 520px;
  left: 20px;
  background: radial-gradient(ellipse 66% 56% at 50% 48%, rgba(99, 102, 241, 0.46) 0%, rgba(79, 70, 229, 0.20) 46%, transparent 74%);
}}

.dot-grid {{
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.16) 1.5px, transparent 1.5px);
  background-size: 28px 28px;
  -webkit-mask-image: radial-gradient(ellipse 92% 82% at 50% 34%, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.28) 64%, transparent 98%);
  pointer-events: none;
}}

/* Top ~30% header zone inside 64px safe margin */
.header-zone {{
  position: relative;
  z-index: 10;
  padding: 126px 64px 0 64px;
}}

.header-zone.has-brand {{
  padding-top: 56px;
}}

.brand-pill {{
  display: inline-flex;
  align-items: center;
  gap: 14px;
  background: #FFFFFF;
  padding: 12px 30px 12px 14px;
  border-radius: 26px;
  margin-bottom: 20px;
  box-shadow: 0 14px 32px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(255, 255, 255, 0.4);
}}

.wordmark {{
  font-size: 56px;
  font-weight: 800;
  letter-spacing: -0.9px;
  line-height: 1;
}}

.wordmark .zee {{
  color: #4F46E5;
}}

.wordmark .prep {{
  color: #0F172A;
}}

.mascot {{
  position: absolute;
  left: 8px;
  bottom: 36px;
  height: 820px;
  z-index: 8;
  filter: drop-shadow(0 30px 40px rgba(10, 12, 32, 0.55));
}}

.headline {{
  font-size: 90px;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -1px;
  color: #FFFFFF;
}}

.headline .amber {{
  color: #F59E0B;
}}

.subline {{
  margin-top: 20px;
  font-size: 40px;
  font-weight: 600;
  line-height: 1.24;
  letter-spacing: -0.3px;
  color: rgba(255, 255, 255, 0.80);
  max-width: 900px;
  text-wrap: balance;
}}

/* Modern bezel-less Android phone mockup (78% width) */
.phone-wrapper {{
  position: absolute;
  top: 575px;
  left: {phone_left}px;
  width: {PHONE_W}px;
  height: {PHONE_H}px;
  transform-origin: 50% 22%;
  transform: rotate({tilt}deg);
  z-index: 5;
}}

.phone-chassis {{
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 64px;
  padding: {PHONE_BEZEL}px;
  background: linear-gradient(155deg, #334155 0%, #0F172A 32%, #1E293B 68%, #0F172A 100%);
  box-shadow:
    0 52px 104px -14px rgba(10, 12, 32, 0.78),
    0 24px 52px -12px rgba(30, 27, 75, 0.65),
    inset 0 0 0 2px rgba(255, 255, 255, 0.14);
}}

/* Hardware buttons on side rail */
.hw-btn {{
  position: absolute;
  right: -4px;
  width: 4px;
  border-radius: 0 3px 3px 0;
  background: #334155;
}}

.hw-vol {{
  top: 280px;
  height: 132px;
}}

.hw-pwr {{
  top: 446px;
  height: 76px;
}}

.phone-screen {{
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 51px;
  overflow: hidden;
  background: #E2E8F0;
}}

.raw-screen {{
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}}

/* Android punch-hole camera */
.punch-hole {{
  position: absolute;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #090D16;
  box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.35), inset 0 0 4px rgba(99, 102, 241, 0.45);
  z-index: 20;
}}

.punch-hole::after {{
  content: "";
  position: absolute;
  top: 5px;
  left: 6px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(129, 140, 248, 0.65);
}}

.screen-sheen {{
  position: absolute;
  inset: 0;
  background: linear-gradient(126deg, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0.0) 36%);
  pointer-events: none;
  z-index: 15;
}}

/* Clearly labelled grey placeholder when raw screenshot is missing */
.placeholder-screen {{
  width: 100%;
  height: 100%;
  background: linear-gradient(180deg, #E2E8F0 0%, #CBD5E1 100%);
  padding: 72px 34px 160px 34px;
  display: flex;
  flex-direction: column;
}}

.ph-top-strip {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  background: #F1F5F9;
  border: 1.5px solid #94A3B8;
  border-radius: 16px;
}}

.ph-tag {{
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #475569;
}}

.ph-file-chip {{
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 16px;
  font-weight: 700;
  color: #334155;
  background: #E2E8F0;
  padding: 6px 12px;
  border-radius: 10px;
}}

.ph-center-guide {{
  margin-top: 565px;
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}}

.ph-dashed-area {{
  width: 100%;
  background: rgba(241, 245, 249, 0.92);
  border: 3px dashed #94A3B8;
  border-radius: 28px;
  padding: 34px 30px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}}

.ph-icon-box {{
  width: 72px;
  height: 72px;
  border-radius: 20px;
  background: #E2E8F0;
  display: flex;
  align-items: center;
  justify-content: center;
}}

.ph-badge {{
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 1.2px;
  color: #475569;
  background: #CBD5E1;
  padding: 6px 14px;
  border-radius: 999px;
}}

.ph-title {{
  font-size: 32px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: #1E293B;
}}

.ph-filename {{
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  color: #334155;
  background: #E2E8F0;
  padding: 8px 16px;
  border-radius: 12px;
}}

.ph-desc {{
  font-size: 21px;
  font-weight: 500;
  line-height: 1.35;
  color: #475569;
  max-width: 540px;
}}

.ph-specs {{
  margin-top: 4px;
  font-size: 16px;
  font-weight: 700;
  color: #64748B;
}}

/* Breakout floating cards (1.15x, white, 24px radius, indigo shadow) */
.breakout-card {{
  position: absolute;
  z-index: 30;
  background: #FFFFFF;
  border-radius: 24px;
  box-shadow:
    0 32px 68px -12px rgba(30, 27, 75, 0.58),
    0 14px 32px -6px rgba(79, 70, 229, 0.42),
    0 0 0 1.5px rgba(79, 70, 229, 0.14);
}}

.breakout-real {{
  padding: 12px;
  overflow: hidden;
}}

.breakout-real img {{
  display: block;
  border-radius: 14px;
}}

.breakout-placeholder {{
  padding: 16px;
  display: flex;
}}

.bo-ph-inner {{
  width: 100%;
  background: #F1F5F9;
  border: 2.5px dashed #94A3B8;
  border-radius: 16px;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
}}

.bo-ph-top {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}}

.bo-ph-pill {{
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.9px;
  color: #4338CA;
  background: #EEF2FF;
  padding: 5px 11px;
  border-radius: 999px;
}}

.bo-ph-file {{
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 14px;
  font-weight: 700;
  color: #475569;
}}

.bo-ph-title {{
  font-size: 27px;
  font-weight: 800;
  letter-spacing: -0.4px;
  color: #0F172A;
  line-height: 1.15;
}}

.bo-ph-desc {{
  font-size: 17px;
  font-weight: 600;
  color: #64748B;
  line-height: 1.3;
}}
</style>
</head>
<body>
  <div class="canvas">
    <div class="orb orb-indigo-top"></div>
    <div class="orb orb-amber-top"></div>
    <div class="orb orb-amber-low"></div>
    <div class="orb orb-phone-halo"></div>
    <div class="dot-grid"></div>

    <div class="{header_class}">
      {brand_html}
      <h1 class="headline">{headline_html}</h1>
      <p class="subline">{subline_html}</p>
    </div>

    <div class="phone-wrapper">
      <div class="phone-chassis">
        <div class="hw-btn hw-vol"></div>
        <div class="hw-btn hw-pwr"></div>
        <div class="phone-screen">
          <div class="punch-hole"></div>
          {screen_inner_html}
          <div class="screen-sheen"></div>
        </div>
      </div>
    </div>

    {mascot_html}
    {breakout_html}
  </div>
</body>
</html>
"""


def strip_alpha_and_save(png_path: Path) -> tuple[tuple[int, int], str, int]:
    """Ensure PNG is 24-bit RGB (no alpha channel) and exact 1080x1920."""
    with Image.open(png_path) as im:
        if im.size != (CANVAS_W, CANVAS_H):
            raise RuntimeError(f"{png_path.name}: expected {(CANVAS_W, CANVAS_H)}, got {im.size}")
        if im.mode != "RGB":
            if im.mode in ("RGBA", "LA") or ("transparency" in im.info):
                bg = Image.new("RGB", im.size, (30, 27, 75))
                rgba = im.convert("RGBA")
                bg.paste(rgba, mask=rgba.split()[3])
                rgb = bg
            else:
                rgb = im.convert("RGB")
            rgb.save(png_path, format="PNG", optimize=True)
        else:
            im.save(png_path, format="PNG", optimize=True)

    with Image.open(png_path) as check:
        return check.size, check.mode, png_path.stat().st_size


def build_contact_sheet(slide_outputs: list[Path], preview_path: Path) -> tuple[tuple[int, int], str, int]:
    """Build a crisp side-by-side contact sheet of all 6 screenshots."""
    thumb_w = 340
    thumb_h = int(round(thumb_w * (CANVAS_H / CANVAS_W)))  # 604px
    gap = 28
    pad_x = 48
    pad_top = 88
    pad_bottom = 68

    sheet_w = pad_x * 2 + len(slide_outputs) * thumb_w + (len(slide_outputs) - 1) * gap
    sheet_h = pad_top + thumb_h + pad_bottom

    sheet = Image.new("RGB", (sheet_w, sheet_h), (15, 23, 42))
    draw = ImageDraw.Draw(sheet)

    try:
        title_font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 28)
        label_font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 19)
    except Exception:
        title_font = ImageFont.load_default()
        label_font = ImageFont.load_default()

    draw.text(
        (pad_x, 28),
        "ZeePrep Play Store Phone Screenshots (6 x 1080x1920, 24-bit RGB)",
        fill=(248, 250, 252),
        font=title_font,
    )

    for idx, p in enumerate(slide_outputs):
        x = pad_x + idx * (thumb_w + gap)
        y = pad_top
        with Image.open(p) as im:
            thumb = im.convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        # Subtle indigo frame around each thumbnail
        draw.rectangle([x - 2, y - 2, x + thumb_w + 1, y + thumb_h + 1], outline=(79, 70, 229), width=2)
        sheet.paste(thumb, (x, y))
        draw.text((x, y + thumb_h + 16), p.name, fill=(203, 213, 225), font=label_font)

    sheet.save(preview_path, format="PNG", optimize=True)
    with Image.open(preview_path) as check:
        return check.size, check.mode, preview_path.stat().st_size


def find_chromium_executable() -> str | None:
    local_app = Path(os.environ.get("LOCALAPPDATA", ""))
    ms_pw = local_app / "ms-playwright"
    if ms_pw.is_dir():
        for pattern in ("chromium-*/chrome-win64/chrome.exe", "chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe"):
            matches = sorted(ms_pw.glob(pattern), reverse=True)
            if matches:
                return str(matches[0])
    for candidate in (
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ):
        if Path(candidate).is_file():
            return candidate
    return None


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    HTML_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    fonts_css = FONTS_CSS_PATH.read_text(encoding="utf-8") if FONTS_CSS_PATH.is_file() else ""

    outputs: list[Path] = []
    missing_raw: list[str] = []
    exe_path = find_chromium_executable()

    with sync_playwright() as p:
        launch_kwargs: dict = {"headless": True}
        if exe_path:
            launch_kwargs["executable_path"] = exe_path
        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport={"width": CANVAS_W, "height": CANVAS_H},
            device_scale_factor=1,
        )
        page = context.new_page()

        for slide in config["slides"]:
            raw_path = RAW_DIR / slide["rawFile"]
            if not raw_path.is_file():
                missing_raw.append(slide["rawFile"])

            html_str = render_slide_html(slide, fonts_css)
            html_path = HTML_DIR / f"{slide['id']}.html"
            html_path.write_text(html_str, encoding="utf-8")

            out_path = OUT_DIR / slide["output"]
            page.goto(html_path.as_uri(), wait_until="load")
            font_ok = page.evaluate("""async () => {
                await document.fonts.ready;
                return document.fonts.check('800 90px "Plus Jakarta Sans"');
            }""")
            if not font_ok:
                print(f"WARNING: Plus Jakarta Sans 800 not confirmed for {slide['id']}")
            page.screenshot(path=str(out_path), omit_background=False)

            dims, mode, size_bytes = strip_alpha_and_save(out_path)
            assert dims == (CANVAS_W, CANVAS_H), f"Bad dims: {dims}"
            assert mode == "RGB", f"Alpha channel present! mode={mode}"
            assert size_bytes < MAX_FILE_BYTES, f"File too large: {size_bytes}"

            outputs.append(out_path)
            print(
                f"{out_path.name}: {dims[0]}x{dims[1]}, mode={mode}, "
                f"size={size_bytes:,} bytes ({size_bytes / 1024:.1f} KB), "
                f"raw={'FOUND' if raw_path.is_file() else 'MISSING'}"
            )

        browser.close()

    preview_path = OUT_DIR / "_preview.png"
    p_dims, p_mode, p_bytes = build_contact_sheet(outputs, preview_path)
    print(
        f"{preview_path.name}: {p_dims[0]}x{p_dims[1]}, mode={p_mode}, "
        f"size={p_bytes:,} bytes ({p_bytes / 1024:.1f} KB)"
    )

    if missing_raw:
        print("MISSING RAW SCREENSHOTS:", ", ".join(missing_raw))


if __name__ == "__main__":
    main()
