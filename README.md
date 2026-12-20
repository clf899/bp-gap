# BP Gap

A small macOS companion for League of Legends champion select. Start in English and tap **中文** for Chinese. Click a pick to see skill priority, six runes, three core items and summoner spells. Built with SwiftUI, AppKit and the system WebKit. No bundled browser, local web server or LLM.

**Prototype · macOS 13+**. The client adapter is experimental. Live timings, the current League client layout and match-history connectivity still need testing on a Mac with League installed. See [design and scenarios](docs/plan.md).

## Try it

- [macOS builds](https://github.com/clf899/bp-gap/actions/workflows/check.yml) → select a successful push → **Artifacts** → **BP-Gap-macOS**. Extract the artifact and its inner ZIP. GitHub requires sign-in to fetch artifacts. The app is ad hoc signed, without Apple notarization. If macOS blocks it, build locally below.
- For a standalone browser demo, run the commands below from the repository. Replay contains illustrative ADC data. **Manual** supports all five positions and local file import. Only the Mac app can connect to League.

```sh
git clone https://github.com/clf899/bp-gap.git
cd bp-gap
python3 scripts/icons.py
python3 scripts/preview.py preview.html
open preview.html
```

### Build locally

Use Xcode Command Line Tools and Python 3.9+. The build fetches Riot’s public certificate and 173 Data Dragon portraits. No admin permissions or external Python packages needed.

```sh
bash scripts/build-mac.sh
open "dist/BP Gap.app"
```

## First draft

1. Choose **Manual** and a role, then **My pool**. Rate champions you play from 1 to 5, or import history. Auto removes a manual rating while keeping any imported games. The pool is local and role-specific.
2. Click **Live** in the Mac app. In champion select the floating window tries the side with more space. If space is tight, shrink the League client or drag the panel. Dotted portraits are ally hovers. Opponents appear only after lock-in. Editing a slot or overriding a lane switches to a manual snapshot. Click Live to resume.
3. Up to five eligible champions appear. Played champions always come first. NEW means no recorded game or manual rating for this role. After lock-in the app focuses on your pick.
4. If disconnected, use **Screenshot** or paste a PNG/JPEG of the entire client window. Use a fresh manual draft to avoid merging old picks. Drag a box around missed portraits and select Ally, Enemy or Ban. Review and check only correct matches, excluding your own slot. Screenshots are processed locally on demand. No background recording, uploads or automatic game input.

## Personal match history (optional)

Use your own [Riot developer key](https://developer.riotgames.com/docs/portal) in a private local environment. For NA ranked solo games run the following from the project root. The script asks for the key with hidden input. Replace the placeholder with your Riot ID.

```sh
python3 scripts/stats.py 'Game Name#NA1' --count 50
```

Choose **Import stats** and open `local-data/stats.json`. Import replaces previous game counts and samples, retaining manual ratings. Use `--queue 440` for flex. To add permitted NA Match-V5 samples, use `--matches PATH` with one match per NA1_*.json file. No raw game data or player IDs are written by the script. Never commit keys, screenshots, local profiles or client lockfiles. The public repository ships no private data or API keys.

## What the recommendations mean

- This is an explainable fit score with caps of 40 for comfort, 20 for matchups, 25 for composition and 15 for synergy. The played-first rule outranks score. Hovers count at reduced weight and do not exclude champions.
- Imported individual games inform role-specific familiarity. Only matching patch 16.24 samples contribute to pair statistics. The pair adjustment uses a smoothed baseline for both champions and reduces small-sample effects. Known opponents and teammates with positions can contribute. Samples from one account are biased and sparse. No population-wide dataset is included. Without an import the app uses kit rules.
- Data Dragon 16.24.1 supplies names, portraits, items and runes. Skill orders and builds are editorial defaults. Some champions have individual presets. Others use class templates with adjustments for enemy dive, poke, tanks or control. They have no claim to optimal win rate. No boots, rune shards or item activations are included. Champion availability depends on the client returning a usable pickable list.
- Portrait recognition uses approximate client coordinates and local image similarity. Layouts, skins and gray bans can cause false positives or misses. The user must confirm every match.

## Client integration

Read-only requests on 127.0.0.1 use a Riot certificate trust anchor. The session is polled about every 450 ms plus request time in select and every two seconds otherwise. Only selected draft fields enter the UI. No chat, player identification, auto-picking or game injection. The default lockfile location is /Applications/League of Legends.app/Contents/LoL/lockfile or the equivalent under the user Applications folder. Use BP_GAP_LOCKFILE when launching the executable from a custom location.

- GET /lol-champ-select/v1/session
- GET /lol-champ-select/v1/pickable-champion-ids
- Optional standalone importer uses Account-V1 and Match-V5 on the Riot Americas routing cluster.

The [League Client API](https://developer.riotgames.com/docs/lol#league-client-api) is unsupported and can change. Register the product and describe the endpoints and their use in the Riot Developer Portal. Public distribution and hosted API access require separate review. This project has no Riot approval or production key.

## Tests and attribution

Run `node tests/engine.cjs` and `python3 tests/stats.py`. GitHub Actions checks Swift and builds on macOS. Role and trait labels adapted from [Draft Coach](https://github.com/clf899/lol-draft-coach). [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) supplies static game data.

BP Gap is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
