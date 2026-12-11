# Seventh Exhibit — Character Photo Plan and Prompts

## Bundle size policy

This project has **no maximum bundle size target**. The game is packaged for
local use on Windows, Linux, mobile (APK) and as a local web build. Large images,
audio and long documents are expected. Do not downscale, crop or truncate
content to hit a size budget. Prefer quality and readability; compression is
optional, not a requirement.

## Where the photos are used

Character portraits are declared in `cases/seventh-exhibit/characters/<id>.json`
as the optional `portrait` asset and rendered in:

- the phone **Contacts** app (list avatar and large avatar on the detail page);
- the **story overlay** speaker row during the intro, the `midnight-call`
  cutscene and the outro;
- the desk document **`doc-photo-lineup.md`** („Фотоалбум по случая“), which
  arranges the portraits in a compact photo grid.

The photo album is part of the case logic: the guard identifies archive photo
**04** (man with glasses and a white lab coat) and excludes archive photo **08**
(Teodora, long hair). The player matches archive numbers to names in Contacts.

## Archive number map

| Archive | Character           | File                                  |
| ------- | ------------------- | ------------------------------------- |
| 01      | Ева Ангелова        | `media/portraits/eva-angelova.webp`    |
| 02      | Иван Драганов       | `media/portraits/ivan-draganov.webp`   |
| 03      | Стоян Петров        | `media/portraits/stoyan-petrov.webp`   |
| 04      | Никола Вранчев      | `media/portraits/nikola-vranchev.webp` |
| 05      | Мила Рангелова      | `media/portraits/mila-rangelova.webp`  |
| 06      | Борис Хаджиев       | `media/portraits/boris-hadzhiev.webp`  |
| 07      | Виктор Ангелов      | `media/portraits/viktor-angelov.webp`  |
| 08      | Теодора Кирова      | `media/portraits/teodora-kirova.webp`  |

## Output specification

- Aspect ratio 3:4, portrait orientation. The shipped assets are WebP:
  768×1024 for character portraits and 1024×1365 for scene images.
- Keep full resolution; this is a local game.
- Chest-up or head-and-shoulders, looking at the camera.
- Consistent style across all eight images: photorealistic, cinematic but
  natural, muted colour palette, dark neutral background.
- No text, letters, numbers, logos, watermarks or readable badges. Lanyards and
  police badges must be blank shapes.
- Faces must be distinct and consistent with the descriptions below. Do not
  add glasses to anyone except Nikola, and do not give anyone except Teodora
  long hair.

## Replacing the placeholders

1. Generate the image with the prompt below.
2. Save it as
   `cases/seventh-exhibit/media/portraits/<character-id>.webp` (or `.png`).
3. Update the character JSON:

   ```json
   "portrait": {
     "path": "media/portraits/nikola-vranchev.webp",
     "alt": "Портрет на Никола Вранчев",
     "width": 1024,
     "height": 1365
   }
   ```

4. Update the matching `:::figure{src="..."}` in
   `cases/seventh-exhibit/documents/doc-photo-lineup.md`.
5. Run `npm run case:validate` and `npm run case:pack`.

The generated portraits are now in place as WebP files. The prompts below are
kept for regeneration or for producing variants.

## Shared prompt template

Use this prefix and suffix for every portrait, changing only the subject block.

**Prefix:**

> Photorealistic chest-up portrait photograph, vertical 3:4 composition, person
> facing the camera, soft cinematic key light from the left, muted dark neutral
> background, shallow depth of field, 50mm lens, natural skin texture, subtle
> film grain, contemporary Bulgarian setting, 2026, no text, no watermark, no
> logo.

**Negative prompt:**

> text, letters, numbers, watermark, logo, signature, cartoon, anime,
> illustration, painterly, plastic skin, oversaturated, deformed hands, extra
> fingers, duplicate face, cropped head, blurry, low resolution, nsfw

## Portrait prompts

### 01 — Eva Angelova (`eva-angelova`)

> Photorealistic chest-up portrait of a 47-year-old Bulgarian woman, dark bob
> haircut with a few grey strands, sharp intelligent eyes, minimal makeup, pearl
> earrings, charcoal business blazer over a cream blouse. Controlled, guarded
> expression. Background: a dim gallery office with blurred framed paintings.

Must show: dark bob, pearl earrings, blazer.

### 02 — Ivan Draganov (`ivan-draganov`)

> Photorealistic chest-up portrait of a 60-year-old Bulgarian man, thick white
> hair and a neatly trimmed white beard, deep laugh lines, burgundy velvet
> blazer, white shirt, black bow tie, thin gold ring. Self-assured collector's
> expression. Background: warm hotel bar bokeh.

Must show: white hair and beard, bow tie.

### 03 — Stoyan Petrov (`stoyan-petrov`)

> Photorealistic chest-up portrait of a 54-year-old Bulgarian man, completely
> bald, grey walrus moustache, weathered face, navy security uniform with a
> blank rectangular badge and plain epaulettes. Calm, tired, honest expression.
> Background: dark gallery entrance at night.

Must show: bald head, moustache, uniform. No glasses.

### 04 — Nikola Vranchev (`nikola-vranchev`)

> Photorealistic chest-up portrait of a 38-year-old Bulgarian man, short brown
> hair, trimmed brown beard, rectangular black-framed glasses, pale tired
> complexion, white restoration lab coat over an olive shirt, a fine brush in
> the breast pocket. Nervous, over-controlled expression. Background: a
> restoration laboratory with blurred canvases and a lamp.

Must show: **rectangular glasses**, trimmed beard, **white lab coat**. This is
the only character with glasses and a lab coat; archive photo 04 depends on it.

### 05 — Mila Rangelova (`mila-rangelova`)

> Photorealistic chest-up portrait of a 34-year-old Bulgarian woman, dark brown
> hair pulled into a low practical bun, sharp brown eyes, no glasses, black
> leather jacket over a white shirt. calm, observant, slightly sceptical
> expression. Background: a dim private investigator's office with case files.

Must show: low bun, leather jacket, no glasses.

### 06 — Boris Hadzhiev (`boris-hadzhiev`)

> Photorealistic chest-up portrait of a 45-year-old Bulgarian man, short dark
> hair, clean-shaven with light stubble, tired eyes, dark blue police uniform
> with plain epaulettes and a blank badge. Official but impatient expression.
> Background: a police office with blurred filing cabinets.

Must show: police uniform, short hair, no glasses.

### 07 — Viktor Angelov (`viktor-angelov`)

> Photorealistic chest-up portrait of a 51-year-old Bulgarian man, grey hair,
> short grey beard, heavy eyelids, dark suit with an open white shirt collar.
> Charming but calculating expression. Background: a dark gallery wall with a
> single spotlight.

Must show: grey beard, suit.

### 08 — Teodora Kirova (`teodora-kirova`)

> Photorealistic chest-up portrait of a 33-year-old Bulgarian woman, **long
> auburn-red hair falling over the shoulders**, green blouse, thin gold necklace,
> a curator lanyard with a completely blank white card. Direct, defiant
> expression. Background: an exhibition wall with blurred artwork.

Must show: **long auburn-red hair**, green blouse, lanyard. No glasses.

## Optional scene replacements

These replace the three existing `.svg` scene assets. They are optional; the
case works with the current placeholders.

### `media/intro-gallery.svg`

> Wide interior of a small contemporary art gallery after closing time, dark
> wooden floor, three framed paintings under warm spotlights, deep shadows, no
> people, cinematic 16:10 composition, photorealistic, moody, no text.

### `media/exhibit-portrait.svg`

> Museum photograph of an early-20th-century oil portrait of an unknown woman,
> dark muted palette, ornate tarnished gold frame, subtle craquelure, hung on a
> dark wall, front-facing, photorealistic, no text.

### `media/photo-storage.svg`

> Art gallery storage room at night, metal shelving with wrapped frames, a
> marble statue base, a heavy safe, a fallen shelf and scattered frames on the
> floor, cold lamp light, cinematic 16:10 composition, photorealistic, no
> people, no blood, no text.
