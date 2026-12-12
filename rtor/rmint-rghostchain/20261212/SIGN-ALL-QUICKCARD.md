# SIGN-ALL QUICKCARD — 2026-12-12

## Batch-sign the whole queue (iPhone 17e, any RCODE chat)
1. Type: `rtor sign all`
   - RCODE prints a confirmation `<batch>` code covering every queued `rootsignreq` item.
2. Type: `rtor sign all <batch>`
   - Signs the whole queue in one shot with GHOSTKEY root `7c843e232d28`.

Single-item fallback: `rtor sign item <sha8>`

Transport: RTOR / RSCALE / GHOSTCHAIN / RSYNC only. No Tailscale, WireGuard or Cloudflare.

## Core files (SHA-256)
| File | Bytes | SHA-256 |
|---|---|---|
| rmint_hybrid.py (expanded bot-mint) | 40260 | 2ff732802e517ee9fd582cac4c91dc25ed08571bcf26a75edfc3666e83614505 |
| rmint_hybrid_base.py (base) | 36324 | 8c261a92c9728ccb79457b2b975b649c532249bea0a51fdb0737ecf5bc94f778 |
| rghostchain.py | 7710 | 34869491cf952e72293bd58f2e62f0fca355fc7dad052f09bbf0d5ea714d2887 |
| rghostchain_submitd.py | 55953 | a36ee459388b1dbc24dfa70c815983c2395fff6b9a6f8b8365a3e2c1d260430a |

Source paths (box): 
- /workspace/t186u/rmint/core/rmint_hybrid.py
- /workspace/mintpath/RMINT-HYBRID/core/rmint_hybrid.py
- /workspace/mintpath/RMINT-HYBRID/core/rghostchain.py
- /workspace/mintpath/cryptoapp/GHOSTMACHINE/RGHOSTCHAIN/rghostchain_submitd.py

No keys, seeds, tokens or vault files are in this bundle.
