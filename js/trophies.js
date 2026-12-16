/**
 * 🏆 NOOK ALFA — TROPHIES & BAŞARIMLAR EVRENSEL VERİ MOTORU (TrophiesManager)
 * 
 * Prensipler:
 * 1. Sıfır DB Şişmesi: Supabase yalnızca `{ tur, kullanici }` çiftini tutar.
 * 2. Evrensel Adapter Mimarisi: Her oyun yalnızca URL/Fetch ve 5 satırlık `map()` haritası tanımlar.
 * 3. Ortak Root Layout Şeması: Tüm oyunlar aynı normalize veri objesini üretir (Taşma %0).
 * 4. İstemci Önbelleği (sessionStorage): Tekrarlayan sekme/detay geçişlerinde sıfır ağ yükü.
 */

const TrophiesManager = {
    CACHE_PREFIX: 'nook_trophy_v2_',
    CACHE_TTL_MS: 15 * 60 * 1000, // 15 dakika

    // #region 1: DİNAMİK FAVICON & YARDIMCI SERVİSLER
    getFaviconUrl(domain, size = 128) {
        if (!domain) return '';
        return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
    },

    /**
     * LoL / TFT / Valorant derecelerine göre resmi amblem / rozet URL'si döner
     */
    getRankEmblemUrl(tur, tierStr) {
        if (!tierStr) return '';
        const clean = String(tierStr).toLowerCase().trim();
        if (clean.includes('unranked') || clean.includes('derecesiz')) return '';

        if (tur === 'valorant') {
            const tierMatch = clean.match(/\b([1-3])\b/);
            const div = tierMatch ? parseInt(tierMatch[1], 10) : 1;
            let baseTier = 0;
            if (clean.includes('iron') || clean.includes('demir')) baseTier = 2 + div;
            else if (clean.includes('bronze') || clean.includes('bronz')) baseTier = 5 + div;
            else if (clean.includes('silver') || clean.includes('gümüş')) baseTier = 8 + div;
            else if (clean.includes('gold') || clean.includes('altın')) baseTier = 11 + div;
            else if (clean.includes('platinum') || clean.includes('platin')) baseTier = 14 + div;
            else if (clean.includes('diamond') || clean.includes('elmas')) baseTier = 17 + div;
            else if (clean.includes('ascendant') || clean.includes('yücelik')) baseTier = 20 + div;
            else if (clean.includes('immortal') || clean.includes('ölümsüz')) baseTier = 23 + div;
            else if (clean.includes('radiant') || clean.includes('radyant')) baseTier = 27;

            if (!baseTier) return '';
            return `https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${baseTier}/smallicon.png`;
        }

        let tierKey = '';
        if (clean.includes('iron') || clean.includes('demir')) tierKey = 'iron';
        else if (clean.includes('bronze') || clean.includes('bronz')) tierKey = 'bronze';
        else if (clean.includes('silver') || clean.includes('gümüş')) tierKey = 'silver';
        else if (clean.includes('gold') || clean.includes('altın')) tierKey = 'gold';
        else if (clean.includes('platinum') || clean.includes('platin')) tierKey = 'platinum';
        else if (clean.includes('emerald') || clean.includes('zümrüt')) tierKey = 'emerald';
        else if (clean.includes('diamond') || clean.includes('elmas')) tierKey = 'diamond';
        else if (clean.includes('master') && !clean.includes('grand')) tierKey = 'master';
        else if (clean.includes('grandmaster') || clean.includes('üstat')) tierKey = 'grandmaster';
        else if (clean.includes('challenger') || clean.includes('şampiyonluk')) tierKey = 'challenger';

        if (!tierKey) return '';

        // Doğrudan CDN bağlantısı (boşluksuz vektörel mini crest SVG)
        return `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${tierKey}.svg`;
    },

    /**
     * Resim yüklenemediğinde veya genel geçer fallback olarak kullanılacak LoL Hextech kalkan ikonu SVG'si
     */
    getDefaultEloShieldSvg() {
        return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#d4af37" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="trophy-fallback-shield"><path d="M12 2L3 7v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V7l-9-5z"></path><path d="M12 6v12"></path></svg>`;
    },

    /**
     * Şampiyon ID'sini (örn: MissFortune) temiz ve boşluklu isme (Miss Fortune) dönüştürür
     */
    formatChampionName(champId) {
        if (!champId) return 'Morgana';
        const found = (this.LOL_CHAMPIONS || []).find(c => c.id.toLowerCase() === String(champId).toLowerCase());
        if (found && found.name) return found.name;
        // Fallback camelCase / PascalCase ayırıcı
        return String(champId).replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    },

    /**
     * League of Legends rol/pozisyon SVG ikonu döner
     */
    getRoleIconSvg(rol) {
        const clean = String(rol || '').toLowerCase().trim();
        const stroke = 'currentColor';
        if (clean === 'top' || clean === 'ust' || clean === 'üst') {
            return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L3 9l9 7 9-7-9-7z"></path><path d="M7 14l5 4 5-4"></path></svg>`;
        }
        if (clean === 'jungle' || clean === 'orman' || clean === 'jgl') {
            return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z"></path><path d="M12 14v8"></path><path d="M8 18h8"></path></svg>`;
        }
        if (clean === 'mid' || clean === 'orta') {
            return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><line x1="3" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="21" y2="12"></line><line x1="12" y1="3" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="21"></line></svg>`;
        }
        if (clean === 'bot' || clean === 'adc' || clean === 'alt') {
            return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>`;
        }
        // Varsayılan: Support / Destek
        return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
    },

    _ddragonVersion: null,
    _championListCache: null,
    _championSkinsCache: {},

    /**
     * League of Legends popüler şampiyon listesi (DDragon anahtarları)
     */
    LOL_CHAMPIONS: [
        { id: 'Morgana', name: 'Morgana', defaultRole: 'support' },
        { id: 'Ahri', name: 'Ahri', defaultRole: 'mid' },
        { id: 'Aatrox', name: 'Aatrox', defaultRole: 'top' },
        { id: 'Akali', name: 'Akali', defaultRole: 'mid' },
        { id: 'Ashe', name: 'Ashe', defaultRole: 'adc' },
        { id: 'Caitlyn', name: 'Caitlyn', defaultRole: 'adc' },
        { id: 'Darius', name: 'Darius', defaultRole: 'top' },
        { id: 'Ezreal', name: 'Ezreal', defaultRole: 'adc' },
        { id: 'Jinx', name: 'Jinx', defaultRole: 'adc' },
        { id: 'Kaisa', name: "Kai'Sa", defaultRole: 'adc' },
        { id: 'LeeSin', name: 'Lee Sin', defaultRole: 'jungle' },
        { id: 'Lux', name: 'Lux', defaultRole: 'support' },
        { id: 'MissFortune', name: 'Miss Fortune', defaultRole: 'adc' },
        { id: 'Riven', name: 'Riven', defaultRole: 'top' },
        { id: 'Sett', name: 'Sett', defaultRole: 'top' },
        { id: 'Thresh', name: 'Thresh', defaultRole: 'support' },
        { id: 'Vayne', name: 'Vayne', defaultRole: 'adc' },
        { id: 'Yasuo', name: 'Yasuo', defaultRole: 'mid' },
        { id: 'Yone', name: 'Yone', defaultRole: 'mid' },
        { id: 'Zed', name: 'Zed', defaultRole: 'mid' }
    ],

    /**
     * DataDragon en güncel sürüm numarasını döner
     */
    async getDDragonVersion() {
        if (this._ddragonVersion) return this._ddragonVersion;
        try {
            const res = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
            if (res.ok) {
                const versions = await res.json();
                if (Array.isArray(versions) && versions[0]) {
                    this._ddragonVersion = versions[0];
                    return this._ddragonVersion;
                }
            }
        } catch (e) {
            console.warn('[TrophiesManager] DDragon version fetch failed, using fallback:', e);
        }
        this._ddragonVersion = '14.23.1';
        return this._ddragonVersion;
    },

    /**
     * DataDragon üzerinden tüm şampiyonları çeker ve Türkçe alfabetik sıralı döner
     */
    async getLoLChampions() {
        if (this._championListCache && this._championListCache.length > 0) {
            return this._championListCache;
        }
        try {
            const version = await this.getDDragonVersion();
            const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/tr_TR/champion.json`);
            if (res.ok) {
                const d = await res.json();
                if (d && d.data) {
                    const list = Object.values(d.data).map(c => {
                        const tags = c.tags || [];
                        let defaultRole = 'mid';
                        if (tags.includes('Support')) defaultRole = 'support';
                        else if (tags.includes('Marksman')) defaultRole = 'adc';
                        else if (tags.includes('Tank') || tags.includes('Fighter')) defaultRole = 'top';
                        else if (tags.includes('Assassin')) defaultRole = 'mid';
                        return {
                            id: c.id,
                            name: c.name || c.id,
                            defaultRole
                        };
                    }).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

                    this._championListCache = list;
                    // formatChampionName hızlı erişimi için LOL_CHAMPIONS'a ekle
                    list.forEach(c => {
                        if (!this.LOL_CHAMPIONS.some(x => x.id === c.id)) {
                            this.LOL_CHAMPIONS.push(c);
                        }
                    });
                    return list;
                }
            }
        } catch (e) {
            console.warn('[TrophiesManager] LoL champions fetch failed, using fallback:', e);
        }
        return this.LOL_CHAMPIONS;
    },

    // Valorant varsayılan ajan listesi (API çevrimdışı fallback + hızlı eşleştirme)
    VALORANT_AGENTS: [
        { uuid: 'add6443a-41bd-e414-f6ad-e58d267f4e95', name: 'Jett', colors: ['#90e0ef', '#48cae4', '#023e8a', '#03045e'] },
        { uuid: 'a3bfb853-43b2-7238-a4f1-ad90e9e46bcc', name: 'Reyna', colors: ['#e0aaff', '#9d4edd', '#5a189a', '#240046'] },
        { uuid: '8e253930-4c05-31dd-1b6c-968525494517', name: 'Omen', colors: ['#6c757d', '#4361ee', '#3a0ca3', '#10002b'] },
        { uuid: '569fdd95-4d10-43ab-ca70-79becc718b46', name: 'Sage', colors: ['#72efdd', '#48bfe3', '#0077b6', '#0b132b'] },
        { uuid: '320b2a48-4d9b-a075-30f1-1f93a9b638fa', name: 'Sova', colors: ['#90e0ef', '#0096c7', '#023e8a', '#0d1b2a'] },
        { uuid: '1e58de9c-4950-5125-93e9-a0aee9f98746', name: 'Killjoy', colors: ['#ffd166', '#f4a261', '#7209b7', '#2b2d42'] },
        { uuid: '117ed9e3-49f3-6512-3ccf-0cada7e3823b', name: 'Cypher', colors: ['#dee2e6', '#adb5bd', '#343a40', '#161a1d'] },
        { uuid: '707eab51-4836-f488-046a-cda6bf494859', name: 'Viper', colors: ['#80ed99', '#38b000', '#006400', '#081c15'] },
        { uuid: 'f94c3b30-42be-e959-889c-5aa313dba261', name: 'Raze', colors: ['#ff9f1c', '#e76f51', '#9b2226', '#2b1216'] },
        { uuid: 'eb93336a-449b-9c1b-0a54-a891f7921d69', name: 'Phoenix', colors: ['#ffba08', '#f48c06', '#dc2f02', '#370617'] },
        { uuid: '1dbf2edd-4729-0984-3115-daa5eed44993', name: 'Clove', colors: ['#ff99c8', '#c77dff', '#7b2cbf', '#1f1135'] },
        { uuid: '0e38b510-41a8-5780-5e8f-568b2a4f2d6c', name: 'Iso', colors: ['#a5b4fc', '#6366f1', '#312e81', '#0f172a'] }
    ],

    /**
     * Valorant API üzerinden oynanabilir tüm ajanları çeker ve alfabetik sıralı döner
     */
    async getValorantAgents() {
        if (this._valorantAgentsCache && this._valorantAgentsCache.length > 0) {
            return this._valorantAgentsCache;
        }
        try {
            const res = await fetch('https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=tr-TR');
            if (res.ok) {
                const json = await res.json();
                if (json && Array.isArray(json.data)) {
                    const list = json.data
                        .filter(a => a && a.uuid && a.displayName)
                        .map(a => ({
                            uuid: a.uuid,
                            name: a.displayName,
                            bustPortrait: a.bustPortrait || `https://media.valorant-api.com/agents/${a.uuid}/bustportrait.png`,
                            background: a.background || `https://media.valorant-api.com/agents/${a.uuid}/background.png`,
                            colors: Array.isArray(a.backgroundGradientColors) && a.backgroundGradientColors.length >= 2
                                ? a.backgroundGradientColors.map(c => `#${String(c).replace(/^#/, '').slice(0, 6)}`)
                                : ['#ff4655', '#1f2937', '#111827', '#090c14']
                        }))
                        .sort((a, b) => a.name.localeCompare(b.name, 'tr'));

                    this._valorantAgentsCache = list;
                    return list;
                }
            }
        } catch (e) {
            console.warn('[TrophiesManager] Valorant agents fetch failed, using fallback:', e);
        }
        return this.VALORANT_AGENTS.map(a => ({
            ...a,
            bustPortrait: `https://media.valorant-api.com/agents/${a.uuid}/bustportrait.png`,
            background: `https://media.valorant-api.com/agents/${a.uuid}/background.png`
        }));
    },

    /**
     * Ajan ismi veya UUID'sinden kompozit kart görsellerini ve renk paletini döner
     */
    getValorantAgentData(agentNameOrUuid) {
        const key = String(agentNameOrUuid || 'Jett').trim().toLowerCase();
        const pool = (this._valorantAgentsCache && this._valorantAgentsCache.length > 0)
            ? this._valorantAgentsCache
            : this.VALORANT_AGENTS;
        const found = pool.find(a =>
            a.name.toLowerCase() === key || a.uuid.toLowerCase() === key
        );

        if (!found) {
            return {
                uuid: '',
                name: String(agentNameOrUuid || ''),
                bustPortrait: '',
                background: '',
                colors: ['#ff4655', '#1f2937', '#111827', '#090c14']
            };
        }

        return {
            uuid: found.uuid,
            name: found.name,
            bustPortrait: found.bustPortrait || `https://media.valorant-api.com/agents/${found.uuid}/bustportrait.png`,
            background: found.background || `https://media.valorant-api.com/agents/${found.uuid}/background.png`,
            colors: found.colors || ['#ff4655', '#1f2937', '#111827', '#090c14']
        };
    },

    /**
     * Sayfa açılışında Valorant vitrin ajanlarını ve rank simgesini arka planda önceden önbelleğe alır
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
        if (!champId) return [{ num: 0, name: 'Klasik (Varsayılan)' }];
        if (this._championSkinsCache[champId]) {
            return this._championSkinsCache[champId];
        }
        try {
            const version = await this.getDDragonVersion();
            const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/tr_TR/champion/${encodeURIComponent(champId)}.json`);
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
                            name: (!s.name || s.name.toLowerCase() === 'default') ? `Klasik ${champName}` : s.name
                        }));

                    this._championSkinsCache[champId] = skins;
                    return skins;
                }
            }
        } catch (e) {
            console.warn(`[TrophiesManager] Skin fetch failed for ${champId}:`, e);
        }
        const fallback = [{ num: 0, name: `Klasik ${champId}` }];
        this._championSkinsCache[champId] = fallback;
        return fallback;
    },

    /**
     * Riot ID ("Oyuncu#TR1") metnini { name, tag, region, platform } olarak ayrıştırır.
     */
    parseRiotId(rawInput, preferredRegion = '') {
        const clean = String(rawInput || '').trim();
        const parts = clean.split('#');
        const name = (parts[0] || '').trim();

        const REGION_PLATFORMS = {
            tr: { val: 'eu', lol: 'tr1', display: 'TR', defaultTag: 'TR1' },
            euw: { val: 'eu', lol: 'euw1', display: 'EUW', defaultTag: 'EUW' },
            eune: { val: 'eu', lol: 'eun1', display: 'EUNE', defaultTag: 'EUNE' },
            na: { val: 'na', lol: 'na1', display: 'NA', defaultTag: 'NA1' },
            kr: { val: 'kr', lol: 'kr', display: 'KR', defaultTag: 'KR1' },
            br: { val: 'latam', lol: 'br1', display: 'BR', defaultTag: 'BR1' },
            lan: { val: 'latam', lol: 'la1', display: 'LAN', defaultTag: 'LAN' },
            las: { val: 'latam', lol: 'la2', display: 'LAS', defaultTag: 'LAS' },
            oce: { val: 'ap', lol: 'oc1', display: 'OCE', defaultTag: 'OCE' },
            jp: { val: 'ap', lol: 'jp1', display: 'JP', defaultTag: 'JP1' },
            ru: { val: 'eu', lol: 'ru', display: 'RU', defaultTag: 'RU1' }
        };

        const pref = String(preferredRegion || '').trim().toLowerCase();
        let targetMap = REGION_PLATFORMS[pref] || null;

        let tag = '';
        if (parts.length > 1 && parts[1].trim()) {
            tag = parts[1].trim().toUpperCase();
            if (!targetMap) {
                const tagClean = tag.replace(/[0-9]/g, '').toLowerCase();
                if (REGION_PLATFORMS[tagClean]) targetMap = REGION_PLATFORMS[tagClean];
                else if (tag.startsWith('EUW')) targetMap = REGION_PLATFORMS.euw;
                else if (tag.startsWith('EUN')) targetMap = REGION_PLATFORMS.eune;
                else if (tag.startsWith('NA')) targetMap = REGION_PLATFORMS.na;
                else if (tag.startsWith('KR')) targetMap = REGION_PLATFORMS.kr;
                else if (tag.startsWith('BR')) targetMap = REGION_PLATFORMS.br;
                else if (tag.startsWith('TR')) targetMap = REGION_PLATFORMS.tr;
            }
        } else {
            tag = targetMap?.defaultTag || 'TR1';
        }

        if (!targetMap) targetMap = REGION_PLATFORMS.tr;

        return {
            full: `${name}#${tag}`,
            name,
            tag,
            valRegion: targetMap.val,
            lolPlatform: targetMap.lol,
            displayRegion: targetMap.display
        };
    },

    /**
     * CORS kısıtlı açık web uçları için güvenli JSON çekici (Doğrudan -> AllOrigins -> CodeTabs yedekli)
     */
    async fetchJsonWithCorsFallback(targetUrl, timeoutMs = 7000) {
        const tryFetch = async (url) => {
            const res = await fetch(url, {
                signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        };

        try {
            return await tryFetch(targetUrl);
        } catch {
            try {
                const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
                return await tryFetch(proxyUrl);
            } catch {
                return null;
            }
        }
    },
    // #endregion

    // CS2 Vitrin Seçenekleri (Oyun Tarzı Tagleri & Silah API)
    CS2_PLAYSTYLES: ['Agresif', 'Taktisyen', 'AWP Player', 'Clutch', 'MVP', 'Entry', 'Lurker', 'Support'],

    CS2_WEAPONS: [
        { name: 'AK-47', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_ak47.png' },
        { name: 'AWP', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_awp.png' },
        { name: 'M4A1-S', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_m4a1_silencer.png' },
        { name: 'M4A4', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_m4a1.png' },
        { name: 'Desert Eagle', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_deagle.png' },
        { name: 'USP-S', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_usp_silencer.png' },
        { name: 'Glock-18', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_glock.png' }
    ],

    _cs2WeaponsCache: null,
    _cs2SkinsByWeaponCache: null,
    _cs2SkinsFetchPromise: null,

    async getCS2WeaponSkins(weaponName) {
        const targetWeapon = String(weaponName || 'AK-47').trim();
        const baseImg = this.getCS2WeaponImage(targetWeapon);
        const defaultOpt = { name: '', label: 'Varsayılan (Base)', image: baseImg, color: '' };

        if (this._cs2SkinsByWeaponCache) {
            const list = this._cs2SkinsByWeaponCache[targetWeapon.toLowerCase()] || [];
            return [defaultOpt, ...list];
        }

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
                    this._cs2SkinsByWeaponCache = {};
                    return {};
                })
                .finally(() => {
                    this._cs2SkinsFetchPromise = null;
                });
        }

        const grouped = await this._cs2SkinsFetchPromise;
        const list = (grouped && grouped[targetWeapon.toLowerCase()]) || [];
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

    getCS2WeaponImage(weaponName) {
        const clean = String(weaponName || 'AK-47').trim().toLowerCase();
        const pool = (this._cs2WeaponsCache && this._cs2WeaponsCache.length > 0)
            ? this._cs2WeaponsCache
            : this.CS2_WEAPONS;
        const found = pool.find(w => w.name.toLowerCase() === clean);
        return found ? found.image : this.CS2_WEAPONS[0].image;
    },

    getFaceitLevelFromElo(elo) {
        const val = Number(elo);
        if (!val || isNaN(val)) return null;
        if (val >= 2001) return 10;
        if (val >= 1751) return 9;
        if (val >= 1531) return 8;
        if (val >= 1351) return 7;
        if (val >= 1201) return 6;
        if (val >= 1051) return 5;
        if (val >= 901) return 4;
        if (val >= 751) return 3;
        if (val >= 501) return 2;
        return 1;
    },

    getFaceitLevelColor(level) {
        const lvl = Number(level) || 1;
        if (lvl >= 10) return '#fe1f00';
        if (lvl >= 8) return '#ff6309';
        if (lvl >= 4) return '#ffc800';
        if (lvl >= 2) return '#1ce400';
        return '#d1d5db';
    },

    getPremierColor(ratingStr) {
        const num = parseInt(String(ratingStr || '').replace(/[^\d]/g, ''), 10);
        if (!num) return '#de9b35';
        if (num >= 30000) return '#ffd700';
        if (num >= 25000) return '#eb4b4b';
        if (num >= 20000) return '#d32ce6';
        if (num >= 15000) return '#8847ff';
        if (num >= 10000) return '#4b69ff';
        if (num >= 5000) return '#5e98d9';
        return '#b0c3d9';
    },

    sanitizeHexColor(val) {
        if (typeof val !== 'string') return '';
        const clean = val.trim();
        return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : '';
    },

    sanitizeHttpsUrl(url) {
        if (typeof url !== 'string') return '';
        const clean = url.trim();
        if (!clean || /[\u0000-\u001F\u007F\s]/.test(clean)) return '';
        try {
            const parsed = new URL(clean);
            return parsed.protocol === 'https:' && parsed.hostname ? parsed.href : '';
        } catch {
            return '';
        }
    },

    // #region 2: GAMING (REKABETÇİ OYUNLAR) & WIDGET KATALOĞU
    catalog: [
        {
            id: 'valorant',
            tur: 'valorant',
            baslik: 'Valorant',
            alt: 'Güncel rekabetçi kademe, RR puanı ve kariyer zirvesi (Peak)',
            domain: 'playvalorant.com',
            accent: '#ff4655',
            kategori: 'fps',
            kategoriBaslik: 'FPS & Taktik',
            girdiTipi: 'riot_id',
            girdiEtiket: 'Riot ID (Oyuncu#Tag)',
            placeholder: 'Oyuncu#TR1',
            ornek: 'TenZ#0505',
            comingSoon: false,
            tiers: [
                'Radiant', 'Immortal 3', 'Immortal 2', 'Immortal 1',
                'Ascendant 3', 'Ascendant 2', 'Ascendant 1',
                'Diamond 3', 'Diamond 2', 'Diamond 1',
                'Platinum 3', 'Platinum 2', 'Platinum 1',
                'Gold 3', 'Gold 2', 'Gold 1',
                'Silver', 'Bronze', 'Iron', 'Unranked'
            ]
        },
        {
            id: 'lol',
            tur: 'lol',
            baslik: 'League of Legends',
            alt: 'Tek/Çift dereceli lig kademesi, LP ve galibiyet oranı',
            domain: 'leagueoflegends.com',
            accent: '#c89b3c',
            kategori: 'moba',
            kategoriBaslik: 'MOBA',
            girdiTipi: 'riot_id',
            girdiEtiket: 'Riot ID (Sihirdar#Tag)',
            placeholder: 'Sihirdar#TR1',
            ornek: 'Faker#KR1',
            comingSoon: false,
            tiers: [
                'Challenger', 'Grandmaster', 'Master',
                'Diamond I', 'Diamond II', 'Diamond III', 'Diamond IV',
                'Emerald I', 'Emerald II', 'Emerald III', 'Emerald IV',
                'Platinum', 'Gold', 'Silver', 'Bronze', 'Iron', 'Unranked'
            ]
        },
        {
            id: 'cs2',
            tur: 'cs2',
            baslik: 'Counter-Strike 2',
            alt: 'CS2 FACEIT Elo / Seviye veya Premier Rating profil vitrini',
            domain: 'counter-strike.net',
            accent: '#de9b35',
            kategori: 'fps',
            kategoriBaslik: 'FPS & Taktik',
            girdiTipi: 'nickname',
            girdiEtiket: 'FACEIT Oyuncu Nicki veya CS2 Adı',
            placeholder: 'oyuncu_nicki (Örn: m0NESY)',
            ornek: 'm0NESY',
            comingSoon: false,
            modes: [
                { id: 'faceit', baslik: 'FACEIT' },
                { id: 'premier', baslik: 'Premier' }
            ],
            tiers: [
                'Level 10 (2000+ Elo)', 'Level 9 (1751-2000)', 'Level 8 (1531-1750)',
                'Level 7 (1351-1530)', 'Level 6 (1201-1350)', 'Level 5 (1051-1200)',
                'Level 4 (901-1050)', 'Level 3 (751-900)', 'Level 2 (501-750)', 'Level 1 (100-500)',
                '30.000+ CS Rating', '25.000+ CS Rating', '20.000+ CS Rating',
                '15.000+ CS Rating', '10.000+ CS Rating', '5.000+ CS Rating'
            ]
        },
        {
            id: 'tft',
            tur: 'tft',
            baslik: 'Teamfight Tactics',
            alt: 'TFT dereceli lig kademesi, LP ve ilk 4 istatistikleri',
            domain: 'teamfighttactics.leagueoflegends.com',
            accent: '#f59f00',
            kategori: 'strateji',
            kategoriBaslik: 'Strateji & Taktik',
            girdiTipi: 'riot_id',
            girdiEtiket: 'Riot ID (Oyuncu#Tag)',
            placeholder: 'Oyuncu#TR1',
            ornek: 'Dishsoap#NA1',
            comingSoon: false,
            tiers: [
                'Challenger', 'Grandmaster', 'Master',
                'Diamond', 'Emerald', 'Platinum', 'Gold', 'Silver', 'Bronze', 'Iron',
                'Hyper Tier (Hiper)'
            ]
        },
        {
            id: 'brawlhalla',
            tur: 'brawlhalla',
            baslik: 'Brawlhalla',
            alt: '1v1 Bireysel Elo, kariyer zirvesi (Peak) ve galibiyet istatistikleri',
            domain: 'brawlhalla.com',
            accent: '#3bc9db',
            kategori: 'dovus',
            kategoriBaslik: 'Dövüş & Platform',
            girdiTipi: 'brawlhalla_id',
            girdiEtiket: 'Brawlhalla ID veya Steam64 ID',
            placeholder: 'Brawlhalla ID veya Steam64 ID',
            ornek: '76561198000000000',
            comingSoon: false,
            tiers: [
                'Valhallan', 'Diamond (2000+ Elo)', 'Platinum (1680-1999)',
                'Gold (1390-1679)', 'Silver (1100-1389)', 'Bronze', 'Tin'
            ]
        }
    ],

    // 3. Adımda kurulan Widgets kanadı kataloğu (Monkeytype, Chess.com, Duolingo, osu!)
    widgetCatalog: [
        {
            id: 'monkeytype',
            tur: 'monkeytype',
            baslik: 'Monkeytype',
            alt: 'Canlı klavye yazma hızı (WPM), doğruluk ve seri rekoru',
            domain: 'monkeytype.com',
            accent: '#e2b714',
            kategori: 'yazma',
            kategoriBaslik: 'Hız & Klavye',
            girdiTipi: 'username',
            girdiEtiket: 'Monkeytype Kullanıcı Adı',
            placeholder: 'kullanıcı_adı',
            ornek: 'miodec',
            comingSoon: false
        },
        {
            id: 'chess',
            tur: 'chess',
            baslik: 'Chess.com',
            alt: 'Rapid, Blitz ve Bullet canlı & kariyer zirvesi (Peak) elo puanları',
            domain: 'chess.com',
            accent: '#81b64c',
            kategori: 'strateji',
            kategoriBaslik: 'Strateji & Zeka',
            girdiTipi: 'username',
            girdiEtiket: 'Chess.com Kullanıcı Adı',
            placeholder: 'kullanıcı_adı',
            ornek: 'hikaru',
            comingSoon: false
        },
        {
            id: 'lichess',
            tur: 'lichess',
            baslik: 'Lichess',
            alt: 'Açık kaynak satranç: Rapid, Blitz, Bullet ve Puzzle canlı eloları',
            domain: 'lichess.org',
            accent: '#ffffff',
            kategori: 'strateji',
            kategoriBaslik: 'Strateji & Zeka',
            girdiTipi: 'username',
            girdiEtiket: 'Lichess Kullanıcı Adı',
            placeholder: 'kullanıcı_adı',
            ornek: 'magnuscarlsen',
            comingSoon: false
        },
        {
            id: 'duolingo',
            tur: 'duolingo',
            baslik: 'Duolingo',
            alt: 'Günlük dil öğrenme serisi (streak 🔥), toplam XP ve aktif dil kursu',
            domain: 'duolingo.com',
            accent: '#58cc02',
            kategori: 'dil',
            kategoriBaslik: 'Alışkanlık & Dil',
            girdiTipi: 'username',
            girdiEtiket: 'Duolingo Kullanıcı Adı',
            placeholder: 'kullanıcı_adı',
            ornek: 'duofan',
            comingSoon: false,
            tiers: [
                '1000+ Gün Seri 🔥', '730+ Gün Seri (2 Yıl)', '365+ Gün Seri (1 Yıl)',
                '200+ Gün Seri', '100+ Gün Seri', '50+ Gün Seri', '30+ Gün Seri',
                'Elmas Lig (Diamond)', 'Obsidyen Lig', 'İnci Lig'
            ]
        },
        {
            id: 'osu',
            tur: 'osu',
            baslik: 'osu!',
            alt: 'Global sıralama, Performans Puanı (PP) ve doğruluk oranı',
            domain: 'osu.ppy.sh',
            accent: '#ff66aa',
            kategori: 'ritim',
            kategoriBaslik: 'Ritim & Yetenek',
            girdiTipi: 'username',
            girdiEtiket: 'osu! Kullanıcı Adı veya ID',
            placeholder: 'oyuncu_adi',
            ornek: 'mrekk',
            comingSoon: false,
            tiers: [
                'Top 100 Global', '3 Digit (#100 - #999)', '4 Digit (#1K - #9.9K)',
                '5 Digit (#10K - #99K)', '6 Digit', '15.000+ PP', '10.000+ PP',
                '7.500+ PP', '5.000+ PP', '3.000+ PP'
            ]
        }
    ],

    katalogFiltrele(arama = '', mode = 'gaming') {
        const kaynak = (mode === 'widgets') ? this.widgetCatalog : this.catalog;
        const q = (arama || '').toLowerCase().trim();
        if (!q) return kaynak;
        return kaynak.filter(item => {
            return item.baslik.toLowerCase().includes(q)
                || item.alt.toLowerCase().includes(q)
                || item.id.toLowerCase().includes(q)
                || item.domain.toLowerCase().includes(q)
                || (item.kategoriBaslik && item.kategoriBaslik.toLowerCase().includes(q));
        });
    },

    katalogOgesiBul(idVeyaTur) {
        if (!idVeyaTur) return null;
        return this.catalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur)
            || (this.widgetCatalog ? this.widgetCatalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) : null)
            || null;
    },

    gamingKatalogOgesiBul(idVeyaTur) {
        if (!idVeyaTur) return null;
        return this.catalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) || null;
    },

    widgetKatalogOgesiBul(idVeyaTur) {
        if (!idVeyaTur || !this.widgetCatalog) return null;
        return this.widgetCatalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) || null;
    },

    /**
     * Kullanıcı girdisini oyun türüne göre doğrular ve temizler.
     */
    validateInput(tur, rawValue, preferredRegion = '') {
        const item = this.katalogOgesiBul(tur);
        const val = String(rawValue || '').trim().replace(/^@/, '');
        if (!val) {
            return { ok: false, error: `Lütfen ${item?.girdiEtiket || 'oyuncu kimliği'} girin.` };
        }

        if (item?.girdiTipi === 'brawlhalla_id') {
            const steamUrlMatch = val.match(/steamcommunity\.com\/profiles\/(7656119\d{10})/i);
            const extracted = steamUrlMatch ? steamUrlMatch[1] : val;
            if (!/^\d+$/.test(extracted)) {
                return { ok: false, error: 'Lütfen yalnızca sayısal Brawlhalla ID veya 17 haneli Steam64 ID girin.' };
            }
            if (extracted.length > 24) {
                return { ok: false, error: 'Geçersiz Brawlhalla / Steam64 ID uzunluğu.' };
            }
            return { ok: true, clean: extracted };
        }

        if (val.length > 42) {
            return { ok: false, error: 'Girdi çok uzun (en fazla 42 karakter).' };
        }

        if (item?.girdiTipi === 'riot_id') {
            if (!val.includes('#')) {
                if (preferredRegion) {
                    const parsed = this.parseRiotId(val, preferredRegion);
                    if (parsed.name) {
                        return { ok: true, clean: parsed.full };
                    }
                }
                return { ok: false, error: 'Lütfen Riot ID formatında girin (Örn: Oyuncu#TR1).' };
            }
            const [name, tag] = val.split('#');
            if (!name || !name.trim() || !tag || !tag.trim()) {
                return { ok: false, error: 'Geçerli bir Ad#Tag girin (Örn: Oyuncu#TR1).' };
            }
            return { ok: true, clean: `${name.trim()}#${tag.trim().toUpperCase()}` };
        }

        if (!/^[a-zA-Z0-9_.\-\s]{1,36}$/.test(val)) {
            return { ok: false, error: 'Geçersiz karakterler içeriyor.' };
        }
        return { ok: true, clean: val };
    },

    /**
     * Kart verisindeki aktif Gaming (rekabetçi oyun) öğelerini düz dizi olarak döndürür.
     * @returns {Array<{tur: string, kullanici: string, snap?: object}>}
     */
    aktifTrophyleriAl(kart) {
        if (!kart) return [];
        const sonuc = [];
        const gorulen = new Set();

        const ekle = (tur, kullanici, snap = null) => {
            if (!tur || !kullanici) return;
            const normTur = String(tur).trim().toLowerCase();
            const normUser = String(kullanici).trim();
            if (!normUser || gorulen.has(normTur)) return;
            // Yalnızca Gaming kataloğundaki rekabetçi oyunları kabul et
            if (!this.gamingKatalogOgesiBul(normTur)) return;
            gorulen.add(normTur);
            const kayit = { tur: normTur, kullanici: normUser };
            if (snap && typeof snap === 'object') kayit.snap = snap;
            sonuc.push(kayit);
        };

        // 1. Birincil kaynak: kart.gaming sütunu
        if (Array.isArray(kart.gaming)) {
            kart.gaming.flat(Infinity).forEach(g => {
                if (g && typeof g === 'object') {
                    ekle(g.tur || g.id, g.kullanici || g.username || g.ayarlar?.kullanici, g.snap);
                }
            });
        }

        // 2. Geriye dönük uyumluluk: kart.trophies içinde kalmış rekabetçi oyunlar varsa
        if (Array.isArray(kart.trophies)) {
            kart.trophies.flat(Infinity).forEach(t => {
                if (t && typeof t === 'object') {
                    ekle(t.tur || t.id, t.kullanici || t.username || t.ayarlar?.kullanici, t.snap);
                }
            });
        } else if (kart.trophies && typeof kart.trophies === 'object') {
            Object.entries(kart.trophies).forEach(([k, v]) => {
                if (v && typeof v === 'object') {
                    ekle(v.tur || k, v.kullanici || v.username || v.ayarlar?.kullanici, v.snap);
                }
            });
        }

        return sonuc;
    },

    aktifOyunlariAl(kart) {
        return this.aktifTrophyleriAl(kart);
    },

    /**
     * Kart verisindeki aktif Widgets (Monkeytype, Chess.com, Duolingo, osu!) öğelerini döndürür.
     * @returns {Array<{tur: string, kullanici: string, snap?: object}>}
     */
    aktifWidgetlariAl(kart) {
        if (!kart) return [];
        const sonuc = [];
        const gorulen = new Set();

        const ekle = (tur, kullanici, snap = null) => {
            if (!tur || !kullanici) return;
            const normTur = String(tur).trim().toLowerCase();
            const normUser = String(kullanici).trim();
            if (!normUser || gorulen.has(normTur)) return;
            if (!this.widgetKatalogOgesiBul(normTur)) return;
            gorulen.add(normTur);
            const kayit = { tur: normTur, kullanici: normUser };
            if (snap && typeof snap === 'object') kayit.snap = snap;
            sonuc.push(kayit);
        };

        if (Array.isArray(kart.widgets)) {
            kart.widgets.flat(Infinity).forEach(w => {
                if (w && typeof w === 'object') {
                    ekle(w.tur || w.id, w.kullanici || w.username || w.ayarlar?.kullanici, w.snap);
                }
            });
        }

        // Geriye dönük trophies içinde kalmış widget kayıtları
        if (Array.isArray(kart.trophies)) {
            kart.trophies.flat(Infinity).forEach(t => {
                if (t && typeof t === 'object') {
                    ekle(t.tur || t.id, t.kullanici || t.username || t.ayarlar?.kullanici, t.snap);
                }
            });
        }

        return sonuc;
    },
    // #endregion

    // #region 3: EVRENSEL VERİ MOTORU & ADAPTER HARİTALARI (MICRO-FOOTPRINT ADAPTERS)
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

    ADAPTERS: {
        // 1. MONKEYTYPE (Doğrudan Açık API)
        monkeytype: {
            async fetch(kullanici) {
                const res = await fetch(`https://api.monkeytype.com/users/${encodeURIComponent(kullanici)}/profile`, {
                    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                });
                if (!res.ok) return null;
                const json = await res.json();
                if (!json?.data) return null;
                const pb = json.data.personalBests || {};
                const pickBest = (mode, amount) => {
                    const item = Array.isArray(pb?.[mode]?.[amount]) ? pb[mode][amount][0] : null;
                    if (!item || !item.wpm) return undefined;
                    return [{ wpm: Math.round(item.wpm), acc: Math.round(item.acc || 0) }];
                };
                const time = {};
                for (const k of ['15', '30', '60']) {
                    const v = pickBest('time', k);
                    if (v) time[k] = v;
                }
                const words = {};
                for (const k of ['10', '25', '50']) {
                    const v = pickBest('words', k);
                    if (v) words[k] = v;
                }
                return {
                    personalBests: {
                        ...(Object.keys(time).length ? { time } : {}),
                        ...(Object.keys(words).length ? { words } : {})
                    },
                    typingStats: json.data.typingStats?.completedTests !== undefined
                        ? { completedTests: json.data.typingStats.completedTests }
                        : null,
                    streak: json.data.streak || 0,
                    maxStreak: json.data.maxStreak || 0
                };
            },
            map(d, kullanici) {
                // Mod: 'time' (Saniye) veya 'words' (Kelime)
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'time';
                const isWords = secilenMod === 'words';

                const getBest = (mode, amount) => {
                    const pBests = d?.personalBests || d || {};
                    const arr = pBests?.[mode]?.[amount];
                    const item = Array.isArray(arr) ? arr[0] : null;
                    if (!item || !item.wpm) return { wpm: null, acc: null, raw: null };
                    return { wpm: Math.round(item.wpm), acc: Math.round(item.acc || 0), raw: Math.round(item.raw || item.wpm) };
                };

                // Süre Modları (15s & 30s)
                const t15 = getBest('time', '15');
                const t30 = getBest('time', '30');
                const t60 = getBest('time', '60');

                // Kelime Modları (10w & 25w)
                const w10 = getBest('words', '10');
                const w25 = getBest('words', '25');
                const w50 = getBest('words', '50');

                // Tüm rekorlar içindeki zirve (Peak)
                const allWpms = [t15.wpm, t30.wpm, t60.wpm, w10.wpm, w25.wpm, w50.wpm].filter(Boolean);
                const peakWpm = allWpms.length > 0 ? Math.max(...allWpms) : null;

                // Hero alanı: Saniye modundaysa 15s öncelikli (yoksa 30s), Kelime modundaysa 10w öncelikli (yoksa 25w)
                const heroScore = isWords ? (w10.wpm ? w10 : w25) : (t15.wpm ? t15 : t30);
                const heroLabel = isWords ? '10 KELİME HIZI' : '15 SANİYE HIZI';
                const heroVal = heroScore.wpm ? `${heroScore.wpm} WPM` : '—';
                const heroSub = heroScore.acc ? `%${heroScore.acc} doğruluk • ${isWords ? 'Kelime Modu' : 'Süre Modu'}` : (isWords ? 'Kelime Testi' : 'Süre Testi');

                const tests = d?.typingStats?.completedTests;
                const streak = d?.streak || 0;
                const maxStreak = d?.maxStreak || streak;

                // Alt stat kutuları: Mod'a göre değişen 1. ve 2. kutu
                const stat1 = isWords
                    ? { label: '10 KELİME', value: w10.wpm ? `${w10.wpm} WPM` : '—', sub: w10.acc ? `%${w10.acc} doğruluk` : 'Hızlı kelime' }
                    : { label: '15 SANİYE', value: t15.wpm ? `${t15.wpm} WPM` : '—', sub: t15.acc ? `%${t15.acc} doğruluk` : 'Kısa sprint' };

                const stat2 = isWords
                    ? { label: '25 KELİME', value: w25.wpm ? `${w25.wpm} WPM` : '—', sub: w25.acc ? `%${w25.acc} doğruluk` : 'Standart kelime' }
                    : { label: '30 SANİYE', value: t30.wpm ? `${t30.wpm} WPM` : '—', sub: t30.acc ? `%${t30.acc} doğruluk` : 'Orta tempo' };

                return {
                    handle: `@${kullanici}`,
                    badge: streak ? `🔥 ${streak} GÜN` : 'KLAVYE',
                    heroLabel,
                    heroValue: heroVal,
                    heroSub,
                    peakLabel: 'EN YÜKSEK (PEAK)',
                    peakValue: peakWpm ? `${peakWpm} WPM` : '—',
                    summaryText: heroVal !== '—' ? heroVal : `@${kullanici}`,
                    activeMode: isWords ? 'words' : 'time',
                    modes: [
                        { id: 'time', label: 'Saniye' },
                        { id: 'words', label: 'Kelime' }
                    ],
                    stats: [
                        stat1,
                        stat2,
                        { label: 'BİTEN TEST', value: tests !== undefined ? Number(tests).toLocaleString('tr-TR') : '—', sub: maxStreak ? `Rekor seri: ${maxStreak} gün` : 'Toplam test' },
                        { label: 'AKTİF SERİ', value: streak ? `${streak} Gün` : '—', sub: 'Günlük Alışkanlık' }
                    ],
                    profileUrl: `https://monkeytype.com/profile/${encodeURIComponent(kullanici)}`
                };
            }
        },

        // 2. CHESS.COM (Doğrudan Açık Pub API)
        chess: {
            async fetch(kullanici) {
                const clean = String(kullanici).trim().toLowerCase();
                const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(clean)}/stats`, {
                    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                });
                if (!res.ok) return null;
                return await res.json();
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'rapid';

                const rapid = d?.chess_rapid?.last?.rating || null;
                const rapidPeak = d?.chess_rapid?.best?.rating || rapid || null;
                const blitz = d?.chess_blitz?.last?.rating || null;
                const blitzPeak = d?.chess_blitz?.best?.rating || blitz || null;
                const bullet = d?.chess_bullet?.last?.rating || null;
                const bulletPeak = d?.chess_bullet?.best?.rating || bullet || null;
                const puzzlePeak = d?.tactics?.highest?.rating || null;

                // Mod Seçimine göre Hero belirleme
                let heroMode = 'RAPID ELO';
                let heroRating = rapid;
                let activePeak = rapidPeak;
                let modeSub = '10+ dakikalık standart tempo';

                if (secilenMod === 'blitz') {
                    heroMode = 'BLITZ ELO';
                    heroRating = blitz;
                    activePeak = blitzPeak;
                    modeSub = '3-5 dakikalık hızlı tempo';
                } else if (secilenMod === 'bullet') {
                    heroMode = 'BULLET ELO';
                    heroRating = bullet;
                    activePeak = bulletPeak;
                    modeSub = '1-2 dakikalık hiper tempo';
                }

                // Kariyer zirvesi: Tüm modlar içindeki en yüksek best rating
                const peaks = [rapidPeak, blitzPeak, bulletPeak].filter(Boolean);
                const maxPeak = peaks.length > 0 ? Math.max(...peaks) : null;

                // Toplam galibiyet ve kazanma oranı
                const w = (d?.chess_rapid?.record?.win || 0) + (d?.chess_blitz?.record?.win || 0) + (d?.chess_bullet?.record?.win || 0);
                const l = (d?.chess_rapid?.record?.loss || 0) + (d?.chess_blitz?.record?.loss || 0) + (d?.chess_bullet?.record?.loss || 0);
                const dr = (d?.chess_rapid?.record?.draw || 0) + (d?.chess_blitz?.record?.draw || 0) + (d?.chess_bullet?.record?.draw || 0);
                const totalGames = w + l + dr;
                const winRate = totalGames > 0 ? Math.round((w / totalGames) * 100) : null;

                return {
                    handle: `@${kullanici}`,
                    badge: d?.fide ? `FIDE ${d.fide}` : 'CHESS.COM',
                    heroLabel: heroMode,
                    heroValue: heroRating ? `${heroRating} ELO` : '—',
                    heroSub: activePeak ? `Zirve: ${activePeak} • ${modeSub}` : modeSub,
                    peakLabel: 'KARİYER ZİRVESİ',
                    peakValue: maxPeak ? `${maxPeak} ELO` : '—',
                    summaryText: heroRating ? `${heroRating} ELO` : `@${kullanici}`,
                    activeMode: secilenMod,
                    modes: [
                        { id: 'rapid', label: 'Rapid' },
                        { id: 'blitz', label: 'Blitz' },
                        { id: 'bullet', label: 'Bullet' }
                    ],
                    stats: [
                        { label: 'RAPID ELO', value: rapid ? `${rapid} ELO` : '—', sub: rapidPeak ? `Peak: ${rapidPeak}` : '10m+ Tempo' },
                        { label: 'BLITZ ELO', value: blitz ? `${blitz} ELO` : '—', sub: blitzPeak ? `Peak: ${blitzPeak}` : '3m-5m Tempo' },
                        { label: 'BULLET ELO', value: bullet ? `${bullet} ELO` : '—', sub: bulletPeak ? `Peak: ${bulletPeak}` : '1m-2m Tempo' },
                        { label: 'GALİBİYET', value: totalGames > 0 ? `${w.toLocaleString('tr-TR')}` : (puzzlePeak ? `${puzzlePeak}` : '—'), sub: winRate !== null ? `%${winRate} kazanma (${totalGames} maç)` : 'Taktik Zirvesi' }
                    ],
                    profileUrl: `https://www.chess.com/member/${encodeURIComponent(kullanici)}`
                };
            }
        },

        // 2.1 LICHESS (Doğrudan Açık REST API - Sıfır Auth)
        lichess: {
            async fetch(kullanici) {
                const clean = String(kullanici).trim().toLowerCase().replace(/^@/, '');
                try {
                    const res = await fetch(`https://lichess.org/api/user/${encodeURIComponent(clean)}`, {
                        signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                    });
                    if (!res.ok) return null;
                    return await res.json();
                } catch {
                    return null;
                }
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'rapid';
                const clean = String(kullanici).trim().replace(/^@/, '');
                const perfs = d?.perfs || {};
                const rapid = perfs.rapid?.rating || null;
                const blitz = perfs.blitz?.rating || null;
                const bullet = perfs.bullet?.rating || null;
                const puzzle = perfs.puzzle?.rating || null;

                let heroMode = 'RAPID ELO';
                let heroRating = rapid;
                let modeSub = 'Standart Lichess Modu';

                if (secilenMod === 'blitz') {
                    heroMode = 'BLITZ ELO';
                    heroRating = blitz;
                    modeSub = 'Hızlı Blitz Modu';
                } else if (secilenMod === 'bullet') {
                    heroMode = 'BULLET ELO';
                    heroRating = bullet;
                    modeSub = 'Yıldırım Bullet Modu';
                }

                const ratings = [rapid, blitz, bullet].filter(Boolean);
                const maxRating = ratings.length > 0 ? Math.max(...ratings) : null;
                const totalGames = d?.count?.all || 0;

                return {
                    handle: `@${d?.username || clean}`,
                    badge: d?.title ? `${d.title} • LICHESS` : 'LICHESS',
                    heroLabel: heroMode,
                    heroValue: heroRating ? `${heroRating} ELO` : '—',
                    heroSub: modeSub,
                    peakLabel: 'EN YÜKSEK',
                    peakValue: maxRating ? `${maxRating} ELO` : '—',
                    summaryText: heroRating ? `${heroRating} ELO` : `@${clean}`,
                    activeMode: secilenMod,
                    modes: [
                        { id: 'rapid', label: 'Rapid' },
                        { id: 'blitz', label: 'Blitz' },
                        { id: 'bullet', label: 'Bullet' }
                    ],
                    stats: [
                        { label: 'RAPID ELO', value: rapid ? `${rapid} ELO` : '—', sub: perfs.rapid?.games ? `${perfs.rapid.games} maç` : 'Dereceli' },
                        { label: 'BLITZ ELO', value: blitz ? `${blitz} ELO` : '—', sub: perfs.blitz?.games ? `${perfs.blitz.games} maç` : 'Dereceli' },
                        { label: 'BULLET ELO', value: bullet ? `${bullet} ELO` : '—', sub: perfs.bullet?.games ? `${perfs.bullet.games} maç` : 'Dereceli' },
                        { label: 'BULMACA (PUZZLE)', value: puzzle ? `${puzzle}` : '—', sub: totalGames > 0 ? `${totalGames} maç oynandı` : 'Taktik' }
                    ],
                    profileUrl: `https://lichess.org/@/${encodeURIComponent(d?.username || clean)}`
                };
            }
        },

        // 3. CS2 & FACEIT (Evrensel Counter-Strike Motoru)
        cs2: {
            async fetch(kullanici) {
                const nick = String(kullanici).trim();
                const url = `https://www.faceit.com/api/users/v1/nicknames/${encodeURIComponent(nick)}`;
                const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                const payload = json?.payload || null;
                if (payload?.id) {
                    try {
                        const sUrl = `https://www.faceit.com/api/stats/v1/stats/users/${encodeURIComponent(payload.id)}/games/cs2`;
                        const sJson = await TrophiesManager.fetchJsonWithCorsFallback(sUrl);
                        const lt = sJson?.lifetime || {};
                        payload.kd = lt.k5 || lt['Average K/D Ratio'] || null;
                        payload.hs = lt.k8 || lt['Average Headshots %'] || null;
                        payload.winrate = lt.k6 || lt['Win Rate %'] || null;
                        payload.matches = lt.m1 || lt['Matches'] || null;
                    } catch {}
                }
                return payload;
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'faceit';
                const cs2 = d?.games?.cs2 || d?.games?.csgo || null;
                const parseBoundedInt = (val, min, max) => {
                    if (val === null || val === undefined || val === '') return null;
                    const parsed = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
                    if (!Number.isFinite(parsed)) return null;
                    const intVal = Math.trunc(parsed);
                    if (min !== null && intVal < min) return null;
                    if (max !== null && intVal > max) return null;
                    return intVal;
                };
                const elo = parseBoundedInt(d?.elo ?? cs2?.faceit_elo, 1, null);
                const lvl = parseBoundedInt(d?.level ?? cs2?.skill_level, 1, 10);
                const region = (d?.country || d?.region || cs2?.region || 'EU').toUpperCase();
                const nick = d?.nickname || d?.name || kullanici;

                const premierRaw = (d?.premierPeak || d?.premierRating) ? String(d.premierPeak || d.premierRating).trim() : '';
                const premierNum = premierRaw ? parseInt(premierRaw.replace(/[^\d]/g, ''), 10) : 0;
                const premierFormatted = premierNum ? premierNum.toLocaleString('en-US') : premierRaw;

                const faceitPeakRaw = d?.faceitPeak ? parseInt(String(d.faceitPeak).replace(/[^\d]/g, ''), 10) : null;
                const faceitPeak = (Number.isFinite(faceitPeakRaw) && faceitPeakRaw > 0) ? faceitPeakRaw : (elo || null);
                const faceitPeakLevel = faceitPeak ? (TrophiesManager.getFaceitLevelFromElo(faceitPeak) || lvl) : lvl;

                const kd = d?.kd ? String(d.kd).trim() : null;
                const hsRaw = d?.hs ? String(d.hs).replace(/%/g, '').trim() : null;
                const wrRaw = d?.winrate ? String(d.winrate).replace(/%/g, '').trim() : null;
                const matches = d?.matches ? String(d.matches).trim() : null;

                const playstyle = d?.playstyle || d?.rol || 'Agresif';
                const silah = d?.silah || 'AK-47';
                const skin = d?.skin || '';
                const skinRarityColor = TrophiesManager.sanitizeHexColor(d?.skinRarityColor);
                const silahGorsel = TrophiesManager.sanitizeHttpsUrl(d?.silahGorsel) || TrophiesManager.getCS2WeaponImage(silah);

                const isPremier = secilenMod === 'premier' && Boolean(premierFormatted);
                const heroLabel = isPremier ? 'PREMIER CS RATING' : 'FACEIT ELO';
                const heroValue = isPremier ? premierFormatted : (elo ? `${elo} ELO` : (lvl ? `Level ${lvl}` : 'FACEIT Aktif'));
                const heroSub = isPremier ? 'Valve Premier' : (lvl ? `Level ${lvl} • FACEIT` : 'FACEIT Matchmaking');
                const peakLabel = isPremier ? 'PREMIER PEAK' : 'FACEIT PEAK';
                const peakValue = isPremier ? premierFormatted : (faceitPeak ? `${faceitPeak} ELO` : (lvl ? `Level ${lvl}` : '—'));

                return {
                    handle: nick,
                    badge: `FACEIT • ${region}`,
                    region,
                    level: lvl,
                    elo,
                    faceitPeak,
                    faceitPeakLevel,
                    premierPeak: premierFormatted || null,
                    premierRating: premierFormatted || null,
                    kd,
                    hs: hsRaw,
                    winrate: wrRaw,
                    matches,
                    playstyle,
                    silah,
                    skin,
                    skinRarityColor,
                    silahGorsel,
                    heroLabel,
                    heroValue,
                    heroSub,
                    peakLabel,
                    peakValue,
                    summaryText: elo ? `Lvl ${lvl || '?'} • ${elo} ELO` : (premierFormatted ? `${premierFormatted} CS Rating` : nick),
                    activeMode: secilenMod,
                    stats: [
                        { label: 'FACEIT', value: elo ? `${elo} ELO` : '—', sub: lvl ? `Level ${lvl} / 10` : 'Rekabetçi' },
                        { label: 'K/D ORANI', value: kd || '—', sub: matches ? `${matches} Maç` : 'Ortalama' },
                        { label: 'HEADSHOT', value: hsRaw ? `%${hsRaw}` : '—', sub: 'İsabet Oranı' }
                    ],
                    profileUrl: `https://www.faceit.com/en/players/${encodeURIComponent(nick)}`
                };
            }
        },

        // Geriye dönük uyumluluk için faceit adaptörü cs2 motoruna yönlendirir
        faceit: {
            async fetch(kullanici) {
                return await TrophiesManager.ADAPTERS.cs2.fetch(kullanici);
            },
            map(d, kullanici) {
                return TrophiesManager.ADAPTERS.cs2.map(d, kullanici);
            }
        },

        // 5. VALORANT (Edge Function veya HenrikDev v2 API)
        valorant: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                if (!parsed.name || !parsed.tag) return null;
                const url = `https://api.henrikdev.xyz/valorant/v2/mmr/${parsed.valRegion}/${encodeURIComponent(parsed.name)}/${encodeURIComponent(parsed.tag)}`;
                const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                return json?.data || null;
            },
            map(d, kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                // Hem Edge Function formatı ({ currentRank, currentRR, peakRank, elo })
                // hem de doğrudan HenrikDev API formatı ({ current_data, highest_rank })
                const curTier = d?.currentRank || d?.current_data?.currenttierpatched || null;
                const rr = d?.currentRR !== undefined ? d.currentRR : d?.current_data?.ranking_in_tier;
                const mmr = d?.elo !== undefined ? d.elo : (d?.current_data?.elo || null);
                const lastChange = d?.current_data?.mmr_change_to_last_game;
                const peakTier = d?.peakRank || d?.highest_rank?.patched_tier || curTier || null;
                const peakSeason = d?.peakSeason || (d?.highest_rank?.season ? d.highest_rank.season.toUpperCase() : null);

                const tierWithRr = curTier ? (rr !== undefined && rr !== null ? `${curTier} (${rr} RR)` : curTier) : 'Riot ID Bağlı';

                return {
                    handle: parsed.full,
                    badge: `${(d?.region || parsed.valRegion).toUpperCase()} • RIOT`,
                    region: (d?.region || parsed.displayRegion || parsed.valRegion || 'EU').toUpperCase(),
                    rr: (rr !== undefined && rr !== null) ? rr : null,
                    winrate: d?.winrate || null,
                    agents: [
                        d?.ajan1 || '',
                        d?.ajan2 || '',
                        d?.ajan3 || ''
                    ],
                    heroLabel: 'GÜNCEL KADEME (RANK)',
                    heroValue: curTier || 'Riot ID Bağlı',
                    heroSub: rr !== undefined && rr !== null ? `${rr} RR` : 'Valorant Rekabetçi',
                    peakLabel: 'KARİYER ZİRVESİ',
                    peakValue: peakTier || `#${parsed.tag}`,
                    summaryText: curTier ? `${curTier}${rr !== undefined ? ` (${rr} RR)` : ''}` : parsed.full,
                    stats: [
                        { label: 'KADEME PUANI', value: rr !== undefined && rr !== null ? `${rr} RR` : '—', sub: curTier || 'Rekabetçi Mod' },
                        { label: 'KARİYER ZİRVESİ', value: peakTier || '—', sub: peakSeason ? `Sezon: ${peakSeason}` : 'Tüm Zamanlar' },
                        { label: 'TOPLAM MMR / ELO', value: mmr ? `${mmr}` : '—', sub: 'Eşleştirme Puanı' },
                        { label: 'SON MAÇ DEĞİŞİMİ', value: lastChange !== undefined && lastChange !== null ? `${lastChange > 0 ? '+' : ''}${lastChange} RR` : (d?.region || parsed.displayRegion), sub: 'Rekabetçi Güncelleme' }
                    ],
                    profileUrl: `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(parsed.full)}/overview`
                };
            }
        },

        // 6. LEAGUE OF LEGENDS (Riot ID -> Tek/Çift & Esnek Ayrımı)
        lol: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                return { parsed };
            },
            map(d, kullanici) {
                const parsed = d?.parsed || TrophiesManager.parseRiotId(kullanici);
                const region = d?.region || parsed.displayRegion || 'TR';

                // Solo ve Flex verileri
                const solo = d?.solo || (d?.activeQueue === 'solo' ? d : null);
                const flex = d?.flex || (d?.activeQueue === 'flex' ? d : null);

                // Kullanıcının tercihi (snap.secilenKuyruk) veya otomatik öncelik
                const secilen = d?.secilenKuyruk || d?.kuyruk || (solo?.tier ? 'solo' : (flex?.tier ? 'flex' : 'solo'));
                const activeQueue = (secilen === 'flex' && flex) ? flex : (solo || flex || d);
                const isFlex = secilen === 'flex' && Boolean(flex);

                const displayRank = activeQueue?.tier || d?.tier || 'Derecesiz (Unranked)';
                const lp = activeQueue?.lp || d?.lp || null;
                const wr = activeQueue?.winrate || d?.winrate || null;
                const peak = d?.peak || (displayRank !== 'Derecesiz (Unranked)' ? displayRank : `#${parsed.tag}`);

                // Stat kutucuklarında hem Solo hem Flex aynı anda sergilenir!
                const soloText = solo?.tier ? `${solo.tier}${solo.lp ? ` (${solo.lp})` : ''}` : 'Derecesiz';
                const flexText = flex?.tier ? `${flex.tier}${flex.lp ? ` (${flex.lp})` : ''}` : 'Derecesiz';

                // Şampiyon, kostüm ve rol bilgisi (varsayılan Morgana - Destek)
                const sampiyonId = d?.sampiyon || 'Morgana';
                const sampiyonGosterim = TrophiesManager.formatChampionName(sampiyonId);
                const kostumNo = Number(d?.kostumNo || 0);
                const rol = d?.rol || 'support';
                const rolEtiketMap = {
                    top: 'Top',
                    jungle: 'Jungle',
                    mid: 'Mid',
                    adc: 'ADC',
                    support: 'Support'
                };
                const rolEtiket = rolEtiketMap[rol.toLowerCase()] || 'Support';

                // DDragon dikey kart görseli (Loading Screen Art)
                const champLoadingUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(sampiyonId)}_${kostumNo}.jpg`;
                const champSplashUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(sampiyonId)}_${kostumNo}.jpg`;

                // Rank amblemi
                const rankEmblemUrl = TrophiesManager.getRankEmblemUrl('lol', displayRank);

                // Win rate temizleme (çift yüzdeyi önlemek için)
                let cleanWr = '56';
                if (wr && wr !== '—') {
                    cleanWr = String(wr).replace(/%/g, '').trim();
                } else if (activeQueue?.winrate && activeQueue.winrate !== '—') {
                    cleanWr = String(activeQueue.winrate).replace(/%/g, '').trim();
                }

                return {
                    handle: parsed.full,
                    badge: `${region} • RIOT`,
                    heroLabel: isFlex ? 'ESNEK (FLEX) DERECELİ' : 'TEK / ÇİFT DERECELİ',
                    heroValue: displayRank,
                    heroSub: lp ? `${lp}${cleanWr && cleanWr !== '—' ? ` • %${cleanWr} WR` : ''}` : 'League of Legends',
                    peakLabel: 'ZİRVE (PEAK)',
                    peakValue: peak,
                    summaryText: displayRank !== 'Derecesiz (Unranked)' ? `${displayRank}${lp ? ` (${lp})` : ''}` : parsed.full,
                    activeMode: secilen,
                    region,
                    winrate: cleanWr,
                    sampiyon: sampiyonGosterim,
                    sampiyonId,
                    kostumNo,
                    champLoadingUrl,
                    champSplashUrl,
                    rankEmblemUrl,
                    rol,
                    rolEtiket,
                    rolIconSvg: TrophiesManager.getRoleIconSvg(rol),
                    soloTier: solo?.tier || (secilen === 'solo' ? displayRank : 'Silver I'),
                    flexTier: flex?.tier || (secilen === 'flex' ? displayRank : 'Silver II'),
                    modes: [
                        { id: 'solo', label: 'Solo/Duo' },
                        { id: 'flex', label: 'Flex' }
                    ],
                    stats: [
                        { label: 'TEK / ÇİFT (SOLO)', value: soloText, sub: solo?.winrate && solo.winrate !== '—' ? `%${solo.winrate} galibiyet` : 'Solo/Duo Kuyruğu' },
                        { label: 'ESNEK (FLEX)', value: flexText, sub: flex?.winrate && flex.winrate !== '—' ? `%${flex.winrate} galibiyet` : 'Flex 5v5 Kuyruğu' },
                        { label: 'SUNUCU BÖLGESİ', value: region, sub: 'Resmi Riot Sunucusu' },
                        { label: 'SİHİRDAR KİMLİĞİ', value: parsed.name, sub: `Etiket: #${parsed.tag}` }
                    ],
                    profileUrl: `https://www.op.gg/summoners/${region.toLowerCase().replace(/[0-9]/g, '') || 'tr'}/${encodeURIComponent(parsed.name)}-${encodeURIComponent(parsed.tag)}`
                };
            }
        },

        // 7. TEAMFIGHT TACTICS (TFT - Standart & Muhteşem İkili)
        tft: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                return { parsed };
            },
            map(d, kullanici) {
                const parsed = d?.parsed || TrophiesManager.parseRiotId(kullanici);
                const region = d?.region || parsed.displayRegion || 'TR';

                const standard = d?.standard || (d?.activeQueue === 'standard' ? d : null);
                const doubleUp = d?.doubleUp || (d?.activeQueue === 'double' ? d : null);

                const secilen = d?.secilenKuyruk || d?.kuyruk || (standard?.tier ? 'standard' : (doubleUp?.tier ? 'double' : 'standard'));
                const activeQueue = (secilen === 'double' && doubleUp) ? doubleUp : (standard || doubleUp || d);
                const isDouble = secilen === 'double' && Boolean(doubleUp);

                const displayRank = activeQueue?.tier || d?.tier || 'Derecesiz (Unranked)';
                const lp = activeQueue?.lp || d?.lp || null;
                const wr = activeQueue?.winrate || d?.winrate || null;
                const peak = d?.peak || (displayRank !== 'Derecesiz (Unranked)' ? displayRank : `#${parsed.tag}`);

                const standardText = standard?.tier ? `${standard.tier}${standard.lp ? ` (${standard.lp})` : ''}` : 'Derecesiz';
                const doubleText = doubleUp?.tier ? `${doubleUp.tier}${doubleUp.lp ? ` (${doubleUp.lp})` : ''}` : 'Derecesiz';

                return {
                    handle: parsed.full,
                    badge: `TFT • ${region}`,
                    heroLabel: isDouble ? 'MUHTEŞEM İKİLİ (DOUBLE UP)' : 'TFT DERECELİ KADEME',
                    heroValue: displayRank,
                    heroSub: lp ? `${lp}${wr && wr !== '—' ? ` • %${wr} WR` : ''}` : 'Strateji Modu',
                    peakLabel: 'ZİRVE (PEAK)',
                    peakValue: peak,
                    summaryText: displayRank !== 'Derecesiz (Unranked)' ? `${displayRank}${lp ? ` (${lp})` : ''}` : parsed.full,
                    activeMode: secilen,
                    modes: [
                        { id: 'standard', label: 'Standart' },
                        { id: 'double', label: 'Double Up' }
                    ],
                    stats: [
                        { label: 'STANDART DERECELİ', value: standardText, sub: standard?.winrate && standard.winrate !== '—' ? `%${standard.winrate} galibiyet` : 'TFT Ranked Solo' },
                        { label: 'İKİLİ (DOUBLE UP)', value: doubleText, sub: doubleUp?.winrate && doubleUp.winrate !== '—' ? `%${doubleUp.winrate} galibiyet` : 'TFT 2v2 Modu' },
                        { label: 'SUNUCU BÖLGESİ', value: region, sub: 'Riot Resmi' },
                        { label: 'STRATEJİST', value: parsed.name, sub: `Etiket: #${parsed.tag}` }
                    ],
                    profileUrl: `https://lolchess.gg/profile/${region.toLowerCase().replace(/[0-9]/g, '') || 'tr'}/${encodeURIComponent(parsed.name)}-${encodeURIComponent(parsed.tag)}`
                };
            }
        },

        // 8. BRAWLHALLA
        brawlhalla: {
            async fetch(kullanici) {
                // İstemci tarafında doğrudan çekim yapılmaz; bright-task üzerinden döner.
                // Ulaşılamazsa null döner, böylece snapshot / snap.raw kullanılır.
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici).trim();
                const isNumericId = /^\d+$/.test(clean);

                // Gelen ham canlı verideki alanları normalize et (API veya Corehalla formatı)
                const rawRating = d?.rating ?? d?.ratingValue ?? null;
                const rawPeak = d?.peakRating ?? d?.peak_rating ?? d?.peak ?? null;
                const rawTier = d?.tier ?? d?.tierName ?? null;
                const rawName = d?.name ?? d?.username ?? null;
                const rawLevel = d?.level ?? null;
                const rawWins = d?.wins ?? null;
                const rawGames = d?.games ?? null;
                const bhId = d?.brawlhalla_id ?? (isNumericId && !/^7656119\d{10}$/.test(clean) ? clean : null);

                const ratingVal = rawRating
                    ? `${rawRating} ELO`
                    : (rawTier || (rawWins != null ? `${rawWins} Galibiyet` : (rawLevel ? `Seviye ${rawLevel}` : clean)));
                const peakVal = 'Belirtilmedi';

                const stats = [
                    { label: 'AKTİF KADEME', value: rawTier || ratingVal, sub: rawRating ? '1v1 Solo Dereceli' : 'Genel İstatistik' },
                    { label: 'ZİRVE (PEAK)', value: peakVal, sub: 'Kariyer Rekoru' },
                    { label: 'OYUNCU KİMLİĞİ', value: rawName || clean, sub: bhId ? `ID #${bhId}` : 'Oyuncu Adı' },
                    { label: 'SIRALAMA', value: d?.globalRank ? `#${d.globalRank}` : (d?.region ? `${d.region}` : (rawWins != null && rawGames ? `%${Math.round((rawWins / rawGames) * 100)} WR` : 'Corehalla')), sub: rawWins != null && rawGames ? 'Kazanma Oranı' : 'Bölge / Küresel Sıralama' }
                ];

                return {
                    handle: rawName ? `${rawName}${bhId ? ` (#${bhId})` : ''}` : (isNumericId ? `ID #${clean}` : clean),
                    badge: rawTier ? String(rawTier).toUpperCase() : '1v1 RANKED',
                    heroLabel: 'BRAWLHALLA 1V1',
                    heroValue: ratingVal,
                    peakLabel: 'ZİRVE (PEAK)',
                    peakValue: peakVal,
                    summaryText: ratingVal,
                    stats: stats,
                    profileUrl: bhId
                        ? `https://corehalla.com/stats/player/${encodeURIComponent(bhId)}`
                        : `https://corehalla.com/`
                };
            }
        },

        // 9. DUOLINGO
        duolingo: {
            async fetch(kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                try {
                    const url = `https://www.duolingo.com/2017-06-30/users?username=${encodeURIComponent(clean)}`;
                    const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                    const u = Array.isArray(json?.users) ? json.users[0] : null;
                    if (u) {
                        const courses = Array.isArray(u.courses) ? u.courses : [];
                        const topCourse = courses.sort((a, b) => (b.xp || 0) - (a.xp || 0))[0];
                        return {
                            username: u.username || clean,
                            streak: u.streak ?? 0,
                            totalXp: u.totalXp ?? 0,
                            topLang: topCourse?.title || u.learningLanguage || 'Dil',
                            topLangXp: topCourse?.xp ?? 0,
                            coursesCount: courses.length
                        };
                    }
                } catch {}
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                const streakStr = (d && d.streak != null) ? `${d.streak} Gün 🔥` : '—';
                const xpStr = (d && d.totalXp != null) ? `${Number(d.totalXp).toLocaleString('tr-TR')} XP` : '—';
                return {
                    handle: `@${clean}`,
                    badge: 'STREAK',
                    heroLabel: 'GÜNLÜK SERİ',
                    heroValue: streakStr,
                    heroSub: d?.topLang ? `Aktif: ${d.topLang}` : 'Dil Pratiği',
                    peakLabel: 'TOPLAM XP',
                    peakValue: xpStr,
                    peakSub: d?.coursesCount ? `${d.coursesCount} Dil Kursu` : 'Kariyer XP',
                    summaryText: streakStr !== '—' ? streakStr : `@${clean}`,
                    stats: [
                        { label: 'AKTİF SERİ', value: streakStr, sub: 'Kesintisiz Gün' },
                        { label: 'TOPLAM XP', value: xpStr, sub: 'Tüm Zamanlar' },
                        { label: 'ANA DİL KURSU', value: d?.topLang || '—', sub: d?.topLangXp ? `${Number(d.topLangXp).toLocaleString('tr-TR')} XP` : 'Öğreniliyor' },
                        { label: 'KURS SAYISI', value: d?.coursesCount ? `${d.coursesCount} Dil` : '—', sub: 'Duolingo Profili' }
                    ],
                    profileUrl: `https://www.duolingo.com/profile/${encodeURIComponent(clean)}`
                };
            }
        },

        // 10. OSU!
        osu: {
            async fetch(kullanici) {
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                const ppStr = d?.pp ? `${Number(d.pp).toLocaleString('tr-TR')} PP` : '—';
                const rankStr = d?.globalRank ? `#${Number(d.globalRank).toLocaleString('tr-TR')}` : ppStr;
                const peakStr = d?.peakRank ? `#${Number(d.peakRank).toLocaleString('tr-TR')}` : rankStr;
                return {
                    handle: `@${d?.username || clean}`,
                    badge: 'OSU! STD',
                    heroLabel: 'PERFORMANS / RANK',
                    heroValue: ppStr !== '—' ? ppStr : rankStr,
                    heroSub: d?.globalRank ? `Global ${rankStr}` : 'Ritim & Aim',
                    peakLabel: 'ZİRVE SIRALAMA',
                    peakValue: peakStr,
                    peakSub: d?.countryRank ? `${d.country || 'Ülke'} #${Number(d.countryRank).toLocaleString('tr-TR')}` : 'Kariyer Zirvesi',
                    summaryText: ppStr !== '—' ? ppStr : `@${clean}`,
                    stats: [
                        { label: 'PERFORMANS (PP)', value: ppStr, sub: 'Toplam PP' },
                        { label: 'GLOBAL RANK', value: rankStr, sub: peakStr !== '—' ? `Peak: ${peakStr}` : 'Dünya Sıralaması' },
                        { label: 'DOĞRULUK (ACC)', value: d?.accuracy || '—', sub: 'Hit Accuracy' },
                        { label: 'OYUN SAYISI', value: d?.playCount ? Number(d.playCount).toLocaleString('tr-TR') : '—', sub: 'Play Count' }
                    ],
                    profileUrl: `https://osu.ppy.sh/users/${encodeURIComponent(clean)}`
                };
            }
        }
    },

    /**
     * Herhangi bir oyun için ham veriyi ve kaydedilmiş mikro-snapshot'ı (snap)
     * Evrensel Root Layout şemasına dönüştürür.
     */
    getNormalizedTrophyData(tur, kullanici, rawData = null, snap = null) {
        const meta = this.katalogOgesiBul(tur) || {
            id: tur,
            tur: tur,
            baslik: tur.toUpperCase(),
            domain: `${tur}.com`,
            accent: '#3b5bdb'
        };
        const adapter = this.ADAPTERS[tur];
        let mergedRaw = rawData || snap?.raw || null;
        if (snap && typeof snap === 'object') {
            mergedRaw = {
                ...(mergedRaw || {}),
                ...(snap.kuyruk ? { secilenKuyruk: snap.kuyruk } : {}),
                ...(snap.sampiyon ? { sampiyon: snap.sampiyon } : {}),
                ...(snap.kostumNo !== undefined ? { kostumNo: snap.kostumNo } : {}),
                ...(snap.rol ? { rol: snap.rol } : {}),
                ...(snap.playstyle ? { playstyle: snap.playstyle } : {}),
                ...(snap.silah ? { silah: snap.silah } : {}),
                ...(snap.skin ? { skin: snap.skin } : {}),
                ...(this.sanitizeHexColor(snap.skinRarityColor) ? { skinRarityColor: this.sanitizeHexColor(snap.skinRarityColor) } : {}),
                ...(this.sanitizeHttpsUrl(snap.silahGorsel) ? { silahGorsel: this.sanitizeHttpsUrl(snap.silahGorsel) } : {}),
                ...(snap.faceitPeak ? { faceitPeak: snap.faceitPeak } : {}),
                ...(snap.premierPeak ? { premierPeak: snap.premierPeak } : {}),
                ...(snap.premierRating ? { premierRating: snap.premierRating } : {}),
                ...(snap.ajan1 ? { ajan1: snap.ajan1 } : {}),
                ...(snap.ajan2 ? { ajan2: snap.ajan2 } : {}),
                ...(snap.ajan3 ? { ajan3: snap.ajan3 } : {}),
                ...(snap.winrate ? { winrate: snap.winrate } : {})
            };
        }
        const mapped = adapter && typeof adapter.map === 'function'
            ? adapter.map(mergedRaw, kullanici)
            : {
                handle: `@${kullanici}`,
                badge: 'AKTİF',
                heroLabel: 'DERECE',
                heroValue: '—',
                peakLabel: 'ZİRVE',
                peakValue: '—',
                summaryText: `@${kullanici}`,
                stats: [],
                profileUrl: `https://${meta.domain}`
            };

        const isPlaceholderVal = (v) => !v || v === '—' || v === 'Profil Bağlı' || v === 'FACEIT' || v === 'CS2' || v === 'Ranked 1v1' || v === 'Belirtilmedi' || String(v).includes('Derecesiz') || String(v).startsWith('#');

        // Snapshot (veya kullanıcı tarafından onaylanmış Aktif/Peak kademesi) birleştirmesi
        const hasMultipleModes = Array.isArray(mapped.modes) && mapped.modes.length > 1;
        if (snap && typeof snap === 'object') {
            const shouldApplySnapAktif = snap.aktif && (
                snap.manualAktif ||
                isPlaceholderVal(mapped.heroValue) ||
                (!hasMultipleModes && !snap.raw)
            );
            if (shouldApplySnapAktif) {
                mapped.heroValue = snap.aktif;
            }
            if (snap.aktifAlt && isPlaceholderVal(mapped.heroSub)) {
                mapped.heroSub = snap.aktifAlt;
            }
            if (snap.peak && (snap.manualPeak || isPlaceholderVal(mapped.peakValue) || mapped.peakValue === mapped.heroValue)) {
                mapped.peakValue = snap.peak;
            }
            // Stat grid içindeki eksik ilk kademe ve zirve kutularını da doldur
            if (Array.isArray(mapped.stats)) {
                if (mapped.stats[0] && isPlaceholderVal(mapped.stats[0].value) && mapped.heroValue && !isPlaceholderVal(mapped.heroValue)) {
                    mapped.stats[0] = { ...mapped.stats[0], value: mapped.heroValue };
                }
                if (mapped.stats[1] && isPlaceholderVal(mapped.stats[1].value) && mapped.peakValue && !isPlaceholderVal(mapped.peakValue)) {
                    mapped.stats[1] = { ...mapped.stats[1], value: mapped.peakValue };
                }
            }
        }

        // Eğer Peak hâlâ boşsa ama Aktif derece biliniyorsa Peak olarak en azından Aktif dereceyi göster
        if (isPlaceholderVal(mapped.peakValue) && !isPlaceholderVal(mapped.heroValue)) {
            mapped.peakValue = mapped.heroValue;
        }

        return {
            tur: meta.tur,
            baslik: meta.baslik,
            alt: meta.alt,
            domain: meta.domain,
            accent: meta.accent || '#3b5bdb',
            faviconUrl: this.getFaviconUrl(meta.domain, 128),
            kullanici,
            ...mapped
        };
    },

    /**
     * Canlı veriden ve opsiyonel manuel kademe seçimlerinden hafif (60 byte) bir snapshot üretir.
     */
    buildSnapshot(tur, kullanici, rawData = null, manualAktif = '', manualPeak = '', kuyruk = '') {
        const norm = this.getNormalizedTrophyData(tur, kullanici, rawData, null);
        const isPlaceholderVal = (v) => !v || v === '—' || v === 'Profil Bağlı' || v === 'FACEIT' || v === 'CS2' || v === 'Ranked 1v1' || v === 'Belirtilmedi' || String(v).includes('Derecesiz') || String(v).startsWith('#');

        const isManualAllowed = (tur === 'brawlhalla');
        const cleanManualAktif = isManualAllowed ? String(manualAktif || '').trim() : '';
        const cleanManualPeak = isManualAllowed ? String(manualPeak || '').trim() : '';

        const aktif = cleanManualAktif || (!isPlaceholderVal(norm.heroValue) ? norm.heroValue : '');
        const peak = isManualAllowed
            ? cleanManualPeak
            : (!isPlaceholderVal(norm.peakValue) ? norm.peakValue : aktif);

        const snap = { ts: Date.now() };
        if (aktif) snap.aktif = aktif;
        if (norm.heroSub) snap.aktifAlt = norm.heroSub;
        if (peak) snap.peak = peak;
        if (cleanManualAktif) snap.manualAktif = true;
        if (cleanManualPeak) snap.manualPeak = true;
        if (kuyruk) snap.kuyruk = kuyruk;
        if (rawData?.region) snap.region = String(rawData.region).toUpperCase();
        if (rawData && typeof rawData === 'object') {
            try {
                snap.raw = JSON.parse(JSON.stringify(rawData));
            } catch {}
        }
        return snap;
    },

    /**
     * Türüne göre canlı veriyi önce sessionStorage önbelleğinden,
     * oturum açıksa 'bright-task' Edge Function köprüsünden, yoksa istemci adaptöründen çeker.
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

        console.log(`[TrophiesManager.canliVeriCek] Başlatılıyor -> Tür: ${normTur}, Kullanıcı: ${kullanici}, Bölge: ${normBolge || 'otomatik'}, Oturum:`, typeof aktifKullaniciOturumu !== 'undefined' && Boolean(aktifKullaniciOturumu));

        // 1. Öncelik: Supabase Edge Function ('bright-task' -> gaming_lookup)
        // Giriş yapılmış oturum varsa token ile gider, ziyaretçiyse anon key ile çağrılır
        if (typeof supabaseClient !== 'undefined' && supabaseClient?.functions) {
            try {
                console.log(`[TrophiesManager.canliVeriCek] Edge Function ('bright-task') çağrılıyor... (${normTur}, ${normBolge || 'auto'})`);
                const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                    body: {
                        action: 'gaming_lookup',
                        tur: normTur,
                        kullanici: String(kullanici).trim(),
                        bolge: normBolge
                    }
                });
                console.log(`[TrophiesManager.canliVeriCek] Edge Function Yanıtı:`, { data, error });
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
    // #endregion
};

if (typeof window !== 'undefined') {
    window.TrophiesManager = TrophiesManager;
    window.GamingManager = TrophiesManager;
    window.canliMonkeytypeVerisiCek = (u) => TrophiesManager.canliMonkeytypeVerisiCek(u);
}
