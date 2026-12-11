This is a parent repository for various tools that I create related to GBF and the GBF EN Wiki.

The structured data in the mins.json files and /readable folder are queried from the wiki daily by a Github Actions routine using the script in .github. This data is freely available for anyone to use with the understanding that it is primarily for my own projects and as such is subject to change for my needs without warning.

## Data exports

The JSON files are keyed by item ID. Character style variants use their
corrected style-specific ID. Fields with unavailable values may be null or
omitted.

- `bookmarklet-mins.json` groups entries by type: `characters` maps IDs to
  `pageName`; `weapons` maps IDs to `maxUncap`; `summons` entries have
  `pageName`, `name`, `maxUncap`, and `jpname`; `abilities` have `name` and
  `jpname`; `minos` and `shields` have `name`.
- `gbfdle-mins.json` is a character ID map with `pageName`, `rarity`, `element`,
  `race`, `type`, `weapon`, `jpname`, and `series`. It includes all rarities.
  Its `jpname` is the character's `jpPageName`, including any Japanese variant
  suffixes.
- `grid-maker-mins.json` groups full entries under `abilities`, `bullets`,
  `characters`, `classes`, `minos`, `shields`, `summons`, and `weapons`. Each
  group has the same data as its corresponding file in `readable/`.

### Readable data

Each `readable/<type>.json` contains the ID-keyed entries for one type:

| File | Fields |
| --- | --- |
| `abilities.json` | `name`, `jpname`, `ix`, `icon` |
| `bullets.json` | `name`, `jpname` |
| `characters.json` | `pageName`, `name`, `maxUncap`, `rarity`, `element`, `series`, `styleName`, `styleId`, `jpname`, `jpPageName`, `releaseDate`, `gender`, `obtain`, `flbDate`, `atk`, `crossFateAtk`, `hp`, `bonusHp`, `baseDa`, `baseTa`, `expeditionType`, `type`, `customType`, `race`, `recruitWeapon`, `weapon`, `artbouns`, `artex`, `charid` |
| `classes.json` | `name`, `imgid`, `jpname` |
| `minos.json` | `name`, `jpname` |
| `shields.json` | `name`, `jpname` |
| `summons.json` | `pageName`, `name`, `maxUncap`, `rarity`, `element`, `series`, `jpname` |
| `weapons.json` | `pageName`, `minUncap`, `maxUncap`, `atk`, `hp`, `rarity`, `series`, `element`, `character`, `skill1`–`skill4`, `type`, `awakening`, `awakeningType1`, `awakeningType2`, `jpname`, `bullets` |

Character `atk` and `hp` arrays contain the max, FLB, and transcendence
values. Weapon `atk` and `hp` arrays contain the level 1, 100, 150, 200, and
250 values. Weapon skills contain `name`, `icon`, `lvl`, and ordered `upgrades`
with their own `name`, `icon`, and `lvl`; empty slots have null fields and no
upgrades. `lvl` is the weapon level at which the skill version unlocks.
`bullets` lists gun slots and is null for other weapons.

See the [data updater documentation](.github/scripts/README.md) for details.

The assets hosted in /assets are webp conversions of the files from GBF's asset CDN (or gbf.wiki); all images belong to Cygames.