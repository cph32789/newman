# End-to-end migration plan: newmanplasticsurgery.com

Assumption (to be confirmed in Phase 1): GoDaddy is both the **registrar** (owns the domain, handles renewals and DNS) and the **web host** (runs the old WordPress site, probably behind the Sucuri firewall that came with it).

**Decisions made (8 Dec 2026):**
- The client creates and pays for their **own Render account**. The service is built fresh there from `render.yaml` (not transferred), and Admin data moves over with Admin > Export / Import.
- The **code stays in the developer's GitHub** (`cph32789/newman`). The client's Render connects to it and deploys the `main` branch.
- Email and everything else at GoDaddy stay exactly as they are. Only the web records change.
- Official address: **`newmanplasticsurgery.com`** (no www). `www` redirects to it.
- Target: **before the holidays**. The developer sits with the client in person for the GoDaddy change, so delegate access is optional.

Goal: move visitors to the new site (Redesign v1) with no downtime, no lost Google ranking, no lost email, and a way back within minutes. The old site is disconnected, never deleted.

---

## The big picture

```
BEFORE                                   AFTER
visitors ─► GoDaddy DNS ─► Sucuri ─►     visitors ─► GoDaddy DNS ─► Render (new site)
            GoDaddy hosting (WordPress)              GoDaddy hosting (old WordPress) = idle, kept as fallback
email    ─► GoDaddy / Microsoft 365      email    ─► same as before, untouched
```

Only two DNS records change: the web address (`@`, an A record) and `www` (a CNAME). Everything else stays.

### Why the new site goes on Render, not GoDaddy hosting
The new site includes a small Node server (Admin, saved edits, photo uploads, contact form, spam protection). GoDaddy shared, cPanel and Managed WordPress hosting run PHP, not Node, so they cannot run it. A GoDaddy VPS could, but that means us maintaining a server (security patches, backups, certificates). Render already runs the site, with a disk. So GoDaddy stays as registrar, DNS and email, and the website points to Render.

If the client insists on everything at GoDaddy, the fallback is a static copy of the pages on GoDaddy hosting. That loses the Admin and the contact form and overwrites the old site, so we recommend against it.

---

## Open launch blockers (11 Dec)

1. **Render is not set up for the client yet.** Follow `docs/RENDER-SETUP-CLIENT.md`: client account and billing, developer invited, service deployed from `main`, content restored, custom domains added (DNS untouched).
2. **Resend is not set up yet.** Follow `docs/RESEND-SETUP.md`. Use the fast path if the domain is not verified in time.
3. **Merge this branch to `main`** (Render deploys `main`; it has two commits this branch lacks).
4. Everything in the go/no-go list below.

## Compressed schedule (launch Friday 11 Dec)

Written Wed 9 Dec. Target: **Fri 11 Dec, early morning (7 to 9 am)**, with you and the client in person. **Fallback: Tue 15 Dec** (go/no-go Mon 14 Dec). Do not slide to 22 Dec unless 15 Dec also fails.

A Friday launch has no weekday buffer. The rollback is only a DNS change (about 10 minutes), but someone must be reachable all weekend and the contact form inbox must be watched.

| When | What | Who |
|---|---|---|
| **Wed 9 Dec (today)** | Client creates the Render account, adds billing, invites you. | Client |
| | In person at GoDaddy: Phase 1 discovery, save every DNS record as `dns-before.txt`, **lower TTL to 600 s** on `@` and `www`. Do this today so it has propagated by Friday. | You, client |
| | Old-site backup, and ask whoever edits it to **stop editing** (it was edited on 8 Dec). | You |
| | Merge this branch to `main` (Render deploys `main`). | You (needs your OK) |
| | Send Dr. Newman the review guide at `/review/` and ask for written approval by Thursday noon. Confirm photo and video permissions. | You |
| | Collect the Google Analytics, Ads and Meta IDs, the list of ad conversions, and the form recipient address. | You, client |
| **Thu 10 Dec** | Deploy the Blueprint in the client's Render, import Admin data, set `SITE_URL`, `ADMIN_PASSWORD`, `NOTIFY_TO`, `RESEND_API_KEY`, `MAIL_FROM`, Turnstile keys. Keep `PREVIEW_PASSWORD` on. | Me, you |
| | Add both domains in Render (do not touch DNS). Confirm always-on plan with the disk. Set up the uptime monitor. | You |
| | Install the Analytics, Ads and Meta tags and rebuild the conversions. | Me |
| | Real contact-form test: message arrives by email and in the Admin Inbox. Full test pass on phone and laptop. | You, client |
| | Fresh old-site backup if anyone edited it. Written sign-off in hand. | You |
| | **Go/no-go at 5 pm** against the list below. | You, client |
| **Fri 11 Dec** | **Launch (Phase 6).** Client on a call or in the room. Then check everything in the verification list, and stay reachable until evening. | You, client |
| Sat 12 – Sun 13 Dec | Check the form inbox, uptime alerts and Search Console. | You |
| Mon 14 Dec | Review 404s, add missed redirects. If launch slipped, this is the go/no-go for Tue 15 Dec. | You |

### Go / no-go list (Thursday 5 pm)
All must be yes, or launch moves to Tue 15 Dec:
- [ ] Client's Render service is up from `main`, always-on, disk attached, Admin data imported.
- [ ] `https://<service>.onrender.com/robots.txt` says `Disallow: /` (the preview password is still on).
- [ ] Resend is set up (`docs/RESEND-SETUP.md`): Admin > Settings > Email delivery shows the key, recipient and sender, a test email arrived, and a real form message arrived by email and in the Inbox.
- [ ] Render is set up for the client (`docs/RENDER-SETUP-CLIENT.md`).
- [ ] Dr. Newman's approval in writing (email is fine).
- [ ] `dns-before.txt` saved, TTL lowered, no AAAA or CAA surprises.
- [ ] Old-site backup is fresh and stored off GoDaddy.
- [ ] Analytics tag installed. (Ads and Meta tags, if ads are running. Otherwise pause the ads over the weekend.)
- [ ] The client or you can sign in to the GoDaddy account on Friday morning.

### What I already did (Wed 9 Dec)
- Indexing switch, `robots.txt`, `sitemap.xml`, canonical host (`www` to apex).
- Redirect map for all 337 old URLs, with `gclid` and `utm_*` kept.
- **Privacy & terms page** (`/privacy/`): the practice's own terms of service and privacy-policy wording from the old site (carried over unchanged), plus a plain-language "what this website collects" section. The old `/terms-of-use-privacy-policy` redirects to it. Footer link added on every page.
- **Removed preview wording** from every public page: the footer said "Independent design preview, not the live practice website", and the form said "this form does not send anything yet" and "Nothing has been sent or saved". The form already sends to the server.

## Phase 0. Decisions and access (T minus 3 weeks)

| # | Step | Owner |
|---|---|---|
| 0.1 | Client adds the developer as a **delegate** on the GoDaddy account (Account Settings > Delegate Access). Choose access to Domains and Hosting. No password sharing. | Client |
| 0.2 | Agree the launch window (early morning, Tuesday to Thursday, no holiday). | Client, developer |
| 0.3 | Agree who approves content (Dr. Newman) and who can say "go" on launch day. | Client |
| 0.4 | List every person or agency with a login to the old site or GoDaddy (web designer, marketing agency, SEO). Tell them a change is coming. | Client |
| 0.5 | ~~Decide the official address~~ Decided: `newmanplasticsurgery.com`. `www` redirects to it. | Done |
| 0.6 | Client creates a Render account (render.com), adds a payment method, and invites the developer as a team member. In Render, connect the GitHub repo `cph32789/newman` (the developer authorizes the Render GitHub app for it). | Client, developer |
| 0.7 | In the client's Render: New > Blueprint > pick the repo. It creates the `newman-preview` service and a 1 GB disk (Starter plan with a disk; the client pays Render directly, check Render's current price when choosing the plan). Set `PREVIEW_PASSWORD`, `ADMIN_PASSWORD`, `SITE_URL`. | Developer, with the client |
| 0.8 | Move Admin data: in the developer's current preview, Admin > Settings > Download backup (now includes photos), then Restore from file in the client's service. Check pages, photos and the inbox look the same. | Developer |
| 0.9 | After launch, shut down the developer's own Render service so there is only one copy that takes form submissions. First change the GitHub Pages redirect in every page (it sends `*.github.io` visitors to `newman-preview.onrender.com`) to point at `https://newmanplasticsurgery.com`, or those visitors land on a dead page. | Developer |

## Phase 1. Discovery: confirm what GoDaddy actually has (T minus 3 weeks)

In GoDaddy, My Products. Write the answers into the launch checklist (`docs/LAUNCH-CHECKLIST-GODADDY.md` section 1).

1. **Domain**: registrar, expiry date, auto-renew, domain lock, WHOIS privacy, DNSSEC on or off.
2. **DNS**: Domain > DNS > Nameservers. Are they GoDaddy's? If custom (Sucuri, Cloudflare), then DNS changes happen there, not at GoDaddy.
3. **DNS records**: export or screenshot the full list. Note A, AAAA, CNAME, MX, TXT, SRV, CAA. Mark which are web, which are email, which are unknown.
4. **Hosting plan type**: Managed WordPress, cPanel (Linux) or Websites + Marketing. Renewal date and price.
5. **Email**: GoDaddy Workspace, Microsoft 365 bought through GoDaddy, or Google Workspace. List every mailbox and forward.
6. **Sucuri / GoDaddy Website Security**: is it active, and is it using the "cloud proxy" (DNS pointing at Sucuri)? That is what we observed from outside.
7. **Anything else on the domain**: subdomains (for example a patient portal, scheduling or webmail), parked pages, forwarding rules, third-party verification records.

Output of Phase 1: a one-page "DNS map" saying which records are website and which are not.

Red flags to resolve now, not on launch day:
- **AAAA (IPv6) records** pointing at the old server will keep sending some visitors to the old site after cutover. They must be removed or changed at the same time.
- **CAA records** that only allow certain certificate authorities will block the new site's HTTPS certificate. They must allow Let's Encrypt and Google Trust Services (what Render uses), or be removed.
- **GoDaddy domain forwarding** (a "forward www to root" setting) can fight with the new records. Switch it off if present.
- **Subdomains in use** (booking, portal, webmail) must be kept as they are.

## Phase 2. Protect the old site (T minus 2 weeks)

1. Full backup of the WordPress files and database (cPanel Backup, or the Backup tool in the Managed WordPress dashboard).
2. Download the media library.
3. Store two copies: one on the client's Google Drive, one elsewhere. Name with the date.
4. Do a **test restore** if the plan allows (staging site) so we know the backup works.
5. Export contact form entries and any mailing list.
6. Save tracking IDs (Analytics, Search Console, ad pixels, call tracking numbers).
7. Take dated screenshots of every page and the menu structure.
8. Freeze changes: ask whoever manages the old site to stop making edits from now until launch, so the backup stays current. If edits must happen, repeat the backup the day before launch.

## Phase 3. Finish and approve the new site (T minus 2 weeks to T minus 3 days)

Content, photos, permissions, text and Admin items are in checklist section 4. Engineering work still to do:

1. ~~**Redirect map.**~~ **Built.** All 337 known old addresses map to a new page (`docs/REDIRECT-MAP.csv`: 292 exact, 19 hub, 16 close, 9 gap), served as 301s with `gclid` and `utm_*` kept. Rules live in `redesign-v1/tools/build-redirects.js`. Still to do: review the 25 "close" and "gap" rows, and the old URLs that actually get traffic (see Ads and analytics below).
2. **Bake page edits into the HTML** at publish time so Google reads edited text without running scripts. *Not built yet.*
3. ~~**Sitemap and robots.txt**~~ **Built.** Generated for the real domain. The site is indexable only when `SITE_URL` is set and `PREVIEW_PASSWORD` is empty, only on the official host, and never for `/admin`, `/api`, `/review`. Share cards still need regenerating after final text.
4. **Contact form**: recipient chosen, Resend key, Turnstile keys, sender domain records (SPF, DKIM, DMARC) planned so they do not disturb the existing email records.
5. **Security**: new Admin password, preview password gate removed at launch (not before), emailed sign-in code if built, backups of `state.json` and uploads (Admin > Export) scheduled.
6. **Analytics, structured data (doctor, clinic, reviews), Google Business Profile links** prepared.
7. **Full test pass** on phone and laptop using the guide at `/review/`, plus the automated browser tests. Fix everything before moving on.
8. **Sign-off** from Dr. Newman in writing (email is fine).

Gate: do not move to Phase 4 until all of these are ticked.

### Ads and analytics continuity

The goal is that ad campaigns and Analytics keep working, and old pages can be compared with new ones.

1. **Same Analytics property.** Install the existing Google Analytics (GA4) measurement ID on the new site, not a new property, so history carries over. Also move over the Google Ads tag, Meta pixel and any call-tracking script. *The new site has none of these yet.* Get the IDs from the old site (Phase 2.6).
2. **Recreate conversions.** The old site's conversions (form submit, click-to-call, thank-you page) must be rebuilt as events on the new site, or Ads shows zero conversions. List the old conversions first.
3. **Ad landing pages.** Export every ad's final URL from Google Ads (and Meta). Run each through `docs/REDIRECT-MAP.csv`. Redirects keep clicks working and keep `gclid`, but update the final URLs to the new pages after launch so there is no extra hop. Do not rely on redirects long term.
4. **Top pages first.** From Analytics, pull the 50 most visited old pages and check each one lands on the best new page. Fix any "close" or "gap" match that has real traffic by building the page or choosing a better target.
5. **Comparison table.** Keep `REDIRECT-MAP.csv` with the client. In Analytics, add an annotation on launch day and compare old path against new path for the first 4 weeks.
6. ~~**Privacy policy page.**~~ **Built** at `/privacy/`. The practice should read the "What this website collects" section and confirm it matches the tags actually installed (it says analytics and advertising services *may* be used, and that no cookies are set for visitors; Google tags will add cookies, so recheck after Phase 3).
7. **Search Console.** Same domain, so no "change of address" is needed. Verify with the DNS TXT method so it survives.

## Phase 4. Connect the real domain to Render, without switching traffic (T minus 3 days)

1. In the **client's** Render dashboard, open the service > Settings > Custom Domains. Add `newmanplasticsurgery.com` and `www.newmanplasticsurgery.com`. Render shows the exact DNS records it wants. Do not change DNS yet.
2. Upgrade or confirm the Render plan: always-on (no sleeping), with the disk attached.
3. Set `SITE_URL=https://newmanplasticsurgery.com`. This does nothing visible while `PREVIEW_PASSWORD` is set: the site stays hidden from search until the password is removed. Check `https://<service>.onrender.com/robots.txt` says `Disallow: /`.
4. Set up an uptime monitor for both the old and new addresses.

## Phase 5. Lower the risk (T minus 2 days)

1. In GoDaddy DNS, **screenshot and save every record** as `dns-before.txt`. This file is the rollback.
2. Lower the **TTL** on the `@` A record and the `www` CNAME to the minimum GoDaddy allows (600 seconds, or 1/2 hour on some plans). Wait at least the old TTL, normally one hour, so every network has the short value.
3. Confirm the old site is still healthy and unchanged. If it was edited since the backup, back it up again.
4. Tell the office team the date and time. Ask them to avoid calling the site "down" during a few minutes of uncertainty, and to test the contact form from their phones afterwards.
5. Final dress rehearsal on the preview address: complete every item in the post-launch verification list (checklist section 7).

## Phase 6. Launch day (cutover, about 30 to 60 minutes of work)

Do these in order. Have the client on a call.

1. **Pause point**: confirm that Dr. Newman's sign-off exists and the backup is fresh. If anything is missing, stop.
2. Final **Publish** in the Admin, so the live data is current.
3. Remove `PREVIEW_PASSWORD` in Render (the gate comes off). Render redeploys in about a minute. The new site is now public on its Render address but not yet on the real domain. The Render address keeps saying noindex, so Google only indexes the real domain.
4. **GoDaddy DNS changes** (My Products > Domain > DNS):
   - Edit the `@` **A record** to the address Render shows. Delete any other A record for `@`.
   - Delete any **AAAA** record for `@` and for `www` (or change it to Render's IPv6 only if Render gives one).
   - Edit the `www` **CNAME** to the Render hostname Render shows (the hostname of the **client's** service, ending `.onrender.com`).
   - Leave MX, TXT (email, verification), SRV, and every subdomain exactly as they are.
5. If a Sucuri cloud proxy was in front: in the Sucuri or GoDaddy Website Security dashboard, make sure the site is not still being proxied for this domain. Do not cancel the plan.
6. In Render, wait for both domains to show **Verified**, and the HTTPS certificate to show **Issued** (minutes to an hour).
7. **Check from outside**: phone on mobile data and a laptop on a different network, both addresses, with a private window (to skip caches). Use a DNS checker (such as dnschecker.org) to watch the change spread.
8. Check the switch: `https://newmanplasticsurgery.com/robots.txt` allows crawling and lists the sitemap; `curl -I` on the home page shows **no** `X-Robots-Tag`; `https://www.newmanplasticsurgery.com` redirects to the apex; an old address with `?gclid=test` redirects and keeps `gclid`.
9. Run the **post-launch verification** (checklist section 7): every menu page, a real contact form submission, 20 old URLs, the 18+ gate, the Admin, the phone numbers, HTTPS.
10. **Go or roll back.** If anything critical fails and cannot be fixed in 15 minutes, follow the rollback below.
11. When everything passes: tell the office the new site is live.

### Rollback (anytime in the first 90 days)
1. Open `dns-before.txt`.
2. Put the old `@` A record, `www` CNAME and any AAAA record back exactly as saved.
3. Switch the Sucuri proxy back on if it was turned off.
4. Wait for the TTL (about 10 minutes), then confirm the old site loads.
5. Nothing on GoDaddy was deleted, so no restore is needed. Fix the problem on the Render address and try again.

## Phase 7. First 48 hours

1. Submit the new sitemap in Google Search Console and use "URL inspection" on the home page and five key pages.
2. Add the domain as a Search Console property if it was not already (the old site's verification may be lost when the files change; use the DNS TXT method so it survives).
3. Confirm Analytics receives traffic.
4. Watch Render logs and the uptime monitor.
5. Check Search Console > Pages for 404s and add redirects for anything missed.
6. Test the contact form again from a phone and confirm the entry reaches the office inbox.
7. Update Google Business Profile, Healthgrades, ABPS, social profiles and the email signature if the site address changed (it should not).

## Phase 8. Weeks 1 to 4

1. Restore the TTL to the normal value (1 hour or higher) once things are stable.
2. Review Search Console weekly: coverage, 404s, mobile usability.
3. Compare search traffic to the same weeks last year. Small dips in the first weeks are normal. A big or lasting drop means redirects are missing.
4. Weekly export of Admin state and uploads to a safe place, until an automated backup exists.
5. Collect staff feedback: what is hard in the Admin, which pages need edits.

## Phase 9. Retire the old site (day 90 and later, a separate decision)

1. Keep the GoDaddy hosting plan paid for at least **60 to 90 days**. Add a calendar reminder two weeks before its renewal.
2. Keep the domain on **auto-renew** with a card that will not expire. Losing the domain cannot be rolled back.
3. When the new site has run cleanly for 90 days and traffic is stable: take a final backup, store it with the client, then decide whether to cancel the old hosting (keep the domain and email).
4. Remove leftover Sucuri or Website Security billing if no longer needed.

---

## Risk register

| Risk | Effect | Prevention |
|---|---|---|
| Old URLs not redirected | Lost Google ranking, broken links | Redirect map built; test 20+ URLs on launch day |
| Ads and conversions stop reporting | Wasted ad spend, no lead data | Ads and analytics section; test conversions before launch |
| Site left `noindex` | Disappears from Google | Indexing switch needs `SITE_URL` set and the password removed; check on launch day |
| Client's Render billing lapses | Site goes down | Client adds a card that will not expire; alerts to the office email |
| Email records edited by mistake | Practice email stops | Only change `@` A and `www` CNAME. Save `dns-before.txt` |
| Old AAAA (IPv6) left in place | Some visitors still see the old site | Phase 1 and 6 remove it |
| CAA record blocks HTTPS | Certificate error | Phase 1 check |
| Sucuri still proxying | Stale or blocked pages | Phase 6.5 |
| Preview password left on | Public sees a password page | Phase 6.3 |
| Contact form not delivering | Lost patient inquiries | Real submission test on launch day and day 2 |
| Render outage or disk loss | Site down or edits lost | Uptime monitor, weekly export, rollback available |
| Domain renewal lapses | Site and email gone | Auto-renew and calendar reminder |
| Content not approved | Wrong medical claims live | Written sign-off before Phase 6 |

## What we still need to build before Phase 6
Done: redirect map and server support, sitemap, robots.txt, indexing switch, canonical host (`www` to apex).
1. Page edits baked into the published HTML.
2. ~~Privacy policy / terms page~~ Done. Needs the practice's read-through.
3. Analytics, Ads, Meta and call-tracking tags, and conversion events.
4. Contact form configuration (recipient, keys, DNS for sender).
5. Emailed 6-digit Admin sign-in code, and an automated backup of site data.
6. Merge this work to `main`: Render deploys `main`.

## What we need from the client
1. The Render account with billing (Phase 0.6), and GoDaddy access with the developer in person.
2. Google Analytics, Ads and Meta account access (or the IDs), and the list of conversions.
3. Written content approval from Dr. Newman and the photo permissions.
4. The launch date and a contact person on the day.
5. The contact form recipient address.
