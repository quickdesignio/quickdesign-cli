# @quickdesign/cli

[![npm](https://img.shields.io/npm/v/@quickdesign/cli.svg?color=cb3837&label=npm)](https://www.npmjs.com/package/@quickdesign/cli)
[![node](https://img.shields.io/node/v/@quickdesign/cli.svg?color=339933)](https://www.npmjs.com/package/@quickdesign/cli)
[![license](https://img.shields.io/npm/l/@quickdesign/cli.svg?color=blue)](./LICENSE)

Command-line interface for [QuickDesign](https://quickdesign.io) — built so anyone (or any Claude Code agent) can drive the full QuickDesign stack from a terminal:

- **Generate** AI images (GPT Image 2.5 Sunburst, Nano Banana 2.1 / 3, Seedream 5.5, Muse Image 2.0) and videos (**Seedance 2.5** / 2.0 reference-to-video, Flux 3, Gemini Omni Video, Kling 4.0 / 4.5, Muse Video 2.0, HappyWan, UGC) — start, poll, save to disk in one command.
- **Smart Ad Creator** — turn a product URL into a single concept ad, or fan out 16 concepts in parallel (Advantage+).
- **Spy Brands** — query the competitor ad library: per-brand ads, cross-brand winners, this-week trends.
- **Brand DNA** — scrape a website's colors / fonts / logo, or run the full Claude-streamed Brand DNA extraction (voice, audience, offer).
- **Designs** — list, fetch, download, or archive your saved creatives through the QuickDesign API.
- **Ship-ready** — JSON to stdout, diagnostics to stderr, exit codes for pipelines, optional `--human` pretty-print.

## Install

There are two ways to install. Pick whichever matches how you use Claude Code today.

### Option A — npm (CLI binary + skill bundle, classic)

```bash
npm install -g @quickdesign/cli
quickdesign init        # one-time bootstrap: doctor + skill + login
```

This installs the `quickdesign` binary AND copies the Claude Code skill into `~/.claude/skills/quickdesign/`. Best for standalone CLI users + scripted/CI use.

### Option B — Claude Code plugin marketplace

```text
# Inside Claude Code:
/plugin marketplace add ottasilver/quickdesign-cli
/plugin install quickdesign@quickdesign

# Still need the binary on PATH for actual generation:
npm install -g @quickdesign/cli
```

The plugin distributes the skill (`SKILL.md` + `references/` + `pipelines/` + `models/`) under `~/.claude/plugins/quickdesign/`. New skill versions reach you whenever you run `/plugin marketplace update` — no manual `quickdesign init --skill-only --force` required. The `quickdesign` binary itself still ships via npm; the plugin keeps distribution lean by not bundling node binaries.

If you already used Option A, you can keep it — the plugin install lives alongside `~/.claude/skills/quickdesign/` without conflict. For a clean switch: `rm -rf ~/.claude/skills/quickdesign` after the plugin is installed.

Requires Node.js ≥ 18.17 either way.

> **`init` does NOT run automatically after `npm install`.** That would break CI/scripted installs and silently mutate `~/.claude/skills/` without consent. You run it once, on purpose, the first time you use the CLI on a machine. After that, every `quickdesign …` call just works.

`quickdesign init` does three things, each independently skippable:

1. **Doctor** — checks for `ffmpeg` / `ffprobe` (needed for multi-segment video pipelines). Warns + prints install hints if missing; never blocks.
2. **Skill install** — copies the bundled Claude Code skill into `~/.claude/skills/quickdesign/`. Refuses to overwrite existing files unless `--force`.
3. **Auth login** — device login: prints a code you approve in the browser (works over SSH and in containers; see [Authentication](#authentication)).

```bash
quickdesign init                       # full bootstrap
quickdesign init --skill-only          # just install the skill
quickdesign init --no-skill            # skip skill, just doctor + login
quickdesign init --no-auth             # CI / scripted setups
quickdesign init --no-doctor           # skip ffmpeg check
quickdesign init --force               # overwrite existing skill files
quickdesign init --skill-dir ~/my/skills/quickdesign   # custom target
```

For one-shot use without a global install:

```bash
npx -y @quickdesign/cli init
```

## Quickstart

```bash
# After `quickdesign init` you're already logged in. Verify:
quickdesign whoami

# --- Spy Brands ---------------------------------------------------------
quickdesign spy brands --search "Kizik" --human
quickdesign spy brand-ads <brand-id> --status active --sort most_impressions --limit 5

# --- Image: studio shot, save to disk -----------------------------------
quickdesign image generate \
  --prompt "studio photo of a silver bracelet on white background" \
  --model nano-banana-2 --wait -o ./bracelet.jpg

# --- Video: Seedance 2.5 with two reference images ----------------------
quickdesign video generate --provider seedance --model seedance-2.5 \
  --reference-image https://cdn.example.com/bracelet.jpg \
  --reference-image https://cdn.example.com/model.jpg \
  --prompt "@Image2 wearing @Image1, slow catwalk" \
  --aspect-ratio 9:16 --duration 5 --wait -o ./catwalk.mp4

# --- Smart Ad Creator: 16 concepts in parallel --------------------------
quickdesign ad-creator advantage-plus \
  --product-url https://kizik.com/products/bowen-black --wait -o ./ads
ls ./ads/   # one .jpg per completed concept

# --- Templates ----------------------------------------------------------
quickdesign template list --tag Trending --limit 10 --human

# --- Brand DNA (Claude-streamed) ----------------------------------------
quickdesign brand dna https://kizik.com

# --- Your designs -------------------------------------------------------
quickdesign design list --limit 10
quickdesign design download <id> -o ./out.jpg
quickdesign tag add 85725 85330 --tag winner      # your team's tags (created if missing)
quickdesign design list --tag winner --tag yüzük  # your designs carrying both
```

## Authentication

```bash
quickdesign login
```

prints a short code and a link (`https://app.quickdesign.io/device`). Open the link on any device where you are signed in to QuickDesign — the same machine or your laptop when the CLI runs over SSH, in a container, or inside Claude Code (`! quickdesign login`) — check the code matches, and approve. The CLI then keeps its own session in `~/.config/quickdesign/auth.json` (0600): the access token renews itself, and the session stays signed in as long as you use it at least once every 90 days. Signing out of the web app does not sign out the CLI.

```bash
quickdesign whoami                 # who, session kind, live check
quickdesign auth token             # a valid access token for scripts (renews if needed)
quickdesign logout                 # revokes the session and deletes auth.json
```

For scripts, use `quickdesign auth token` rather than reading `auth.json` — the stored access token lives an hour and is renewed on use.

For CI, pass a token instead (it is used until it expires and never renewed):

```bash
QUICKDESIGN_TOKEN=<access token> quickdesign spy brands
# or
quickdesign login --token <access token>
cat my-token.txt | quickdesign login --token-stdin
```

Upgrading from 0.16 or earlier: your old login keeps working until it expires, then commands say `Session ended — run quickdesign login` once.

Inspect the config (tokens are hidden):

```bash
quickdesign auth config show
quickdesign auth config set baseUrl http://localhost:3001   # local dev
```

## Environment variables

| Variable                        | Purpose                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| `QUICKDESIGN_BASE_URL`          | Override API base URL (default `https://app.quickdesign.io`)                                        |
| `QUICKDESIGN_TOKEN`             | Override the stored token (takes precedence over `auth.json`)                                       |
| `QUICKDESIGN_NO_BROWSER`        | Set to `1` to never open a browser during `login` (the printed link always works) |

## Commands

### `init` — bootstrap

| Command | Notes |
| --- | --- |
| `init [--force] [--skill-only] [--no-skill] [--no-auth] [--no-doctor] [--skill-dir <path>]` | One-shot setup: ffmpeg doctor + bundled Claude Code skill + login |

### `auth`

| Command                      | Notes                                              |
| ---------------------------- | -------------------------------------------------- |
| `login` | Device login — prints a code to approve in the browser (CI: `--token`, `--token-stdin`) |
| `logout`                     | Revoke the session and delete the stored token     |
| `whoami`                     | Show the active user, token expiry, live ping      |
| `auth token`                 | Print a valid access token (renews the session) — for scripts |
| `auth config show|get|set|path` | Inspect / tweak the config file (tokens are hidden) |

### `spy` — Spy Brands

| Command | Notes |
| --- | --- |
| `brands [--search] [--limit]` | List / search brands |
| `brand <brandId>` | Fetch one brand |
| `brand-ads <brandId> [--status] [--sort] [--limit]` | List a brand's ads |
| `best-ads [--limit] [--category-id] [--status]` | Top ads cross-brand |
| `search <query>` | Convenience alias for brand search |
| `for-you` | Personalized feed (auth required) |
| `trending` | Trending feed |

### `image`

| Command | Notes |
| --- | --- |
| `generate --prompt … [--model] [--wait] [-o path]` | Async start + optional poll + optional save. `--model` takes any active image slug (`gpt-image-2-5-sunburst-i2i`, `gpt-image-2-6-sunburst-i2i`, `nano-banana-2-1`, `nano-banana-3`, `seedream-5.5`, `muse-image-2`, …) |
| `replicate (--template <id> \| --reference <url\|path>) --product <url\|path>… [--brand-kit <uuid>] [--notes "<text>"] [--num 1-4] [--resolution 0.5K\|1K\|2K\|4K] [--aspect-ratio 1:1\|9:16\|4:5\|16:9] [--model] [--wait] [-o path]` | Re-create a reference **image** ad with your product — what dropping product photos on a template does on `/templates`. The reference is a template id (`template list`) or any public ad image (a Spy ad, a local file; auto-uploaded); the product photos (up to 5) replace the product, layout / copy style / mood stay; `--brand-kit` places your logo and applies the brand; `--notes` are your own instructions. One job with `--num` variations (default 2), each saved to your library. Billed like `image generate` in edit mode (`quickdesign cost <model> -r <res> --num <n>`). `-o ad.png` saves the others as `ad-2.png`, …. Video templates are refused: use `video replicate` |
| `status <requestId>` | One-shot status check |
| `wait <requestId> [--timeout] [-o path]` | Resume polling on a job started earlier and optionally download |
| `result <requestId> [-o path]` | Fetch finished job result |
| `history [--limit]` | List past image jobs |
| `models` | Discover available image models |

### `video` — Seedance 2.5 / 2.0 / Flux 3 / Gemini Omni Video + Omni Flash 1.2 / Kling 4.0 + 4.5 / Muse Video 2.0 / HappyWan / UGC

| Command | Notes |
| --- | --- |
| `generate --provider <seedance\|kling\|ugc> [--model <slug>] --prompt … [--image [--end-image] \| --reference-image…] [--reference-video…] [--audio] [--duration] [--aspect-ratio] [--resolution] [--wait] [-o path]` | Start + optional poll + optional save. Pass `--model` to pick the model (`seedance-2.5`, `kling-4.0`, `kling-4.5`, `muse-video-2`, `happywan`, `happywan-prime`, `flux-3-t2v`, `flux-3-i2v` and `gemini-omni-video` all use `--provider seedance`; `--provider kling` is an alias for `--provider seedance --model kling-4.0`, the fal Kling models are retired). Without `--model`, `--reference-image` (1+) selects Seedance 2.0 r2v. Prompt-only jobs go to `start-text-to-video` only for `*-t2v` slugs; everything else (e.g. `seedance-2.5`) stays on `start-image-to-video`. `--provider sora2` exits with an error (retired upstream 2026-09-23); `status`/`wait`/`history sora2` still work. UGC requires both `--image` and `--audio`. `--end-image` without `--image` is refused before anything starts, except on `happywan` / `happywan-prime`, which run from a last frame alone. `--wait` polls for 15 minutes by default, 30 on `happywan` and 20 on `happywan-prime`. |
| `replicate --video <url\|path> --product <url\|path>… [--model-image] [--brand-kit] [--notes "<text>"] [--language tr\|en] [--resolution 720p\|1080p] [--wait] [-o path]` | Re-create a reference ad with your product (Gemini-directed Seedance 2.5). `--product` is repeatable: as many photos as the model takes beside the model photo and logo (the server names the limit). Cost = Seedance 2.5 per-second × reference length (5–30 s) + 10 credits, refunded on failure. Follow with `video wait seedance <jobId>`. |
| `from-url <url> [--image <url\|path>…] [--benefit <text>…] [--model <slug>] [--duration] [--ratio] [--resolution] [--language tr\|en] [--brand-kit] [--offer] [--cta] [--direction] [--wait] [-o path]` | Turn a product page into an original video ad (Claude-directed; Seedance 2.5 by default). Reads the page for free first; a page without photos costs nothing. Cost = the model's per-second price × duration at the resolution + 10 credits, refunded on failure. Follow with `video wait seedance <jobId>`. |
| `status <provider> <jobId>` | One-shot status check |
| `wait <provider> <jobId> [--timeout] [-o path]` | Resume polling on a job started earlier (default timeout 30 min) and optionally download |
| `history <provider> [--limit] [--status]` | List jobs for a provider |
| `upscale --video <public url> --duration-seconds <n> [--provider <topaz\|bytedance\|gemini>] [--factor] [--target-resolution] [--source-height <px>] [--wait] [-o path]` | Kick off a Topaz / ByteDance / Gemini Omni Flash video upscale (`--duration-seconds` is required; upload a local file first with `design create`). `--provider gemini` takes clips of up to 15 s to `--target-resolution 720p \| 1080p \| 4k` (default 1080p), which must be above the source; pass `--source-height` (e.g. 720) so a target at or below it is refused before the charge |
| `upscale-status <jobId>` | One-shot status check |
| `upscale-wait <jobId> [--timeout] [-o path]` | Resume polling on an upscale job |
| `upscale-history [--limit]` | List upscale jobs |
| `lipsync (--video <url\|path> \| --video-design <id>) (--audio <url\|path> \| --audio-design <id>) [--wait] [-o path]` | Sync the mouth of the person in a video to new speech (sync-lipsync v3). Local files are uploaded first; URLs must be QuickDesign-hosted. The result lasts as long as the shorter input (max 120 s) and costs 10 credits per started second |
| `lipsync-status <jobId>` | One-shot status check |
| `lipsync-wait <jobId> [--timeout] [-o path]` | Resume polling on a lip-sync job |
| `subtitle <video> [--style default\|tiktok\|minimal\|karaoke\|reels-pop] [--language] [--font-name] [--font-size] [--position] [--wait] [-o path]` | Burn karaoke-style auto-subtitles into a video (ElevenLabs ASR + libass; ~$0.03/min). Default preset: Montserrat 65px bold, 5 words/line, bottom-positioned, yellow highlight. Local files (up to 200 MB) are auto-uploaded to R2. |
| `subtitle-status <jobId>` | One-shot status check |
| `subtitle-history [--limit]` | List subtitle jobs |

### `brand`

| Command | Notes |
| --- | --- |
| `scrape <url>` | Sync scrape — returns colors, fonts, logo, description |
| `dna <url> [--output json\|events]` | Full Brand DNA via Claude (SSE). Default prints the final JSON; `--output events` emits NDJSON of every frame (agents) |

### `ad-creator` — Smart Ad Creator

| Command | Notes |
| --- | --- |
| `concepts [--human]` | List available concept slugs |
| `analyze <product-url>` | Extract product name, images, features, audience |
| `generate --concept <slug> --product-url <url> [--brand-kit <uuid>] [--wait] [-o path]` | Single-concept async job. The product page is analyzed server-side (image, name, features, audience); the brand kit applies its colors, fonts, voice and logo |
| `advantage-plus --product-url <url> [--concept <slug>…] [--brand-kit <uuid>] [--wait] [-o dir]` | Fan out all 16 concepts, or only the repeated `--concept`s. With `-o <dir>`, every completed concept is saved to `<dir>/<concept>.jpg` |
| _product flags (both)_ | `--product-image <url\|path>` (local files up to 200 MB auto-upload), `--product-name`, `--target-audience` override the analysis, or replace it when there's no `--product-url` (then `advantage-plus` needs name + audience). `--business-type product\|saas` (default: detected) |
| `status <requestId>` | One-shot status check |
| `wait <requestId> [--timeout] [-o path]` | Resume polling on a single ad job |
| `batch-status <batchId>` | One-shot batch status |
| `batch-wait <batchId> [--timeout] [-o dir]` | Resume polling on an advantage+ batch + download every completed concept |

### `template` — template library

The approved templates at [app.quickdesign.io/templates](https://app.quickdesign.io/templates) (never other users' designs).

| Command | Notes |
| --- | --- |
| `list [--category <id\|name>] [--tag <id\|name>] [-q <title>] [--limit] [--offset] [--human]` | Newest first; `--human` prints id, title, type, category, tags and the media URL |
| `filters [--human]` | Categories and tags to filter by |

A template's `image_url` works as `image generate --reference-image <url>` when you want "this layout for my product".

### `design`

Your own designs, served by the QuickDesign API. `--select a,b` keeps only those columns.

| Command | Notes |
| --- | --- |
| `list [--limit] [--offset] [--category <id>] [--tag <name>]… [--assets-only] [--archived]` | Your designs (most recent first). `--tag` (repeatable, at most 10) keeps your own designs carrying all the given team tags (teammates' designs and templates are not listed, so it can be fewer than `tag list`'s count); a tag your team doesn't have is an error (exit 2) before anything is listed |
| `get <id>` | Full row |
| `create <file\|url> [--title] [--asset]` | Save a local image/video (uploaded first) or your own uploaded URL as a design. `--asset` files it under library uploads |
| `delete <id>` | Soft-delete (sets `isArchived = true`) |
| `download <id> -o <path>` | Save the design's image or video to disk |

### `collection`

Your collections and what is in them: your own plus the ones team mates share with the team (the same set the app shows). Items are your designs (`design_id`) and competitor ads saved from Spy Brands (`source: "spy_ad"`, no design id).

| Command | Notes |
| --- | --- |
| `list [--limit] [--offset] [--human]` | Your collections with item counts, most recently updated first |
| `get <id> [--limit] [--offset] [--human]` | One collection plus a page of its items (newest added first) with image/video URLs |
| `add <collection> <design-id...> [--human]` | Add up to 50 designs to a collection: give its id or its exact name. Your own, team mates' and template designs can be added; ones already there are skipped. Prints `added`, `already_in_collection` and `not_found`. Spends no credits |
| `remove <collection> <design-id...> [--human]` | Take up to 50 designs out of a collection (id or exact name): yours, or one a team mate shares — whoever filed the items. The designs themselves are kept. Prints `removed` and `not_in_collection`. Spends no credits |

### `tag` — your team's design tags

Your team's own labels on designs ("winner", "revize", "black friday"): one set per team (just yours without a team), the same tags the app shows on cards. Not the template library's tags (`template filters`). Every tag command takes a tag name or id; `add` creates missing tags only from names. Names are at most 32 characters and may not contain a comma. Spends no credits.

| Command | Notes |
| --- | --- |
| `list [--human]` | Your tags with color, design count and last use, most recently used first |
| `add <design-id...> --tag <name>… [--human]` | Tag up to 50 designs; tags that don't exist yet are created. Prints `added`, `already`, `created_tags`, `not_found` and `limit_reached` (designs at the 20-tag cap) |
| `remove <design-id...> --tag <name>… [--human]` | Take tags off designs; the tags themselves stay |
| `rename <tag> [new-name] [--color <c>] [--human]` | Rename and/or recolor a tag for the whole team. Colors: green, yellow, orange, red, purple, blue, teal, gray |
| `delete <tag> [--yes] [--human]` | Delete a tag for the whole team — it comes off every design. Asks first; scripts and agents must pass `--yes` |

### `meta` — Deploy to Meta + analytics

| Command | Notes |
| --- | --- |
| `accounts` / `pages` / `pixels` | Connected ad accounts, FB pages, pixels |
| `campaigns [--account]` / `adsets` | Campaign / ad-set listing |
| `insights` / `report` / `radar` | Performance analytics (radar: `--compute` for fresh grades) |
| `publish --account … --page … --design … [--wait]` | Publish designs as PAUSED Meta ads |
| `publish-status <jobId>` | Poll a publish job |
| `campaign-status --account … --campaign … --status active\|paused\|archived [--yes]` | Turn a campaign on/off (or archive). `active` starts spend — prompts unless `--yes` |
| `settings` | Stored Meta account settings |
| `comments --account … [--tab attention\|questions\|all\|hidden] [--platform] [--source] [--cursor]` | Synced FB/IG comments with AI labels |
| `comments-sync --account …` | Pull fresh comments from Meta + label new ones (30-120s) |
| `comment-action --comment … --action hide\|unhide\|reply\|delete [--message] [--yes]` | Moderate one comment. `reply`/`delete` prompt unless `--yes` |
| `comment-draft --comment …` | AI reply suggestions (nothing posted) |

### `social` — Social planner (organic Facebook + Instagram posts)

Needs, in the app: Meta connected, the Pages turned on in the planner, and an Ultra / Pro Max / Team plan.

| Command | Notes |
| --- | --- |
| `profiles` | Connected Pages / IG accounts: `page_id`, time zone, ready or why not. Start here |
| `posts [--from] [--to] [--page] [--drafts\|--attention]` | Calendar window (default today + 14 days), drafts, or posts that failed / need a check |
| `get <post-id>` | One post, with the `updated_at` that `edit` needs |
| `create --page … --to fb,ig --media design:<id>\|<url>\|<file> … (--date … --time …\|--at <iso>\|--draft)` | Schedules or saves a draft — never publishes at once. `--validate-only` checks without saving; `--client-request-id` makes retries safe |
| `edit <post-id> --expected-updated-at … [fields]` | Only the fields you pass change; `--media` replaces all media |
| `cancel <post-id>` | Stops a scheduled post |
| `publish-now <post-id> [--yes]` | Publishes immediately — prompts unless `--yes` |
| `retry <target-id> [--yes]` | Retries a failed platform — publishes it right away; prompts unless `--yes` |
| `mark-published <target-id>` | Records that a needs-attention platform is live |
| `feed <profile-id>` | An Instagram account's last 30 posts |
| `caption (--improve <text> \| --write --image …)` | AI caption text (nothing saved) |

### `editor` — video editor (live)

Edit the video the user has open in the QuickDesign video editor, live (CLI 0.23.0+). **The video editor must be open in QuickDesign**, signed in as the same account; otherwise every command prints a hint and exits 1. Needs a server with live editing on.

| Command | Notes |
| --- | --- |
| `editor status [--json]` | The open editor tabs: project, length, tracks, clips |
| `editor tools [--tab <id>] [--json]` | The tab's editing tools, one line each (`--json` has the input schemas) |
| `editor call <tool> [args] [--args-file <path>] [--tab <id>] [--out <path>] [--json]` | Runs one tool. `args` is a JSON object (`--args-file -` reads stdin). Images (`view_frames`, `inspect_preview`) are written to files and `image saved: <path>` is printed |
| `editor add-media <design-id> [--tab <id>]` | Imports a design's media into the media bin; prints the mediaId |
| `editor save [--title <t>] [--collection <id>] [--tab <id>]` | Renders and saves the project to your library (returns at once; `editor status` shows when it is saved) |

Each `editor call` is one undo step in the user's editor.

### `cost` — credit pricing

| Command | Notes |
| --- | --- |
| `cost [slug] [--category <c>] [-d <sec>] [-r <res>] [--num <n>] [--json]` | Model pricing from the live registry; with a slug + params computes the exact credit cost |

## Long-running jobs

Video generations and Advantage+ batches commonly take 5–15 minutes. The CLI is polling-only (no inbound webhook into your laptop), so you have three options:

**1. Block in the foreground.** Pass `--wait -o ./out.mp4` and the CLI polls + downloads in one step. `--timeout <ms>` controls the cap (default 15 min for video, 30 min for upscale and batches).

**2. Fire-and-forget, resume later.** Start the job, capture the request id, walk away, then resume:

```bash
# start (returns immediately)
JOB=$(quickdesign video generate --provider seedance \
  --image https://cdn/foo.jpg --prompt "..." | jq -r '.request_id')
echo $JOB > /tmp/myjob.id

# minutes later — same machine, another terminal, or even a cron tick
quickdesign video wait seedance "$JOB" --timeout 1800000 -o ./out.mp4
```

`wait` re-polls the BFF, downloads when ready, and prints the same JSON shape as `--wait` would have.

**3. Background it.** `nohup quickdesign video generate ... --wait -o ./out.mp4 > job.log 2>&1 &` then `tail -f job.log`.

For Advantage+ batches use `ad-creator batch-wait <batchId> -o ./ads` — same idea but downloads every completed concept to the directory.

The job state itself lives in the BFF (`ugc_video_jobs` / `image_generation_jobs` tables) so you can leave a job for hours and pick it up later. Result URLs (R2) don't expire.

## Claude Code skill

The npm package bundles a complete Claude Code skill (`SKILL.md` + per-domain reference docs covering image / video / Spy Brands / Brand DNA / UGC pipelines). The recommended way to install it is `quickdesign init` (see [Install](#install)) — it copies the bundle into `~/.claude/skills/quickdesign/` and Claude Code picks it up on the next session.

If you want to inspect or copy it manually instead, the bundled source lives at:

```
$(npm root -g)/@quickdesign/cli/skills/quickdesign/
```

Once installed, asking Claude Code things like *"generate a UGC ad for this product page"* or *"analyze Kizik's recent ads"* will route through the skill, which calls `quickdesign …` on your behalf.

## Development

```bash
git clone https://github.com/ottasilver/quickdesign-cli
cd quickdesign-cli
npm install
npm run build
npm link                           # makes `quickdesign` available on PATH

# point at a local BFF
export QUICKDESIGN_BASE_URL=http://localhost:3001
export QUICKDESIGN_TOKEN="$(quickdesign auth token)"   # or log in against the local BFF

quickdesign whoami
quickdesign spy brands --search anything --limit 3 --human
```

## Releasing

Publishes are automated via GitHub Actions (`.github/workflows/publish.yml`). A tag push to `main` triggers `npm publish`.

One-time repo setup (maintainers):

1. Create a [granular access token](https://www.npmjs.com/settings/~/tokens) on npm — scope `@quickdesign`, read+write, bypass-2FA.
2. Add it to the repo as a GitHub secret named `NPM_TOKEN` (Settings → Secrets and variables → Actions).

Cut a release:

```bash
# bump + tag + commit
npm version patch        # or: minor / major
git push --follow-tags   # CI takes over, runs build + publish

# dry-run via Actions UI:
gh workflow run publish.yml -f dry_run=true
```

The workflow also verifies the git tag matches `package.json#version` before publishing, so `v0.1.2` tag + `package.json: 0.1.1` will fail loudly rather than mis-tag the release.

## Roadmap

- **v0.1** ✅ — Auth (browser OAuth + token fallbacks), `spy`, `image`, Claude Code skill
- **v0.2** ✅ — `video` (Sora 2 / Kling / Seedance 2.0 incl. r2v / UGC + upscale), `brand`
  (scraper + SSE DNA), `ad-creator` (single + advantage+), `design` (list / get / delete /
  download — PostgREST-direct)
- **v0.3** ✅ — `init` bootstrap (doctor + bundled skill + login), `video subtitle` (auto-subtitle / karaoke), refresh-token handling, browser-OAuth Chrome PNA fix + parallel terminal-paste fallback
- **v0.17** ✅ — device login (own renewing session, works over SSH), `auth token`, designs + uploads through the API (no Supabase dependency)
  - whoami --json: `session` replaces `hasRefreshToken`
- **v0.4** — local-file sources (`--image ./foo.jpg`) via auto-upload to R2
- **v1.0** — plugins, opt-in telemetry, Homebrew tap

## License

MIT
