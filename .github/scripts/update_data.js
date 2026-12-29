import { writeFileSync, existsSync, readFileSync, readdirSync } from 'fs';
import https from 'follow-redirects/https.js';
import { config } from 'dotenv';
import sharp from 'sharp';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain && process.env.NODE_ENV !== 'production') config();

const USER_AGENT = process.env.USER_AGENT;

const downloadlist = [];

export const dataQueries = {
    summons: {
        table: "summons",
        fields: {
            id: null, _pageName: "pageName", name: null, evo_max: "maxUncap",
            rarity: null, element: null, series: null, jpname: null,
            atk1: null, atk2: "atk100", atk3: "atk150", atk4: "atk200", atk5: "atk250",
            hp1: null, hp2: "hp100", hp3: "hp150", hp4: "hp200", hp5: "hp250",
        },
    },
    characters: {
        table: "characters",
        fields: {
            _pageName: "pageName", id: null, series: null, style_name: "styleName",
            style_id: "styleId", jpname: null, name: null, release_date: "releaseDate",
            gender: null, obtain: null, "5star_date": "flbDate", max_evo: "maxUncap",
            max_atk: "maxAtk", flb_atk: "flbAtk", t5_atk: "t5Atk", bonus_atk: "bonusAtk",
            max_hp: "maxHp", flb_hp: "flbHp", t5_hp: "t5Hp", bonus_hp: "bonusHp",
            base_da: "baseDa", base_ta: "baseTa", expedition_type: "expeditionType",
            rarity: null, element: null, type: null, customtype: null, race: null,
            join_weapon: "recruitWeapon", weapon: null, art_ex: "artex",
            art_bonus: "artbonus", charid: null,
        },
    },
    weapons: {
        table: "weapons",
        fields: {
            id: null, _pageName: "pageName", evo_min: "minUncap", evo_max: "maxUncap",
            rarity: null, series: null, element: null, character_unlock: "character",
            type: null, awakening: null, awakening_type1: "awakeningType1",
            awakening_type2: "awakeningType2", jpname: null, atk1: null, atk2: "atk100",
            atk3: "atk150", atk4: "atk200", atk5: "atk250", hp1: null, hp2: "hp100",
            hp3: "hp150", hp4: "hp200", hp5: "hp250", bullet1: null, bullet2: null,
            bullet3: null, bullet4: null, bullet5: null, bullet6: null,
        },
    },
    abilities: {
        table: "class_skill",
        fields: { ix: null, name: null, icon: null, unique_key: "id", jpname: null },
    },
    classes: {
        table: "classes",
        fields: { name: null, jpname: null, id_num: "id", id: "imgid", wep1: null, wep2: null, row: null },
    },
    minos: {
        table: "manatura",
        fields: { name: null, id: null, jpname: null },
    },
    shields: {
        table: "shields",
        fields: { name: null, id: null, jpname: null },
    },
    bullets: {
        table: "bullets",
        fields: { name: null, id: null, jpname: null },
    },
};

const weaponSkillsQuery = {
    table: "weapon_skills",
    fields: { weapon_id: "weaponId", ix: null, type: null, upgrade: null, icon: null, name: null, lvl: null },
    orderBy: "unique_key",
};
const weaponSkillsPageSize = 5000;

export function createCargoUrl({ table, fields, limit = "MAX", offset, where, orderBy }) {
    const url = new URL("https://gbf.wiki/index.php");
    const params = url.searchParams;
    params.set("title", "Special:CargoExport");
    params.set("format", "json");
    params.set("limit", limit);
    params.set("tables", table);
    params.set("fields", Object.entries(fields).map(([field, alias]) => alias ? `${field}=${alias}` : field).join(","));
    if (offset !== undefined) params.set("offset", offset);
    if (where !== undefined) params.set("where", where);
    if (orderBy !== undefined) params.set("order_by", orderBy);
    params.set("formatversion", "2");
    return url.toString();
}

export const bookmarkMins = {
    characters: {},
    summons: {},
    weapons: {},
    abilities: {},
    minos: {},
    shields: {},
};
const gridMakerMins = {
    abilities: {},
    bullets: {},
    characters: {},
    classes: {},
    minos: {},
    shields: {},
    summons: {},
    weapons: {},
};

export function decodeHtmlFields(value) {
    if (typeof value === "string") {
        return value.replace(/&amp;#0*39;|&#0*39;|&amp;/g, match => match === "&amp;" ? "&" : "'");
    }
    if (Array.isArray(value)) return value.map(decodeHtmlFields);
    if (value !== null && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, decodeHtmlFields(field)]));
    }
    return value;
}

function indexData(data, transform) {
    const result = {};
    for (const item of data) {
        const [id, value] = transform(decodeHtmlFields(item));
        result[id] = value;
    }
    return result;
}

export function indexWeaponSkills(data) {
    const weapons = {};
    for (const raw of data) {
        const row = decodeHtmlFields(raw);
        if (row.type !== "base" || row.ix < 1 || row.ix > 4) continue;
        const slots = weapons[row.weaponId] ??= {};
        const versions = slots[row.ix] ??= [];
        if (versions.some(version => version.upgrade === row.upgrade)) {
            throw new Error(`Duplicate weapon skill ${row.weaponId}/${row.ix}/${row.upgrade}`);
        }
        versions.push({ name: row.name, icon: row.icon, lvl: row.lvl, upgrade: row.upgrade });
    }
    for (const slots of Object.values(weapons)) {
        for (const [ix, versions] of Object.entries(slots)) {
            versions.sort((a, b) => a.upgrade - b.upgrade);
            const [base, ...upgrades] = versions;
            slots[ix] = {
                name: base.name,
                icon: base.icon,
                lvl: base.lvl,
                upgrades: upgrades.map(({ name, icon, lvl }) => ({ name, icon, lvl })),
            };
        }
    }
    return weapons;
}

// Some icons exist under more than one capitalization. Directory listing order
// differs between platforms, so pick the first name in code-unit order to keep
// the output stable wherever the script runs.
export function indexSkillIconFiles(files) {
    const icons = new Map();
    for (const file of files.filter(file => file.endsWith('.webp')).sort()) {
        const key = file.toLowerCase();
        if (!icons.has(key)) icons.set(key, file.slice(0, -5));
    }
    return icons;
}

let weaponSkillIcons;
function prepareWeaponSkillVersion(version) {
    if (!version.icon) return { ...version };
    weaponSkillIcons ??= indexSkillIconFiles(readdirSync('./assets/weapons/skills'));
    const icon = version.icon.split(";").map(file => {
        // Icon filenames use underscores, as the wiki's file URLs do.
        const stem = file.replace(/\.png$/i, "").replaceAll(" ", "_");
        const key = `${stem}.webp`.toLowerCase();
        if (!weaponSkillIcons.has(key)) weaponSkillIcons.set(key, stem);
        const canonical = weaponSkillIcons.get(key);
        addImageDownload(`${canonical}.png`, "weapon skill");
        return canonical;
    }).join(";");
    return { ...version, icon };
}

// Icons are downloaded for every weapon skill row, including the slots and
// selectable variants that weapon objects leave out.
export function downloadWeaponSkillIcons(rows) {
    for (const row of rows) prepareWeaponSkillVersion(decodeHtmlFields(row));
}

export function weaponSkillFields(weaponId, weaponSkills) {
    const slots = weaponSkills[weaponId] ?? {};
    return Object.fromEntries([1, 2, 3, 4].map(ix => {
        const skill = slots[ix];
        if (!skill) return [`skill${ix}`, { name: null, icon: null, lvl: null, upgrades: [] }];
        const { upgrades, ...base } = skill;
        return [`skill${ix}`, {
            ...prepareWeaponSkillVersion(base),
            upgrades: upgrades.map(prepareWeaponSkillVersion),
        }];
    }));
}

const jqQueries = {
    summons: data => indexData(data, item => {
        addImageDownload(item.id, "summon");
        if (item.maxUncap >= 5) addImageDownload(item.id + "_02", "summon");
        if (item.maxUncap >= 6) {
            addImageDownload(item.id + "_03", "summon");
            addImageDownload(item.id + "_04", "summon");
        }
        bookmarkMins["summons"][item.id] = { pageName: item.pageName, name: item.name, maxUncap: item.maxUncap, jpname: item.jpname };

        return [item.id, {
            pageName: item.pageName,
            name: item.name,
            maxUncap: item.maxUncap,
            atk: [item.atk1, item.atk100, item.atk150, item.atk200, item.atk250],
            hp: [item.hp1, item.hp100, item.hp150, item.hp200, item.hp250],
            rarity: item.rarity,
            element: item.element,
            series: item.series,
            jpname: item.jpname
        }];
    }),

    characters: data => indexData(data, item => {
        let correctedId = item.styleId > 1 ? `${item.id.toString().slice(0, -1)}${item.styleId}` : item.id;
        addImageDownload(item.id + "_01", "character");
        if (item.styleId > 1) addImageDownload(item.id + `_01_st${item.styleId}`, "character", { id: `${correctedId}_01` });
        if (item.maxUncap >= 5) addImageDownload(item.id + "_03", "character");
        if (item.maxUncap >= 6) addImageDownload(item.id + "_04", "character");
        bookmarkMins["characters"][correctedId] = item.pageName;

        return [correctedId, {
            pageName: item.pageName,
            name: item.name,
            maxUncap: item.maxUncap,
            rarity: item.rarity,
            element: item.element.trim(),
            series: item.series,
            styleName: item.styleName,
            styleId: item.styleId,
            jpname: item.jpname,
            jpPageName: (() => {
                let name = item.pageName;
                let series = item.series?.toLowerCase();
                let suffix = [];
                if (series) {
                    if (series.includes("grand")) suffix.push("リミテッド");
                    if (series.includes("summer")) suffix.push("水着");
                    if (series.includes("halloween")) suffix.push("ハロウィン");
                    if (series.includes("holiday")) suffix.push("クリスマス");
                    if (series.includes("yukata")) suffix.push("浴衣");
                    if (series.includes("valentine")) suffix.push("バレンタイン");
                    if (series.includes("formal")) suffix.push("ドレスアップ");
                    if (series.includes("fantasy")) suffix.push("アナザー");
                }
                if (name.includes("(Collab)")) suffix.push("コラボ");
                if (name.includes("(Event)")) suffix.push("イベント");
                if (name.includes("(Fire)")) suffix.push("火");
                if (name.includes("(Water)")) suffix.push("水");
                if (name.includes("(Earth)")) suffix.push("土");
                if (name.includes("(Wind)")) suffix.push("風");
                if (name.includes("(Light)")) suffix.push("光");
                if (name.includes("(Dark)")) suffix.push("闇");
                if (name.includes("(Promo)")) suffix.push("特典");
                if (name.includes("(SSR)")) suffix.push("SSR");
                if (name.includes("(SR)")) suffix.push("SR");
                if (name.includes("(R)")) suffix.push("R");
                return `${item.jpname} ${suffix.length > 0? `(${suffix.join(" / ")})` : ""}`;
            })(),
            releaseDate: item.releaseDate,
            gender: item.gender,
            obtain: item.obtain,
            flbDate: item.flbDate,
            atk: [item.maxAtk, item.flbAtk, item.t5Atk],
            crossFateAtk: item.bonusAtk,
            hp: [item.maxHp, item.flbHp, item.t5Hp],
            bonusHp: item.bonusHp,
            baseDa: item.baseDa,
            baseTa: item.baseTa,
            expeditionType: item.expeditionType,
            type: item.type.trim(),
            customType: item.customType,
            race: item.race.map(r => r.trim()),
            recruitWeapon: item.recruitWeapon ? item.recruitWeapon : null,
            weapon: item.weapon.map(w => w.trim()),
            artbouns: item.artbouns ? true : false,
            artex: item.artex ? true : false,
            gender: item.gender,
            charid: item.charid
        }];
    }),

    weapons: (data, weaponSkills) => indexData(data, item => {
        addImageDownload(item.id, "weapon");
        if (item.maxUncap >= 6) {
            addImageDownload(item.id + "_02", "weapon");
            addImageDownload(item.id + "_03", "weapon");
        }
        bookmarkMins["weapons"][item.id] = item.maxUncap;

        return [item.id, {
            pageName: item.pageName,
            minUncap: item.minUncap,
            maxUncap: item.maxUncap,
            atk: [item.atk1, item.atk100, item.atk150, item.atk200, item.atk250],
            hp: [item.hp1, item.hp100, item.hp150, item.hp200, item.hp250],
            rarity: item.rarity,
            series: item.series,
            element: item.element,
            character: item.character,
            ...weaponSkillFields(item.id, weaponSkills),
            type: item.type,
            awakening: item.awakening,
            awakeningType1: item.awakeningType1?.replace(" dmg", "").replace(".", ""),
            awakeningType2: item.awakeningType2?.replace(" dmg", "").replace(".", ""),
            jpname: item.jpname,
            bullets: item.type.toLowerCase() == "gun" ? [item.bullet1, item.bullet2, item.bullet3, item.bullet4, item.bullet5, item.bullet6].map(e => e?.toLowerCase()) : null
        }];
    }),

    abilities: data => indexData(data, item => {
        addImageDownload(item.icon.split(",")[0].replaceAll(" ", "_"), "ability", { id: item.id });
        bookmarkMins["abilities"][item.id] = { name: item.name, jpname: item.jpname };

        return [item.id, {
            name: item.name,
            jpname: item.jpname,
            ix: item.ix,
            icon: item.icon
        }];
    }),

    classes: data => indexData(data, item => {
        addImageDownload(item.imgid, "class");

        return [item.id, {
            name: item.name,
            imgid: item.imgid,
            jpname: item.jpname,
            weapons: [item.wep1, item.wep2],
            row: item.row
        }];
    }),

    minos: data => indexData(data, item => {
        addImageDownload(item.id, "gear", { type: "familiar", saveType: "minos" });
        bookmarkMins["minos"][item.id] = { name: item.name };

        return [item.id, {
            name: item.name,
            jpname: item.jpname
        }];
    }),

    shields: data => indexData(data, item => {
        addImageDownload(item.id, "gear", { type: "shield", saveType: "shields" });
        bookmarkMins["shields"][item.id] = { name: item.name };

        return [item.id, {
            name: item.name,
            jpname: item.jpname
        }];
    }),

    bullets: data => indexData(data, item => {
        addImageDownload(item.id, "gear", { type: "bullet", saveType: "bullets" });

        return [item.id, {
            name: item.name,
            jpname: item.jpname
        }];
    }),
};

export function transformData(key, data, weaponSkills = {}) {
    return jqQueries[key](data, weaponSkills);
}

export function gbfdleCharacters(characters) {
    return Object.fromEntries(Object.entries(characters).map(([id, character]) => {
        const { pageName, rarity, element, race, type, weapon, jpPageName: jpname, series } = character;
        return [id, { pageName, rarity, element, race, type, weapon, jpname, series }];
    }));
}

const ERROR_LOG_FILE = './assets/error_log.json';

function loadErrorLog() {
    if (existsSync(ERROR_LOG_FILE)) {
        try {
            return JSON.parse(readFileSync(ERROR_LOG_FILE, 'utf-8'));
        } catch {
            return {};
        }
    }
    return {};
}

let errorLog;

function getErrorLog() {
    if (!errorLog) errorLog = loadErrorLog();
    return errorLog;
}

function saveErrorLog(errorLog) {
    writeFileSync(ERROR_LOG_FILE, JSON.stringify(errorLog, null, 2));
}

function addToErrorLog(destinationFile) {
    const errorLog = getErrorLog();
    if (!errorLog[destinationFile]) {
        errorLog[destinationFile] = new Date().toISOString();
        saveErrorLog(errorLog);
    }
}

function isInErrorLog(destinationFile) {
    return Object.prototype.hasOwnProperty.call(getErrorLog(), destinationFile);
}

export async function fetchData(url) {
    const response = await fetch(url, {
        headers: {
            "User-Agent": USER_AGENT
        },
        cache: "no-store",
        method: "GET"
    });
    if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
    return response.json();
}

export async function fetchWeaponSkills() {
    const rows = [];
    for (let offset = 0; ; offset += weaponSkillsPageSize) {
        const page = await fetchData(createCargoUrl({ ...weaponSkillsQuery, limit: weaponSkillsPageSize, offset }));
        if (!Array.isArray(page)) throw new Error("Weapon skills Cargo response is not an array");
        rows.push(...page);
        if (page.length < weaponSkillsPageSize) break;
    }
    downloadWeaponSkillIcons(rows);
    return indexWeaponSkills(rows);
}

async function processData() {
    console.log("Fetching weapon skills...");
    const weaponSkills = await fetchWeaponSkills();
    for (const [key, definition] of Object.entries(dataQueries)) {
        console.log(`Fetching ${key}...`);
        const data = await fetchData(createCargoUrl(definition));
        const query = transformData(key, data, weaponSkills);
        gridMakerMins[key] = query;
        writeFileSync(`readable/${key}.json`, JSON.stringify(query, null, 2));
        console.log(`Saved ${key}.json.`);
    }
    writeFileSync("bookmarklet-mins.json", JSON.stringify(bookmarkMins, null, 0));
    writeFileSync("grid-maker-mins.json", JSON.stringify(gridMakerMins, null, 0));
    writeFileSync("gbfdle-mins.json", JSON.stringify(gbfdleCharacters(gridMakerMins.characters)));
}

function addImageDownload(itemID, itemType, options = {}) {
    switch (itemType) {
        case "character":
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/npc/s/${itemID}.jpg`, `./assets/characters/square/${options.id ? options.id : itemID}`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/npc/quest/${itemID}.jpg`, `./assets/characters/tall/${options.id ? options.id : itemID}`);
            break;
        case "summon":
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/summon/party_main/${itemID}.jpg`, `./assets/summons/party_main/${itemID}`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/summon/party_sub/${itemID}.jpg`, `./assets/summons/party_sub/${itemID}`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/summon/m/${itemID}.jpg`, `./assets/summons/icon/${itemID}`);
            break;
        case "weapon":
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/weapon/m/${itemID}.jpg`, `./assets/weapons/icon/${itemID}`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/weapon/ls/${itemID}.jpg`, `./assets/weapons/mainhand/${itemID}`);
            break;
        case "ability":
            downloadImage(`https://gbf.wiki/Special:Redirect/file/${itemID}`, `./assets/abilities/${options.id}`);
            break;
        case "class":
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/leader/quest/${itemID}_0_01.jpg`, `./assets/classes/tall/${itemID}_0`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/leader/quest/${itemID}_1_01.jpg`, `./assets/classes/tall/${itemID}_1`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/leader/s/${itemID}_0_01.jpg`, `./assets/classes/square/${itemID}_0`);
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/leader/s/${itemID}_1_01.jpg`, `./assets/classes/square/${itemID}_1`);
            break;
        case "weapon skill":
            downloadImage(`https://gbf.wiki/Special:Redirect/file/${itemID}`, `./assets/weapons/skills/${itemID.replace(".png", "")}`);
            break;
        case "gear":
            downloadImage(`https://prd-game-a-granbluefantasy.akamaized.net/assets_en/img/sp/assets/${options.type}/s/${itemID}.jpg`, `./assets/gear/${options.saveType}/${itemID}`);
    }
}

const downloadlistqueue = {};
function downloadImage(srcLink, destinationFile) {
    if (existsSync(`${destinationFile}.webp`) ||
        isInErrorLog(destinationFile)) {
        return;
    }

    if (downloadlistqueue[destinationFile]) {
        return;
    }
    downloadlistqueue[destinationFile] = true;

    downloadlist.push(async () => {
        https.get(srcLink, {
            headers: {
                "User-Agent": USER_AGENT
            }
        }, (res) => {
            let data = [];
            res.on('data', chunk => data.push(chunk));
            res.on('end', async () => {
                const buffer = Buffer.concat(data);
                // Convert to webp using sharp
                try {
                    await sharp(buffer)
                        .webp()
                        .toFile(`${destinationFile}.webp`);
                    console.log(`New image: ${destinationFile}`);
                } catch (err) {
                    console.error(`Error converting image ${srcLink}:`, err);
                    addToErrorLog(destinationFile);
                }
            });
        }).on('error', (err) => {
            console.error('Error downloading image:', err);
            addToErrorLog(destinationFile);
        });
    });
}

if (isMain) {
    await processData().catch(err => {
        console.error('Error processing data:', err);
        process.exit(1);
    });

    (function resolveDownloads(i) {
        setTimeout(() => {
            if (i < downloadlist.length) {
                downloadlist[i]();
                resolveDownloads(i + 1);
            }
        }, 100);
    })(0);
}