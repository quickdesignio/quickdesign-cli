---
slug: seedream-5.5
category: image_edit
provider: kie
status: opt-in
description: Seedream 5.5 (ByteDance; `seedream-5.5` edits with 1–4 reference images, `seedream-5.5-t2i` is text-to-image). Photoreal detail, sizes 1K / 1.5K / 2K / 3K (no 4K), 8 ratios without 4:5 / 5:4. Text 2 / 2 / 3 / 7 cr, edit 3 / 3 / 4 / 8 cr. Added 2026-12-30; only when the user names Seedream.
---

## When to use

**When the user names Seedream (5.5)**, or offer it (ask first) for photoreal product and lifestyle stills where the Sunburst or Nano Banana look is not what they want. It is not a default for anything (`../SKILL.md` cardinal rule #0).

Not for: **4:5 / 5:4** deliverables (it has neither; they are rendered as 3:4 / 4:3), **4K** output (its largest size is 3K), or prompts under 5 characters.

## Hard facts (live)

```bash
quickdesign cost seedream-5.5 -r 2K --num 1        # edit row
quickdesign cost seedream-5.5-t2i -r 2K --num 1    # text row
quickdesign image models | jq '.data[] | select(.slug | startswith("seedream-5.5"))'
```

- **Slugs and price**: `seedream-5.5` (needs 1–4 references) and `seedream-5.5-t2i` (none). The server picks the row that fits the request in both directions, and **that row's price applies**: a `-t2i` call with a reference is billed as an edit. Edit costs one credit more because the model bills its input images.
- **Sizes** (`--resolution`): `1K` / `1.5K` / `2K` / `3K`. Text **2 / 2 / 3 / 7 cr**, edit **3 / 3 / 4 / 8 cr** per image. `4K` runs, and is billed, at 3K; `0.5K` at 1K. `quickdesign cost` refuses a size the row does not list, so price `3K`, not `4K`.
- **Aspect ratios**: `1:1`, `9:16`, `16:9`, `3:4`, `4:3`, `2:3`, `3:2`, `21:9`. The edit row also takes `auto` (match the first reference), except at 3K, where `auto` becomes `1:1`: pass a ratio for 3K edits. Text-to-image has no `auto`; without a ratio it renders `1:1`.
- **Prompt**: 5 to 5,000 characters. A longer one is refused before any credits are spent; a shorter one is refused with a plain message and refunded.
- **References**: `@Image1`, … in submission order, at most 4 (brand-kit logos count); a 5th is refused before any credits are spent. For more references use `nano-banana-3` (14).
- The older `seedream-v4.5` row is a different model on a different price curve; do not mix them up.

## Call

```bash
quickdesign image generate \
  --model seedream-5.5 \
  --reference-image product.jpg \
  --aspect-ratio 3:4 --resolution 3K \
  -p "Place the product in @Image1 on a sunlit marble counter, soft morning shadows, shallow depth of field. Keep the product's shape, label and colors exactly as in @Image1." \
  -o ./still.png --wait
```

## Cross-references

- Default edit model → `./gpt-image-2-5-sunburst-i2i.md`
- 4:5 / 5:4 → `./nano-banana-2.md` (or `./gpt-image-2-6-sunburst-i2i.md`)
- Multi-product reference pattern → `../references/multi-reference-pattern.md`
