import { AppState } from '../state.js';

const _apiLang = () => (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function') ? I18n.getLang() : 'tr';
const _apiT = (key, fallback = '') => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(key, fallback) : fallback;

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
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.src = url;
        };

        const snap = valItem.snap || {};
        const selectedAgents = [snap.ajan1, snap.ajan2, snap.ajan3].filter(Boolean);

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

        if (snap.aktif) {
            preloadUrl(this.getRankEmblemUrl('valorant', snap.aktif));
        }
        if (snap.peak) {
            preloadUrl(this.getRankEmblemUrl('valorant', snap.peak));
        }
    },

    /**
     * Sayfa açılışında LoL rank amblemlerini ve vitrin şampiyon görselini arka planda önceden önbelleğe alır
     */
    preloadLoLAssets(gamingList) {
        if (!Array.isArray(gamingList)) return;
        const lolItem = gamingList.find(t => t && t.tur === 'lol');
        if (!lolItem) return;

        if (!this._preloadedUrls) this._preloadedUrls = new Set();
        const preloadUrl = (url) => {
            if (!url || this._preloadedUrls.has(url)) return;
            this._preloadedUrls.add(url);
            const img = new Image();
            img.decoding = 'async';
            img.src = url;
        };

        const snap = lolItem.snap || {};
        [
            snap.aktif,
            snap.peak,
            snap.solo?.tier,
            snap.flex?.tier,
            snap.raw?.solo?.tier,
            snap.raw?.flex?.tier,
            snap.raw?.tier
        ].forEach(tier => {
            if (tier) preloadUrl(this.getRankEmblemUrl('lol', tier));
        });

        if (snap.sampiyon) {
            const kostumNo = Number.isFinite(Number(snap.kostumNo)) ? Number(snap.kostumNo) : 0;
            const champId = String(snap.sampiyon).trim();
            preloadUrl(`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${kostumNo}.jpg`);
        }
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

        // 1. Öncelik: Yalnızca sunucu API anahtarı / OAuth gerektiren türlerde 'bright-task' Edge Function
        const EDGE_SUPPORTED = new Set(['valorant', 'lol', 'cs2', 'faceit', 'tft', 'brawlhalla', 'osu']);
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

        const sorgular = tumAktifler.map(async (item) => {
            const region = item.snap?.region || '';
            const raw = await this.canliVeriCek(item.tur, item.kullanici, false, region);
            if (raw) {
                kart._canli_trophies[item.tur] = raw;
                if (item.tur === 'monkeytype') {
                    kart.canli_monkeytype = raw;
                }
            }
        });

        await Promise.allSettled(sorgular);

        if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.trophiesCiz === 'function') {
            RenderEngine.trophiesCiz(kart);
        }
    }
};
