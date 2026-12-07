# Data updater

The updater writes `gbfdle-mins.json` as an ID-keyed character map for GBFdle.
It includes all rarities and only the fields used by the game and its weekly
scheduler: `pageName`, `rarity`, `element`, `race`, `type`, `weapon`, `jpname`,
and `series`. It is derived from the same normalized data as
`readable/characters.json`.

The updater writes weapon data to `readable/weapons.json` and
`grid-maker-mins.json`. Each weapon has `skill1` through `skill4`. A skill
contains `name`, `icon`, `lvl`, and an `upgrades` array. Each upgrade contains
its own `name`, `icon`, and `lvl`, ordered by the wiki's upgrade index. `lvl`
is the weapon level at which that version unlocks, not the weapon skill level.
An empty slot has null fields and an empty upgrade array.

Skills come from the `weapon_skills` Cargo table. Only `base` records are
included; selectable alternatives are managed by the grid maker. The updater
also downloads the icons used by base skills and their upgrades.
