---
slug: muse-image-2
category: image_edit
provider: kie
status: opt-in
description: Muse Image 2.0 (Meta; `muse-image-2-t2i` for text-to-image). The cheapest image model, 1 cr per image at 1K or 2K, with clean lettering and up to 10 reference images. 13 ratios including 4:5 / 5:4. Added 2026-12-30; only when the user names it or asks for the cheapest drafts.
---

## When to use

**When the user names Muse Image**, or offer it (ask first) for **bulk drafts**: at 1 cr per image it is half the price of `nano-banana-2-1` at 1K and a third at 2K. It is not a default for anything (`../SKILL.md` cardinal rule #0), and finals still go through the default edit model unless the user picks otherwise.

Not for 4K: its largest size is 2K.

## Hard facts (live)

```bash
quickdesign cost muse-image-2 -r 2K --num 4
quickdesign image models | jq '.data[] | select(.slug | startswith("muse-image-2"))'
```

- **Slugs**: `muse-image-2` (with references) and `muse-image-2-t2i` (without). The server picks the row that fits the request in both directions.
- **References**: 1–10 `--reference-image`, in submission order (`@Image1`, …). An 11th is refused before any credits are spent.
- **Resolutions**: `1K` / `2K` → **1 cr** per image either way. `4K` runs at 2K.
- **Aspect ratios**: `auto`, `1:1`, `9:16`, `16:9`, `4:5`, `5:4`, `3:4`, `4:3`, `2:3`, `3:2`, `21:9`, `1:4`, `4:1`.
- **Pass a ratio when the size matters.** The model applies `--resolution` only next to a fixed ratio; with `auto` (or none) it chooses the output size itself.
- **Prompt**: up to 32,000 characters; a longer one is refused before any credits are spent.

## Call

```bash
quickdesign image generate \
  --model muse-image-2 \
  --reference-image product.jpg \
  --aspect-ratio 4:5 --resolution 2K --num 4 \
  -p "A flat-lay of the product in @Image1 on pastel paper with the headline 'NEW IN' in bold sans-serif at the top. Keep the product exactly as in @Image1." \
  -o ./drafts.png --wait
```

## Cross-references

- Default edit model → `./gpt-image-2-5-sunburst-i2i.md`
- Other budget route with 4K → `./nano-banana-2.md`
- Multi-product reference pattern → `../references/multi-reference-pattern.md`
