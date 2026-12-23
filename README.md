# TFT Meta CN

A small always-on-top desktop overlay that shows the China-server Teamfight Tactics meta, using Tencent's official recommended comps.

<p>
  <img src="site/list.png" width="260" alt="Comp list">
  <img src="site/detail.png" width="260" alt="Comp detail">
  <img src="site/compact.png" width="260" alt="Compact mode">
</p>

- Comps sorted by tier, searchable by comp, champion or item name
- Pin your favourites to the top with ☆
- Board positions for the final, level 6, 8 and 9 setups
- Item holders (★ marks the main carry) and the components each item is built from
- Traits, component priority and augments
- Compact mode for use during a game
- The authors' strategy notes (Chinese)
- English / 中文 interface; comp names and notes stay in Chinese

## Run

Requires Node.js 22 or newer.

```sh
npm install
npm start
```

## Build the Windows app

```sh
npm run dist
```

This writes `dist/TFT-Meta-CN-<version>-portable.exe`, a single file that runs without Node.js. It is not code-signed, so Windows SmartScreen may warn the first time (**More info** → **Run anyway**).

To publish a download on GitHub, set the version in `package.json`, then push a matching tag such as `v0.2.0`. GitHub Actions builds the exe and attaches it to a release.

## Controls

| Key | Action |
| --- | --- |
| `Alt+T` | Show or hide |
| `Alt+L` | Click-through on or off |
| `Alt+C` | Compact mode on or off |
| `Alt+←` / `Alt+→` | Previous or next comp |
| `Alt+↓` | Next board (final, level 6, 8, 9) |

These are global hotkeys. The three arrow keys are released while the overlay is hidden, so browser back and forward work again.

Drag the title bar to move, drag the edges to resize, and use the footer slider for opacity. The tray icon also offers refresh and quit.

Run the game in **borderless** or **windowed** mode. Exclusive fullscreen draws over the overlay.

## Data

Read from `game.gtimg.cn` at startup, every 3 hours, and on demand. The last successful download is cached for when the network is unavailable.

These are public but undocumented files, so Tencent can change them without notice. The comps feed path includes a channel number (`LINEUP_CHANNEL` in `src/core/source.js`).

The overlay does not read the game's memory, screen or network traffic.

## Develop

```sh
npm test
```

`site/` is the [project page](https://inoriyuzuri.github.io/TFTMeta_CN-Project/), including the Riot verification file. After committing changes to it, publish with `sh scripts/publish-site.sh`.

## Disclaimer

TFT Meta CN isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Not affiliated with Tencent. Game data and images belong to their owners.
