# RENJIN live pin 826924af (web edition)

Runs RENJIN (rzl-tx 0.1.0 on RZL-ENGINE 0.2.6) in the browser, offline. Open `index.html`.

- Live weights: `rzl-tx-0.1.0-live-826924af.rzlw` · 35,744 B · sha256 `826924afcd20515ecac10abac6a9a214e7a9d11136075f4e70625ddb783c51b1`. The runner refuses them if the sha256 differs and keeps the foundation weights `4a371ef3`.
- Engine: the signed pack is RZL-ENGINE 0.2.6, `9ea0f9cfcc2115fad8e024015f5d29002b20525e3d18374298267acafc4d59fb`, 654,967 B. The page runs `RZL-ENGINE-0.2.6-RSHELL-web.rzl`, an UNSIGNED web derivative made with `DERIVE-WEB-PACK.py` (text edits only, each asserted):
  1. The GHOSTKEY panel says "public ring VERIFIED · read-only (this page signs nothing)". Signing is never armed.
  2. Local service addresses and ports in help text read "local service"; the Apple team id is dropped.
  3. Boot is offline: RFEEDS and RAUTO stay off and there is no feed adapter. No online hooks.
  4. RIZAL Mono is the default font.
- Signing: the signed engine pack and the live weights were signed in RTOR by the owner's GHOSTKEY (root `7c843e232d28`, request `8254bb43`). The web engine pack and the folder's SHA256SUMS are staged for signing; their sidecars appear under `/rtor/rcode/` once signed. This page carries no signature and signs nothing.
- Not included: the RZL-ENGINE quickstart and its auto-arm.
- Add-only: nothing outside `/renjin/0.2.6/` was changed except the RENJIN block at the top of the home page `index.html`.
