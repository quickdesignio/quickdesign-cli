---
name: quickdesign
description: Use the `quickdesign` CLI to generate AI media — UGC promo videos, image edits, product creatives, video upscales — through Seedance 2.5, GPT Image 2.5 / 2.6 Sunburst, Nano Banana 2.1 / 3, Seedream 5.5, Muse Image 2.0, Flux 3, Gemini Omni Video, Gemini Omni Flash 1.2, Kling 4.0 / 4.5, Muse Video 2.0 and HappyWan. Invoke this skill whenever the user asks for a talking-avatar video, multi-segment ad / promo / explainer, image edit (object swap, angle change, state change), product photoshoot, video upscale, video edit / extend, to replicate/remake a competitor's video or image ad with your product, to turn a product page URL into a video ad, or to schedule organic Facebook Page / Instagram posts (Social planner) via QuickDesign.
---

# QuickDesign CLI skill

This skill teaches Claude how to plan and execute AI media generation through the `quickdesign` CLI. The CLI wraps QuickDesign's hosted models (Seedance 2.5 / 2.0, GPT Image 2.5 / 2.6 Sunburst, Nano Banana 3 / 2.1 / 2 / Pro / Lite, Seedream 5.5, Muse Image 2.0, Flux 3, Gemini Omni Video, Gemini Omni Flash 1.2, Kling 4.0 / 4.5, Muse Video 2.0, HappyWan, video upscale) so a Claude session can produce videos and images directly from Bash without managing API keys, polling, or storage upload.

## When to invoke

- **Talking-avatar / UGC video** — "make a 30-second ad where this person says X", "convert this script to a video", "create a creator-selfie clip"
- **Multi-segment promo / explainer** — anything where total speech is >30s (single Seedance 2.5 segment cap) or where the user wants angle cuts / framing progression
- **Image edit / generation** — angle change, state change, product on white background, lifestyle composite, brand-kit-styled creatives, multi-product reference composition
- **Video upscale** — bring 720p / 1080p output to 1080p / 4K (Topaz by default; `--provider gemini` for clips ≤ 15 s)
- **Video edit / extend** — "change the shirt in this clip", "make this video 8 seconds longer" → `models/gemini-omni-flash-1.2.md` (`-edit` / `-extend`; only when the user asks for an edit of an existing clip, never instead of a regen on Seedance)
- **Replicate a competitor / reference video ad** — re-create it with the user's product → `quickdesign video replicate` (`references/replicate-video.md`)
- **Replicate a reference image ad / template with the product** — "make this ad with my product", a /templates pick, a Spy ad image → `quickdesign image replicate` (`--template <id>` or `--reference <url|file>`, `--product …`, optional `--brand-kit`; one job, 2 variations by default, each saved to the library; confirm the cost first: `quickdesign cost <model> -r 1K --num 2`)
- **Video ad from a product page** — "make a video ad from this link" → `quickdesign video from-url` (`references/url-to-video.md`)
- **Schedule organic Facebook / Instagram posts**: "post this design to our Page tomorrow at 10", "plan next week's Instagram posts", "what's scheduled?" → `quickdesign social` (`references/social-planner.md`)
- **Your collections**: "what's in my Summer collection?", "use the images from my X collection" → `quickdesign collection list` then `collection get <id>` (items carry `design_id` + image/video URLs). File a result into one with `collection add <id-or-exact-name> <design-id...>` (a finished job's design id: for video it is `result_design_id` in `quickdesign video status <provider> <request_id>`, since `video generate --wait -o` prints only `{provider, request_id, url, outputPath}`; for images it is `designId` in the output). Take designs out again with `collection remove <id-or-exact-name> <design-id...>` (the designs stay in the library)
- **Your team's design tags**: "mark these as winner", "tag 85725 revize", "show my winners" → `quickdesign tag add <design-id...> --tag <name>` (creates missing tags; up to 50 design ids per call, a design holds at most 20 tags (`limit_reached` lists designs that hit it); names are max 32 chars, no comma), `tag remove …`, `tag list`, and `design list --tag <name>` (lists only YOUR designs carrying the tag, so it can be fewer than `tag list`'s count; repeatable, max 10, all must match; an unknown tag is an error, exit 2; CLI ≥ 0.22.0). These are the team's own labels — NOT `template list --tag`, which filters the public template library. `tag delete` removes a tag from every design for the whole team: confirm with the user first, then pass `--yes`.
- **Edit the video open in the user's QuickDesign editor**: "cut the silences", "remove the filler words", trim, captions, text, transitions, save → `quickdesign editor …` (`references/video-editor.md`; CLI ≥ 0.23.0; the editor must be open)
- **Bulk / batch creative production** — "do this for each of these 5 product photos"
- **Save a finished file to the library**: "QuickDesign'a design olarak kaydet", "put this edit in my library" → `quickdesign design create <file> --title "…"` (CLI ≥ 0.20.0). Not an upscale just to get a design row: that costs credits and changes the frame rate.

Do NOT use for: pure text generation, code edits, search — those have their own tools.

## Cardinal rules (read first, every time)

These apply to every generation. Breaking any of them produces visible defects.

0. **Default models: video = the latest Seedance (`seedance-2.5` today), image edit = `gpt-image-2-5-sunburst-i2i`. ALWAYS pass `--model` explicitly.** The CLI's built-in fallbacks are older models: `--provider seedance` without `--model` silently runs Seedance 2.0, and `image generate` without `--model` runs `nano-banana-2` (the older Nano Banana; `nano-banana-2-1` replaced it).

   - **Video — one default, every job**: `quickdesign video generate --provider seedance --model seedance-2.5 …` for EVERY video job: UGC / talking-avatar / promo / explainer / multi-scene, b-roll and loops, cinematic single shots, pure text-to-video, restyles, and **fixing or redoing a shot inside an existing video** (`references/fix-a-shot.md`). One 2.5 segment holds up to **30s** (durations 5/8/10/12/15/20/25/30), 3 reference videos and 3 reference audios; the reference-image cap is the registry's `maxReferenceImages` (check `quickdesign video models`). Default to **720p** (28 cr/s). 1080p costs 2.5× as much and 4K isn't available. See `models/seedance-2.5.md`.
   - **"Latest" comes from the registry.** Each category has at most one model flagged `isLatest: true` in `quickdesign video models` / `image models` (as of 2026-10-26: `seedance-2.5` for video, `nano-banana-2-1` for image edit, `suno-v6` for music, `elevenlabs-tts-v4` for speech). It is what the MCP tools run when no model is named. Before a video job, check the flag: if a newer Seedance generation than `seedance-2.5` carries it (e.g. `seedance-3`), that one is the default: use it, and tell the user the cards look stale. The CLI itself never reads the flag, so keep passing `--model`.
   - **No silent model switches.** Never move a video job to another model (`kling-4.0`, `kling-4.5`, `muse-video-2`, `happywan`, `happywan-prime`, `gemini-omni-video`, `gemini-omni-flash-1.2-*`, `flux-3-*`, `seedance-2.0-*`) because it looks cheaper, faster or better suited. Use another model only when the user names it. When the default truly can't do what was asked (native 4K, more reference images than the registry allows), say so and ask with `AskUserQuestion` before switching. The model cards for the other models describe what they do so you can answer the user's questions about them, not as triggers to switch.
   - **Image edit**: `quickdesign image generate --model gpt-image-2-5-sunburst-i2i --reference-image …` (1–10 refs, 1K/2K/4K). Sunburst stays the edit default even though the registry flags `nano-banana-2-1` as the image `isLatest` (that flag only picks the MCP's model-less default). Exceptions: **4:5 / 5:4 deliverables** go to `nano-banana-2-1` (Sunburst silently clamps them to 3:4 / 4:3), and **no reference at all** goes to `nano-banana-2-1` too (it switches to its `-t2i` row by itself; the Sunburst i2i model 400s). See `models/gpt-image-2-5-sunburst-i2i.md`. **GPT Image 2.6 Sunburst** (`gpt-image-2-6-sunburst-i2i`, same price, 16 refs, every ratio incl. 4:5 / 5:4 at every resolution) is available as an opt-in: use it when the user names it, or offer it for a 4:5 / 5:4 deliverable that must keep the Sunburst look (`models/gpt-image-2-6-sunburst-i2i.md`). 2.5 stays the default until the user says otherwise.
   - **Sora 2 is retired** (2026-09-23), so `--provider sora2` no longer works. If the user asks for Sora, say so and use Seedance 2.5; mention Flux 3 (`models/flux-3.md`) only as an option the user can pick.

   ⚠️ **Stay in reference mode; don't drift to i2v.** Animating a single image still means one `--reference-image` on Seedance 2.5, not `--image` and not `seedance-2.0-i2v`. The reasoning chain *"user wants to animate static images → image-to-video → i2v"* is the silent regression this rule exists to prevent. Reference mode keeps `@Image1` grammar, multi-ref and `--reference-audio`. On 2.5, don't pass `--image` with `--reference-*`: the image silently becomes one more reference.

   ⚠️ **Prompt-only Seedance 2.5 (no image, no reference) needs CLI ≥ 0.11.0.** Older CLIs route it to the legacy Seedance 1.0 text-to-video model but bill at 2.5 rates. Check `quickdesign --version` first. On an older CLI, give 2.5 at least one reference or ask the user to update the CLI (`npm i -g @quickdesign/cli`).

1. **Use `@Image1` / `@Audio1` / `@Video1` reference labels in prompts, and pass EVERY relevant photo as a separate reference.** Both the image-edit models (`gpt-image-2-5-sunburst-i2i` up to 10, Nano Banana) and Seedance 2.5 (video, up to the registry's `maxReferenceImages`, 30 as of 2026-10-26) accept multiple `--reference-image` flags. If the user uploaded a product from two angles, pass both — describing the second one in prose is a regression. Don't re-describe the person, wardrobe, or product in words; that competes with the reference image and causes drift.

   ❌ **Wrong** — verbose verbatim re-description of `@Image1`:
   ```
   Authentic UGC photo of the woman from the reference (long wavy brown
   hair, natural glowy makeup, glossy peach-coral lips, gold hoop earrings,
   pearl choker, soft smile), wearing the beige suede sneakers from the
   second reference, in a cozy minimal bedroom...
   ```
   The model already SEES her hair / makeup / lips / jewelry in `@Image1` and the sneaker color / silhouette / sole in `@Image2`. Re-describing them tells the model "ignore the references, paint from this prose" — competes with the visual anchor and causes drift.

   ✅ **Right** — labels do the work, prose only describes what's NEW:
   ```
   Edit @Image1: change pose to iPhone mirror selfie. Add a white ribbed
   tank top + oversized baggy jeans. Sneakers matching @Image2 visible at
   the bottom of the frame. Keep face, hair, makeup, jewelry, and
   lighting unchanged from @Image1.
   ```

   See `references/multi-reference-pattern.md` and the per-model card under `models/`.

2. **Multi-segment voice continuity = `--reference-audio` from Seg 1's extracted audio.** Only relevant when the script needs more than one segment (>30s on Seedance 2.5). Generate Seg 1 first → `ffmpeg -vn -acodec libmp3lame` extracts audio → pass that mp3 as `--reference-audio` to Segs 2..N. Without this, every segment picks a different voice. See `references/voice-continuity.md`.

3. **Suppress the layered music bed and burned subtitles — minimal directive only.** Add two short lines to the prompt: `No music score.` and `No subtitles or on-screen text.` That's it. Do NOT enumerate ambient sounds you want to keep ("street noise, café chatter, espresso machine") — Seedance produces natural ambient on its own; over-prescribing makes audio feel scripted. See `references/no-music-no-subtitles.md`.

4. **For burned-in captions, use `quickdesign video subtitle` AFTER generation.** Never let the video model burn its own captions via the prompt — they hallucinate. The dedicated subtitle endpoint runs real ASR (ElevenLabs) and renders accurate karaoke-style captions. See `references/auto-subtitle.md`.

5. **Confirmation gates — pause before spending credits, even in auto mode.** Auto mode reduces friction for **low-cost reversible work** (file edits, research, planning). Paid AI generation is neither low-cost nor reversible — auto mode does NOT bypass these gates. Always:
   - **Plan summary BEFORE any video generation** (Type / Model / Duration / Cost / Script). Surface it, then either wait for explicit "go" (normal mode) OR proceed immediately while keeping the plan visible above the bash call so the user can kill the task before the spend completes (auto mode). The plan must arrive BEFORE the bash invocation, never after.
   - **Reference edit BEFORE feeding it into Seedance** → show the edit and wait for visual approval. A Sunburst edit is ~12–24 cr and a Seedance 2.5 segment ~336–840 cr, so a wrong reference auto-chained into video burns 20–45× the cost. This gate does NOT compress in auto mode.
   - See `references/confirmation-rules.md` for full auto-mode interplay.

6. **For *choice* gates use the `AskUserQuestion` tool, not free-form prose.** Model picker, transition style, resolution, reference-edit approve / regenerate / cancel — call `AskUserQuestion` with a structured option list and put your recommendation FIRST with `(Recommended)`. See `references/confirmation-rules.md`.

7. **When avatar is supplied AND setting doesn't change, EDIT the avatar — don't regenerate.** Compose-style image-edit prompts ("Compose a vertical 9:16 UGC selfie frame...", "Generate a creator-selfie scene...") cause the model to render a fresh AI-look image inspired by the avatar — losing the source's lighting, grain, and lo-fi authenticity. The result feels synthetic instead of like a real creator's edited selfie. Use edit-style verbs (`Edit @Image1: add ...`, `Take @Image1 as-is and only change ...`, `Keep every pixel of @Image1 except [region]`), don't re-list scene tokens that the reference already shows, and strip quality-upgrade words ("photo-realistic", "studio quality", "8K") from the prompt — they trigger regen. See `references/avatar-edit-not-regenerate.md`.

8. **For UGC video, surface the speech-or-silent choice — don't pick silently.** "UGC video" is ambiguous: it could be a spoken creator clip (script-driven, voice + lip-sync) OR a motion-only beat (OOTD reveal, b-roll, animated stills with text overlays in post). Both are legitimate creative formats. The agent must NOT pick one silently:

   - **Strong signal toward SPOKEN** (just go): user wrote "talking-avatar", "creator says", "voiceover", "explainer", "ad with script", or supplied a script themselves. Build script → put in plan summary → generate with native audio on (the default; the API field is `generate_audio`, and the only CLI flag is `--no-generate-audio`) and the quoted speech inline.
   - **Strong signal toward SILENT** (just go): user wrote "OOTD reveal", "motion only", "no audio", "B-roll", "Pinterest aesthetic", or wants a static-image animation reel.
   - **Ambiguous "UGC video" / "promo video" / "ad video"** — call `AskUserQuestion` with two options: spoken (with a draft 4-8 word hook) or silent + post-overlay text. Recommend whichever fits the user's brief better. Do NOT silently default.

   When SPOKEN is selected: never start generation without quoted speech in the prompt. If the user didn't supply one, draft 4-12s of dialogue that fits the brief, surface it in the plan summary, then proceed. Generating with a generic action prompt and no quoted speech produces silent video or model-babbled phonemes — wasted credits.

   See `references/script-and-duration.md` for word-count → duration math.

9. **Multi-segment plans (scripts >30s) STOP after Seg 1 for visual approval — don't fan-out Segs 2..N until the user confirms Seg 1 came out right.** Voice continuity locks Seg 1's audio into every subsequent segment via `--reference-audio`. If Seg 1 has the wrong voice, wrong avatar identity, mispronounced word, or off-brand framing, every parallel Seg 2..N inherits that defect. A 3-segment plan at ~600cr/segment (20s@720p on 2.5) = ~1800cr; auto-fanning out a broken Seg 1 burns ~1200cr that didn't need to be spent.

   The flow is:
   1. Plan summary → user approves (Rule 5).
   2. Render Seg 1 only.
   3. **Surface Seg 1's video URL in the chat** + call `AskUserQuestion` with options:
      - **Looks good — render Segs 2..N** *(Recommended if Seg 1 is clean)*
      - **Re-render Seg 1** (adjust prompt / reference / duration)
      - **Cancel the multi-segment plan**
   4. Only on "Looks good" → fan out Segs 2..N in parallel with the extracted audio.

   This gate does NOT compress in auto mode. The Seg 1 → Seg N spend multiplier is the same regardless of how patient the user is. See `pipelines/ugc-video.md` for the canonical multi-segment flow.

10. **Camera stays put. Don't change angle / framing unless the user explicitly asks for it.** Documentary-style UGC (street interview, kitchen demo, founder POV, customer testimonial, vlog-style) reads as **one continuous camera point**, not a multi-angle cut sequence. Default to: same framing (e.g., mid-shot eye-level), same distance, avatar in roughly the same position across every segment. The "transition" between segments is the avatar's gesture / line / micro-expression — not an angle cut.

    ❌ **Wrong defaults** (silent regression — produces a "shot-by-Director-of-Photography" feel that destroys UGC authenticity):
    - Seg 1 mid-shot → Seg 2 over-shoulder → Seg 3 close-up
    - "Push in slowly on the speaker"
    - "Cut to product close-up on the punchline"
    - Each segment's reference edit using a different angle of the same person

    ✅ **Right default** (UGC authenticity preserved):
    - Same source frame or near-identical angle/lighting across every segment. Only the avatar's hand position, gaze, or expression changes between segments.

    Only switch to multi-angle when the user explicitly asks: "alternate angles each segment", "cinematic cut to close-up at the hook", "include an over-shoulder shot of the product", "studio-style multi-cam UGC". When unsure, ask via `AskUserQuestion`: *Fixed camera (recommended for documentary UGC) / Multi-angle (cinematic cuts).*

    See `references/first-frame-not-camera-motion.md` for the related rule about static framing vs. described camera motion.

11. **Audit ALL the references the user supplied — product alone is not enough for UGC.** When the brief is "make a UGC video for this product" and the user supplied ONLY a product photo, STOP before generating. Seedance 2.5 needs anchored references for: the **product**, the **avatar / creator** (face, build, vibe), and the **scene / location** (kitchen, bathroom, gym, sidewalk). Prose can describe the product in detail, but if you describe the avatar in prose only, Seedance will hallucinate a generic-looking person — usually a synthetic-feeling Caucasian woman in her 20s — and the scene will read as stock B-roll, not the brand's world. The result fails the "doesn't look made" bar.

    Before generation, audit the supplied media:
    - **Product image** — almost always present. Pass as `--reference-image` with prompt label `@Image1`.
    - **Avatar / creator image** — if user provided one, pass it as a separate `--reference-image` and label `@Image2`. If user didn't provide one, **call `AskUserQuestion`** before generating: *Upload a creator headshot / Pick from QuickDesign avatar library (5,000+ portraits) / Proceed with prose-described creator (synthetic-look risk).* Recommend "Pick from library" if the user is brief-only.
    - **Scene / location image** — if the user is filming a "kitchen scene", "bathroom mirror selfie", "office desk POV", etc., ask whether they have a reference photo of the actual room. Pass as `@Image3` if supplied.

    The Seedance 2.5 call should look like (stay within the registry's `maxReferenceImages`; if the shot needs more anchors, merge extra product angles into one reference edit):
    ```bash
    quickdesign video generate --provider seedance --model seedance-2.5 \
      --reference-image product.jpg \
      --reference-image avatar.jpg \
      --reference-image scene.jpg \
      --aspect-ratio 9:16 --duration 15 --resolution 720p \
      -p '@Image2 in @Image3, holds @Image1 toward camera. She says: "..." No music score. No subtitles or on-screen text.' \
      -o seg1.mp4 --wait
    ```
    `@Image1`/`@Image2`/`@Image3` labels do the heavy lifting; prose only describes the action and quoted speech. See `references/multi-reference-pattern.md`.

## Decision tree — which doc to open first

**By job type:**

| Request | Start here |
|---|---|
| UGC / talking-avatar / promo / explainer / multi-segment ad | `pipelines/ugc-video.md` → `models/seedance-2.5.md` |
| Fix / redo one shot inside an existing video (extra or missing person, wrong product, identity drift) | `references/fix-a-shot.md` → regenerate only that shot on `seedance-2.5` with each person as a reference image, then splice it back |
| Polish a finished video: random logo → brand card, keep the voiceover across a replaced shot, wrong product in an inset, AI-sounding effects → real recordings, save as a design | `references/edit-methods.md` (with `fix-a-shot.md` for the shot itself) |
| User asks for Seedance 2.0, or needs native 4K (ask first — rule #0) | `models/seedance-2.0-r2v.md` |
| Image edit (angle, state, multi-product composition) | `models/gpt-image-2-5-sunburst-i2i.md` → `references/multi-reference-pattern.md` (`models/gpt-image-2-6-sunburst-i2i.md` when the user names 2.6, or for 4:5 / 5:4 in the Sunburst look) |
| Re-create a reference image ad / template with the product | `quickdesign image replicate` (quick start below; `template list` for template ids, `spy brand-ads` for a Spy ad's `image_url`) |
| 4:5 / 5:4 image, cheap drafts, text-to-image, "Banana Pro" | `models/nano-banana-2.md` (covers Nano Banana 2.1 / 2 / Pro / Lite; `nano-banana-2-1` first) |
| User names Nano Banana 3, or needs 11–14 references on a budget | `models/nano-banana-3.md` (ask before moving a job to it) |
| User names Seedream, photoreal stills up to 3K | `models/seedream-5.5.md` (no 4:5 / 5:4, no 4K) |
| User names Muse Image, or wants the cheapest bulk drafts (1 cr per image) | `models/muse-image-2.md` (1K / 2K only) |
| Lip-sync: make the person in a video mouth new speech | `quickdesign video lipsync --video <path\|url> --audio <path\|url> -o out.mp4` (CLI ≥ 0.25.0; or `--video-design` / `--audio-design` ids). sync-lipsync v3, ≤ 120 s, 10 cr per started second of the shorter input; one clearly visible face works best. Only for re-voicing an EXISTING video: new talking videos stay on Seedance native audio (`references/voice-continuity.md`) |
| Voice-over, dubbing / translating a video, voice isolation, sound effects, music | No CLI command yet: MCP tools only (`references/connecting-claude-ai-via-mcp.md`, "Audio and video editing") |
| Cinematic single shot, pure text-to-video, "use Sora" | `models/seedance-2.5.md` (Sora 2 is retired; `models/flux-3.md` only when the user names Flux) |
| Short product clip with synced sound effects, video-to-video restyle | `models/seedance-2.5.md` (`models/gemini-omni-video.md` only when the user names Gemini Omni) |
| Edit an existing clip from a sentence, extend a clip by 3–10 s, cheap 360p drafts, "use Gemini Flash" | `models/gemini-omni-flash-1.2.md` (edit / extend are the only tools for those jobs; the generator variants only when the user names Gemini Omni Flash) |
| Re-create a competitor/reference video ad with your product | `references/replicate-video.md` → `quickdesign video replicate` (confirm the cost first; pass `--brand-kit` when the user has one) |
| Video ad straight from a product / landing page URL | `references/url-to-video.md` → `quickdesign video from-url` (confirm the cost first; pass `--brand-kit` when the user has one) |
| Loop / non-spoken b-roll | `models/seedance-2.5.md` (`models/kling-4.0.md` only when the user names Kling) |
| User names Kling 4.5, or needs one continuous clip of 31–45 s | `models/kling-4.5.md` (ask before moving a job to it; no reference videos or audio) |
| User names Muse Video, or asks for the cheapest video (3 cr/s) | `models/muse-video-2.md` (720p only, ≤ 30 s; ask first) |
| User names HappyWan, or needs up to 50 reference images / a last frame alone / 4K with `happywan-prime` | `models/happywan.md` (slow: plan for up to 30 minutes; reference videos add to the price; ask first) |
| Final video too low-res | `models/topaz-video-upscale.md` → `quickdesign video upscale --video <public url> --duration-seconds <n>` (run after concat; `--provider gemini` is the Gemini Omni Flash upscaler for clips ≤ 15 s, see `models/gemini-omni-flash-1.2.md`) |
| Research a brand's ads / what's working | `quickdesign spy brands --search <q>` (or `spy search <q>`) → `spy brand <id>`, `spy brand-ads <id>`, `spy best-ads`, `spy trending`, `spy for-you` |
| Brand colors, fonts, logo or voice from a site | `quickdesign brand dna <url>` (full profile) or `brand scrape <url>` (colors / fonts / logo) |
| Look up, fetch or archive one of the user's designs | `quickdesign design get <id>`, `design download <id> -o <path>` (`-o` required), `design delete <id>` (soft-delete: confirm first) |
| Find a template by name | `quickdesign template list -q <text>` (2+ characters; also `--tag` / `--category`) |
| Edit the video the user has open in their QuickDesign editor (cut silences / filler words, trim, captions, text, transitions, save) | `references/video-editor.md` → `quickdesign editor …` (CLI ≥ 0.23.0; the editor must be open) |
| Add captions to existing video | `references/auto-subtitle.md` |
| Brand not in Spy Brands library / 0 search results | `references/spybrands-add-on-miss.md` |
| User is on claude.ai (web) and asks about QuickDesign | `references/connecting-claude-ai-via-mcp.md` |
| Publish designs to Meta as ads / analyze own Meta ad performance / moderate FB+IG comments | `references/deploy-meta.md` |
| Schedule or plan organic Facebook Page + Instagram posts (not ads), check what is scheduled, fix a failed post | `references/social-planner.md` → `quickdesign social …` (confirm the Page, platforms and the Page-local time first; `publish-now` only on an explicit request) |
| Ad creatives from a product page (one concept, or all 16 with Advantage+) | `quickdesign ad-creator concepts` → `ad-creator generate` / `advantage-plus` with `--product-url` (below). Always pass the user's `--brand-kit <uuid>` when they have one |
| "Use this template" / find a layout or style to copy | `quickdesign template filters` → `template list --tag … --category …`. The template id shown on hover in the app is `id` here. Pass its `image_url` to `image generate --reference-image` |

**By job phase:**

| Phase | Read |
|---|---|
| Plan: script / duration math, narrative beats | `references/script-and-duration.md`, `references/narrative-arc.md` |
| Pre-flight: which model is alive in the registry | `quickdesign video models`, `quickdesign cost --category video` |
| Per-segment reference choice | `references/multi-reference-pattern.md`, `references/narrative-arc.md` |
| Generation: prompt skeleton + gotchas for the model you picked | `models/<slug>.md` |
| Quality gates: reference-edit anatomy check, plan-summary approval, the publish / ad-spend go-ahead (Gate 3: `social publish-now`, `social retry`, `meta campaign-status --status active`) | `references/confirmation-rules.md` |
| Post-processing: subtitle, upscale | `references/auto-subtitle.md`, `models/topaz-video-upscale.md` (+ the Gemini upscaler in `models/gemini-omni-flash-1.2.md`) |

## Discover at runtime

The model registry is DB-driven and changes over time (new providers, retired versions, repriced tiers). **Don't hardcode model assumptions** — query the registry first when picking between alternatives.

The model facts in this skill (defaults, caps, prices) were last checked against the live registry on **2026-10-16**. If `quickdesign video models` / `image models` disagree with a card, the registry wins, so tell the user the card looks stale.

```bash
quickdesign video models                            # active video models (isLatest marks the category default)
quickdesign image models                            # active image-edit models
quickdesign cost                                    # all models, grouped by category
quickdesign cost --category video
quickdesign cost <slug> -d <duration> -r <resolution>   # exact compute for one model + params
```

When a newer Seedance generation lands in the registry and takes the `isLatest` flag, it is the video default from that moment (cardinal rule #0): drop a card in `models/<slug>.md` (copy the format from any existing card) and update rule #0 and the decision tree. A new model from another family is an option to mention, not a new default.

## Quick start — common commands

```bash
# Auth (one-time): prints a code + link to approve in the browser; works over SSH.
# Inside Claude Code the USER runs it as `! quickdesign login` — an agent cannot approve it.
quickdesign auth login
```

If any command fails with `Session ended — run quickdesign login`, stop and ask the user to run `! quickdesign login`; do not retry or work around it. If a call is refused for plan or trial reasons, point the user to the app's pricing page (`app.quickdesign.io/packages`); don't retry. Scripts that need a raw bearer use `$(quickdesign auth token)`; never read `~/.config/quickdesign/auth.json` directly (its access token lives an hour and is renewed on use).

**Long jobs.** Video jobs take about 3-6 minutes. Run them in the background (Bash `run_in_background`), or omit `--wait`, keep the printed `request_id`, and resume with `quickdesign video wait <provider> <request_id> -o out.mp4`. A timed-out wait does not cancel or refund the job. Check or list jobs with `video status|history`, `image wait|status`, `ad-creator wait|status`, `video subtitle-status`, `video upscale-status`, `video lipsync-status` (resume with `video lipsync-wait <jobId> -o out.mp4`).

```bash
# Image edit — angle change / state change / multi-ref product composition
# (4:5 feed image? use --model nano-banana-2-1 instead — Sunburst has no 4:5)
quickdesign image generate \
  --model gpt-image-2-5-sunburst-i2i \
  --reference-image ~/path/to/avatar.jpg \
  --reference-image ~/path/to/product.jpg \
  --aspect-ratio 9:16 --resolution 2K \
  -p "@Image1 holds a product matching @Image2 exactly. ..." \
  -o ~/output.png --wait

# Single Seedance 2.5 segment (≤30s spoken script — reference mode, not i2v)
quickdesign video generate \
  --provider seedance --model seedance-2.5 \
  --reference-image ~/path/to/source.png \
  --aspect-ratio 9:16 --duration 15 --resolution 720p \
  -o ~/output.mp4 --wait \
  -p '@Image1 in the same setting. <action>. He/She says: "..." No music score. No subtitles or on-screen text. Vertical 9:16 format.'

# Multi-segment Seedance 2.5 with voice continuity (only for scripts >30s)
# 1) Generate Seg 1 (sequential, native audio) — then STOP for approval (rule 9)
quickdesign video generate --provider seedance --model seedance-2.5 --reference-image seg1.png \
  --duration 25 --aspect-ratio 9:16 --resolution 720p \
  -p '...' -o seg1.mp4 --wait
# 2) Extract Seg 1 audio
ffmpeg -y -i seg1.mp4 -vn -acodec libmp3lame -q:a 2 seg1-audio.mp3
# 3) Segs 2..N in parallel, each with --reference-audio
quickdesign video generate --provider seedance --model seedance-2.5 \
  --reference-image seg2.png --reference-audio seg1-audio.mp3 \
  --duration 20 --aspect-ratio 9:16 --resolution 720p \
  -p '...' -o seg2.mp4 --wait &
# 4) Concat (mux-only, no quality loss)
printf "file 'seg1.mp4'\nfile 'seg2.mp4'\n" > /tmp/concat.txt
ffmpeg -y -f concat -safe 0 -i /tmp/concat.txt -c copy final.mp4

# Pure text-to-video / cinematic single shot — still Seedance 2.5 (prompt-only needs CLI >= 0.11.0)
quickdesign video generate --provider seedance --model seedance-2.5 \
  --duration 8 --aspect-ratio 16:9 --resolution 720p -p '...' -o shot.mp4 --wait

# Replicate a reference ad with your product (Gemini-directed Seedance 2.5)
quickdesign video replicate --video ./ref.mp4 --product ./product.jpg \
  --brand-kit <uuid> --language en -o ./replicated.mp4

# Video ad straight from a product page (Claude-directed, Seedance 2.5)
quickdesign video from-url https://shop.example/products/snake-chain \
  --brand-kit <uuid> --language en -o ./ad.mp4

# Auto-subtitle (karaoke style, post-generation)
quickdesign video subtitle ./final.mp4 \
  --style tiktok --language en \
  -o ./final-subbed.mp4 --wait

# Smart Ad Creator — the product page is analyzed server-side (image, name, features, audience)
quickdesign ad-creator generate --product-url https://shop.example/p/mug --concept <slug> \
  --brand-kit <uuid> -o ./ad.jpg
# No product page? Give the details yourself (advantage-plus also needs --target-audience)
quickdesign ad-creator advantage-plus --product-image ./mug.jpg --product-name "Ceramic Mug" \
  --target-audience "coffee lovers 25-40" --concept <slug> --concept <slug> --wait -o ./ads

# Templates (the approved library at app.quickdesign.io/templates — never other users' designs)
quickdesign template filters --human                 # categories + tags
quickdesign template list --tag Trending --category "Static Ads" --limit 10 --human

# Save a local image/video (e.g. a finished edit) as a design in your library
quickdesign design create ./final.mp4 --title "Summer ad v2"     # --asset → library uploads instead

# Your collections (own + shared by your team) and what is in them
quickdesign collection list --human
quickdesign collection get <collection-uuid> --human   # items: design_id (or spy ad), type, title, URL
quickdesign collection add "Otta Week 1" 85725 --human # file designs into it (id or exact name; up to 50 ids)
quickdesign collection remove "Otta Week 1" 85725 --human # take designs out again (the designs are kept)

# Replicate an image ad / template with your product (the /templates product drop; 2 variations, saved to the library)
quickdesign cost nano-banana-2-1 -r 1K --num 2             # the registry's latest image-edit model is the default; confirm first
quickdesign image replicate --template 88 --product ./product.jpg \
  --brand-kit <uuid> --notes "keep the headline, swap the price to $49" -o ./ad.png   # also writes ad-2.png
quickdesign image replicate --reference <spy-ad image_url> --product ./p1.jpg --product ./p2.jpg --aspect-ratio 4:5

# Your team's own design tags (not the template library's tags)
quickdesign tag list --human                              # tags, colors, design counts
quickdesign tag add 85725 85330 --tag winner --tag yüzük  # up to 50 ids; missing tags are created
quickdesign tag remove 85725 --tag revize
quickdesign design list --tag winner --tag yüzük          # YOUR designs carrying ALL the given tags
quickdesign tag rename winner kazanan --color green       # whole team
quickdesign tag delete revize --yes                       # whole team, every design — ask the user first
```

## File index

```
SKILL.md                           ← you are here: cardinal rules + decision tree + nav
references/                        ← model-agnostic concepts (read for principles)
   confirmation-rules.md           ← gates, AskUserQuestion convention, anatomy self-check
   multi-reference-pattern.md      ← @Image1/@Image2/@Image3 multi-ref usage
   avatar-edit-not-regenerate.md   ← edit-style verbs, don't compose-regen the avatar
   spybrands-add-on-miss.md        ← when `spy brands --search` returns 0: confirm + resolve FB page + `spy add`
   connecting-claude-ai-via-mcp.md ← claude.ai (web) users: how to connect via MCP, what's available vs. CLI-only
   deploy-meta.md                  ← `meta` commands: publish designs as PAUSED Meta ads + insights/report/radar analytics + comments moderation
   social-planner.md               ← `social` commands: schedule organic FB/IG posts, drafts, edits, publish-now (guarded), failures
   replicate-video.md              ← `video replicate`: re-create a reference video ad with your product (Gemini-directed Seedance 2.5)
   url-to-video.md                 ← `video from-url`: turn a product page into an original video ad (Claude-directed, Seedance 2.5)
   voice-continuity.md             ← --reference-audio across multi-segment
   no-music-no-subtitles.md        ← minimal music + subtitle suppression
   auto-subtitle.md                ← post-generation captions (real ASR, not model-burned)
   narrative-arc.md                ← per-segment reference decision tree
   script-and-duration.md          ← word count → segment math, gender-neutral defaults
   first-frame-not-camera-motion.md ← why "static hold" / "slowly zooms" cause defects
   fix-a-shot.md                   ← redo one bad shot of an existing video on Seedance 2.5 and splice it back
   edit-methods.md                 ← frame-range fixes around it: logo card, voiceover-safe shot swap, inset, real SFX, assemble, save
   video-editor.md                 ← `editor` commands: drive the user's open QuickDesign video editor live (status → tools → call), cut silences, save
   brand-and-moderation.md         ← brand-kit conventions, content moderation
pipelines/                         ← multi-step workflows (model-agnostic where possible)
   ugc-video.md                    ← canonical multi-segment talking-avatar method
models/                            ← per-model reference cards (gotchas + prompt skeletons)
   seedance-2.5.md                 ← DEFAULT for every video job (≤30s per segment)
   seedance-2.0-r2v.md             ← only on request: Seedance 2.0, native 4K
   seedance-2.0-i2v.md             ← niche; explicit user opt-in only
   gpt-image-2-5-sunburst-i2i.md   ← DEFAULT image edit + multi-ref product composition
   gpt-image-2-6-sunburst-i2i.md   ← opt-in: GPT Image 2.6 Sunburst, 16 refs, 4:5 / 5:4 at every resolution
   nano-banana-2.md                ← Nano Banana 2.1 / 2 / Pro / Lite: 4:5, budget, text-to-image
   nano-banana-3.md                ← opt-in: Nano Banana 3, 14 refs, same price as 2.1
   seedream-5.5.md                 ← only on request: Seedream 5.5, 1K–3K, no 4:5 / 5:4
   muse-image-2.md                 ← only on request: Muse Image 2.0, 1 cr per image, 1K / 2K
   flux-3.md                       ← only on request: Flux 3 text/image-to-video
   gemini-omni-video.md            ← only on request: Gemini Omni image/video→video
   gemini-omni-flash-1.2.md        ← only on request: Gemini Omni Flash 1.2 (kie / fal) frames / references; its edit, extend and upscale tools
   kling-4.0.md                    ← only on request: Kling 4.0 (kie); fal Kling rows retired
   kling-4.5.md                    ← only on request: Kling 4.5, text / frames / 9 reference images, 3–45 s, 480p or 1080p
   muse-video-2.md                 ← only on request: Muse Video 2.0, 3 cr/s, 720p, references only
   happywan.md                     ← only on request: HappyWan and HappyWan Prime (4K), frames or references, 2–45 s
   topaz-video-upscale.md          ← post-pipeline upscale
```

When the user asks for something specific, jump directly to the relevant file in `models/` or `pipelines/`. The cardinal rules above are the only thing that should always be in active context.
