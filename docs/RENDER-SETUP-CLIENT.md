# Setting up Render for the client

**Status: not done. Launch cannot happen until this is finished.** Do it before the go/no-go.

The client owns and pays for the hosting. The service runs from the public repository `https://github.com/cph32789/newman` (branch `main`) using the `render.yaml` Blueprint. The old WordPress site stays at GoDaddy untouched.

## What the client needs to do (about 15 minutes)
1. Go to render.com and sign up. **Use a practice-owned email address**, not a personal one, so the account survives staff changes. Turn on two-step sign-in.
2. Add a payment method (Account Settings > Billing). The practice is billed directly by Render.
3. Invite the developer: Workspace Settings > Members > Invite, using the developer's email. Role: Admin (so they can create the service and custom domains).
4. Tell the developer when done.

## What the developer does
1. **Deploy.** In the client's workspace: New > **Blueprint** > "Public Git Repository" > `https://github.com/cph32789/newman`, branch **`main`**. (The repo is public, so no GitHub connection is needed. If it is ever made private, connect GitHub under Account Settings first.) Render reads `render.yaml`, which creates the web service `newman-preview` (Starter plan, always on) and a 1 GB disk mounted at `/var/data`.
   - **The new service's address will not be `newman-preview.onrender.com`**: that name is already taken by the developer's own service, and `onrender.com` names are unique. Render will add a suffix. Use whatever address Render shows (and use it as the `www` CNAME target on launch day).
   - Merge the launch branch to `main` first. Render deploys only `main`. (`origin/main` currently has two commits this branch does not: "Our doctors" renamed to "Our providers". Merge and check for conflicts.)
2. **Environment variables** (Render prompts for the ones marked `sync: false`):

   | Variable | Value |
   |---|---|
   | `SITE_URL` | `https://newmanplasticsurgery.com` |
   | `PREVIEW_PASSWORD` | a password, **kept on until launch**, then deleted |
   | `ADMIN_PASSWORD` | a strong, different password for the Admin. Store it in the practice's password manager. |
   | `RESEND_API_KEY`, `MAIL_FROM`, `NOTIFY_TO` | see `docs/RESEND-SETUP.md` |
   | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | optional extra spam check (Cloudflare Turnstile) |
   | `SESSION_SECRET`, `DATA_DIR`, `NODE_VERSION` | set automatically by the Blueprint |

3. **Check it came up.** Open the service address: you should see the password page. Open `/healthz` (shows `ok`) and `/robots.txt` (must say `Disallow: /` while `PREVIEW_PASSWORD` is set). The deploy log should show `live=false`.
4. **Bring the content across.** On the developer's current preview: Admin > Settings > **Download backup** (it now includes uploaded photos). On the client's new service: Admin > Settings > **Restore from file**. Then check pages, photos and the Inbox match. (Backups made before 11 Dec contain only text, not photos.)
5. **Custom domains** (Settings > Custom Domains): add `newmanplasticsurgery.com` and `www.newmanplasticsurgery.com`. Render shows the DNS records. **Do not change GoDaddy DNS yet.**
6. **Always on, with the disk.** Confirm the plan is Starter or higher (free plans sleep and have no disk), and that the disk `newman-data` is attached. Without the disk, Admin edits are lost on every restart (the deploy log warns about this).
7. **Alerts and monitoring.** Render > Notifications: email deploy failures and downtime to the practice contact. Add an uptime monitor (for example UptimeRobot) on the real address.
8. **Test email** from Admin > Settings > Email delivery, and a real form submission.
9. **After launch:** shut down the developer's own `newman-preview` service so only one service takes form submissions, but only after the GitHub Pages redirect (which points at it) has been changed to the real domain. See the migration plan, step 0.9.

## Ongoing
- The client pays Render directly. If billing fails, the site goes down: use a card that will not expire.
- Weekly: Admin > Settings > Download backup, saved to Google Drive. A restore test has been run once (11 Dec).
