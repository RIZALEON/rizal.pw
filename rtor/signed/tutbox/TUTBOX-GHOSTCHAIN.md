# TUTBOX — password delivery system · spaces · GHOSTCHAIN

Chase order 2026-12-10 14:21 MT: "Password delivery system spaces GHOSTCHAIN"

## Definition (Chase, verbatim, 2026-12-10 13:36 MT)
> "TUTBOX is an ASSM Cryptobot system that can deliver passwords across devices and timespace."

## Integration
- TUTBOX is the password delivery system between ASSM login seats: rizal.pw, rizal.info, RDRAGON, RTOR, 17e ASSM, RCODE, Moto, Pixel, spaces; Neo last.
- Same ASSM login and password links as the other sites; one username+password seat everywhere (Face ID dropped, Chase 2026-11-24). GHOST button translates/loads the site first, then lands directly into ASSM login, with TUTBOX in the login flow.
- **No password values ever** in this record, the feed draft, spaces, Drive, or chat. Passwords are entered by Chase himself in the ASSM sign-in; surfaces store salt+hash only (PBKDF2-HMAC-SHA256, 200,000 iterations, 16 B salt / 32 B hash, lockout, constant-time compare, fail-closed).
- Delivery rides existing rails: relay, parcels, RMail, RTOR/GHOSTCHAIN feed, Drive mirror, LAN doors. No third-party auth/tunnel.
- All spaces, devices, and sites are signing seats (Chase 14:11 MT); TUTBOX delivers to every seat so Chase's typed command works wherever typed. Chase alone signs, RZL111682 (`7c843e232d28`) first.
- GHOSTCHAIN: `tutbox` entry joins the unsigned feed additions draft beside `assm-login`, hash-anchored to this record; Step 8 signing/publishing is Chase's pass. Nothing signed by a bot.
