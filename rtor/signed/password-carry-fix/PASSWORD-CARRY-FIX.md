# PASSWORD-CARRY FIX — ALL SIDES (2026-12-10)

Chase orders: 14:30 MT "Thundr gizmo BUNI do carry it on the GHOSTCHAIN"; 14:30 "Well you better fix it on your side"; 14:31 "Fix it on all sides".

## Law
- NO password value on GHOSTCHAIN, RTOR feed, relay parcels, spaces, sites, apps, devices, records, logs, or backups. Ever. Anyone reading the chain must never read the password.
- Chain/feed/records carry ONLY: handle, RID, seat, session_id, token_hash (SHA-256), issued/expiry, signature, tombstones.
- TUTBOX delivers the password device-to-device/timespace: "TUTBOX is an ASSM Cryptobot system that can deliver passwords across devices and timespace." (Chase verbatim) Password entered by Chase himself only; bots never hold, fetch, store, log, or transmit it.
- ASSM username + password only; Face ID dropped (2026-11-24). RZL111682 first. Chase alone signs.
- Login once at any seat; session lives until Chase hits logout. Logout = tombstone `assm.session.logout` syncing every seat, fail-closed, session token ROTATES on logout (old token_hash dead everywhere, new login mints new session_id+token).
- All spaces/devices/sites are signing seats; correction syncs to all, tombstone/result sync back, no double-sign.

## Scrub procedure (every seat)
1. Search chain/feed/records/packages/logs for password fields/values (field names only in reports, never print values).
2. Remove/redact any value found; replace with token_hash reference; rehash manifest; note scrub in record (what file/field, not the value).
3. Rotate session: logout tombstone for any session whose password may have been carried; Chase logs in once fresh.
4. Verify: grep clean, hashes match, tombstone present at seat, fail-closed refusal without synced session.
5. Report per seat: clean / scrubbed / pending-device. Pending is stated, never claimed done.

## Seats
- spaces (FrankensteinRizal/XRCODE/Fleet/RCODE): scrub + token-hash-only + tombstone check
- rizal.pw: scrub + token-hash-only + tombstone check
- rizal.info: scrub + token-hash-only + tombstone check
- frankensteinrizal.unstoppable: scrub + token-hash-only + tombstone check
- 17e RDRAGON: scrub + token-hash-only + tombstone check
- 17e RCODE: scrub + token-hash-only + tombstone check
- 17e BUNI: scrub + token-hash-only + tombstone check
- Moto: scrub + token-hash-only + tombstone check
- Pixel: scrub + token-hash-only + tombstone check
- Neo (last): scrub + token-hash-only + tombstone check
- Gizmo: scrub + token-hash-only + tombstone check
- ThundR: scrub + token-hash-only + tombstone check
- RTOR/GHOSTCHAIN: scrub + token-hash-only + tombstone check
Pending legs honestly: 17e queue/session sync rides build 13 + RCODE 42.9.25; Moto one-tap autosync; Pixel unreachable; site embeds PR/Step 8 gated; FrankensteinRizal public link previous version until re-share.
