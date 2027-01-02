---
slug: muse-video-2
category: video_generate
provider: kie
status: opt-in
description: Muse Video 2.0 (Meta) — the cheapest video model, 3 cr/s at 720p with native audio, 4–30 s, driven by references (up to 20 images, 5 videos, 5 audio files) or a plain prompt. Use only when the user asks for Muse or for the cheapest video.
---

## When to use

**Only when the user names Muse Video** (or picks it when you ask, or asks for the cheapest way to get a video). The default for every video job is the latest Seedance (`seedance-2.5`, `../SKILL.md` cardinal rule #0). The points below describe what this model is good at, so you can answer the user's questions about it. They are never a reason to switch on your own.

- User explicitly named Muse Video
- Budget drafts: 10 s costs 30 cr (Seedance 2.5 is several hundred)
- Many references in one shot: 20 images, plus reference videos and audio

Not for: 1080p or 4K (720p only), a last frame (it has no frame inputs at all), or a clip longer than 30 s.

## Hard facts (live)

```bash
quickdesign cost muse-video-2 -d 10 --resolution 720p
quickdesign video models | jq '.data[] | select(.slug=="muse-video-2")'
```

- **CLI**: `quickdesign video generate --provider seedance --model muse-video-2 ...`. The job is polled as provider `seedance`.
- **Inputs**: prompt only, or references: `--reference-image` (max 20), `--reference-video` (max 5, 30 s in total), `--reference-audio` (max 5). There is no first or last frame: a single `--image` is sent as the first reference image (say "use @Image1 as the first frame" in the prompt), and `--end-image` is refused before any credits are spent.
- **Mentions**: `@Image1`, `@Video1`, `@Audio1`, numbered in the order the flags are given.
- **Duration**: whole seconds; the model takes 4–30, and the registry row lists the lengths on offer (4, 5, 8, 10, 12, 15, 20, 25, 30 at launch; check `video models`). Without `--duration` the job runs 5 s. The delivered clip can be slightly shorter or longer than asked; the charge follows what was asked.
- **Resolution**: `720p` only. **Aspect**: `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`, `auto`.
- **Cost**: `per_second`, 3 cr/s. 10 s = 30 cr, 30 s = 90 cr. Reference videos and audio add nothing.
- **Audio**: always generated; `--no-generate-audio` is ignored.
- **Prompt**: up to 32,000 characters.
- **Timing**: usually 2 to 7 minutes. `--wait` gives up after 15 minutes by default; the job keeps running, so follow it with `quickdesign video wait seedance <request_id>`.

## Compact prompt skeleton

```
@Image1 <does what>, in the place from @Image2. <camera and motion verbs>.
<what is said, in quotes, if anyone speaks>. No music score. No subtitles.
```

## Cross-references

- Default for every video job → `./seedance-2.5.md`
- Cheapest image model, same family → `./muse-image-2.md`
- Fixing one bad shot → `../references/fix-a-shot.md`
