---
slug: happywan
category: video_generate
provider: kie
status: opt-in
description: HappyWan and HappyWan Prime (`happywan`, `happywan-prime`) — frames (first, last or both) or references (up to 50 images, 10 videos, 10 audio files), 2–45 s with optional audio; Prime adds 4K. Slow (plan for up to 30 minutes) and reference videos add their seconds to the price. Use only when the user asks for HappyWan.
---

## When to use

**Only when the user names HappyWan** (or picks it when you ask). The default for every video job is the latest Seedance (`seedance-2.5`, `../SKILL.md` cardinal rule #0). The points below describe what this model is good at, so you can answer the user's questions about it. They are never a reason to switch on your own.

- User explicitly named HappyWan (or Wan)
- More reference images than any other model takes (up to 50)
- A clip that must END on a given image (a last frame with no first frame)
- One continuous clip up to 45 s
- Native 4K: `happywan-prime` only

Not for anything urgent: it is the slowest model on the platform. Not for a last frame together with references (refused).

## Hard facts (live)

```bash
quickdesign cost happywan -d 10 --resolution 720p
quickdesign cost happywan-prime -d 10 --resolution 4k
quickdesign video models | jq '.data[] | select(.slug | startswith("happywan"))'
```

- **CLI**: `quickdesign video generate --provider seedance --model happywan ...` (or `--model happywan-prime`). The job is polled as provider `seedance`.
- **Two input modes, picked from the flags** (plus a plain prompt for text-to-video):
  - frames: `--image` (first frame), `--end-image` (last frame), or both. `--end-image` alone works on these two models only;
  - references: `--reference-image` (max 50), `--reference-video` (max 10), `--reference-audio` (max 10). Each video or audio clip must be 2–45 s and each kind at most 45 s in total. With `--image` next to references, that image is the first reference image.
- **Mentions**: write `@Image1`, `@Video1`, `@Audio1` as usual (numbered in the order the flags are given); the server turns them into the spelling the model reads.
- **Duration**: whole seconds; the model takes 2–45, and the registry row lists the lengths on offer (2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45 at launch; check `video models`). Without `--duration` the job runs 5 s.
- **Resolution**: `480p`, `720p` (default), `1080p`; `happywan-prime` also `4k`. **Aspect**: `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`, `auto`.
- **Cost** (`per_second`, credits per output second):

  | | 480p | 720p | 1080p | 4k |
  |---|---|---|---|---|
  | `happywan` | 5 | 9 | 18 | n/a |
  | `happywan-prime` | 6 | 13 | 25 | 46 |

  **Reference videos are billed too**: their seconds, added up and rounded up, at 5 / 9 / 18 cr/s on `happywan` and 4 / 8 / 15 / 28 cr/s on `happywan-prime` (the rate of the OUTPUT size). The server measures each clip when the job starts, so the length that counts is the file's real length; a clip it cannot read is refused before any credits are spent (use an MP4 or MOV at a public link, or a local file). Examples: `happywan` 10 s at 1080p = 180 cr; the same with reference videos of 6.2 s and 8 s = (10 + 15) × 18 = 450 cr. `happywan-prime` 10 s at 1080p with one 12.4 s reference video = 10 × 25 + 13 × 15 = 445 cr. `quickdesign cost` shows the price without reference videos, so add them yourself and **tell the user the full number before starting**.
- **Audio**: on by default; `--no-generate-audio` turns it off.
- **Prompt**: up to 20,000 characters.
- **Timing**: usually 5 to 14 minutes on `happywan` (it can take close to half an hour) and 3 to 8 on `happywan-prime`. `--wait` allows 30 minutes on `happywan` and 20 on `happywan-prime` (CLI ≥ 0.26.0). If it gives up, the job keeps running: `quickdesign video wait seedance <request_id>`.
- **4K** from `happywan-prime` is 10-bit H.265 in an mp4; some players and browsers do not show it. Say so before a user pays 46 cr/s for it.

## Compact prompt skeleton

```
@Image1 <does what>, moving like @Video1, in the place from @Image2.
<camera and motion verbs>. <what is said, in quotes, if anyone speaks>.
No music score. No subtitles.
```

## Cross-references

- Default for every video job → `./seedance-2.5.md`
- Long single clips without the wait → `./kling-4.5.md`
- Native 4K on Seedance → `./seedance-2.0-r2v.md`
- Fixing one bad shot → `../references/fix-a-shot.md`
