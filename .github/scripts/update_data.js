import { writeFileSync, existsSync, readFileSync } from 'fs';
//import { get } from 'https';
import https from 'follow-redirects/https.js';
import { config } from 'dotenv';
import sharp from 'sharp';
import { gzipSync } from 'zlib';

// Load environment variables from .env file (only in local development)
if (process.env.NODE_ENV !== 'production') {
    config();
}

const USER_AGENT = process.env.USER_AGENT;

let downloadlist = [];

const urls = {
    summons: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=summons&fields=id%2C_pageName%3DpageName%2Cname%2Cevo_max%3DmaxUncap%2Crarity%2Celement%2Cseries%2Cjpname&formatversion=2",
    characters: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=characters&fields=_pageName%3DpageName%2Cid%2Cseries%2Cstyle_name%3DstyleName%2Cstyle_id%3DstyleId%2Cjpname%2Cname%2Crelease_date%3DreleaseDate%2Cgender%2Cobtain%2C5star_date%3DflbDate%2Cmax_evo%3DmaxUncap%2Cexpedition_type%3DexpeditionType%2Crarity%2Celement%2Ctype%2Ccustomtype%2Crace%2Cjoin_weapon%3DrecruitWeapon%2Cweapon%2Cart_ex%3Dartex%2Cart_bonus%3Dartbonus%2Cgender%2Ccharid&formatversion=2",
    weapons: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=weapons&fields=id%2C_pageName%3DpageName%2Cevo_max%3DmaxUncap%2Crarity%2Cseries%2Celement%2Ccharacter_unlock%3Dcharacter%2Ctype%2Cawakening%2Cawakening_type1%3DawakeningType1%2Cawakening_type2%3DawakeningType2%2Cs1_icon%3Ds1Icon%2Cs2_icon%3Ds2Icon%2Cs3_icon%3Ds3Icon%2Cs1_name%3Ds1Name%2Cs2_name%3Ds2Name%2Cs3_name%3Ds3Name%2Cjpname%2Cbullet1%2Cbullet2%2Cbullet3%2Cbullet4%2Cbullet5%2Cbullet6&formatversion=2",
    abilities: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=class_skill&fields=ix%2Cname%2Cicon%2Cunique_key%3Did%2Cjpname&formatversion=2",
    classes: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=classes&fields=name%2Cjpname%2Cid_num%3Did%2Cid%3Dimgid&formatversion=2",
    minos: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=manatura&fields=name%2Cid%2Cjpname&formatversion=2",
    shields: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=shields&fields=name%2Cid%2Cjpname&formatversion=2",
    bullets: "https://gbf.wiki/index.php?title=Special:CargoExport&format=json&limit=MAX&tables=bullets&fields=name%2Cid%2Cjpname&formatversion=2",
};

const files = {
    abilities: [
        { query: "abilities", file: "abilities.json" },
    ],
    bullets: [
        { query: "bullets", file: "bullets.json" }
    ],
    characters: [
        { query: "characters", file: "characters.json" },
    ],
    classes: [
        { query: "classes", file: "classes.json" }
    ],
    minos: [
        { query: "minos", file: "minos.json" }
    ],
    shields: [
        { query: "shields", file: "shields.json" }
    ],
    summons: [
        { query: "summons", file: "summons.json" },
    ],
    weapons: [
        { query: "weapons", file: "weapons.json" },
    ],
};

const bookmarkMins = {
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

const jqQueries = {
    summons: data => data.map(item => {
        addImageDownload(item.id, "summon");
        if (item.maxUncap >= 5) addImageDownload(item.id + "_02", "summon");
        if (item.maxUncap >= 6) {
            addImageDownload(item.id + "_03", "summon");
            addImageDownload(item.id + "_04", "summon");
        }
        bookmarkMins["summons"][item.id] = { pageName: item.pageName.replace(/&#039;/g, "'"), name: item.name.replace(/&#039;/g, "'"), maxUncap: item.maxUncap, jpname: item.jpname };

        return {
            [item.id]: {
                pageName: item.pageName.replace(/&#039;/g, "'"),
                name: item.name.replace(/&#039;/g, "'"),
                maxUncap: item.maxUncap,
                rarity: item.rarity,
                element: item.element,
                series: item.series,
                jpname: item.jpname.replace("&amp;", "&")
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    characters: data => data.map(item => {
        let correctedId = item.styleId > 1 ? `${item.id.toString().slice(0, -1)}${item.styleId}` : item.id;
        addImageDownload(item.id + "_01", "character");
        if (item.styleId > 1) addImageDownload(item.id + `_01_st${item.styleId}`, "character", { id: `${correctedId}_01` });
        if (item.maxUncap >= 5) addImageDownload(item.id + "_03", "character");
        if (item.maxUncap >= 6) addImageDownload(item.id + "_04", "character");
        bookmarkMins["characters"][correctedId] = item.pageName.replace(/&#039;/g, "'").replace("&amp;", "&");

        return {
            [correctedId]: {
                pageName: item.pageName.replace(/&#039;/g, "'").replace("&amp;", "&"),
                name: item.name.replace(/&#039;/g, "'").replace("&amp;", "&"),
                maxUncap: item.maxUncap,
                rarity: item.rarity,
                element: item.element.trim(),
                series: item.series,
                styleName: item.styleName,
                styleId: item.styleId,
                jpname: item.jpname.replace("&amp;", "&"),
                jpPageName: (() => {
                    let name = item.pageName.replace(/&#039;/g, "'").replace("&amp;", "&");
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
                    return `${item.jpname.replace("&amp;", "&")} ${suffix.length > 0? `(${suffix.join(" / ")})` : ""}`;
                })(),
                releaseDate: item.releaseDate,
                gender: item.gender,
                obtain: item.obtain,
                flbDate: item.flbDate,
                expeditionType: item.expeditionType,
                type: item.type.trim(),
                customType: item.customType,
                race: item.race.map(r => r.trim()),
                recruitWeapon: item.recruitWeapon ? item.recruitWeapon.replace(/&#039;/g, "'") : null,
                weapon: item.weapon.map(w => w.trim()),
                artbouns: item.artbouns ? true : false,
                artex: item.artex ? true : false,
                gender: item.gender,
                charid: item.charid
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    weapons: data => data.map(item => {
        addImageDownload(item.id, "weapon");
        if (item.maxUncap >= 6) {
            addImageDownload(item.id + "_02", "weapon");
            addImageDownload(item.id + "_03", "weapon");
        }
        if (item["s1Icon"]) item["s1Icon"].split(";").forEach(icon => addImageDownload(icon, "weapon skill"));
        if (item["s2Icon"]) item["s1Icon"].split(";").forEach(icon => addImageDownload(icon, "weapon skill"));
        if (item["s3Icon"]) item["s1Icon"].split(";").forEach(icon => addImageDownload(icon, "weapon skill"));
        bookmarkMins["weapons"][item.id] = item.maxUncap;

        return {
            [item.id]: {
                pageName: item.pageName.replace(/&#039;/g, "'"),
                maxUncap: item.maxUncap,
                rarity: item.rarity,
                series: item.series,
                element: item.element,
                character: item.character,
                skill1: {
                    name: item.s1Name ? item.s1Name.replace(/&#039;/g, "'") : null,
                    icon: item["s1Icon"],
                },
                skill2: {
                    name: item.s2Name ? item.s2Name.replace(/&#039;/g, "'") : null,
                    icon: item["s2Icon"],
                },
                skill3: {
                    name: item.s3Name ? item.s3Name.replace(/&#039;/g, "'") : null,
                    icon: item["s3Icon"],
                },
                type: item.type,
                awakening: item.awakening,
                awakeningType1: item.awakeningType1?.replace(" dmg", "").replace(".", ""),
                awakeningType2: item.awakeningType2?.replace(" dmg", "").replace(".", ""),
                jpname: item.jpname,
                bullets: item.type.toLowerCase() == "gun" ? [item.bullet1, item.bullet2, item.bullet3, item.bullet4, item.bullet5, item.bullet6].map(e => e?.toLowerCase()) : null
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    abilities: data => data.map(item => {
        addImageDownload(item.icon.split(",")[0].replaceAll(" ", "_").replaceAll(/&#039;/g, "'"), "ability", { id: item.id });
        bookmarkMins["abilities"][item.id] = { name: item.name.replace(/&#039;/g, "'"), jpname: item.jpname };

        return {
            [item.id]: {
                name: item.name.replace(/&#039;/g, "'"),
                jpname: item.jpname,
                ix: item.ix,
                icon: item.icon
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    classes: data => data.map(item => {
        addImageDownload(item.imgid, "class");

        return {
            [item.id]: {
                name: item.name.replace(/&#039;/g, "'"),
                imgid: item.imgid,
                jpname: item.jpname
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    minos: data => data.map(item => {
        addImageDownload(item.id, "gear", { type: "familiar", saveType: "minos" });
        bookmarkMins["minos"][item.id] = { name: item.name.replace(/&#039;/g, "'")};

        return {
            [item.id]: {
                name: item.name.replace(/&#039;/g, "'"),
                jpname: item.jpname
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    shields: data => data.map(item => {
        addImageDownload(item.id, "gear", { type: "shield", saveType: "shields" });
        bookmarkMins["shields"][item.id] = { name: item.name.replace(/&#039;/g, "'")};

        return {
            [item.id]: {
                name: item.name.replace(/&#039;/g, "'"),
                jpname: item.jpname
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),

    bullets: data => data.map(item => {
        addImageDownload(item.id, "gear", { type: "bullet", saveType: "bullets" });

        return {
            [item.id]: {
                name: item.name.replace(/&#039;/g, "'"),
                jpname: item.jpname
            }
        }
    }).reduce((acc, curr) => Object.assign(acc, curr), {}),
};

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

function saveErrorLog(errorLog) {
    writeFileSync(ERROR_LOG_FILE, JSON.stringify(errorLog, null, 2));
}

function addToErrorLog(destinationFile) {
    const errorLog = loadErrorLog();
    if (!errorLog[destinationFile]) {
        errorLog[destinationFile] = new Date().toISOString();
        saveErrorLog(errorLog);
    }
}

function isInErrorLog(destinationFile) {
    const errorLog = loadErrorLog();
    return errorLog.hasOwnProperty(destinationFile);
}

async function fetchData(url) {
    let data = [];
    await fetch(url, {
        headers: {
            "User-Agent": USER_AGENT
        },
        cache: "no-store",
        method: "GET"
    })
        .then(response => response.json())
        .then(response => data = response)
        .catch(error => console.log(error));
    return data;
}

async function processData() {
    for (const [key, url] of Object.entries(urls)) {
        console.log(`Fetching ${key}...`);
        let data = await fetchData(url);
        files[key].forEach(f => {
            let query = jqQueries[f.query](data);
            gridMakerMins[key] = query;
            writeFileSync(`readable/${f.file}`, JSON.stringify(query, null, 2));
            console.log(`Saved ${f.file}.`);
        })
    }
    writeFileSync("bookmarklet-mins.json", JSON.stringify(bookmarkMins, null, 0));
    writeFileSync("grid-maker-mins.json", JSON.stringify(gridMakerMins, null, 0));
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

// Update json files
await processData().catch(err => {
    console.error('Error processing data:', err);
    process.exit(1);
});

// Download images
(function resolveDownloads(i) {
    setTimeout(() => {
        if (i < downloadlist.length) {
            downloadlist[i]();
            resolveDownloads(i + 1)
        }
    }, 100);
})(0)