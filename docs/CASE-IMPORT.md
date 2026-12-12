# Case import (Admin > Import Case)

Adds many before-and-after cases and their photos to the Gallery in one go.

**Where:** Admin > **Import Case** (page: `redesign-v1/admin/import-case.html`, code: `redesign-v1/assets/js/case-import.js`).

## How it works
1. Prepare a **folder** containing `cases.json` and the photos it names. The client's AI makes this from her PowerPoint. The prompt is below, and the page shows it too under "How do I prepare the folder?".
2. Admin > Import Case > choose the folder.
3. A **preview** lists each case with its photos, errors (the case is skipped) and warnings (the case still imports).
4. Choose what happens to the new cases: **hidden and marked "To check"** (default) or **visible and checked**.
5. Press **Import**, then **Save changes**, review in the Gallery, then **Publish**. Nothing is public until Publish.

## Rules built into the importer
- Photos are **never cropped**. Photos wider than 1200 px are shrunk (same shape) and uploaded to the server disk with the existing `/api/upload`. Each case stores the returned `/uploads/...` URL. Focus is centred (`fx` 50, `fy` 50) and `zoom` is 1.
- Photos that are not 4:5 portrait, or are under 800 px wide, get a **warning only**.
- A case with a missing or unreadable photo, no gallery, or no views is **skipped**. The other cases still import.
- `gallery` matches an existing gallery by procedure id or name (case-insensitive). An unknown name offers to **create a new gallery** (choose its category) or to skip those cases.
- **Duplicates:** every imported case stores its `ref`. Re-importing a known `ref` defaults to **skip**. The preview lets you choose **replace**, which keeps the case's id and position.
- Folder selection only (no zip). JPG, PNG or WebP only (HEIC is rejected with a hint).

## cases.json (format `nps-cases`, version 1)
```json
{
  "format": "nps-cases",
  "version": 1,
  "cases": [
    {
      "ref": "deck-2026-12-slide-03",
      "gallery": "facelift",
      "title": "Facelift",
      "addOn": "with Neck Lift",
      "patient": "Patient 3",
      "age": 54,
      "height": "5'6\"",
      "weight": "140 lbs",
      "implant": "",
      "postop": "6 months post-op",
      "views": [
        {
          "label": "Front",
          "before": "p03-front-before.jpg",
          "after": "p03-front-after.jpg"
        },
        {
          "label": "Side",
          "before": "p03-side-before.jpg",
          "after": "p03-side-after.jpg"
        }
      ]
    }
  ]
}
```
Required per case: `gallery`, and at least one view (1 to 6) with `before` and `after` file names. Everything else is optional: `ref` (strongly recommended), `title`, `addOn`, `patient`, `age`, `height`, `weight`, `implant`, `postop`. Unknown fields are ignored with a warning.

## Prompt for the client's AI (a copy of what the page shows)
```text
I will give you a PowerPoint with one before-and-after case per slide. Turn it into an import folder for our website gallery.

WHAT TO PRODUCE
A folder that contains:
1. cases.json  (exact format below)
2. every photo that cases.json mentions, saved with exactly the file names used in cases.json

cases.json FORMAT (one entry in "cases" per slide):
{
  "format": "nps-cases",
  "version": 1,
  "cases": [
    {
      "ref": "deck-2026-12-slide-03",
      "gallery": "facelift",
      "title": "Facelift",
      "addOn": "with Neck Lift",
      "patient": "Patient 3",
      "age": 54,
      "height": "5'6\"",
      "weight": "140 lbs",
      "implant": "",
      "postop": "6 months post-op",
      "views": [
        {
          "label": "Front",
          "before": "p03-front-before.jpg",
          "after": "p03-front-after.jpg"
        },
        {
          "label": "Side",
          "before": "p03-side-before.jpg",
          "after": "p03-side-after.jpg"
        }
      ]
    }
  ]
}

FIELD RULES
- "format" must be "nps-cases" and "version" must be 1.
- "ref": a short unique id for the case, such as the deck name plus slide number. Never reuse a ref.
- "gallery": REQUIRED. The procedure, e.g. "facelift", "breast-augmentation", "rhinoplasty", or the procedure name in plain words. Use the same wording for every case of the same procedure.
- "views": REQUIRED, 1 to 6 views per case. Each has a "label" (Front, Side, Three-quarter...) and a "before" and an "after" file name. Every view needs both photos.
- Optional text: title, addOn ("also done with"), patient (e.g. "Patient 3", never a real name), age (a number), height, weight, implant, postop (time since surgery). Leave a field out, or "", if the slide does not say. Do not invent values.
- Do not add any other fields.

PHOTO RULES (important)
- Take the before and after photos from the slide at the highest quality available. Do NOT screenshot the slide.
- Crop every photo to 4:5 portrait (width : height = 4 : 5), for example 1200 x 1500 px. The gallery shows photos in a 4:5 frame, so this is how they will look. Never stretch or squash a photo to reach 4:5. Crop instead.
- Size: about 1200 px wide (never under 800 px wide). Save as JPG, quality about 85, under about 500 KB each.
- Within one view, crop the BEFORE and AFTER the same way: same region, same scale, same distance from the patient, so the comparison is fair.
- Keep the treated area centred with some space around it. Do not cut off the treated area.
- Make sure each photo is upright (rotation applied to the pixels, not just a rotation tag). Remove EXIF/metadata. Remove or crop out anything that identifies the patient other than what the slide intends to show (name tags, paperwork, text overlays).
- File names: lower-case, no spaces, like p03-front-before.jpg and p03-front-after.jpg.

WHEN YOU ARE DONE
List every photo that could not meet the photo rules (and why), and every slide you skipped or were unsure about. Do not guess.
```

## Tests
`node redesign-v1/tools/test-case-import.js` checks the validation rules and that the prompt contains the format and the photo rules.
