# Best Arcade Game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/adzinsyariif/arcade-game-1202/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/adzinsyariif/arcade-game-1202/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Entry for the make.fun bounty [Best Arcade Game](https://make.fun/bounty/best-arcade-game-20261201-2000).

## Neon Rift Defender

An original neon arena shooter that runs offline in desktop Chrome from static files in `game/`
(no build step, no network requests, no assets — every sprite is drawn in code and every sound
is synthesized with WebAudio).

- **Move** WASD / arrow keys · **Aim** mouse · **Fire** hold click or Space · **Pause** P · **Mute** M
- Four enemy kinds (Dart, Weaver, Splitter, Tank), escalating waves, a double-spawn RIFT SURGE
  every 5th wave, powerups (rapid fire, triple shot, shield, extra life), a kill-chain combo
  multiplier up to x5, and a DANGER bonus for point-blank kills.
- Score at the top, wave top-left, lives top-right, game over shows the final score. Instant
  restart with Space or click.

Play locally: `node serve.ts`, then open http://localhost:8080.
Hand in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
