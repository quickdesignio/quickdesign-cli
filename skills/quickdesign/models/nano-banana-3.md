---
slug: nano-banana-3
category: image_edit
provider: kie
status: opt-in
description: Nano Banana 3 (Google's newest image model; `nano-banana-3-t2i` for text-to-image). Up to 14 reference images, the 15 Nano Banana ratios including 4:5 / 5:4, 1K / 2K / 4K at 2 / 3 / 4 cr, the same price as Nano Banana 2.1. Added 2026-12-30 next to 2.1; 2.1 stays the registry's latest and Sunburst 2.5 the default edit model until the user says otherwise.
---

## When to use

**When the user names Nano Banana 3**, or offer it (ask first) when:

- More than 10 references are needed on a Nano Banana budget (3 takes 14; 2.1 takes 10; Sunburst 2.6 takes 16 at 12–24 cr).
- A 2.1 result drifts on a face or product across many references, or its lettering is off, and the user wants to try the newer model at the same price.

Everything in `./nano-banana-2.md` (when Nano Banana beats Sunburst, `@ImageN` labels, moderation gotchas) applies unchanged. Do not move a job from `nano-banana-2-1` or Sunburst to 3 on your own (`../SKILL.md` cardinal rule #0).

## Hard facts (live)

```bash
quickdesign cost nano-banana-3 -r 2K --num 1
quickdesign image models | jq '.data[] | select(.slug | startswith("nano-banana-3"))'
```

- **Slugs**: `nano-banana-3` (with references) and `nano-banana-3-t2i` (without). The server picks the row that fits the request in both directions, so either slug works with or without references.
- **References**: 1–14 `--reference-image`, in submission order (`@Image1`, …). A 15th is refused before any credits are spent.
- **Resolutions**: `1K` / `2K` / `4K` → **2 / 3 / 4 cr** per image. `0.5K` runs at 1K. The model's 8K tier is not offered: an 8K request runs, and is billed, at 4K.
- **Aspect ratios**: `auto`, `1:1`, `9:16`, `16:9`, `4:5`, `5:4`, `3:4`, `4:3`, `2:3`, `3:2`, `21:9`, `1:4`, `4:1`, `1:8`, `8:1`. Any other ratio is rendered as the closest of these.
- **Prompt**: up to 20,000 characters; a longer one is refused before any credits are spent.
- No seed. One image per provider task; `--num N` runs N tasks and bills N images.

## Call

```bash
quickdesign image generate \
  --model nano-banana-3 \
  --reference-image avatar.jpg --reference-image product.jpg \
  --aspect-ratio 4:5 --resolution 2K \
  -p "Edit @Image1: she now holds the product in @Image2 exactly. Keep face, hair, outfit, setting and lighting unchanged from @Image1." \
  -o ./feed.png --wait
```

## Cross-references

- When Nano Banana at all, prompt skeletons, moderation → `./nano-banana-2.md`
- Default edit model → `./gpt-image-2-5-sunburst-i2i.md`
- Multi-product reference pattern → `../references/multi-reference-pattern.md`
