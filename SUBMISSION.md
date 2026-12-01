# Submission package — OOBE Protocol bounty (Superteam Earn)

**Bounty:** Build an Autonomous Capital Agent on Solana & Compete for $500 in Rewards
**Listing:** https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards
**Deadline:** Dec 24, 2026, 10:59 PM UTC · **Winner announcement:** Jan 10, 2027

## Reward structure (as published on the listing — corrected)

> ⚠️ Correction vs the early summary: the listing's real structure is **Main 250 USDC (1st 125 / 2nd 75 / 3rd 50)**, **MultiHopper side track 125 USDC** (60 volume / 40 transfers / 25 integration), **Ace Data Cloud side track $125 total value** (75 USDC + $50 Ace credits). There is **no** "Best Trading Strategy" or "Best Social Trading / Copy Trading Agent" side track in the listing — those names came from an incorrect summary.

## What is ready (this repo)

| Item | Status | Link / location |
|---|---|---|
| Working agent (TS/Node) | ✅ Done, tested | `src/` — 20 unit tests pass, `tsc` clean |
| Strategy + honest backtest | ✅ Done | `STRATEGY.md`, `data/backtest-report.json` — 30d hourly, -0.61% vs -22.83% B&H, 12 trades |
| Own MCP server (5 tools) | ✅ Done, verified | `src/mcp-server.ts` — handshake + tools/list verified live |
| Live dashboard | ✅ Done, verified | `src/dashboard.ts` — `/api/status` + HTML verified live; static snapshot `docs/demo.html` |
| Devnet portfolio reader | ✅ Done | fresh devnet-only keypair, 0 SOL, no real funds |
| Demo transcript | ✅ Done | `demo/terminal-demo.txt` (real run, 2026-12-01) |
| Deployment (free) | ✅ Ready | `render.yaml` (Render free tier) + `Dockerfile` |
| GitHub repo | ⏳ Prepared locally, **not yet pushed** | CLI push impossible from this VM (`gh` not logged in, no credentials on the machine). Ready for browser upload: `~/workspace/superteam/oobe-agent-upload.zip` (git archive of the full tracked tree, see "Browser steps" below) |
| Demo video file | ✅ Done | `demo/oobe-agent-demo.mp4` — 1280×720, 30 fps, 2:45, 1.6 MB, silent. Generated 2026-12-02 with `demo/make-video.py` (PIL slides + matplotlib chart) from the real numbers in `data/backtest-report.json` and `demo/terminal-demo.txt`. Frames visually verified. No invented results. |

## Suggested submission

- **Title:** OOBE Agent — Autonomous Capital Agent on Solana (paper trading + MCP server)
- **Description:** A working TypeScript/Node autonomous capital agent for SOL/USDC: dual-regime EMA/RSI strategy with a programmable guardrail mandate, paper-trading engine, devnet portfolio tracking, OOBE SAP MCP client (free tools), its own MCP server, and a live dashboard. Backtested 30d hourly: -0.61% vs -22.83% buy-and-hold, max drawdown 1.67%, 12 trades. Paper trading only, devnet only, no real funds.
- **Links:** repo `https://github.com/queenxaz/oobe-agent` (pending creation — see browser steps) · demo dashboard `https://queenxaz.github.io/oobe-agent/demo.html` (pending GitHub Pages enable) · demo video `demo/oobe-agent-demo.mp4` (in the repo; 2:45, real numbers only) · demo transcript (`demo/terminal-demo.txt`)
- **Agent wallet (devnet, paper only):** `EVDrBcH1sH2S4GfVfmRH5ZvqLvmPmvpKt8qVumnKijF9` (fresh devnet keypair, 0 SOL — never funded, never mainnet)

## REPO-ONLY PATH — what this submission is (and is not)

The owner chose **"Submit repo saja (tanpa dana)"** (2026-12-02). This submission is:

- ✅ A working TypeScript/Node autonomous capital agent (repo + demo video + dashboard snapshot), paper trading only, devnet only, no real funds.
- ❌ **NOT** a Steve Capital deployment, **NOT** a funded agent wallet, **NOT** Arena XP activity. The main track ranks on verified Arena XP, so this entry is honest engineering proof only and should not be expected to place on the main leaderboard. Do not claim otherwise in the submission text.

## Browser steps for the parent (repo creation + upload + Pages)

CLI push is impossible from this VM (`gh auth status`: not logged into any GitHub hosts; no credential helper, no stored token, no remote configured). Everything below needs the owner's logged-in browser.

1. **Create the repo:** github.com/new → owner `queenxaz`, name `oobe-agent`, Public, **do not** tick "Add a README" (the repo already has one) → Create repository.
2. **Upload the code:** on the empty repo page → "uploading an existing file" → drag in the unzipped contents of `oobe-agent-upload.zip` (34 tracked files, incl. `demo/oobe-agent-demo.mp4`, ~1.6 MB) — or drag the files from `~/workspace/superteam/oobe-agent/` excluding `node_modules/` and `dist/`. Commit directly to `main`. (GitHub web upload accepts the .mp4 binary.)
3. **Enable GitHub Pages (deployment link):** repo → Settings → Pages → "Build and deployment" → Source: **Deploy from a branch** → Branch: `main`, Folder: **/docs** → Save. After ~1–2 min the demo is live at `https://queenxaz.github.io/oobe-agent/demo.html` — verify it opens before submitting.
4. **Optional Render deploy (free tier):** render.com → New → Web Service → connect the `queenxaz/oobe-agent` repo → Render detects `render.yaml` (Blueprint) → choose the **Free** plan → Deploy. The live service URL becomes a second deployment link. (Needs a Render account sign-in; no card required for free tier.)
5. **Submit on Superteam Earn:** open the listing → Submit Now (costs **1 credit**; the account shows 3 credits) → title + description from "Suggested submission" above → links: repo URL, Pages demo URL, video file (link the repo path `demo/oobe-agent-demo.mp4`) → profile must have a Solana wallet address set. Keep the honest framing: this is the engineering proof; Steve Capital deploy + 20 USDC funding + Arena XP are **not** part of this entry.

## BLOCKERS — read before submitting

### A. The main track requires on-platform deployment + real capital (owner-only)
The listing's submission requirements are:
1. Deploy at least one autonomous agent on **Steve Capital** (steve.oobeprotocol.ai — sign in with Google/X, non-custodial wallet).
2. **Fund the agent wallet with at least 20 USDC or equivalent SOL** — real capital.
3. Generate verified activity through **Steve Arena** (Arena XP leaderboard is the main ranking input).
4. Provide agent details, wallet address, activity evidence + social posts tagging @OOBEonSol and @SteveCapitalOS.

This repo does **not** satisfy 1–3 by itself: it is the standalone engineering proof + demo. Steps 1–3 need the owner's own Steve Capital account and a decision to fund ≥ 20 USDC. No agent can do that step for the owner under a free-only / no-capital rule. **Do not submit claiming the repo alone meets the requirements** — the honest submission is "repo + demo + a Steve Capital agent deployed by the owner, with Arena activity".

### B. GitHub repo not yet created (no auth in this environment)
`gh` is not logged in here, so `queenxaz/oobe-agent` could not be created or pushed from this machine — verified 2026-12-02 (`gh auth status`: "You are not logged into any GitHub hosts"; no credential helper, no stored token, no remote). The repo is prepared locally with a full commit history, and a ready-to-upload archive exists at `~/workspace/superteam/oobe-agent-upload.zip` (git archive of the tracked tree). To finish: follow "Browser steps" above (create repo + web upload + enable Pages).

### C. Side tracks are not reachable for free
- **MultiHopper ($125):** requires qualifying transactions through Steve Capital on Solana **mainnet** — real capital. Blocked under no-capital rules.
- **Ace Data Cloud ($125):** requires **five paid service requests using purchased Ace credits** — paid. Blocked under free-only rules.

### D. SAP MCP live session could not be established from this VM
Verified 2026-12-01: `GET /health` → 200, `GET /tool-catalog.json` → 453 tools (96 free). But `POST /mcp` (initialize) returns no data within 12–25s, both via raw JSON-RPC and via the official `@modelcontextprotocol/sdk` client (connect timed out at 25s). Likely the sandbox egress proxy vs the server's long-lived SSE stream. The agent handles this gracefully (falls back to CoinGecko, reports the probe). On a normal machine / Render deployment the MCP client will likely connect — re-run `pnpm probe` after deploying to confirm.

## Checklist for the owner
- [x] Agent built + tested (20/20 tests, backtest honest)
- [x] Demo video produced (`demo/oobe-agent-demo.mp4`, 2:45, real numbers)
- [x] Upload archive ready (`~/workspace/superteam/oobe-agent-upload.zip`)
- [ ] Create GitHub repo `queenxaz/oobe-agent` (browser, github.com/new)
- [ ] Upload the archive contents via web UI to `main`
- [ ] Enable GitHub Pages (`main` branch, `/docs` folder) → verify `https://queenxaz.github.io/oobe-agent/demo.html`
- [ ] Optional: deploy to Render free tier via `render.yaml`
- [ ] Post on X tagging @OOBEonSol + @SteveCapitalOS with agent details (optional for repo-only path)
- [ ] Submit on Superteam Earn (costs 1 credit; needs the owner's Superteam profile + Solana wallet) — with the honest repo-only framing above
- [ ] NOT in this path: 20 USDC funding + Steve Capital deployment (Blocker A) — owner explicitly chose repo-only
