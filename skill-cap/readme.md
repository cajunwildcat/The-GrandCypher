Use the tool: https://cajunwildcat.github.io/The-GrandCypher/skill-cap/
## Modes
 - "Verify" works like the old damage calc sheet. It just runs the formula on the numbers you provide and if you provide observed inputs it will highlight matching ones
 - "Find" will use all of the inputs except for DMG Cap (which should be disabled on the UI) to find the DMG Cap of coresponding to the values provided to the observed inputs. It requires positive Base ATK and DMG Mod values and at least one valid observed value.
 - "New Cap" will allow you to enter custom values for the damage cap infos at the top of the rng results table

## Inputs
 - Right-click the DMG Cap selector to copy its value, or copy it together with the DMG Mod.
 - Enter Unique DEF Down as a percentage in the input beside its icon; use 10 for the former checkbox's 10% effect.
 - You can use the arrow keys to move between "cells" in the mods table on the left. Pressing "Enter" while focused on an input will lock the arrow keys, allowing you to use left/right to move the typing indicator. Pressing "Enter" again will unlock the input and resume normal nav controls. Unfocusing the input by clicking somewhere/something else (did you know this is tied to the `blur` event? not something like `focuslost`) will also unlock the nav controls.
 - The big empty text box next the rng table is the Observed Inputs... input. Its where the numbers you see in-game go to make them highlight on the rng table. Numbers both with and without commas are fine.
 - Leave "Echo Mod" as 0 if you want non-echo numbers. Any other value will apply it in the formula.
 - Many Mod categories are superfolous and included just for organizational purposes. You could put all of your supp values in "DMG Supp" and it'd be the same as correctly matching them to the applicable grid/buff categories. By extension, Main Raw Damage Mod labels effectively mean nothing- you could use "Od Enimty" instead of Jammed if you have no od enmity sources and nothing would change.
 - MC Classes selected from the appropriate drop down automatically apply the stats gained from the following passives:
    - Soldier's `Seasoned Survivalist` (N.A. DMG Cap)
    - Rising Force's `New Wave` (Perp ATK)
    - Viking's `Dual-Axe Legend` (N.A. Supp)
    - Manadiver's `Manadiver's Sapience` (Skill DMG & Skill DMG Cap)
    - Warlock's `Arcane Master` (Skill DMG) and `Metaphysics` (Skill DMG Cap)
    - Hermit's, Sorcerer's, and Wizard's `Sprite's Aura` (Skill DMG)
    - Luchador's `False Finish` (Normal Might)
    - Ogre's, Kung Fu Artist's, and Grappler's `Tigerstrike Solace` (Normal Might)

## Sub Tables
These are meant to provide a limited way to verify against 2 rng tables at once without having the visual clutter of multiple tables. The sub-table selection defaults to None on page load.
 - "Echo" is for same element echos
 - "RNG Crit" is for crit buffs that aren't 100% or when grid crit isn't 100%
 - "DEF Down" is for when a DEF Down debuff is applied between a set of observed inputs (auto nuke after NA and getting DS worth of NA numbers)
 - "% Cap" displays the raw damage as a percentage of Damage Cap. Having enough raw to reach a threhold is "worth" 100%, so fully capping (reaching the 1% attenuation) is 400%
 - "Custom" captures the state of the formula inputs upon switching to it, then preserves it as the main number while any changes you make to the inputs will be reflected in the sub table numbers

## Mod Calculator
The calculator button under the Mod header opens a separate window for generic, stamina, and enmity grid mods. Enter generic values separated by whitespace; boost applies before the flat value. Stamina and enmity share the boost and HP inputs and multiply by their respective copies. Boost and HP presets fill these shared inputs; HP presets use a maximum of 10,000. Stamina requires 25–100% HP and an integer skill level from 1 to 25; enmity accepts 0–100% HP. Set buttons replace only the selected mod's Grid value, adding its row if necessary. Grid critical is excluded because its row uses a checkbox rather than a numeric value. Keep the main window open to use the set buttons.

## Persistence
Wonders and crew ship/reactor values are saved to local browser storage so you do not need to re-enter them every page visit.
The EMP import confirmation can be disabled with its checkbox; this preference is also saved locally.

## TODO:
 - Add dmg mod range support to Find mode

 - Add Sim mode
    - Replaces the rng results table with controls to "snapshot" the current mod list into a min, median, max value
