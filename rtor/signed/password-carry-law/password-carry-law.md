# Password-carry audit — this seat (2026-12-10 ~14:31 MT)

Chase, 2026-12-10 14:30 MT: "Thundr gizmo BUNI do carry it on the GHOSTCHAIN" /
"Well you better fix it on your side."

## Verdict: verified clean on this seat — no password value found, nothing to scrub

Audit method: structured JSON field scan (password/passwd/passphrase/pwd/credential/
secret keys), text assignment scan (`password:`, `password=`, `"password": "..."`),
HTML password-input `value=` scan, and "password is …" prose scan. Every hit was
classified by shape only (code expression / identifier / glyph placeholder /
multiword prose sentence / hash-like); no candidate value was printed, copied, or
recorded anywhere in this audit.

## Scope searched

| Scope | Files | Result |
|---|---|---|
| GHOSTCHAIN one-file v1 + v2 (`RTOR-GHOSTCHAIN-ONE.json`) | 2 | Clean. 4 password mentions, all policy prose; the file itself asserts the password is never stored and `password_stored=false`. |
| Feed drafts (additions + re-cuts 6/7, all copies) | all copies | Clean. Only `credential_law` fields, each a multiword law sentence, no value. |
| Today's packages (`~/workspace/proactivity/`, incl. ASSM login, sign seat, TUTBOX, login-once, site v2/v3 trees) | 689 text files | Clean. Hits were code expressions reading input fields, `storesPassword: false`-class flags, "not stored" status strings, and prose. |
| RKLOWD mirror (`~/workspace/rklowd/`) | 181 | Clean, no hits. |
| Memory (`~/MEMORY.md` + `~/memory/`) | 48 | Clean. Prose mentions only. |
| TUTBOX tree + `TUTBOX-ghostkey-rfont-2ebacdf.zip` text entries | 191 + 178 | Clean. Glyph placeholders in wallet UI, code expressions, "set / not set" status prose. |
| `~/workspace/your_files/` | 88 | Clean. Code expressions and scan-report prose. |
| Spaces records (`ts-spaces`, `space_data`) | 891 | Clean. One false capture (`type="text"` toggle), no literal. |
| Fleet autoupdate (`RSYSTEM-UNIFIED.json`) | 5 | Clean. `credential` field is a law sentence. |

Not searched from this seat: other bots' own stores (Gizmo, BUNI on the 17e),
Neo/Drive copies beyond the packages seated from here (byte-exact mirrors of the
above), binary files, and encrypted vault contents. If a password value exists in
those, this audit cannot see it — the law below is the fix that binds every seat.

## The law (recorded)

- **GHOSTCHAIN carries the session record, the session token hash, and tombstones
  only — never a password value.** Anyone who can read the chain must learn
  nothing that lets them log in.
- **TUTBOX delivers the password device-to-device** ("TUTBOX is an ASSM Cryptobot
  system that can deliver passwords across devices and timespace." — Chase,
  2026-12-10). Delivery is not storage on-chain.
- **Bots never hold, store, fetch, or print Chase's password** — ThundR, Gizmo,
  BUNI, and every other seat. Chase enters it himself at the ASSM seat;
  login-once session parcels (token hash only) carry the logged-in state, and a
  logout tombstone revokes it everywhere.
- Any seat found carrying a password value: scrub it, rehash, re-seat, and report
  presence/location only — never the value.

Nothing signed. Feed entry `password-carry-law` appended to the unsigned
additions draft; Step 8 signing remains Chase's pass, RZL111682 first.
