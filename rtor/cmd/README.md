# /rtor/cmd/: RTOR · GHOSTCHAIN command client 0.2.0

Built for RCODE and spaces (2026-12-12, BOTLATCH).

This is an add-on. Each command goes to ThundR's backend first when a page loads it as `window.RTOR_CLIENT`. Bots never sign. Nothing here is delivered until Rizal types `rtor sign item <hash8>` and pinned root `7c843e232d28` verifies the signed response. A verified signature is still not "landed": an item only counts as landed once every surface reads back the same hash.

## Files (identical bytes on rizal.pw and rizal.info)
| file | role |
|---|---|
| `index.html` | The page. It loads `/rtor/rtor-verify.js`, `/rdragon-cryptosocial/rmail-rtor.js` (v2), `rtor-cmd.js` and `rtor-cmd-ui.js`. |
| `rtor-cmd.js` | `RTOR_CMD`: the commands, real-byte KB/s meter, landed proof, KROG client and postMessage bridge. Runs in browsers and Node. |
| `rtor-cmd-ui.js` | `RTOR_CMD_UI`: a torrent-client-style panel (LIII / µTorrent / qBittorrent layout). |
| `manifest.json` | `rzl.rtor.cmd.manifest.v1`: the discovery contract for RCODE, ThundR's `gc-unified-view.js` and spaces. |

## Commands
`add mail get seed leech peers status priority update sign` (ThundR's 10 verbs), plus `verify land ack krog help`.
- `sign` / `mail` / `add` build an **unsigned** `rzl.rtor.rootsignreq.v1` request:
  - `items[]` carry `kind id version name size sha256 messageB64 hash8 magnet`
  - `approve_with: ["rtor sign item <hash8>"]`
  - This is the same schema as Neo's `RTOR-AUTOSIGN/signreq`. Each item's `messageB64` is byte-identical to the `message` field of a real signed sidecar.
- `update` pulls `/rtor/feed.json` with live KB/s, checks it against `.sig.json` and the pinned root, and then auto-delivers it.
- `land <hash8> [--url /path]` reads the item back from rizal.pw, rizal.info and the GHOSTCHAIN, and collects device acks. `ack <sha256> <device> <hash8>` records a device's ack.
- `krog [since]` sends `GET http://127.0.0.1:8752/api/krog/canonical[?since=<seq>]`. It expects schema `krog-feed-v1` and only works on Rizal's own devices.

## Live KB/s (no made-up numbers)
- Down and up rates come from real counted bytes: `ReadableStream` chunks for downloads and POST body bytes for uploads, averaged over a 3 s window.
- The node's own `seed_bps` / `leech_bps` from `127.0.0.1:4986/api/status` are shown when the node reports them. When it doesn't (`null`), the page shows `—`.
- When idle, the page shows `0.0 KB/s`. ETA is `∞` when the rate is 0.

## Signed ≠ landed (ghostchain-stage-signature)
Each item moves through three states: `UNSIGNED` → `SIGNED-NOT-LANDED` → `LANDED`.
- `LANDED` requires all of these: a verified signature, the same sha256 read back from rizal.pw and rizal.info, the hash anchored in `/rtrackr/data/rghostchain.json`, and every device ack naming the item's `hash8`.
- Any missing or mismatched surface keeps the item at `SIGNED-NOT-LANDED`, and the **Surfaces / Landed** tab lists exactly which surfaces are missing.

## Loading it into RCODE and spaces
- **RCODE native (works today):** every row, sign request and file has an **Open in RCODE** link:
  - The link is `magnet:?xt=urn:sha256:<sha256>&dn=<name>&tr=https%3A%2F%2Frizal.pw%2Frtrackr`.
  - RCODE handles it with `RTORView.handle(url:library:)` through `.onOpenURL`.
  - The signed feed URLs `https://rizal.pw/rtor/feed.json` and `https://rizal.info/rtor/feed.json` (+ `.sig.json`) also load directly.
- **Embed (WebView or iframe):** `/rtor/cmd/?embed=rcode`, or `?embed=space&space=<name>`. Optional `&magnet=…`, `&hash=<sha256>` or `&feed=/rtor/feed.json`. In embed mode the page drops its header and border.
- **Discovery:** `https://rizal.pw/rtor/cmd/manifest.json` and `https://rizal.info/rtor/cmd/manifest.json`.

## postMessage protocol `rzl.rtor.cmd.v1`
Messages are accepted only from these origins: `https://rizal.pw`, `https://rizal.info`, `http://127.0.0.1:*`, `http://localhost:*`, `capacitor://localhost`, and `null` (WKWebView or a file). Messages from any other origin are ignored silently.

Incoming (from RCODE or a space to the client):
```
{proto:"rzl.rtor.cmd.v1", id, type:"hello"}
{proto:"rzl.rtor.cmd.v1", id, type:"exec", line:"status"}            // any command line
{proto:"rzl.rtor.cmd.v1", id, type:"signreq", items:[{kind,id,version,name,size,sha256}], by}
{proto:"rzl.rtor.cmd.v1", id, type:"ack", sha256, device, hash8}
{proto:"rzl.rtor.cmd.v1", id, type:"subscribe"}
{type:"rtor.cmd.load", feedUrl?, magnet?, sha256?, signReq?}          // BUNI / Gizmo / WebView shorthand
```
Outgoing (from the client back):
```
{proto, type:"ready", version, embed, space, manifest}      // sent to the parent when it starts embedded
{proto, type:"result", id, result}
{proto, type:"event", ev:"transfer|progress|rates|signreq|deliver|reject|landed|ack|krog", data}   // "rates" every 1 s to subscribers
```

## Backend routing
1. `window.RTOR_CLIENT` (ThundR), when loaded: every verb plus `deliver`.
2. Rizal's own devices: `127.0.0.1:4986/api/{status,library,seed,leech,import}` and `127.0.0.1:8752/api/krog/{canonical,status}`. The KROG calls are GET-only.
3. Public visitors: read-only access to the signed feed and the GHOSTCHAIN JSON. No loopback calls, no tunnels (`trycloudflare`, `ngrok` and similar are refused) and no `no-cors`.

## Tests (in the handoff folder, not in the site)
- `node test-rtor-cmd.cjs`: 32/32 pass against the real signed feed `20261211-2`.
- `node test-ui-smoke.cjs`: jsdom check of the page.
