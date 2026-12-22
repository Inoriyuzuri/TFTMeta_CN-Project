# TFT Meta CN

A small always-on-top desktop overlay that shows the China-server Teamfight Tactics meta, using Tencent's official recommended comps.

- Comps ranked by tier, searchable by comp or champion name
- Board positions for the final, level 6, 8 and 9 setups
- Carry items, traits, component priority and augments
- The authors' strategy notes (Chinese)
- English / 中文 interface; comp names and notes stay in Chinese

## Run

Requires Node.js 22 or newer.

```sh
npm install
npm start
```

## Controls

| Key | Action |
| --- | --- |
| `Alt+T` | Show or hide |
| `Alt+L` | Click-through on or off |
| `Alt+←` / `Alt+→` | Previous or next comp |

Drag the title bar to move, drag the edges to resize, and use the footer slider for opacity. The tray icon also offers refresh and quit.

Run the game in **borderless** or **windowed** mode. Exclusive fullscreen draws over the overlay.

## Data

Read from `game.gtimg.cn` at startup, every 3 hours, and on demand. The last successful download is cached for when the network is unavailable.

These are public but undocumented files, so Tencent can change them without notice. The comps feed path includes a channel number (`LINEUP_CHANNEL` in `src/core/source.js`).

The overlay does not read the game's memory, screen or network traffic.

## Test

```sh
npm test
```

## Disclaimer

Unofficial fan project, not affiliated with or endorsed by Riot Games or Tencent. Game data and images belong to their owners.
