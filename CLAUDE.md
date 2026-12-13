# Newman Plastic Surgery website: rules for every change

Read `docs/PROJECT-GOALS.md` and `docs/DESIGN-SYSTEM.md` first.

## 1. The whole site is MOBILE FIRST
The client's patients mostly use phones. Design and build for a phone first, then enlarge for desktop.
- Start every layout at phone width (about 390 px). Desktop is the enhancement, not the starting point.
- Check every change on a phone-sized screen before anything else, with a screenshot (Playwright `devices['iPhone 13']`), not only at desktop width.
- Do not let controls, filters, banners or menus take up a large part of a phone screen before the content. Photos and content come first.
- Thumb-friendly: tap targets at least 44 px, no hover-only actions, no tiny text.
- Do not crop patient photos by default. Frames follow the photo's shape (`NPS.pairRatio`); wide photos stack on phones.
- When proposing a layout, show the phone version first.

## 2. Client text and edits never live in the code
Everything the client can change in Admin (names, text, photos, procedures, team, gallery, categories) is stored in the server's saved data on the Render disk (`DATA_DIR=/var/data`), not in the code.
- Never hard-code a replacement for something the client edits (for example a renamed procedure). Code holds layout and behaviour; the original wording is only a starting point.
- Merging to `main` redeploys the live site. Check the client's edits are still there afterwards.
- Do not push to `main` or open a pull request unless the user says so.

## 3. Working with the user
- Ask one question at a time.
- When the user says "do not code yet", describe or mock up only.
