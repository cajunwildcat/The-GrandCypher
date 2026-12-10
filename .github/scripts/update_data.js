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

const urls = {
    summons: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=summons&fields=id%2C_pageName%3DpageName%2Cname%2Cevo_max%3DmaxUncap%2Crarity%2Celement%2Cseries%2Cjpname&formatversion=2",
    characters: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=characters&fields=_pageName%3DpageName%2Cid%2Cseries%2Cstyle_name%3DstyleName%2Cstyle_id%3DstyleId%2Cjpname%2Cname%2Crelease_date%3DreleaseDate%2Cgender%2Cobtain%2C5star_date%3DflbDate%2Cmax_evo%3DmaxUncap%2Cmax_atk%3DmaxAtk%2Cflb_atk%3DflbAtk%2Ct5_atk%3Dt5Atk%2Cbonus_atk%3DbonusAtk%2Cmax_hp%3DmaxHp%2Cflb_hp%3DflbHp%2Ct5_hp%3Dt5Hp%2Cbonus_hp%3DbonusHp%2Cbase_da%3DbaseDa%2Cbase_ta%3DbaseTa%2Cexpedition_type%3DexpeditionType%2Crarity%2Celement%2Ctype%2Ccustomtype%2Crace%2Cjoin_weapon%3DrecruitWeapon%2Cweapon%2Cart_ex%3Dartex%2Cart_bonus%3Dartbonus%2Cgender%2Ccharid&formatversion=2",
    weapons: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=weapons&fields=id%2C_pageName%3DpageName%2Cevo_max%3DmaxUncap%2Crarity%2Cseries%2Celement%2Ccharacter_unlock%3Dcharacter%2Ctype%2Cawakening%2Cawakening_type1%3DawakeningType1%2Cawakening_type2%3DawakeningType2%2Cjpname%2Catk1%2Catk2%3Datk100%2Catk3%3Datk150%2Catk4%3Datk200%2Catk5%3Datk250%2Chp1%2Chp2%3Dhp100%2Chp3%3Dhp150%2Chp4%3Dhp200%2Chp5%3Dhp250%2Cbullet1%2Cbullet2%2Cbullet3%2Cbullet4%2Cbullet5%2Cbullet6&formatversion=2",
    abilities: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=class_skill&fields=ix%2Cname%2Cicon%2Cunique_key%3Did%2Cjpname&formatversion=2",
    classes: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=classes&fields=name%2Cjpname%2Cid_num%3Did%2Cid%3Dimgid&formatversion=2",
    minos: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=manatura&fields=name%2Cid%2Cjpname&formatversion=2",
    shields: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=shields&fields=name%2Cid%2Cjpname&formatversion=2",
    bullets: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=bullets&fields=name%2Cid%2Cjpname&formatversion=2",
};

const weaponSkillsUrl = "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&tables=weapon_skills&fields=weapon_id%3DweaponId%2Cix%2Ctype%2Cupgrade%2Cicon%2Cname%2Clvl&where=type%3D%27base%27%20AND%20ix%3E%3D1%20AND%20ix%3C%3D4&order_by=unique_key&formatversion=2";
const weaponSkillsPageSize = 5000;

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

let weaponSkillIcons;
function prepareWeaponSkillVersion(version) {
    if (!version.icon) return { ...version };
    if (!weaponSkillIcons) {
        weaponSkillIcons = new Map(readdirSync('./assets/weapons/skills')
            .filter(file => file.endsWith('.webp'))
            .map(file => [file.toLowerCase(), file.slice(0, -5)]));
    }
    const icon = version.icon.split(";").map(file => {
        const stem = file.replace(/\.png$/i, "");
        const key = `${stem}.webp`.toLowerCase();
        if (!weaponSkillIcons.has(key)) weaponSkillIcons.set(key, stem);
        const canonical = weaponSkillIcons.get(key);
        addImageDownload(`${canonical}.png`, "weapon skill");
        return canonical;
    }).join(";");
    return { ...version, icon };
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
            jpname: item.jpname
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
        const { pageName, rarity, element, race, type, weapon, jpname, series } = character;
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
        const page = await fetchData(`${weaponSkillsUrl}&limit=${weaponSkillsPageSize}&offset=${offset}`);
        if (!Array.isArray(page)) throw new Error("Weapon skills Cargo response is not an array");
        rows.push(...page);
        if (page.length < weaponSkillsPageSize) return indexWeaponSkills(rows);
    }
}

async function processData() {
    console.log("Fetching weapon skills...");
    const weaponSkills = await fetchWeaponSkills();
    for (const [key, url] of Object.entries(urls)) {
        console.log(`Fetching ${key}...`);
        const data = await fetchData(url);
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