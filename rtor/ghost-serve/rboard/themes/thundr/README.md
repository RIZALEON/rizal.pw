# themes/thundr — ThundR Design Standard 1.0.0 look layer for RBOARD (opt-in)

Moved here (not copied) from `cryptoapp/RBOT/ios/src/RBOARD-shared/web/` by ROS-SHARED patch 00 so that
ЯBOT, the fused ThundR/ЯBOT build and every other rOS host share ONE RBOARD web folder.

- Active only when the host opens `ime.html#thundr` (ЯBOT and the fused build do). Every other host gets the stock plum/gold board.
- `fonts/` holds VT323, Press Start 2P and IBM Plex Mono (SIL OFL 1.1). `apply.sh` moves them here from ЯBOT; no font bytes are carried in any patch.
- The RIZAL face (RFONT) is now first in the Baybayin / Maya stacks; it lives once in `<bundle>/rfont/`.
