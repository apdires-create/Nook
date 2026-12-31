import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/bundle-manifest.json'), 'utf8'));

const noopEl = {
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    style: { setProperty() {}, removeProperty() {} },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    appendChild() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
};

const win = {
    location: { pathname: '/', search: '', origin: 'https://nookhub.space', hostname: 'nookhub.space' },
    addEventListener() {},
    removeEventListener() {},
    NOOK_THEME_REGISTRY: {}
};

const doc = {
    readyState: 'complete',
    documentElement: { ...noopEl },
    head: { ...noopEl },
    body: { ...noopEl },
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement() { return { ...noopEl }; },
    addEventListener() {},
};

const sandbox = {
    window: win,
    self: win,
    document: doc,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    URLSearchParams,
    console,
    setTimeout,
    clearTimeout,
    Promise
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'dist/bundles', manifest.bundles.coreJs.fileName), 'utf8'), sandbox);

globalThis.window = win;
globalThis.document = doc;
globalThis.location = win.location;
globalThis.I18n = vm.runInContext('I18n', sandbox);
globalThis.NookShared = vm.runInContext('NookShared', sandbox);

// Test 1: NookShared.t & TR/EN parity
assert.equal(typeof globalThis.NookShared.t, 'function', 'NookShared.t eksik');
assert.equal(globalThis.NookShared.t('bento.activeModes'), 'Oyun Modları', 'bento.activeModes Oyun Modları olmalı');

for (const file of ['js/i18n.js', 'js/edit/i18n-owner.js']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const trStart = src.indexOf('tr: {');
    const enStart = src.indexOf('en: {', trStart);
    assert.ok(trStart !== -1 && enStart !== -1, `${file} tr/en blokları bulunamadı`);
    const extractKeys = (b) => [...b.matchAll(/^\s*'([^']+)'\s*:/gm)].map(m => m[1]);
    const trKeys = extractKeys(src.slice(trStart, enStart));
    const enKeys = extractKeys(src.slice(enStart));
    const trSet = new Set(trKeys);
    const enSet = new Set(enKeys);
    assert.equal(trKeys.length, trSet.size, `${file} TR yinelenen anahtar içeriyor`);
    assert.equal(enKeys.length, enSet.size, `${file} EN yinelenen anahtar içeriyor`);
    assert.deepEqual(trKeys.filter(k => !enSet.has(k)), [], `${file} EN eksik anahtarlar`);
    assert.deepEqual(enKeys.filter(k => !trSet.has(k)), [], `${file} TR eksik anahtarlar`);
}
console.log('PASS 1: NookShared.t ve TR/EN i18n eşliği (%100)');

await import(pathToFileURL(path.join(ROOT, 'dist/bundles', manifest.bundles.profileJs.fileName)).href);
await import(pathToFileURL(path.join(ROOT, 'dist/bundles', manifest.bundles.ownerJs.fileName)).href);

const TM = win.TrophiesManager;
const RE = win.RenderEngine;

// Test 2: LoL competitive 3 manuel extraRow + API Winrate sınırı
const baseLol = TM.applyTemplateToBlocks('lol', 'competitive', []);
const lolPrepared = baseLol.map(b => {
    const sid = b.meta?.slotId;
    if (sid === 'lol_role') return { ...b, value: 'Mid', meta: { ...b.meta, hidden: '0' } };
    if (sid === 'lol_mastery') return { ...b, value: '450k', meta: { ...b.meta, hidden: '0' } };
    if (sid === 'lol_hours') return { ...b, value: '1200s', meta: { ...b.meta, hidden: '0' } };
    if (sid === 'lol_note') return { ...b, value: 'Duo arıyorum', meta: { ...b.meta, hidden: '0' } };
    if (sid === 'lol_hero_2') return { ...b, meta: { ...b.meta, hidden: '0' } };
    return b;
});
const lolDraft = TM.applyTemplateToBlocks('lol', 'competitive', lolPrepared);
const apiIncoming = [
    { id: 'b_lol_solo', type: 'rank', span: 3, source: 'api', label: 'Solo / Duo', value: 'Emerald II', sub: '45 LP', meta: { queue: 'solo' } },
    { id: 'b_lol_wr', type: 'stat', span: 3, source: 'api', label: 'Winrate', value: '%58' }
];
const synced = TM.syncApiBlocksIntoExisting(lolDraft, apiIncoming, { appendMissing: false });
const visibleSynced = synced.filter(b => b.meta?.hidden !== '1');
const visibleExtras = visibleSynced.filter(b => b.meta?.extraRow === '1');
assert.ok(visibleExtras.length <= 3, `extraRow > 3: ${visibleExtras.length}`);
assert.ok(visibleSynced.length <= 8, `visibleSynced > 8: ${visibleSynced.length}`);
assert.ok(visibleSynced.some(b => b.meta?.slotId === 'lol_hero_1'), 'lol_hero_1 düştü');
assert.ok(visibleSynced.some(b => b.meta?.slotId === 'lol_hero_2'), 'lol_hero_2 düştü');
assert.ok(visibleSynced.some(b => b.meta?.slotId === 'lol_note'), 'lol_note düştü');
assert.ok(visibleExtras.some(b => b.meta?.slotId === 'lol_wr' && b.source === 'api'), 'lol_wr API bloğu görünür olmalı');
console.log(`PASS 2: LoL extraRow sınırı (extras=${visibleExtras.length}, visible=${visibleSynced.length})`);

// Test 3: Kısa not span davranışı (1 extraRow -> span 3, 2 extraRow -> span 6)
const makeCard = (extraCount) => {
    const extras = [];
    for (let i = 0; i < extraCount; i++) {
        extras.push({ id: `ex_${i}`, type: 'stat', span: 3, source: 'manual', label: `Ex${i}`, value: `${i + 1}`, meta: { slotId: `ex_${i}`, extraRow: '1', optional: '1' } });
    }
    return RE.renderGamingBentoCard({
        tur: 'valorant',
        baslik: 'Valorant',
        handle: 'Test#TR1',
        blocks: [
            { id: 'r1', type: 'rank', span: 3, source: 'manual', label: 'Derece', value: 'Gold 1', meta: { slotId: 'val_rank' } },
            { id: 'm1', type: 'mode', span: 3, source: 'manual', label: 'Mod', value: 'Rekabetçi', meta: { slotId: 'val_mode' } },
            ...extras,
            { id: 'h1', type: 'val_agents', span: 6, source: 'manual', label: '1. Ajan', value: 'Jett', meta: { slotId: 'val_hero_1', agents: ['Jett'] } },
            { id: 'n1', type: 'note', span: 6, source: 'manual', label: 'Not', value: 'Kısa not deneme', meta: { slotId: 'val_note' } }
        ]
    }, { isTemplated: true, isEditing: false });
};
assert.match(makeCard(1), /data-block-id="n1"[^>]*data-span="3"/, '1 extraRow varken kısa not span=3 olmalı');
assert.match(makeCard(2), /data-block-id="n1"[^>]*data-span="6"/, '2 extraRow varken kısa not span=6 olmalı');
console.log('PASS 3: Kısa not span yerleşimi (1 extra -> 3, 2 extra -> 6)');

// Test 4: Widgets 2x2 default & liveOnly tam API seti
const mtRaw = { personalBests: { time: { '15': [{ wpm: 120, acc: 98 }], '30': [{ wpm: 112, acc: 97 }], '60': [{ wpm: 105, acc: 96 }] }, words: { '10': [{ wpm: 130, acc: 99 }], '25': [{ wpm: 118, acc: 97 }], '50': [{ wpm: 108, acc: 96 }] } }, typingStats: { completedTests: 420 }, streak: 12, maxStreak: 30 };
const mtDef = TM.ADAPTERS.monkeytype.toBlocks(null, mtRaw, null, false);
assert.equal(mtDef.length, 4);
assert.ok(mtDef.every(b => b.span === 3));
assert.ok(TM.ADAPTERS.monkeytype.toBlocks(null, mtRaw, null, true).length >= 8);

const chRaw = { chess_rapid: { last: { rating: 1450 }, best: { rating: 1510 }, record: { win: 100, loss: 80, draw: 20 } }, chess_blitz: { last: { rating: 1320 }, best: { rating: 1380 } }, chess_bullet: { last: { rating: 1210 } }, tactics: { highest: { rating: 2000 } }, fide: 1600 };
const chDef = TM.ADAPTERS.chess.toBlocks(null, chRaw, null, false);
assert.equal(chDef.length, 4);
assert.ok(chDef.every(b => b.span === 3));
assert.ok(TM.ADAPTERS.chess.toBlocks(null, chRaw, null, true).length >= 6);

const liRaw = { perfs: { rapid: { rating: 1600, games: 50 }, blitz: { rating: 1520, games: 80 }, bullet: { rating: 1400, games: 40 }, puzzle: { rating: 1950 } }, count: { all: 300 }, title: 'NM' };
const liDef = TM.ADAPTERS.lichess.toBlocks(null, liRaw, null, false);
assert.equal(liDef.length, 4);
assert.ok(liDef.every(b => b.span === 3));
assert.ok(TM.ADAPTERS.lichess.toBlocks(null, liRaw, null, true).length >= 6);

const duoRaw = { streak: 365, totalXp: 54000, topLang: 'Japanese', topLangXp: 32000, coursesCount: 3 };
const duoDef = TM.ADAPTERS.duolingo.toBlocks(null, duoRaw, null, false);
assert.equal(duoDef.length, 4);
assert.ok(duoDef.every(b => b.span === 3));
assert.equal(duoDef[0].value.includes('🔥'), false, 'Duolingo streak metninde mükerrer 🔥 olmamalı');
assert.equal(duoDef[3].meta?.icon, 'book');
console.log('PASS 4: Widgets 2x2 default ve liveOnly tam API seti');

// Test 5: osu! şablonları, bento-modals birleşimi ve cs2_map / osu! CSS kuralları
assert.equal(TM.hasTemplatesForItem('osu'), true, 'osu! şablon desteği açık olmalı');
const osuComp = TM.applyTemplateToBlocks('osu', 'competitive', []);
const osuCasual = TM.applyTemplateToBlocks('osu', 'casual', []);
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_rank')?.span, 3, 'osu.competitive osu_rank span=3 olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_rank')?.meta?.variant, 'dual', 'osu.competitive osu_rank dual olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_hours')?.span, 3, 'osu.competitive osu_hours span=3 olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_hours')?.meta?.variant, 'dual', 'osu.competitive osu_hours dual olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_gear')?.meta?.extraRow, '1', 'osu.competitive osu_gear extraRow içinde olmalı');
assert.ok(osuComp.find(b => b.meta?.slotId === 'osu_best_play' && b.meta?.hidden !== '1'), 'osu.competitive Best Play başlangıçta açık olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_fav_map')?.meta?.hidden, '1', 'osu.competitive Favori Beatmap başlangıçta gizli olmalı');
assert.ok(osuComp.filter(b => b.meta?.extraRow === '1' && b.meta?.hidden !== '1').length <= 3, 'osu.competitive görünür extraRow <= 3 olmalı');
assert.equal(osuComp.find(b => b.meta?.slotId === 'osu_global_rank'), undefined, 'osu.competitive içinde ayrı osu_global_rank olmamalı');
assert.equal(osuCasual.find(b => b.meta?.slotId === 'osu_global_rank'), undefined, 'osu.casual içinde ayrı osu_global_rank olmamalı');
assert.ok(osuCasual.find(b => b.meta?.slotId === 'osu_fav_map' && b.meta?.hidden !== '1'), 'osu.casual Favori Beatmap başlangıçta açık olmalı');
assert.equal(osuCasual.find(b => b.meta?.slotId === 'osu_best_play')?.meta?.hidden, '1', 'osu.casual Best Play başlangıçta gizli olmalı');
assert.ok(osuCasual.find(b => b.meta?.slotId === 'osu_gear' && b.meta?.hidden !== '1'), 'osu.casual Ekipman başlangıçta açık olmalı');
assert.ok(osuCasual.find(b => b.meta?.slotId === 'osu_mode' && b.meta?.hidden !== '1'), 'osu.casual Oyun Modu başlangıçta açık olmalı');
assert.equal(osuCasual.find(b => b.meta?.slotId === 'osu_skin')?.meta?.hidden, '1', 'osu.casual Skin başlangıçta gizli olmalı');
assert.equal(osuCasual.find(b => b.meta?.slotId === 'osu_hours')?.meta?.hidden, '1', 'osu.casual Oynama Süresi başlangıçta gizli olmalı');
assert.equal(osuCasual.find(b => b.meta?.slotId === 'osu_rank')?.meta?.hidden, '1', 'osu.casual Toplam PP başlangıçta gizli olmalı');
for (const sid of ['osu_skin', 'osu_gear', 'osu_hours', 'osu_rank', 'osu_mode']) {
    const blk = osuCasual.find(b => b.meta?.slotId === sid);
    assert.equal(blk?.meta?.extraRow, '1', `osu.casual ${sid} extraRow='1' olmalı`);
    assert.equal(blk?.meta?.optional, '1', `osu.casual ${sid} optional='1' olmalı`);
}
assert.ok(osuCasual.filter(b => b.meta?.extraRow === '1' && b.meta?.hidden !== '1').length <= 3, 'osu.casual görünür extraRow <= 3 olmalı');

// Regresyon: şablon geçişinde resetVisibility: true ile hedef şablonun kendi varsayılan görünürlüğü uygulanmalı
const osuCompToCasual = TM.applyTemplateToBlocks('osu', 'casual', osuComp, { resetVisibility: true });
assert.notEqual(osuCompToCasual.find(b => b.meta?.slotId === 'osu_fav_map')?.meta?.hidden, '1', 'comp->casual osu_fav_map açık olmalı');
assert.equal(osuCompToCasual.find(b => b.meta?.slotId === 'osu_best_play')?.meta?.hidden, '1', 'comp->casual osu_best_play gizli kalmalı (çift beatmap açılmamalı)');
assert.notEqual(osuCompToCasual.find(b => b.meta?.slotId === 'osu_gear')?.meta?.hidden, '1', 'comp->casual osu_gear açık olmalı');
assert.notEqual(osuCompToCasual.find(b => b.meta?.slotId === 'osu_mode')?.meta?.hidden, '1', 'comp->casual osu_mode açık olmalı');
for (const sid of ['osu_skin', 'osu_acc', 'osu_hours', 'osu_rank']) {
    assert.equal(osuCompToCasual.find(b => b.meta?.slotId === sid)?.meta?.hidden, '1', `comp->casual ${sid} gizli olmalı`);
}

// Regresyon: casual -> competitive geçişinde osu_rank ve osu_hours extraRow sızıntısı olmamalı ve görünürlük sıfırlanmalı
const osuCasualToComp = TM.applyTemplateToBlocks('osu', 'competitive', osuCasual, { resetVisibility: true });
assert.equal(osuCasualToComp.find(b => b.meta?.slotId === 'osu_rank')?.meta?.extraRow, undefined, 'casual->competitive osu_rank extraRow temizlenmeli');
assert.equal(osuCasualToComp.find(b => b.meta?.slotId === 'osu_hours')?.meta?.extraRow, undefined, 'casual->competitive osu_hours extraRow temizlenmeli');
assert.notEqual(osuCasualToComp.find(b => b.meta?.slotId === 'osu_best_play')?.meta?.hidden, '1', 'casual->competitive osu_best_play açık olmalı');
assert.equal(osuCasualToComp.find(b => b.meta?.slotId === 'osu_fav_map')?.meta?.hidden, '1', 'casual->competitive osu_fav_map gizli olmalı');
assert.ok(osuCasualToComp.filter(b => b.meta?.extraRow === '1' && b.meta?.hidden !== '1').length <= 3, 'casual->competitive görünür extraRow <= 3 olmalı');

// Boş optional blok ziyaretçi görünümünde gizlenmeli
const osuCasualEmptySkinOpen = osuCasual.map(b => {
    if (b.meta?.slotId === 'osu_skin') {
        const nextMeta = { ...b.meta };
        delete nextMeta.hidden;
        return { ...b, value: '', meta: nextMeta };
    }
    return b;
});
if (typeof win.RenderEngine?.renderGamingBentoCard === 'function') {
    const visitorHtml = win.RenderEngine.renderGamingBentoCard(
        { tur: 'osu', baslik: 'osu!', handle: 'test', blocks: osuCasualEmptySkinOpen },
        { isEditing: false, isTemplated: true }
    );
    assert.ok(!visitorHtml.includes('data-variant="osu_skin"'), 'Boş optional osu_skin ziyaretçi görünümünde gizlenmeli');
} else {
    const skinBlk = osuCasualEmptySkinOpen.find(b => b.meta?.slotId === 'osu_skin');
    assert.equal(skinBlk?.meta?.optional, '1', 'osu_skin ziyaretçide boşken gizlenmesi için optional=1 olmalı');
    assert.equal(TM.isBentoBlockEmpty(skinBlk), true, 'osu_skin boş olarak tespit edilmeli');
}

// osu! API sync: gizli API extraRow blokları zorla açılmamalı, PP içinde doğruluk tekrarı olmamalı
const osuApiSample = TM.ADAPTERS.osu.toBlocks(null, {
    pp: 32444, globalRank: 1, peakRank: 1, peakDate: '2026-12-01',
    accuracy: '98.27%', playCount: 247056, playTime: 3356 * 3600, countryRank: 1, country: 'AU'
}, null, true);
assert.equal(osuApiSample.find(b => b.id === 'b_osu_rank')?.sub, 'Global #1', 'Toplam PP altında doğruluk tekrarı olmamalı');
assert.equal(osuApiSample.find(b => b.id === 'b_osu_hours')?.meta?.peakValue, (247056).toLocaleString('tr-TR'), 'osu_hours dual oyun sayısı içermeli');
const osuCompSynced = TM.syncApiBlocksIntoExisting(osuComp, osuApiSample, { appendMissing: false });
assert.equal(osuCompSynced.find(b => b.meta?.slotId === 'osu_country')?.meta?.hidden, '1', 'Kapalı osu_country API sync sonrası gizli kalmalı');
assert.equal(osuCompSynced.find(b => b.meta?.slotId === 'osu_country')?.meta?.optional, '1', 'osu_country optional bayrağı korunmalı');

// preserveSavedVisibility: kullanıcının açıp kaydettiği defaultHidden blok tekrar düzenlemeye girince görünür kalmalı
const osuWithSavedCountry = osuCompSynced.map(b => {
    if (b.meta?.slotId === 'osu_country') {
        const nextMeta = { ...b.meta };
        delete nextMeta.hidden;
        return { ...b, value: '#1', meta: nextMeta };
    }
    return b;
});
const osuReopened = TM.applyTemplateToBlocks('osu', 'competitive', osuWithSavedCountry, { preserveSavedVisibility: true });
assert.notEqual(osuReopened.find(b => b.meta?.slotId === 'osu_country')?.meta?.hidden, '1', 'Kaydedilmiş osu_country tekrar düzenlemeye girince gizlenmemeli');

// osu_beatmap sanitize & API sync isolation (fav_beatmap ezilmemeli, kapalı 2. afiş açılmamalı)
const dirtyOsuMap = TM.sanitizeBentoBlock({
    id: 'bad_map',
    type: 'osu_beatmap',
    span: 6,
    source: 'manual',
    value: 'Test Map',
    meta: { beatmapsetId: 'abc123', beatmapId: '999', playmode: 'invalid', grade: 'ZZ', link: 'javascript:alert(1)' }
});
assert.equal(dirtyOsuMap.meta?.beatmapsetId, undefined, 'Sayısal olmayan beatmapsetId silinmeli');
assert.equal(dirtyOsuMap.meta?.beatmapId, '999', 'Geçerli beatmapId korunmalı');
assert.equal(dirtyOsuMap.meta?.playmode, undefined, 'Geçersiz playmode silinmeli');
assert.equal(dirtyOsuMap.meta?.grade, undefined, 'Geçersiz grade silinmeli');
assert.equal(dirtyOsuMap.meta?.link, undefined, 'javascript: link silinmeli');
const cleanOsuSkin = TM.sanitizeBentoBlock({
    id: 'skin_1',
    type: 'main',
    span: 3,
    source: 'manual',
    value: 'WhiteCat 1.0',
    meta: { variant: 'osu_skin', link: 'https://skins.osuck.net/skins/123' }
});
assert.equal(cleanOsuSkin.meta?.link, 'https://skins.osuck.net/skins/123', 'Geçerli https link korunmalı');
const osuCasualWithFav = osuCasual.map(b => b.meta?.slotId === 'osu_fav_map'
    ? { ...b, value: 'My Fav Map', meta: { ...b.meta, beatmapsetId: '42' } }
    : b);
const osuSynced = TM.syncApiBlocksIntoExisting(osuCasualWithFav, [
    { id: 'b_osu_best_play', type: 'osu_beatmap', span: 6, source: 'api', label: 'Best Play', value: 'API Best', meta: { variant: 'best_play', metricKey: 'osu_best_play', beatmapsetId: '77', pp: '650 PP' } }
], { appendMissing: false });
assert.equal(osuSynced.find(b => b.meta?.slotId === 'osu_fav_map')?.value, 'My Fav Map', 'API sync osu_fav_map bloğunu ezmemeli');
assert.equal(osuSynced.find(b => b.meta?.slotId === 'osu_best_play')?.meta?.hidden, '1', 'casual şablonda kapalı osu_best_play otomatik açılmamalı');
const osuCompManualBest = osuComp.map(b => b.meta?.slotId === 'osu_best_play'
    ? { ...b, source: 'manual', value: 'My Custom Pick', meta: { ...b.meta, beatmapsetId: '12345' } }
    : b);
const osuCompManualSynced = TM.syncApiBlocksIntoExisting(osuCompManualBest, [
    { id: 'b_osu_best_play', type: 'osu_beatmap', span: 6, source: 'api', label: 'Beatmap Vitrini', value: 'API Best', meta: { variant: 'best_play', metricKey: 'osu_best_play', beatmapsetId: '77', pp: '650 PP' } }
], { appendMissing: false });
assert.equal(osuCompManualSynced.find(b => b.meta?.slotId === 'osu_best_play')?.value, 'My Custom Pick', 'Elle seçilmiş osu_beatmap vitrini API sync ile ezilmemeli');

// osu! şablon geçişinde (competitive ↔ casual) dolu beatmap verisi kaybolmamalı ve iki slota kopyalanmamalı
const fullBestPlay = {
    beatmapsetId: '298807',
    beatmapId: '670705',
    playmode: 'osu',
    stars: '7.57',
    bpm: '222',
    pp: '850 PP',
    acc: '%99.12',
    combo: '2385x',
    grade: 'SH',
    items: ['HD', 'HR']
};
const osuCompWithBest = osuComp.map(b => b.meta?.slotId === 'osu_best_play'
    ? { ...b, value: 'Freedom Dive', sub: 'xi · FOUR DIMENSIONS', meta: { ...b.meta, ...fullBestPlay } }
    : b);
const osuBeatmapCompToCasual = TM.applyTemplateToBlocks('osu', 'casual', osuCompWithBest, { resetVisibility: true });
const movedBest = osuBeatmapCompToCasual.find(b => b.meta?.slotId === 'osu_best_play');
const emptyFav = osuBeatmapCompToCasual.find(b => b.meta?.slotId === 'osu_fav_map');
assert.notEqual(movedBest?.meta?.hidden, '1', 'competitive -> casual geçişinde dolu osu_best_play görünür kalmalı');
assert.equal(emptyFav?.meta?.hidden, '1', 'competitive -> casual geçişinde boş osu_fav_map gizlenmeli');
assert.equal(movedBest?.value, 'Freedom Dive', 'osu_best_play value korunmalı');
assert.equal(movedBest?.sub, 'xi · FOUR DIMENSIONS', 'osu_best_play sub korunmalı');
for (const [k, v] of Object.entries(fullBestPlay)) {
    assert.deepEqual(movedBest?.meta?.[k], v, `osu_best_play meta.${k} korunmalı`);
}
assert.notEqual(emptyFav?.meta?.beatmapsetId, fullBestPlay.beatmapsetId, 'osu_best_play verisi boş osu_fav_map slotuna kopyalanmamalı');

const fullFavMap = {
    beatmapsetId: '101101',
    beatmapId: '202202',
    playmode: 'osu',
    stars: '6.42',
    bpm: '180',
    pp: '420 PP',
    acc: '%98.50',
    combo: '1200x',
    grade: 'S',
    items: ['DT']
};
const osuCasualWithFullFav = osuCasual.map(b => b.meta?.slotId === 'osu_fav_map'
    ? { ...b, value: 'Yume Chizu', sub: 'MIMI · Insane', meta: { ...b.meta, ...fullFavMap } }
    : b);
const osuBeatmapCasualToComp = TM.applyTemplateToBlocks('osu', 'competitive', osuCasualWithFullFav, { resetVisibility: true });
const movedFav = osuBeatmapCasualToComp.find(b => b.meta?.slotId === 'osu_fav_map');
const emptyBest = osuBeatmapCasualToComp.find(b => b.meta?.slotId === 'osu_best_play');
assert.notEqual(movedFav?.meta?.hidden, '1', 'casual -> competitive geçişinde dolu osu_fav_map görünür kalmalı');
assert.equal(emptyBest?.meta?.hidden, '1', 'casual -> competitive geçişinde boş osu_best_play gizlenmeli');
assert.equal(movedFav?.value, 'Yume Chizu', 'osu_fav_map value korunmalı');
assert.equal(movedFav?.sub, 'MIMI · Insane', 'osu_fav_map sub korunmalı');
for (const [k, v] of Object.entries(fullFavMap)) {
    assert.deepEqual(movedFav?.meta?.[k], v, `osu_fav_map meta.${k} korunmalı`);
}
assert.notEqual(emptyBest?.meta?.beatmapsetId, fullFavMap.beatmapsetId, 'osu_fav_map verisi boş osu_best_play slotuna kopyalanmamalı');

const osuBothFilled = osuCompWithBest.map(b => b.meta?.slotId === 'osu_fav_map'
    ? { ...b, value: 'Yume Chizu', sub: 'MIMI · Insane', meta: { ...b.meta, ...fullFavMap, hidden: undefined } }
    : b);
const osuBothToCasual = TM.applyTemplateToBlocks('osu', 'casual', osuBothFilled, { resetVisibility: true });
const bothBest = osuBothToCasual.find(b => b.meta?.slotId === 'osu_best_play');
const bothFav = osuBothToCasual.find(b => b.meta?.slotId === 'osu_fav_map');
assert.notEqual(bothBest?.meta?.hidden, '1', 'İki beatmap doluyken osu_best_play görünür kalmalı');
assert.notEqual(bothFav?.meta?.hidden, '1', 'İki beatmap doluyken osu_fav_map görünür kalmalı');
assert.equal(bothBest?.meta?.beatmapsetId, fullBestPlay.beatmapsetId, 'İki beatmap doluyken osu_best_play korunmalı');
assert.equal(bothFav?.meta?.beatmapsetId, fullFavMap.beatmapsetId, 'İki beatmap doluyken osu_fav_map korunmalı');

assert.equal(typeof win.EditManager.BentoEditor.openExtrasModal, 'function', 'BentoEditor.openExtrasModal eksik');
assert.equal(typeof win.EditManager.BentoEditor.openAddModuleModal, 'function', 'BentoEditor.openAddModuleModal eksik');
assert.equal(typeof win.EditManager.BentoEditor.openBlockModal, 'function', 'BentoEditor.openBlockModal eksik');
const bentoCss = fs.readFileSync(path.join(ROOT, 'css/bento.css'), 'utf8');
assert.ok(bentoCss.includes('.bento-card:not(.is-editing) .bento-block.bento-type-main:is([data-variant="cs2_map"]') && bentoCss.includes('max-height: var(--bento-row-md)'), 'cs2_map max-height kuralı .bento-card:not(.is-editing) kapsamında css/bento.css içinde eksik');
assert.ok(bentoCss.includes('.bento-osu-beatmap') && bentoCss.includes('[data-variant="osu_skin"]') && bentoCss.includes('[data-variant="osu_gear"]'), 'osu! Bento CSS kuralları eksik');

// Test 5b: CS2 şablonlarında cs2_mode + cs2_map extraRow içinde ve başlangıçta aktif olmalı
for (const tplId of ['faceit', 'premier', 'casual']) {
    const blocks = TM.applyTemplateToBlocks('cs2', tplId, []);
    const modeBlk = blocks.find(b => b.meta?.slotId === 'cs2_mode');
    const mapBlk = blocks.find(b => b.meta?.slotId === 'cs2_map');
    assert.ok(modeBlk, `cs2.${tplId} cs2_mode eksik`);
    assert.ok(mapBlk, `cs2.${tplId} cs2_map eksik`);
    assert.equal(modeBlk.meta?.extraRow, '1', `cs2.${tplId} cs2_mode extraRow='1' olmalı`);
    assert.equal(mapBlk.meta?.extraRow, '1', `cs2.${tplId} cs2_map extraRow='1' olmalı`);
    assert.equal(modeBlk.meta?.optional, '1', `cs2.${tplId} cs2_mode optional='1' olmalı`);
    assert.equal(mapBlk.meta?.optional, '1', `cs2.${tplId} cs2_map optional='1' olmalı`);
    assert.notEqual(modeBlk.meta?.hidden, '1', `cs2.${tplId} cs2_mode başlangıçta görünür olmalı`);
    assert.notEqual(mapBlk.meta?.hidden, '1', `cs2.${tplId} cs2_map başlangıçta görünür olmalı`);
    assert.ok(String(modeBlk.value || '').trim().length > 0, `cs2.${tplId} cs2_mode varsayılan değeri boş`);
    assert.ok(String(mapBlk.value || '').trim().length > 0, `cs2.${tplId} cs2_map varsayılan değeri boş`);
    if (tplId === 'premier') {
        const premBlk = blocks.find(b => b.meta?.slotId === 'cs2_premier');
        assert.equal(premBlk?.span, 6, 'cs2.premier cs2_premier span=6 olmalı');
    }
}
const savedRemovedMap = TM.applyTemplateToBlocks('cs2', 'premier', [
    { id: 'p1', type: 'rank', span: 6, source: 'manual', label: 'Premier Rating', value: '15000', meta: { slotId: 'cs2_premier', queue: 'premier', variant: 'dual' } },
    { id: 'w1', type: 'cs2_weapon', span: 6, source: 'manual', label: 'Favori Silah', value: 'AK-47', meta: { slotId: 'cs2_weapon', weapon: 'AK-47' } }
], { preserveSavedVisibility: true });
assert.equal(savedRemovedMap.find(b => b.meta?.slotId === 'cs2_map')?.meta?.hidden, '1', 'preserveSavedVisibility=true iken kaydedilmişte çıkarılan cs2_map gizli kalmalı');
assert.equal(savedRemovedMap.find(b => b.meta?.slotId === 'cs2_mode')?.meta?.hidden, '1', 'preserveSavedVisibility=true iken kaydedilmişte çıkarılan cs2_mode gizli kalmalı');
const bentoEditorSrc = fs.readFileSync(path.join(ROOT, 'js/edit/bento-editor.js'), 'utf8');
assert.ok(!bentoEditorSrc.includes('cs2-start-casual'), 'cs2-start-casual butonu/dinleyicisi kaldırılmış olmalı');
console.log('PASS 5: osu! şablonları, sanitize/sync izolasyonu, bento-modals, CSS ve CS2 extraRow varsayılanları');

// Test 6: Son SQL migration <-> supabase/schema.sql birebir senkronizasyon
const mig = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261230_osu_bento_limit_12.sql'), 'utf8').replace(/\r\n/g, '\n');
const sch = fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8').replace(/\r\n/g, '\n');
const startMarker = 'CREATE OR REPLACE FUNCTION public.profil_verisini_dogrula()';
const endMarker = 'REVOKE ALL ON FUNCTION public.profil_verisini_dogrula() FROM PUBLIC, anon, authenticated;';
const extractFn = (s) => {
    const a = s.indexOf(startMarker);
    const b = s.indexOf(endMarker, a);
    assert.ok(a !== -1 && b !== -1, 'profil_verisini_dogrula() sınırları bulunamadı');
    return s.slice(a, b + endMarker.length);
};
assert.equal(extractFn(mig), extractFn(sch), 'Migration ve schema.sql profil_verisini_dogrula() birebir eşleşmiyor');
console.log('PASS 6: Final SQL migration ve schema.sql birebir eşleşiyor');

// Test 7: Widgets 24 saatlik DB Lazy Sync (client + Edge Function sözleşmesi)
for (const w of ['monkeytype', 'chess', 'lichess', 'duolingo']) {
    assert.equal(TM._isStaleWidgetSupported(w), true, `${w} widget stale sync desteklenmeli`);
    assert.equal(TM._isStaleRefreshSupported(w), true, `${w} refresh supported olmalı`);
}
assert.equal(TM._isStaleWidgetSupported('valorant'), false, 'valorant widget olmamalı');
assert.equal(TM._isItemApiEnabled({ tur: 'monkeytype', kullanici: 'demo', snap: { v: 2, verification: 'api', blocks: [] } }), true, 'v2 api widget aktif olmalı');
assert.equal(TM._isItemApiEnabled({ tur: 'monkeytype', kullanici: 'demo', snap: { v: 2, verification: 'manual', blocks: [] } }), false, 'v2 manual widget pasif olmalı');
assert.equal(TM._isItemApiEnabled({ tur: 'chess', kullanici: 'demo', snap: { aktif: '1200 ELO' } }), true, 'legacy v1 widget aktif olmalı');
assert.equal(TM._isItemApiEnabled({ tur: 'lichess', kullanici: 'demo' }), true, 'snap olmadan legacy widget aktif olmalı');
assert.equal(TM._isItemApiEnabled({ tur: 'duolingo', kullanici: 'demo', snap: { manualAktif: true } }), false, 'manualAktif legacy widget pasif olmalı');

const invokedPayloads = [];
globalThis.supabaseClient = {
    functions: {
        async invoke(fnName, opts) {
            invokedPayloads.push({ fnName, body: opts?.body });
            const tur = opts?.body?.tur;
            if (tur === 'monkeytype') {
                return {
                    data: {
                        refreshed: true,
                        tur,
                        sonuc: { personalBests: { time: { '15': [{ wpm: 120, acc: 98 }] } }, streak: 10 },
                        snap: { v: 2, verification: 'api', apiSyncedAt: Date.now(), aktif: '120 WPM', blocks: [] },
                        apiSyncedAt: Date.now()
                    },
                    error: null
                };
            }
            return { data: { refreshed: false, reason: 'FRESH' }, error: null };
        }
    }
};
const origCacheSave = win.yerelOnbellekKaydet;
let cacheSavedCount = 0;
win.yerelOnbellekKaydet = () => { cacheSavedCount += 1; };
TM._staleCheckedKeys = new Set();
TM._staleInflight = new Map();
TM._staleQueuePromise = null;

const freshWidgetKart = {
    kullanici_adi: 'test_user',
    widgets: [{ tur: 'chess', kullanici: 'hikaru', snap: { v: 2, verification: 'api', apiSyncedAt: Date.now(), blocks: [] } }],
    _canli_trophies: {}
};
const freshRes = await TM._syncItemIfNeeded(freshWidgetKart, freshWidgetKart.widgets[0]);
assert.equal(freshRes, false, 'Taze (<24s) widget için yenileme tetiklenmemeli');
assert.equal(invokedPayloads.length, 0, 'Taze widget için Edge çağrısı yapılmamalı');

const staleWidgetKart = {
    kullanici_adi: 'test_user',
    widgets: [{ tur: 'monkeytype', kullanici: 'demo', snap: { v: 2, verification: 'api', apiSyncedAt: Date.now() - (25 * 60 * 60 * 1000), blocks: [] } }],
    _canli_trophies: {}
};
const staleRes = await TM._syncItemIfNeeded(staleWidgetKart, staleWidgetKart.widgets[0]);
assert.equal(staleRes, true, 'Eski (>24s) widget yenilenmeli');
assert.equal(cacheSavedCount, 1, 'Yenileme sonrası yerel önbellek kaydedilmeli');
assert.equal(invokedPayloads.length, 1, 'Eski widget için 1 Edge çağrısı yapılmalı');
assert.equal(invokedPayloads[0].fnName, 'bright-task');
assert.equal(invokedPayloads[0].body?.action, 'refresh_stale_gaming');
assert.equal(invokedPayloads[0].body?.tur, 'monkeytype');
assert.equal(staleWidgetKart.widgets[0].snap?.aktif, '120 WPM', 'Widget snap güncellenmeli');
assert.equal(staleWidgetKart._canli_trophies.monkeytype?.streak, 10, '_canli_trophies.monkeytype güncellenmeli');
assert.equal(staleWidgetKart.canli_monkeytype?.streak, 10, 'canli_monkeytype geriye dönük uyumluluk için güncellenmeli');
win.yerelOnbellekKaydet = origCacheSave;
delete globalThis.supabaseClient;

const btDir = path.join(ROOT, 'supabase/functions/bright-task');
const btFiles = ['index.ts', 'core.ts', 'bento.ts', 'handlers/search.ts', 'handlers/gaming.ts', 'handlers/osu.ts', 'handlers/cs2.ts', 'handlers/stats.ts'];
const btSrc = btFiles.map((f) => fs.readFileSync(path.join(btDir, f), 'utf8')).join('\n');
assert.ok(btSrc.includes("const STALE_ALLOWED_WIDGETS = new Set(['monkeytype', 'chess', 'lichess', 'duolingo'])"), 'bright-task STALE_ALLOWED_WIDGETS eksik');
for (const marker of ["if (tur === 'monkeytype')", "if (tur === 'chess')", "if (tur === 'lichess')", "if (tur === 'duolingo')"]) {
    assert.ok(btSrc.split(marker).length >= 3, `bright-task ${marker} hem lookup hem block builder içinde olmalı`);
}
assert.ok(btSrc.includes("const targetCol = isWidget ? 'widgets' : 'gaming'"), 'bright-task targetCol ayrımı eksik');
assert.ok(btSrc.includes('.update({ [targetCol]: updatedList })'), 'bright-task dinamik sütun update eksik');
console.log('PASS 7: Widgets 24 saatlik DB Lazy Sync (client + bright-task sözleşmesi)');
