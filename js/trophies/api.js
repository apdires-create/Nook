import { AppState } from '../state.js';

const _apiLang = () => (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function') ? I18n.getLang() : 'tr';
const _apiT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

export const trophiesApiPart = {
    translateApiError(errorCode, fallback = '') {
        if (!errorCode) return fallback || _apiT('api.error.SERVER_ERROR', 'Sunucu hatası. Lütfen tekrar dene.');
        return _apiT(`api.error.${errorCode}`, fallback || errorCode);
    },
    _ddragonVersion: null,
    _championListCache: null,
    _championSkinsCache: {},

    /**
     * League of Legends popüler şampiyon listesi (DDragon anahtarları)
     */

    preloadValorantAssets(gamingList) {
        if (!Array.isArray(gamingList)) return;
        const valItem = gamingList.find(t => t && t.tur === 'valorant');
        if (!valItem) return;

        if (!this._preloadedUrls) this._preloadedUrls = new Set();
        if (!this._loadedUrls) this._loadedUrls = new Set();
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => { this._loadedUrls.add(url); };
            img.src = url;
        };

        const snap = valItem.snap || {};
        const valAgentsBlocks = Array.isArray(snap.blocks)
            ? snap.blocks.filter(b => b && b.type === 'val_agents' && b.meta?.hidden !== '1')
            : [];
        const blockAgents = valAgentsBlocks.flatMap(b => Array.isArray(b?.meta?.agents) ? b.meta.agents : []).filter(Boolean);
        const selectedAgents = blockAgents.length > 0
            ? [...new Set(blockAgents)]
            : [snap.ajan1, snap.ajan2, snap.ajan3].filter(Boolean);

        const doPreload = () => {
            selectedAgents.forEach(a => {
                const art = this.getValorantAgentData(a);
                preloadUrl(art.bustPortrait);
                preloadUrl(art.background);
            });
        };

        if (this._valorantAgentsCache && this._valorantAgentsCache.length > 0) {
            doPreload();
        } else if (selectedAgents.length > 0) {
            doPreload();
            this.getValorantAgents().then(doPreload).catch(() => {});
        }

        const blockRanks = Array.isArray(snap.blocks)
            ? snap.blocks
                .filter(b => b && (b.type === 'rank' || b.type === 'peak') && b.meta?.hidden !== '1')
                .flatMap(b => [b.value, b.meta?.peakValue])
                .filter(Boolean)
            : [];
        [snap.aktif, snap.peak, ...blockRanks].forEach(tier => {
            if (tier) preloadUrl(this.getRankEmblemUrl('valorant', tier));
        });
    },

    /**
     * Sayfa açılışında LoL rank amblemlerini ve vitrin şampiyon görselini arka planda önceden önbelleğe alır
     */
    preloadLoLAssets(gamingList) {
        if (!Array.isArray(gamingList)) return;
        const lolItem = gamingList.find(t => t && t.tur === 'lol');
        if (!lolItem) return;

        if (!this._preloadedUrls) this._preloadedUrls = new Set();
        if (!this._loadedUrls) this._loadedUrls = new Set();
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => { this._loadedUrls.add(url); };
            img.src = url;
        };

        const snap = lolItem.snap || {};
        const blockRanks = Array.isArray(snap.blocks)
            ? snap.blocks
                .filter(b => b && (b.type === 'rank' || b.type === 'peak') && b.meta?.hidden !== '1')
                .flatMap(b => [b.value, b.meta?.peakValue])
                .filter(Boolean)
            : [];
        [
            snap.aktif,
            snap.peak,
            snap.solo?.tier,
            snap.flex?.tier,
            snap.raw?.solo?.tier,
            snap.raw?.flex?.tier,
            snap.raw?.tier,
            ...blockRanks
        ].forEach(tier => {
            if (tier) preloadUrl(this.getRankEmblemUrl('lol', tier));
        });

        const champBlocks = Array.isArray(snap.blocks)
            ? snap.blocks.filter(b => b && b.type === 'lol_champion' && b.meta?.hidden !== '1')
            : [];
        if (champBlocks.length > 0) {
            champBlocks.forEach(champBlock => {
                const champId = String(champBlock?.meta?.champId || champBlock?.value || '').trim();
                if (!champId) return;
                const kostumNo = Number.isFinite(Number(champBlock?.meta?.skinNum))
                    ? Number(champBlock.meta.skinNum)
                    : 0;
                const useSplash = Number(champBlock?.span) >= 4;
                const folder = useSplash ? 'splash' : 'loading';
                preloadUrl(`https://ddragon.leagueoflegends.com/cdn/img/champion/${folder}/${encodeURIComponent(champId)}_${kostumNo}.jpg`);
            });
        } else {
            const champId = String(snap.sampiyon || '').trim();
            if (champId) {
                const kostumNo = Number.isFinite(Number(snap.kostumNo)) ? Number(snap.kostumNo) : 0;
                preloadUrl(`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${kostumNo}.jpg`);
            }
        }
    },

    /**
     * Sayfa açılışında CS2 render ve seçili silah görselini arka planda önceden önbelleğe alır
     */
    preloadCS2Assets(gamingList) {
        if (!Array.isArray(gamingList)) return;
        const cs2Item = gamingList.find(t => t && (t.tur === 'cs2' || t.tur === 'faceit'));
        if (!cs2Item) return;

        if (!this._preloadedUrls) this._preloadedUrls = new Set();
        if (!this._loadedUrls) this._loadedUrls = new Set();
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => { this._loadedUrls.add(url); };
            img.src = url;
        };

        const snap = cs2Item.snap || {};
        const weaponBlock = Array.isArray(snap.blocks) ? snap.blocks.find(b => b && b.type === 'cs2_weapon') : null;
        const silah = weaponBlock?.meta?.weapon || snap.silah || 'AK-47';
        const weaponUrl = weaponBlock?.meta?.image || snap.silahGorsel || this.getCS2WeaponImage?.(silah) || '';
        if (weaponUrl) preloadUrl(weaponUrl);

        if (!this._cs2WeaponsCache && typeof this.getCS2Weapons === 'function') {
            this.getCS2Weapons().catch(() => {});
        }
    },

    preloadOsuAssets(gamingList) {
        if (!Array.isArray(gamingList)) return;
        const osuItem = gamingList.find(t => t && t.tur === 'osu');
        if (!osuItem) return;

        if (!this._preloadedUrls) this._preloadedUrls = new Set();
        if (!this._loadedUrls) this._loadedUrls = new Set();
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => { this._loadedUrls.add(url); };
            img.src = url;
        };

        const blocks = Array.isArray(osuItem.snap?.blocks) ? osuItem.snap.blocks : [];
        blocks
            .filter(b => b && b.type === 'osu_beatmap' && b.meta?.hidden !== '1' && b.meta?.beatmapsetId)
            .forEach(b => {
                const url = this.getOsuBeatmapCoverUrl?.(b.meta.beatmapsetId) || '';
                if (url) preloadUrl(url);
            });
    },

    async searchOsuBeatmaps({ source = 'search', q = '', userId = '', playmode = '' } = {}) {
        if (typeof supabaseClient === 'undefined' || !supabaseClient?.functions) {
            return { items: [], apiUnavailable: true };
        }
        try {
            const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                body: {
                    action: 'osu_beatmap_search',
                    source,
                    q: String(q || '').trim().slice(0, 200),
                    userId: String(userId || '').replace(/[^\d]/g, '').slice(0, 12),
                    playmode: String(playmode || '').trim().toLowerCase(),
                    lang: _apiLang()
                }
            });
            if (error || !data) return { items: [], targetBeatmapId: '', apiUnavailable: Boolean(error) };
            return {
                items: Array.isArray(data.items) ? data.items : [],
                targetBeatmapId: data.targetBeatmapId ? String(data.targetBeatmapId) : '',
                apiUnavailable: Boolean(data.apiUnavailable)
            };
        } catch {
            return { items: [], targetBeatmapId: '', apiUnavailable: true };
        }
    },

    async fetchOsuBeatmapScore(beatmapId, userId, playmode = 'osu') {
        const cleanMapId = String(beatmapId || '').replace(/[^\d]/g, '').slice(0, 12);
        const cleanUserId = String(userId || '').replace(/[^\d]/g, '').slice(0, 12);
        if (!cleanMapId || !cleanUserId || typeof supabaseClient === 'undefined' || !supabaseClient?.functions) {
            return null;
        }
        try {
            const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                body: {
                    action: 'osu_beatmap_score',
                    beatmapId: cleanMapId,
                    userId: cleanUserId,
                    playmode: String(playmode || 'osu').trim().toLowerCase(),
                    lang: _apiLang()
                }
            });
            if (error || !data?.score) return null;
            return data.score;
        } catch {
            return null;
        }
    },

    _staleCheckedKeys: null,
    _staleInflight: null,
    _staleQueuePromise: null,
    STALE_GAMING_TTL_MS: 24 * 60 * 60 * 1000,

    _isStaleGamingSupported(tur) {
        return new Set(['valorant', 'lol', 'cs2', 'faceit', 'tft', 'brawlhalla', 'osu']).has(String(tur || '').toLowerCase().trim());
    },

    _isStaleWidgetSupported(tur) {
        return new Set(['monkeytype', 'chess', 'lichess', 'duolingo']).has(String(tur || '').toLowerCase().trim());
    },

    _isStaleRefreshSupported(tur) {
        return this._isStaleGamingSupported(tur) || this._isStaleWidgetSupported(tur);
    },

    _isItemApiEnabled(item) {
        const snap = item?.snap;
        if (!snap || typeof snap !== 'object') {
            return this._isStaleWidgetSupported(item?.tur);
        }
        const hasApiBlock = Array.isArray(snap.blocks) && snap.blocks.some(b => b && b.source === 'api');
        if (snap.v === 2) {
            return snap.verification === 'api' || hasApiBlock;
        }
        if (this._isStaleWidgetSupported(item?.tur)) {
            return snap.verification !== 'manual' && !snap.manualAktif;
        }
        return snap.verification === 'api' || hasApiBlock || (Boolean(snap.raw) && !snap.manualAktif);
    },

    async refreshStaleGaming(kart, item) {
        const username = String(kart?.kullanici_adi || '').trim();
        const normTur = String(item?.tur || '').toLowerCase().trim();
        if (!username || !normTur || !this._isStaleRefreshSupported(normTur)) return false;
        if (typeof supabaseClient === 'undefined' || !supabaseClient?.functions) return false;

        if (!this._staleCheckedKeys) this._staleCheckedKeys = new Set();
        if (!this._staleInflight) this._staleInflight = new Map();

        const checkKey = `${username.toLowerCase()}:${normTur}`;
        if (this._staleCheckedKeys.has(checkKey)) return false;
        if (this._staleInflight.has(checkKey)) return await this._staleInflight.get(checkKey);

        const isWidget = this._isStaleWidgetSupported(normTur);
        const targetListKey = isWidget ? 'widgets' : 'gaming';

        const prevQueue = this._staleQueuePromise || Promise.resolve();
        const task = prevQueue.catch(() => {}).then(async () => {
            if (this._staleCheckedKeys.has(checkKey)) return false;
            try {
                const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                    body: {
                        action: 'refresh_stale_gaming',
                        kullanici_adi: username,
                        tur: normTur,
                        lang: _apiLang()
                    }
                });
                this._staleCheckedKeys.add(checkKey);
                if (error || !data) return false;

                // localStorage önbelleğinden sonra kart.gaming/widgets yeniden yüklendiyse güncel nesneyi bul
                const liveList = kart?.[targetListKey];
                const liveTarget = (Array.isArray(liveList)
                    ? liveList.find(g => g && String(g.tur || '').toLowerCase() === normTur)
                    : null) || item;

                if (data.refreshed && data.sonuc) {
                    if (data.snap && typeof data.snap === 'object') {
                        liveTarget.snap = data.snap;
                        if (item !== liveTarget) item.snap = data.snap;
                    } else if (liveTarget.snap) {
                        liveTarget.snap.apiSyncedAt = data.apiSyncedAt || Date.now();
                    }
                    if (!kart._canli_trophies) kart._canli_trophies = {};
                    kart._canli_trophies[normTur] = data.sonuc;
                    if (normTur === 'monkeytype') kart.canli_monkeytype = data.sonuc;
                    const region = String(liveTarget.snap?.region || '').toLowerCase().trim();
                    const handle = String(liveTarget.kullanici || liveTarget.ayarlar?.kullanici || item.kullanici || item.ayarlar?.kullanici || '').trim();
                    const cacheKey = region ? `${handle}_${region}` : handle;
                    this._setCache(normTur, cacheKey, data.sonuc);
                    if (typeof window.yerelOnbellekKaydet === 'function') {
                        window.yerelOnbellekKaydet(kart);
                    }
                    return true;
                }

                if (data.apiSyncedAt && liveTarget.snap && typeof liveTarget.snap === 'object') {
                    liveTarget.snap.apiSyncedAt = data.apiSyncedAt;
                }
                return false;
            } catch {
                this._staleCheckedKeys.add(checkKey);
                return false;
            } finally {
                this._staleInflight.delete(checkKey);
            }
        });

        this._staleQueuePromise = task;
        this._staleInflight.set(checkKey, task);
        return await task;
    },

    async _syncItemIfNeeded(kart, item) {
        const handle = String(item?.kullanici || item?.ayarlar?.kullanici || '').trim();
        if (!item || !item.tur || !handle) return false;
        if (!kart._canli_trophies) kart._canli_trophies = {};
        const normTur = String(item.tur).toLowerCase().trim();

        const hasApiBlock = Array.isArray(item.snap?.blocks) && item.snap.blocks.some(b => b && b.source === 'api');
        const isExplicitManualV2 = Boolean(
            item.snap?.v === 2 &&
            item.snap?.verification === 'manual' &&
            !hasApiBlock
        );
        if (isExplicitManualV2) return false;

        // Gaming ve desteklenen Widget kayıtları için 24 saatlik DB-temelli lazy yenileme
        if (this._isStaleRefreshSupported(normTur)) {
            if (!this._isItemApiEnabled(item)) return false;
            const lastSynced = Number(item.snap?.apiSyncedAt || item.snap?.ts || 0);
            if (Number.isFinite(lastSynced) && lastSynced > 0 && (Date.now() - lastSynced) < this.STALE_GAMING_TTL_MS) {
                return false;
            }
            return await this.refreshStaleGaming(kart, item);
        }

        // Desteklenmeyen diğer açık API türleri için mevcut oturum içi canlı çekim
        const region = item.snap?.region || '';
        const hasLive = Boolean(kart._canli_trophies?.[item.tur]);
        const hasCache = Boolean(this._getCache?.(item.tur, handle, region));
        const flagKey = `_fetchingTrophy_${item.tur}_${handle}`;
        if (hasLive || hasCache || window[flagKey]) return false;

        window[flagKey] = true;
        try {
            const fetched = await this.canliVeriCek(item.tur, handle, false, region);
            if (fetched) {
                kart._canli_trophies[item.tur] = fetched;
                if (item.tur === 'monkeytype') kart.canli_monkeytype = fetched;
                return true;
            }
            return false;
        } catch {
            return false;
        } finally {
            delete window[flagKey];
        }
    },

    /**
     * Gaming ve Widget görsellerini ve canlı API verilerini arka planda önceden ısıtır
     */
    prefetchTrophies(kart) {
        if (!kart || typeof kart !== 'object') return;
        if (!kart._canli_trophies) kart._canli_trophies = {};

        this.preloadValorantAssets(kart.gaming);
        this.preloadLoLAssets(kart.gaming);
        this.preloadCS2Assets(kart.gaming);
        this.preloadOsuAssets(kart.gaming);

        const games = this.aktifOyunlariAl?.(kart) || [];
        const widgets = this.aktifWidgetlariAl?.(kart) || [];
        const allItems = [...games, ...widgets];

        allItems.forEach(item => {
            this._syncItemIfNeeded(kart, item).then(updated => {
                if (updated && (AppState.activeTrophyDetail === item.tur || AppState.activeLeftWingMode === 'gaming' || AppState.activeLeftWingMode === 'widgets')) {
                    window.RenderEngine?.trophiesCiz?.(kart);
                }
            }).catch(() => {});
        });
    },

    /**
     * Seçilen şampiyonun gerçek vitrin kostümlerini çeker ({ num: 0, name: '...' })
     * Not: DataDragon API'sinde ayrı splash/loading art'ı bulunmayan kostüm renkleri (chromas) elenir.
     */
    async getLoLSkins(champId) {
        if (!champId) return [{ num: 0, name: _apiT('trophies.lol.classicDefault', 'Klasik (Varsayılan)') }];
        const ddLocale = _apiLang() === 'en' ? 'en_US' : 'tr_TR';
        const cacheKey = `${ddLocale}:${champId}`;
        if (this._championSkinsCache[cacheKey]) {
            return this._championSkinsCache[cacheKey];
        }
        try {
            const version = await this.getDDragonVersion();
            const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/${ddLocale}/champion/${encodeURIComponent(champId)}.json`);
            if (res.ok) {
                const d = await res.json();
                const champData = d && d.data && (d.data[champId] || Object.values(d.data)[0]);
                if (champData && Array.isArray(champData.skins)) {
                    const champName = champData.name || champId;
                    const allRawSkins = champData.skins;

                    // Renk (chroma) tespiti: DataDragon'da renkler ayrı splash dosyasına sahip değildir
                    const isChromaSkin = (skin) => {
                        const sName = (skin.name || '').trim();
                        if (!sName || sName.toLowerCase() === 'default') return false;
                        const lower = sName.toLowerCase();
                        if (lower.includes('renk paketi') || lower.includes('chroma')) return true;

                        const match = sName.match(/\(([^)]+)\)$/);
                        if (!match) return false;
                        const inside = match[1].trim();
                        if (/^\d{4}$/.test(inside)) return false; // Prestij ... (2022) gibi geçerli bağımsız kostümleri koru

                        const baseName = sName.replace(/\s*\([^)]*\)$/, '').trim();
                        return allRawSkins.some(other => other.num !== skin.num && other.name.trim() === baseName);
                    };

                    const skins = allRawSkins
                        .filter(s => !isChromaSkin(s))
                        .map(s => ({
                            num: s.num,
                            name: (!s.name || s.name.toLowerCase() === 'default')
                                ? _apiT('trophies.lol.classicChamp', 'Klasik {name}').replace('{name}', champName)
                                : s.name
                        }));

                    this._championSkinsCache[cacheKey] = skins;
                    return skins;
                }
            }
        } catch (e) {
            console.warn(`[TrophiesManager] Skin fetch failed for ${champId}:`, e);
        }
        const fallback = [{ num: 0, name: _apiT('trophies.lol.classicChamp', 'Klasik {name}').replace('{name}', champId) }];
        this._championSkinsCache[cacheKey] = fallback;
        return fallback;
    },

    /**

    /**
     * Açık JSON uçları için zaman aşımı korumalı fetch yardımcısı
     */
    async fetchJsonWithCorsFallback(targetUrl, timeoutMs = 7000) {
        try {
            const res = await fetch(targetUrl, {
                signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } catch {
            return null;
        }
    },

    _cs2WeaponsCache: null,
    _cs2SkinsByWeaponCache: null,
    _cs2SkinsFetchPromise: null,

    async getCS2WeaponSkins(weaponName, options = {}) {
        const targetWeapon = String(weaponName || 'AK-47').trim();
        const weaponKey = targetWeapon.toLowerCase();
        const query = String(options.q || '').trim();
        const useWeaponCache = !query && !options.page;
        const baseImg = this.getCS2WeaponImage(targetWeapon);
        const defaultOpt = { name: '', label: _apiT('trophies.cs2.defaultSkin', 'Varsayılan (Base)'), image: baseImg, color: '' };

        if (!this._cs2SkinsByWeaponCache) {
            this._cs2SkinsByWeaponCache = {};
        }

        if (useWeaponCache && Array.isArray(this._cs2SkinsByWeaponCache[weaponKey])) {
            return [defaultOpt, ...this._cs2SkinsByWeaponCache[weaponKey]];
        }

        // 1. Öncelik: Edge Function (bright-task -> cs2_skins) ile yalnızca ilgili silahın filtrelenmiş/sayfalanmış skinlerini al
        if (typeof supabaseClient !== 'undefined' && supabaseClient?.functions) {
            try {
                const allSkins = [];
                let page = Math.max(1, Number(options.page) || 1);
                const limit = Math.max(1, Math.min(200, Number(options.limit) || 200));
                const maxPages = options.page ? 1 : 5;

                for (let step = 0; step < maxPages; step++) {
                    const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                        body: {
                            action: 'cs2_skins',
                            weapon: targetWeapon,
                            q: query,
                            page,
                            limit,
                            lang: _apiLang()
                        }
                    });
                    if (error || !data || !Array.isArray(data.skins)) {
                        throw error || new Error('Geçersiz cs2_skins yanıtı');
                    }
                    allSkins.push(...data.skins);
                    if (!data.hasMore) break;
                    page += 1;
                }

                if (useWeaponCache) {
                    this._cs2SkinsByWeaponCache[weaponKey] = allSkins;
                }
                return [defaultOpt, ...allSkins];
            } catch (edgeErr) {
                console.warn('[TrophiesManager] CS2 skins Edge Proxy uyarısı, yedek akışa geçiliyor:', edgeErr?.message || edgeErr);
            }
        }

        // 2. Yedek (Edge Function deploy edilmediyse veya yerel testte)
        if (!this._cs2SkinsFetchPromise) {
            this._cs2SkinsFetchPromise = fetch('https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json')
                .then(res => (res.ok ? res.json() : []))
                .then(data => {
                    const grouped = {};
                    const seenByWeapon = {};
                    if (Array.isArray(data)) {
                        for (const item of data) {
                            const wName = item?.weapon?.name;
                            const img = item?.image;
                            if (!wName || !img) continue;

                            const rawPattern = item?.pattern?.name || (item?.name?.includes('|') ? item.name.split('|')[1] : '') || '';
                            const cleanPattern = rawPattern.replace(/^(StatTrak™|Souvenir|★)\s+/i, '').trim();
                            if (!cleanPattern) continue;

                            const wKey = wName.toLowerCase();
                            const pKey = cleanPattern.toLowerCase();
                            if (!grouped[wKey]) {
                                grouped[wKey] = [];
                                seenByWeapon[wKey] = new Set();
                            }
                            if (seenByWeapon[wKey].has(pKey)) continue;
                            seenByWeapon[wKey].add(pKey);

                            grouped[wKey].push({
                                name: cleanPattern,
                                label: cleanPattern,
                                image: img,
                                color: item?.rarity?.color || ''
                            });
                        }
                        for (const k of Object.keys(grouped)) {
                            grouped[k].sort((a, b) => a.name.localeCompare(b.name, 'en'));
                        }
                    }
                    this._cs2SkinsByWeaponCache = grouped;
                    return grouped;
                })
                .catch(e => {
                    console.warn('[TrophiesManager] CS2 skins fetch failed:', e);
                    return {};
                })
                .finally(() => {
                    this._cs2SkinsFetchPromise = null;
                });
        }

        const grouped = await this._cs2SkinsFetchPromise;
        const list = (grouped && grouped[weaponKey]) || [];
        return [defaultOpt, ...list];
    },

    async getCS2Weapons() {
        if (this._cs2WeaponsCache && this._cs2WeaponsCache.length > 0) {
            return this._cs2WeaponsCache;
        }
        try {
            const cached = sessionStorage.getItem('nook_cs2_base_weapons');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    this._cs2WeaponsCache = parsed;
                    return parsed;
                }
            }
        } catch {}

        try {
            const res = await fetch('https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/base_weapons.json');
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    const filtered = data
                        .filter(w => w && w.name && w.image && !/knife|bayonet|karambit|dagger|gloves|wraps|zeus|c4/i.test(w.name))
                        .map(w => ({ name: w.name, image: w.image }))
                        .sort((a, b) => a.name.localeCompare(b.name, 'en'));
                    if (filtered.length > 0) {
                        this._cs2WeaponsCache = filtered;
                        try { sessionStorage.setItem('nook_cs2_base_weapons', JSON.stringify(filtered)); } catch {}
                        return filtered;
                    }
                }
            }
        } catch (e) {
            console.warn('[TrophiesManager] CS2 base_weapons fetch failed, using fallback:', e);
        }
        return this.CS2_WEAPONS;
    },


    _cacheKey(tur, kullanici) {
        return `${this.CACHE_PREFIX}${tur}_${String(kullanici || '').toLowerCase().trim()}`;
    },

    _getCache(tur, kullanici, bolge = '') {
        try {
            const normBolge = String(bolge || '').toLowerCase().trim();
            if (normBolge) {
                const rawWithRegion = sessionStorage.getItem(this._cacheKey(tur, String(kullanici) + '_' + normBolge));
                if (rawWithRegion) {
                    const parsed = JSON.parse(rawWithRegion);
                    if (parsed && parsed.ts && (Date.now() - parsed.ts < this.CACHE_TTL_MS)) {
                        return parsed.data;
                    }
                }
            }
            const raw = sessionStorage.getItem(this._cacheKey(tur, kullanici));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.ts && (Date.now() - parsed.ts < this.CACHE_TTL_MS)) {
                    return parsed.data;
                }
            }
        } catch {}
        return null;
    },

    _setCache(tur, kullanici, data) {
        if (!data) return;
        try {
            sessionStorage.setItem(this._cacheKey(tur, kullanici), JSON.stringify({
                ts: Date.now(),
                data
            }));
        } catch {}
    },


/**
     * Türüne göre canlı veriyi önce sessionStorage önbelleğinden,
     * gizli API gerektiren türlerde 'bright-task' Edge Function köprüsünden,
     * açık API türlerinde doğrudan istemci adaptöründen çeker.
     */
    async canliVeriCek(tur, kullanici, forceRefresh = false, bolge = '') {
        if (!tur || !kullanici) return null;
        const normTur = String(tur).toLowerCase().trim();
        const normBolge = String(bolge || '').toLowerCase().trim();
        const cacheKey = normBolge ? `${kullanici}_${normBolge}` : String(kullanici);

        if (!forceRefresh) {
            const cached = this._getCache(normTur, cacheKey);
            if (cached) return cached;
        }

        // 1. Öncelik: Edge Function ('bright-task') destekli türler (hata halinde istemci adaptörü yedek olur)
        const EDGE_SUPPORTED = new Set(['valorant', 'lol', 'cs2', 'faceit', 'tft', 'brawlhalla', 'osu', 'monkeytype', 'chess', 'lichess', 'duolingo']);
        if (EDGE_SUPPORTED.has(normTur) && typeof supabaseClient !== 'undefined' && supabaseClient?.functions) {
            try {
                const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                    body: {
                        action: 'gaming_lookup',
                        tur: normTur,
                        kullanici: String(kullanici).trim(),
                        bolge: normBolge,
                        lang: _apiLang()
                    }
                });
                if (!error && data?.sonuc) {
                    this._setCache(normTur, cacheKey, data.sonuc);
                    return data.sonuc;
                }
            } catch (e) {
                console.warn(`[GamingManager] Edge lookup yedek akışa geçiyor (${normTur}):`, e);
            }
        }

        // 2. Yedek: İstemci taraflı adaptör
        const adapter = this.ADAPTERS[normTur];
        if (!adapter || typeof adapter.fetch !== 'function') return null;

        try {
            const data = await adapter.fetch(kullanici, normBolge);
            if (data) {
                this._setCache(normTur, cacheKey, data);
            }
            return data;
        } catch (err) {
            console.warn(`[TrophiesManager] ${normTur} verisi çekilemedi:`, err);
            return null;
        }
    },

    // Geriye dönük uyumluluk metodları
    async canliMonkeytypeVerisiCek(kullanici) {
        return await this.canliVeriCek('monkeytype', kullanici);
    },

    async canliChessVerisiCek(kullanici) {
        return await this.canliVeriCek('chess', kullanici);
    },

    /**
     * Sayfa yüklendiğinde kartVerisi içindeki tüm başarımların canlı verilerini
     * paralel olarak sorgular ve arayüzü günceller.
     */
    async tumCanliVerileriYukle(kart) {
        if (!kart) return;
        if (!kart._canli_trophies) kart._canli_trophies = {};

        const aktifOyunlar = this.aktifOyunlariAl(kart);
        const aktifWidgetlar = this.aktifWidgetlariAl(kart);
        const tumAktifler = [...aktifOyunlar, ...aktifWidgetlar];
        if (tumAktifler.length === 0) return;

        const sonuclar = await Promise.allSettled(
            tumAktifler.map((item) => this._syncItemIfNeeded(kart, item))
        );

        const anyUpdated = sonuclar.some(r => r.status === 'fulfilled' && r.value === true);
        if (anyUpdated && typeof RenderEngine !== 'undefined' && typeof RenderEngine.trophiesCiz === 'function') {
            RenderEngine.trophiesCiz(kart);
        }
    }
};
