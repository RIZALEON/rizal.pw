# LOGIN-ONCE SESSION — ASSM / GHOSTCHAIN

Chase order, 2026-12-10 14:28 MT, verbatim:

> "And it save the login in this space and GHOSTCHAIN all our spaces rtor apps device and sites through the GHOSTCHAIN from here so we only have to login once unless I hit a logout button"

## Law

1. **Login once.** Chase signs in with ASSM username + password at ANY seat — space, site, app, device, RTOR. That one login is saved and carried through GHOSTCHAIN to every other seat. No seat asks again.
2. **Logout is the only end.** The session lives until Chase hits a logout button at any seat. Logout writes a **tombstone** that syncs everywhere and revokes the session at all seats at once.
3. **No password values stored, ever.** Not in the space, not in GHOSTCHAIN, not in the feed, not in Drive, not in chat. Only a **session token hash** is recorded. The password is entered by Chase himself in the ASSM sign-in; bots never hold it.
4. **Credential law unchanged:** ASSM username + password only; Face ID dropped (Chase, 2026-11-24). Same login and password links as rizal.pw ЯLOGIN and rizal.info ASSM — one seat, everywhere.
5. **TUTBOX delivers.** "TUTBOX is an ASSM Cryptobot system that can deliver passwords across devices and timespace." (Chase, 2026-12-10 13:36 MT, verbatim.) TUTBOX carries the session token to seats that have not yet received it; delivery order devices, sites, and spaces first, Neo last.
6. **All seats are login seats and signing seats** (Chase, 2026-12-10 14:11 MT). A session accepted at one seat is accepted at all; a logout at one seat logs out all.
7. **GHOSTCHAIN is the carrier record.** The session parcel's hash anchor and the logout tombstone enter GHOSTCHAIN (unsigned draft now; Step 8 signing is Chase's pass, RZL111682 first). RTOR feed, relay, and parcel lanes move the live copies between blocks.
8. **Public verify stays open.** Login gates operator/signing surfaces only; GhostChain verification needs no session.

## Session parcel (format: `session-parcel.schema.json`)

Issued by the seat where Chase logged in, immediately after ASSM sign-in succeeds:

- `type: "assm.session"`, `schema: "rzl.assm.session.v1"`
- `session_id` — random 128-bit hex, generated at the issuing seat
- `subject` — `@chaserizal`, `rid: "ЯID-0001-3QQS"`
- `issued_at` / `issuer_seat` — where and when the one login happened
- `auth` — `assm-username-password` (method only, never the value)
- `token_hash` — SHA-256 of the session token. The token itself lives only in each seat's secure store and travels seat-to-seat via TUTBOX/parcel lanes; it never enters GHOSTCHAIN, the feed, or Drive.
- `expires_at` — safety horizon only (default 90 days), **renewable by any seat that sees the live session, without re-login**. Expiry is not a logout; only the logout tombstone ends the session by Chase's hand. If the horizon passes with no seat renewing, the next seat asks for one fresh login and issues a new parcel.
- `signature` — `null` in draft; signed under RZL111682 / root `7c843e232d28` at Step 8. Bots never sign.

## Logout tombstone (format in `session-parcel.schema.json`)

Hitting logout at any seat writes:

- `type: "assm.session.logout"`, `session_id` (or `"*"` for global logout of all sessions issued before `revoked_at`)
- `revoked_at`, `seat`, `reason: "logout-button"`
- `signature: null` until Chase's signing pass

The tombstone syncs via relay / RTOR feed / parcel / GHOSTCHAIN append. Every seat checks its tombstone list before accepting a session: **tombstone present = session dead, fail-closed**, even offline against the cached list. A seat that was offline learns the tombstone on next sync and drops the session then.

## Seat acceptance check (every space / site / app / device / RTOR)

1. Parcel present (own store, TUTBOX delivery, or pulled via GHOSTCHAIN/RTOR/relay).
2. `token_hash` matches the token the seat holds (constant-time compare).
3. No logout tombstone for `session_id` (or global tombstone newer than `issued_at`).
4. `expires_at` not passed, or renewed on sight.
5. Signature verified once Step 8 has signed; until then parcel is draft-trusted only between Chase's own seats and marked unsigned.
Fail any check → show ЯLOGIN; never silently invent a session.

## Surfaces

- **Spaces** (FrankensteinRizal, XRCODE, Fleet Autoupdate, R OS, …): session saved in the space, seat bar shows `@chaserizal · seat open`; GHOST button loads site first, then lands in ASSM login only if no live session — with a live session it lands already signed in. Logout button in seat bar writes tombstone.
- **Sites** (rizal.pw, rizal.info, frankensteinrizal.unstoppable via GHOST button): same session, same login links; embed reads parcel from RTOR feed anchor + local store.
- **Apps** (RDRAGON, RCODE, RENJIN): token in Keychain/secure store; ASSM profile shows signed-in state from the shared session.
- **Devices** (17e, Moto ЯID-0016-JATZ, Pixel, Neo last): parcel + tombstones sync via relay/parcel lanes (17e build 13, Moto autosync tap, Pixel when reachable).
- **RTOR / GHOSTCHAIN:** feed entry `login-once-session` anchors this package; session hash anchor + logout tombstones append at Step 8 / next block (height 7, after tip `c33ba7ae…`).

## Gates held

Nothing signed, published, merged, or deployed by this package. No password handled. Feed entry is unsigned draft; Step 8 is Chase's pass. Site embeds ride PR merge GO; app changes ride build + RZL111682-first signing.
