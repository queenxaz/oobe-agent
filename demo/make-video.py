#!/usr/bin/env python3
"""Generate the OOBE Agent demo video from REAL assets only.

Reads data/backtest-report.json + demo/terminal-demo.txt numbers (hard-coded
below only where they were verified from those files on 2026-12-01/02).
No invented results. Slides are rendered with PIL, the PnL chart with
matplotlib, assembled with ffmpeg. Output: demo/oobe-agent-demo.mp4
(1280x720, 30fps, ~2:30, silent).
"""
import json, subprocess, sys, textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path("/tmp/oobe-video-slides")
OUT.mkdir(parents=True, exist_ok=True)

from PIL import Image, ImageDraw, ImageFont
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

W, H = 1280, 720
BG = (13, 17, 23)
PANEL = (22, 27, 34)
TEXT = (230, 237, 243)
MUTED = (139, 148, 158)
GREEN = (20, 241, 149)
RED = (255, 123, 114)
PURPLE = (153, 69, 255)
GOLD = (210, 153, 34)

F_TITLE = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 58)
F_H = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 40)
F_BODY = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
F_SMALL = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24)
F_MONO = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 26)
F_MONO_SM = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 22)

report = json.loads((ROOT / "data" / "backtest-report.json").read_text())
# Round-trip PnL from the real trade log (SELL legs with pnl)
rt_pnls = [t["pnl"] for t in report["tradeLog"] if t["side"] == "SELL" and "pnl" in t]
assert len(rt_pnls) == 6, rt_pnls
assert abs(sum(rt_pnls) - report["realizedPnlUsdc"]) < 0.01

def slide(title, accent=GREEN):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 8], fill=accent)
    d.rectangle([60, 96, 1220, 98], fill=PANEL)
    d.text((60, 28), title, font=F_H, fill=TEXT)
    d.text((60, H - 44), "OOBE Agent  ·  Superteam Earn  ·  paper trading only, devnet only, no real funds",
           font=F_SMALL, fill=MUTED)
    return img, d

def body_lines(d, lines, x=80, y=140, gap=48, font=F_BODY):
    for text, color in lines:
        for ln in textwrap.wrap(text, width=62):
            d.text((x, y), ln, font=font, fill=color)
            y += gap
    return y

def save(img, name):
    p = OUT / name
    img.save(p)
    return p

slides = []  # (path, seconds)

# --- Slide 1: title (15s) ---
img, d = slide("OOBE Agent", PURPLE)
d.text((80, 190), "Autonomous Capital Agent", font=F_TITLE, fill=TEXT)
d.text((80, 260), "on Solana", font=F_TITLE, fill=GREEN)
body_lines(d, [
    ("Paper trading  ·  Devnet only  ·  No real funds", MUTED),
    ("Built for the OOBE Protocol / Steve Capital challenge", TEXT),
    ("on Superteam Earn — $500 USDC bounty", TEXT),
    ("TypeScript / Node  ·  Solana Agent Kit  ·  OOBE SAP MCP", MUTED),
], y=380)
slides.append((save(img, "s1.png"), 15))

# --- Slide 2: tests (20s) ---
img, d = slide("It is real — tests pass", GREEN)
body_lines(d, [
    ("$ pnpm test", GREEN),
    ("tests 20  ·  pass 20  ·  fail 0  (verified 2026-12-02)", TEXT),
    ("$ tsc --noEmit  →  clean", TEXT),
    ("$ pnpm build  →  clean", TEXT),
    ("Strategy, paper engine, MCP server, dashboard —", MUTED),
    ("all covered by the 20 unit tests.", MUTED),
], y=150)
slides.append((save(img, "s2.png"), 20))

# --- Slide 3: backtest + real chart (35s) ---
plt.rcParams.update({"figure.facecolor": "#0d1117", "axes.facecolor": "#0d1117",
                     "axes.edgecolor": "#8b949e", "text.color": "#e6edf3",
                     "xtick.color": "#8b949e", "ytick.color": "#8b949e"})
fig, ax = plt.subplots(figsize=(5.6, 3.1), dpi=150)
colors = [GREEN if v >= 0 else RED for v in rt_pnls]
bars = ax.bar(range(1, 7), rt_pnls, color=[f"#{c[0]:02x}{c[1]:02x}{c[2]:02x}" for c in colors])
ax.axhline(0, color="#8b949e", linewidth=1)
for b, v in zip(bars, rt_pnls):
    ax.text(b.get_x() + b.get_width() / 2, v + (12 if v >= 0 else -22),
            f"{v:+.0f}", ha="center", fontsize=10, color="#e6edf3")
ax.set_title("Round-trip PnL (USDC) — 6 round trips, Nov 2026", fontsize=11, color="#e6edf3")
ax.set_xlabel("round trip", fontsize=10)
ax.set_ylabel("USDC", fontsize=10)
ax.set_xticks(range(1, 7))
fig.tight_layout()
chart = OUT / "chart.png"
fig.savefig(chart, facecolor="#0d1117")
plt.close(fig)

img, d = slide("Backtest — honest numbers", GREEN)
chart_img = Image.open(chart).resize((560, 310))
img.paste(chart_img, (660, 150))
body_lines(d, [
    ("30 days, 721 hourly bars", TEXT),
    ("2026-11-01 → 2026-12-01", MUTED),
    ("SOL $94.85 → $73.19", TEXT),
    ("Strategy  -0.61%   vs   buy-and-hold  -22.83%", GREEN),
    ("12 trades  ·  win rate 33.3%", TEXT),
    ("Max drawdown 1.67%  ·  profit factor 0.83", TEXT),
    ("Fees paid $29.86  ·  final NAV $9,938.79", TEXT),
    ("Capital preservation — not an edge.", GOLD),
], x=80, y=150, gap=44, font=F_BODY)
slides.append((save(img, "s3.png"), 35))

# --- Slide 4: live loop (25s) ---
img, d = slide("Live loop — 3 ticks, paper mode", GREEN)
body_lines(d, [
    ("[tick 1–3]  price $73.19  ·  uptrend  ·  RSI 57.0", TEXT),
    ("uptrend but no pullback setup → no trade", MUTED),
    ("NAV $10,000.00  ·  0 trades  ·  0.00%", TEXT),
    ("", TEXT),
    ("OOBE SAP MCP probe (honest):", GREEN),
    ("catalog reachable — 453 tools, 96 free", TEXT),
    ("live session timed out after 25s from this VM —", MUTED),
    ("agent falls back to CoinGecko and reports it.", MUTED),
], y=150)
slides.append((save(img, "s4.png"), 25))

# --- Slide 5: MCP server + dashboard (20s) ---
img, d = slide("The agent is itself an MCP server", PURPLE)
body_lines(d, [
    ("5 tools, verified live via handshake + tools/list:", TEXT),
    ("oobe_get_portfolio", GREEN),
    ("oobe_get_signal", GREEN),
    ("oobe_get_performance", GREEN),
    ("oobe_paper_trade", GREEN),
    ("oobe_get_mandate", GREEN),
    ("Dashboard: live /api/status + static snapshot docs/demo.html", MUTED),
], y=150, font=F_MONO)
slides.append((save(img, "s5.png"), 20))

# --- Slide 6: guardrails (20s) ---
img, d = slide("Guardrails decide — not discretion", GREEN)
body_lines(d, [
    ("Max position  25% of NAV  ·  Risk  1% of NAV / trade", TEXT),
    ("Stop-loss -4%  ·  Take-profit +8%  ·  Trend-flip exit", TEXT),
    ("Daily loss cap 3% of NAV → trading halts", TEXT),
    ("Max 6 trades / day  ·  5-min cooldown", TEXT),
    ("Simulated fee / slippage  0.1% per fill", MUTED),
    ("Devnet wallet: EVDrBcH1…ijF9  ·  0 SOL, never funded", MUTED),
], y=150)
slides.append((save(img, "s6.png"), 20))

# --- Slide 7: close (15s) ---
img, d = slide("What this submission is", GOLD)
body_lines(d, [
    ("Engineering proof: working repo + demo.", TEXT),
    ("Paper trading only, devnet only, no real funds.", TEXT),
    ("", TEXT),
    ("Steve Capital deploy + 20 USDC funding + Arena XP", MUTED),
    ("is a separate, owner-only step — not claimed here.", MUTED),
    ("Repo: github.com/queenxaz/oobe-agent", GREEN),
], y=150)
slides.append((save(img, "s7.png"), 15))

total = sum(s for _, s in slides)
print(f"slides: {len(slides)}, total {total}s")

concat = OUT / "concat.txt"
with open(concat, "w") as f:
    for path, secs in slides:
        f.write(f"file '{path}'\nduration {secs}\n")
    f.write(f"file '{slides[-1][0]}'\n")  # concat demuxer needs last file repeated

mp4 = ROOT / "demo" / "oobe-agent-demo.mp4"
cmd = ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat),
       "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
       "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium",
       "-crf", "20", "-c:a", "aac", "-shortest", str(mp4)]
r = subprocess.run(cmd, capture_output=True, text=True)
print(r.stdout[-2000:] if r.stdout else "")
print(r.stderr[-2000:] if r.stderr else "")
if r.returncode != 0:
    sys.exit(f"ffmpeg failed ({r.returncode})")
print(f"wrote {mp4} ({mp4.stat().st_size} bytes)")
