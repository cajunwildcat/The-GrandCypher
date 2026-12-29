# Data updater

The updater writes `gbfdle-mins.json` as an ID-keyed character map for GBFdle.
It includes all rarities and only the fields used by the game and its weekly
scheduler: `pageName`, `rarity`, `element`, `race`, `type`, `weapon`, `jpname`,
and `series`. Its `jpname` is copied from the normalized character's
`jpPageName`, including variant suffixes, as in `grid-maker-mins.json`.

Cargo query definitions map each source field to its output alias, or `null`
when no alias is needed. `createCargoUrl` builds the export URLs, including
the paginated weapon-skill query. See the [main README](../../README.md#data-exports)
for the fields in each export.

The updater writes weapon data to `readable/weapons.json` and
`grid-maker-mins.json`. Each weapon's `minUncap` and `maxUncap` fields come
from the wiki's `evo_min` and `evo_max` fields. Each weapon has `skill1`
through `skill4`. A skill contains `name`, `icon`, `lvl`, and an `upgrades`
array. Each upgrade contains its own `name`, `icon`, and `lvl`, ordered by the
wiki's upgrade index. `lvl` is the weapon level at which that version unlocks,
not the weapon skill level. An empty slot has null fields and an empty upgrade
array.

Skills come from the `weapon_skills` Cargo table. Weapon objects include only
`base` records for skill slots 1–4; selectable alternatives are managed by the
grid maker. The updater downloads the icons of every record in the table,
whatever its slot (`ix`) or type. Icon names and filenames use underscores in
place of spaces.
