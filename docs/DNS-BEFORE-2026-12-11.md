# GoDaddy DNS for newmanplasticsurgery.com, BEFORE the cutover (11 Dec 2026)

Transcribed from the GoDaddy DNS screen. This is the rollback reference. Nameservers are GoDaddy's, so DNS changes are made in GoDaddy. No AAAA (IPv6) and no CAA records exist. Nothing blocks the new site's HTTPS certificate.

## The ONLY two records that change on launch day
| Type | Name | Was (rollback value) | TTL was | Becomes |
|---|---|---|---|---|
| A | `@` | `192.124.249.32` (Sucuri cloud proxy) | 10800 s | the IP Render shows for the apex, TTL 600 |
| CNAME | `www` | `newmanplasticsurgery.com.` | 10800 s | the `*.onrender.com` hostname Render shows, TTL 600 |

## Leave exactly as they are
**Web, old hosting (kept for rollback and cPanel):** A `sucuriip` 160.153.74.198 · A `admin` 160.153.74.198 · A `mail` 160.153.74.198 · CNAME `cpanel`, `m`, `whm` to `sucuriip.newmanplasticsurgery.com.` · CNAME `webdisk`, `webdisk.admin`, `www.admin` to `newmanplasticsurgery.com.` (10800 s) · CNAME `blog` to `blog.newmanplasticsurgery.com.` (points at itself, already broken, harmless).

**EMAIL (never touch):**
- MX `@`: `mx1-usg2.ppe-hosted.com`, `mx2-usg2.ppe-hosted.com`, `mx3-usg2.ppe-hosted.com` (priority 0)
- TXT `@`: `v=spf1 include:_spf-usg2.ppe-hosted.com include:secureserver.net ~all`
- TXT `@`: `MS=ms52380826` (Microsoft 365)
- TXT `@`: `google-site-verification=2Zucv4Lhz9GtPZMUtNVoOJysimamofCN_ekUGKrV1Y8` (Search Console, domain verification: survives the cutover)
- CNAME: `autodiscover` to autodiscover.outlook.com · `lyncdiscover` to webdir.online.lync.com · `msoid` to clientconfig.microsoftonline-p.net · `sip` to sipdir.online.lync.com
- CNAME to GoDaddy email: `e`, `email` to email.secureserver.net · `imap` to imap.secureserver.net · `pop` to pop.secureserver.net · `smtp` to smtp.secureserver.net · `webmail` to webmail.secureserver.net · `mobilemail`, `pda` to mobilemail-v01.prod.mesa1.secureserver.net
- SRV: `_sip._tls` 100 1 443 sipdir.online.lync.com · `_sipfederationtls._tcp` 100 1 5061 sipfed.online.lync.com

**Other:** NS `@` ns45.domaincontrol.com and ns46.domaincontrol.com · SOA · CNAME `_domainconnect` to _domainconnect.gd.domaincontrol.com.

## Rollback
Edit the two records back to the "Was" values above (A `@` to 192.124.249.32, CNAME `www` to `newmanplasticsurgery.com.`). The old site was never touched, so it comes back as soon as DNS catches up (up to 10 minutes for visitors who saw the new records, because the new records have a 600 s TTL).

## Observations (not for today)
- Email is Microsoft 365 behind Proofpoint (`ppe-hosted.com`), plus GoDaddy email. There is **no DMARC record** (`_dmarc`) and no visible DKIM record. Worth fixing later.
- Resend adds its records under its own names (such as `send` and `resend._domainkey`) and does not touch the records above.
