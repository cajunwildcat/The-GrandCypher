import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { bookmarkMins, createCargoUrl, dataQueries, decodeHtmlFields, fetchData, fetchWeaponSkills, gbfdleCharacters, indexSkillIconFiles, indexWeaponSkills, transformData, weaponSkillFields } from './update_data.js';

test('builds Cargo URLs with aliased fields and encoded query options', () => {
    const url = new URL(createCargoUrl({
        table: 'test_table',
        fields: { id: null, evo_min: 'minUncap' },
        limit: 50,
        offset: 0,
        where: "name='A & B'",
        orderBy: 'unique_key',
    }));
    assert.equal(url.origin + url.pathname, 'https://gbf.wiki/index.php');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
        title: 'Special:CargoExport', format: 'json', limit: '50', tables: 'test_table',
        fields: 'id,evo_min=minUncap', offset: '0', where: "name='A & B'",
        order_by: 'unique_key', formatversion: '2',
    });
    const weaponParams = new URL(createCargoUrl(dataQueries.weapons)).searchParams;
    assert.equal(weaponParams.get('limit'), 'MAX');
    assert.ok(weaponParams.get('fields').split(',').includes('evo_min=minUncap'));
    assert.equal(weaponParams.has('offset'), false);
});

test('decodes every occurrence in nested fields without changing other values', () => {
    const input = {
        text: "A&#039;B &amp; C&#039;D &amp; E",
        nested: [null, 0, false, { text: "&#039;&amp;" }],
        encodedEntity: "&#39; &amp;#39; &amp;#039; &amp;amp;",
    };

    assert.deepEqual(decodeHtmlFields(input), {
        text: "A'B & C'D & E",
        nested: [null, 0, false, { text: "'&" }],
        encodedEntity: "' ' ' &amp;",
    });
    assert.equal(input.text, "A&#039;B &amp; C&#039;D &amp; E");
});

test('decodes double-encoded apostrophes in summon names and bookmarks', () => {
    const id = 'test-jack';
    const summon = transformData('summons', [{
        id, pageName: "Jack-o&amp;#39;-Lantern", name: "Jack-o&amp;#39;-Lantern",
        jpname: "Jack&amp;#039;s", maxUncap: 0,
    }])[id];

    assert.equal(summon.pageName, "Jack-o'-Lantern");
    assert.equal(summon.name, "Jack-o'-Lantern");
    assert.equal(bookmarkMins.summons[id].name, summon.name);
    assert.equal(bookmarkMins.summons[id].pageName, summon.pageName);
    assert.equal(bookmarkMins.summons[id].jpname, "Jack's");
});

test('normalizes character fields before deriving output and bookmark data', () => {
    const [item] = [{
        id: 9876543210, styleId: 2, pageName: "A&#039;s &amp; B&amp;C (Summer)",
        name: "A&#039;s &amp; B", jpname: "名&amp;前&amp;後", series: "Summer",
        element: " Fire ", type: " Attack ", race: [" Human &amp; Other "],
        weapon: [" Sword&#039;s "], recruitWeapon: "X&amp;Y&#039;s", maxUncap: 0,
        styleName: "A&amp;B", customType: "C&#039;D",
        maxAtk: 1234, flbAtk: 2345, t5Atk: 3000, bonusAtk: 3456,
        maxHp: 111, flbHp: 222, t5Hp: 300, bonusHp: 333,
        baseDa: 7.5, baseTa: 0,
    }];
    const id = '9876543212';
    const character = transformData('characters', [item])[id];

    assert.equal(character.pageName, "A's & B&C (Summer)");
    assert.equal(character.jpPageName, "名&前&後 (水着)");
    assert.equal(character.styleName, 'A&B');
    assert.equal(character.customType, "C'D");
    assert.deepEqual(character.race, ['Human & Other']);
    assert.deepEqual(character.weapon, ["Sword's"]);
    assert.equal(character.recruitWeapon, "X&Y's");
    assert.deepEqual(character.atk, [1234, 2345, 3000]);
    assert.equal(character.crossFateAtk, 3456);
    assert.deepEqual(character.hp, [111, 222, 300]);
    assert.equal(character.bonusHp, 333);
    assert.equal(character.baseDa, 7.5);
    assert.equal(character.baseTa, 0);
    assert.equal(character.maxAtk, undefined);
    assert.equal(character.flbAtk, undefined);
    assert.equal(character.bonusAtk, undefined);
    assert.equal(bookmarkMins.characters[id], character.pageName);
});

test('builds GBFdle data from normalized characters without dropping non-SSR entries', () => {
    const characters = transformData('characters', [{
        id: 9876543210, styleId: 2, pageName: "A&#039;s &amp; B",
        rarity: 'SSR', element: ' Fire ', race: [' Human '], type: ' Attack ',
        weapon: [' Sword ', ' Dagger '], jpname: '名&amp;前', series: 'Summer',
        maxUncap: 0,
    }, {
        id: 9876543200, styleId: 1, pageName: 'Other', rarity: 'SR',
        element: 'Water', race: ['Erune'], type: 'Defense', weapon: ['Staff'],
        jpname: '別', series: null, maxUncap: 0,
    }]);

    assert.deepEqual(gbfdleCharacters(characters), {
        '9876543212': {
            pageName: "A's & B", rarity: 'SSR', element: 'Fire', race: ['Human'],
            type: 'Attack', weapon: ['Sword', 'Dagger'], jpname: '名&前 (水着)', series: 'Summer',
        },
        '9876543200': {
            pageName: 'Other', rarity: 'SR', element: 'Water', race: ['Erune'],
            type: 'Defense', weapon: ['Staff'], jpname: '別 ', series: null,
        },
    });
});

test('normalizes previously untouched fields and bookmark values', () => {
    const summon = transformData('summons', [{
        id: 'test-summon', pageName: "A&amp;B&#039;s", name: "C&amp;D",
        jpname: "名&#039;&amp;前", series: 'X&amp;Y', maxUncap: 0,
        atk1: 1, atk100: 100, atk150: 150, atk200: 200, atk250: 250,
        hp1: 2, hp100: 20, hp150: 30, hp200: 40, hp250: 50,
    }])['test-summon'];
    assert.equal(summon.series, 'X&Y');
    assert.deepEqual(summon.atk, [1, 100, 150, 200, 250]);
    assert.deepEqual(summon.hp, [2, 20, 30, 40, 50]);
    const summonFields = new URL(createCargoUrl(dataQueries.summons)).searchParams.get('fields').split(',');
    assert.ok(summonFields.includes('atk1') && summonFields.includes('atk5=atk250'));
    assert.ok(summonFields.includes('hp1') && summonFields.includes('hp5=hp250'));
    assert.deepEqual(bookmarkMins.summons['test-summon'], {
        pageName: "A&B's", name: 'C&D', maxUncap: 0, jpname: "名'&前",
    });

    const weaponSkills = indexWeaponSkills([{
        weaponId: 'test-weapon', ix: 1, type: 'base', upgrade: 0,
        name: 'X&amp;Y', icon: 'A&amp;B.png', lvl: 0,
    }]);
    const weapon = transformData('weapons', [{
        id: 'test-weapon', pageName: 'A&amp;B', minUncap: 0, maxUncap: 3, type: 'Gun',
        character: "C&#039;D &amp; E",
        atk1: 1, atk100: 100, atk150: 150, atk200: 200, atk250: 250,
        hp1: 2, hp100: 20, hp150: 30, hp200: 40, hp250: 50,
        bullet1: 'A&amp;B',
    }], weaponSkills)['test-weapon'];
    assert.equal(weapon.character, "C'D & E");
    assert.equal(weapon.minUncap, 0);
    assert.equal(weapon.maxUncap, 3);
    assert.deepEqual(weapon.atk, [1, 100, 150, 200, 250]);
    assert.deepEqual(weapon.hp, [2, 20, 30, 40, 50]);
    assert.deepEqual(weapon.skill1, { name: 'X&Y', icon: 'A&B', lvl: 0, upgrades: [] });
    assert.equal(weapon.bullets[0], 'a&b');
});

test('embeds ordered base-skill upgrades and a fourth skill without selectable variants', () => {
    const weaponId = 1040017000;
    const rows = [
        { weaponId, ix: 1, type: 'base', upgrade: 2, name: 'Apotheosis', icon: 'apotheosis.png', lvl: 230 },
        { weaponId, ix: 1, type: 'a1', upgrade: 0, name: 'Selectable', icon: 'option.png', lvl: 0 },
        { weaponId, ix: 4, type: 'base', upgrade: 0, name: 'Fourth', icon: 'fourth.png', lvl: 230 },
        { weaponId, ix: 1, type: 'base', upgrade: 0, name: 'Zion&#039;s Majesty', icon: 'majesty.png', lvl: 0 },
        { weaponId, ix: 1, type: 'base', upgrade: 1, name: 'Majesty II', icon: 'majesty2.png', lvl: 220 },
        { weaponId, ix: 2, type: 'base', upgrade: 0, name: 'Guiding Revelation', icon: 'ws_skill_blank.png', lvl: 120 },
    ];
    const skills = indexWeaponSkills(rows);
    const weapon = transformData('weapons', [{
        id: weaponId, pageName: 'Sword of Repudiation', minUncap: 4, maxUncap: 6, type: 'sabre', series: 'dark opus',
    }], skills)[weaponId];
    assert.equal(weapon.minUncap, 4);
    assert.deepEqual(weapon.skill1, {
        name: "Zion's Majesty", icon: 'majesty', lvl: 0,
        upgrades: [
            { name: 'Majesty II', icon: 'majesty2', lvl: 220 },
            { name: 'Apotheosis', icon: 'apotheosis', lvl: 230 },
        ],
    });
    assert.equal(weapon.skill2.name, 'Guiding Revelation');
    assert.deepEqual(weapon.skill3, { name: null, icon: null, lvl: null, upgrades: [] });
    assert.deepEqual(weapon.skill4, { name: 'Fourth', icon: 'fourth', lvl: 230, upgrades: [] });
    assert.throws(() => indexWeaponSkills([rows[0], rows[0]]), /Duplicate weapon skill/);
});

test('fetches all pages of weapon skills before indexing them', async () => {
    const originalFetch = globalThis.fetch;
    const offsets = [];
    try {
        globalThis.fetch = async url => {
            const params = new URL(url).searchParams;
            const offset = Number(params.get('offset'));
            offsets.push(offset);
            assert.equal(params.get('limit'), '5000');
            assert.equal(params.get('tables'), 'weapon_skills');
            assert.equal(params.get('fields'), 'weapon_id=weaponId,ix,type,upgrade,icon,name,lvl');
            assert.equal(params.get('where'), null);
            assert.equal(params.get('order_by'), 'unique_key');
            const count = offset === 0 ? 5000 : 1;
            return { ok: true, json: async () => Array.from({ length: count }, (_, i) => ({
                weaponId: offset + i, ix: 1, type: 'base', upgrade: 0, name: 'Skill', icon: 'icon.png', lvl: 0,
            })) };
        };
        const skills = await fetchWeaponSkills();
        assert.deepEqual(offsets, [0, 5000]);
        assert.equal(Object.keys(skills).length, 5001);
        assert.equal(skills[5000][1].name, 'Skill');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('uses the existing asset filename casing for base and upgraded icons', () => {
    const existing = readdirSync('./assets/weapons/skills').sort().find(file => file.toLowerCase() === 'ws_skill_job_weapon.webp');
    assert.ok(existing);
    const stem = existing.slice(0, -5);
    const skills = indexWeaponSkills([
        { weaponId: 1, ix: 1, type: 'base', upgrade: 0, name: 'Base', icon: `${stem.toUpperCase()}.png`, lvl: 0 },
        { weaponId: 1, ix: 1, type: 'base', upgrade: 1, name: 'Upgrade', icon: `${stem.toLowerCase()}.png`, lvl: 200 },
    ]);
    const { skill1 } = weaponSkillFields(1, skills);
    assert.equal(skill1.icon, stem);
    assert.equal(skill1.upgrades[0].icon, stem);
});

test('picks the same icon capitalization regardless of directory order', () => {
    const files = ['ws_skill_atk.webp', 'Ws_skill_atk.webp', 'other.png', 'Solo.webp'];
    for (const order of [files, [...files].reverse()]) {
        const icons = indexSkillIconFiles(order);
        assert.equal(icons.get('ws_skill_atk.webp'), 'Ws_skill_atk');
        assert.equal(icons.get('solo.webp'), 'Solo');
        assert.equal(icons.has('other.png'), false);
    }
});

test('removes extensions from every icon in weapon skill icon sets', () => {
    const skills = indexWeaponSkills([
        { weaponId: 2, ix: 1, type: 'base', upgrade: 0, name: 'Base', icon: 'first.png;second.PNG', lvl: 0 },
        { weaponId: 2, ix: 1, type: 'base', upgrade: 1, name: 'Upgrade', icon: 'third.png;fourth.png', lvl: 200 },
    ]);
    const { skill1 } = weaponSkillFields(2, skills);

    assert.equal(skill1.icon, 'first;second');
    assert.equal(skill1.upgrades[0].icon, 'third;fourth');
});

test('names weapon skill icons with underscores instead of spaces', () => {
    const skills = indexWeaponSkills([
        { weaponId: 3, ix: 1, type: 'base', upgrade: 0, name: 'Base', icon: 'Spaced icon 1.png;other icon_2.png', lvl: 0 },
    ]);

    assert.equal(weaponSkillFields(3, skills).skill1.icon, 'Spaced_icon_1;other_icon_2');
});

test('normalizes names and Japanese names for the remaining data types', () => {
    for (const type of ['abilities', 'classes', 'minos', 'shields', 'bullets']) {
        const id = `test-${type}`;
        const result = transformData(type, [{
            id, name: "A&amp;B&#039;s", jpname: "名&amp;前&#039;s",
            icon: 'Test&amp;Icon.png', imgid: 'test-class',
        }])[id];
        assert.equal(result.name, "A&B's");
        assert.equal(result.jpname, "名&前's");
        if (type === 'abilities' || type === 'minos' || type === 'shields') {
            assert.equal(bookmarkMins[type][id].name, result.name);
        }
    }
});

test('includes both class weapon fields in the weapons array', () => {
    assert.deepEqual(dataQueries.classes.fields, {
        name: null, jpname: null, id_num: 'id', id: 'imgid', wep1: null, wep2: null, row: null,
    });

    const classData = transformData('classes', [{
        id: 'test-class', name: 'Test Class', jpname: 'テスト',
        wep1: 'Sword', wep2: 'Dagger', row: 'row-1',
    }]);

    assert.deepEqual(classData['test-class'].weapons, ['Sword', 'Dagger']);
    assert.equal(classData['test-class'].row, 'row-1');
});

test('rejects unsuccessful fetches instead of returning empty data', async () => {
    const originalFetch = globalThis.fetch;
    try {
        globalThis.fetch = async () => ({ ok: false, status: 503 });
        await assert.rejects(fetchData('https://example.test/data'), /HTTP 503/);
        globalThis.fetch = async () => { throw new Error('network failure'); };
        await assert.rejects(fetchData('https://example.test/data'), /network failure/);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
