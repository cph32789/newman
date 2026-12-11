# Setting up Resend (email for consultation requests)

When someone submits the consultation form, the server saves it in the Admin Inbox **and** emails the office through Resend. Without Resend the requests are still saved in the Inbox, but nobody is told. The code is done; this is account setup.

**Admin > Settings > Email delivery** shows whether the key, the recipient and the sender are set, and has a **Send a test email** button. If an email fails, the Inbox entry records it (`mail: failed` and the reason) and the Render log shows `EMAIL FAILED`.

## Fast path (works in 5 minutes, no DNS)
Use this on launch day if the proper path is not ready.
1. Create a Resend account (resend.com) **using the email address that should receive the requests** (a practice-owned inbox the front desk reads).
2. API Keys > Create API Key > permission **Sending access**. Copy it once.
3. In Render, set `RESEND_API_KEY` = that key and `NOTIFY_TO` = the same email address. Leave `MAIL_FROM` unset.
4. Admin > Settings > Email delivery > Send a test email.

Limit: the test sender (`onboarding@resend.dev`) only delivers to the address the Resend account was created with, and the emails come from "Newman Preview", which looks unprofessional and may land in spam. Fine for the first days, not for the long term.

## Proper path (own domain, about 30 to 60 minutes with DNS)
1. In Resend: Domains > Add Domain > `newmanplasticsurgery.com`. (A subdomain such as `mail.newmanplasticsurgery.com` also works and keeps it more separate.)
2. Resend shows a short list of DNS records (typically DKIM and SPF/MX records, and an optional DMARC record). Add them at GoDaddy (My Products > Domain > DNS), **at the exact names Resend shows**.
   - **Do not edit or replace any existing MX, SPF or DMARC record at the main domain.** The practice's email depends on them. Resend normally uses its own names (for example under `send` and `resend._domainkey`) so it does not touch the existing ones. If Resend's list ever conflicts with an existing record, stop and ask.
   - If the practice already has a DMARC record, keep it. Do not add a second.
3. Click Verify in Resend. It can take from minutes to a few hours.
4. In Render set:
   - `MAIL_FROM` = `Newman Plastic Surgery <requests@newmanplasticsurgery.com>`
   - `NOTIFY_TO` = the office inbox (or set it in Admin > Settings > "Send new requests to", which overrides it)
   - `RESEND_API_KEY` = the key
5. Admin > Settings > Email delivery > Send a test email. Then submit the real form from a phone and confirm the email arrives and is not in spam. Check once more the next day.

## Privacy
The notification email contains the person's name, email, phone, interest and saved procedures. Admin > Settings > "Include in the email" controls whether their goals text is included: keep it on **"Name, contact details and chosen procedures only"** unless the practice's privacy officer says otherwise. Email is not a secure channel for health information (see the privacy page). Ask whether Resend needs a business associate agreement.

## If something is wrong
| Symptom | Likely cause |
|---|---|
| "RESEND_API_KEY is not set" | The variable is missing in Render. Add it; Render redeploys. |
| 403 "API key is invalid" | Wrong or revoked key. Create a new one. |
| 422 "domain is not verified" | `MAIL_FROM` uses a domain that is not verified yet. Finish step 3, or use the fast path. |
| Test email arrives but form emails do not | Form submissions are filtered as spam (they show in the Inbox under Spam). Check the reason there. |
| Emails go to spam | The domain records are missing or not verified, or the sender is the test sender. |
