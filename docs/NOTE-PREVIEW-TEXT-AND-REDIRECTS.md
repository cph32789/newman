# Note: preview wording still on the live site, and three old URLs (12 Dec 2026)

Written as a note only. No code was changed for any of this.

## 1. "Sample content" line on every procedure page (live now)
Every procedure page on newmanplasticsurgery.com ends with this line:

> Sample content for the design review. Procedure details are general and need Dr. Newman's review before launch.

I found it on all 8 procedure pages I checked (facelift, botox, microneedling, tummy-tuck, nose-surgery, breast-augmentation, and the new dermaplaning and facial-implants pages). The home page also has 8 matches for "sample content", "design review" or "illustrative".

- Where it comes from: the page template, `redesign-v1/tools/build-procedures.js` (the `<p class="note">` near line 240). It is not an Admin field.
- Decision needed: remove the line (or reword it) once Dr. Newman has reviewed the procedure text.
- To do later, in a code session: remove it, rebuild the procedure pages, and check the home page matches.

## 2. Three old URLs that still redirect to a nearby page (left as is, by decision)
| Old URL | Redirects to now | New page that now exists |
|---|---|---|
| /procedures/non-surgical/dermaplaning | /procedures/skin-care/ | /procedures/dermaplaning/ |
| /procedures/face/facial-implants | /procedures/facelift/ | /procedures/facial-implants/ |
| /procedures/laser-treatments/acne-treatment | /procedures/laser-resurfacing/ | /procedures/bbl-forever-clear/ (existing page) |

- The redirect rules live in `redesign-v1/tools/build-redirects.js` and are generated into `redesign-v1/data/redirects.json` and `docs/REDIRECT-MAP.csv`.
- Decision: leave them as they are for now.
- Skin cancer reconstruction (`/skin-cancer-reconstruction`) still goes to the home page. The old page was empty, so nothing was lost.

## 3. Review still needed
- Dr. Newman should read /procedures/dermaplaning/ and /procedures/facial-implants/. Both are published now.
