---
slug: kling-4.5
category: video_generate
provider: kie
status: opt-in
description: Kuaishou Kling 4.5 — text-to-video, first (+ last) frame, or up to 9 reference images; 3–45 s single clips with native audio at 480p or 1080p. Use only when the user asks for Kling 4.5 or needs one clip longer than 30 s.
---

## When to use

**Only when the user names Kling 4.5** (or picks it when you ask). The default for every video job is the latest Seedance (`seedance-2.5`, `../SKILL.md` cardinal rule #0). The points below describe what this model is good at, so you can answer the user's questions about it. They are never a reason to switch on your own.

- User explicitly named Kling 4.5
- One continuous clip up to 45 s (Seedance 2.5 and Kling 4.0 stop at 30 s)
- A cheap 480p draft of a long shot (5 cr/s), then the same request at 1080p
- First frame → last frame transitions

Not for: reference **videos** or reference **audio** (it takes neither; use Seedance 2.5 or Kling 4.0), 720p output (it has 480p and 1080p only), or voice continuity across segments.

## Hard facts (live)

```bash
quickdesign cost kling-4.5 -d 10 --resolution 1080p
quickdesign video models | jq '.data[] | select(.slug=="kling-4.5")'
```

- **CLI**: `quickdesign video generate --provider seedance --model kling-4.5 ...` (`--provider kling` without `--model` still means `kling-4.0`). The job is polled as provider `seedance`.
- **Three input modes, picked from the flags**:
  - prompt only → text-to-video;
  - `--image` (first frame), optionally with `--end-image` (last frame) → the clip starts on the image. A last frame needs a first frame. The frame sets the shape, so `--aspect-ratio` is not used here;
  - `--reference-image` (1–9) → reference-to-video. A fixed `--aspect-ratio` is required (`auto` is refused before any credits are spent). With `--image` next to references, that image is the first reference.
- **Mentions**: Kling binds references as `@image_1` … `@image_9`. Writing `@Image1` is fine: the server rewrites it.
- **Duration**: whole seconds; the model takes 3–45, and the registry row lists the lengths on offer (3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45 at launch; check `video models`). A length that is not listed is refused before any credits are spent. Without `--duration` the job runs 5 s.
- **Resolution**: `480p` (default) or `1080p`. **Aspect**: `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`, and `auto` in text mode only.
- **Cost**: `per_second`, 5 cr/s at 480p and 20 cr/s at 1080p. Examples: 10 s at 480p = 50 cr, 10 s at 1080p = 200 cr, 45 s at 1080p = 900 cr.
- **Audio**: always generated; `--no-generate-audio` is ignored.
- **Prompt**: up to 52,000 characters in English and 20,000 in other languages (a mixed prompt counts against both); 20,000 flat with reference images.
- **Images**: JPEG or PNG. Other formats are converted for you.
- **Timing**: usually 3 to 6 minutes. `--wait` gives up after 15 minutes by default; the job keeps running, so follow it with `quickdesign video wait seedance <request_id>`.

## Compact prompt skeleton

```
<scene with @image_1 / @image_2 mentions, or a plain description>.
<camera and motion verbs>. <what is said, in quotes, if anyone speaks>.
No music score. No subtitles.
```

A reference-to-video clip may open on the reference images for a few frames. Tell the user if it shows; the app's Trim cuts it off.

## Cross-references

- Default for every video job → `./seedance-2.5.md`
- Reference videos on Kling → `./kling-4.0.md`
- Fixing one bad shot → `../references/fix-a-shot.md`
