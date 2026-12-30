import { AppState } from '../state.js';

export const trophiesCatalogPart = {
    CACHE_PREFIX: 'nook_trophy_v2_',
    CACHE_TTL_MS: 15 * 60 * 1000, // 15 dakika

    // #region 1: DİNAMİK FAVICON & YARDIMCI SERVİSLER
    getFaviconUrl(domain, size = 128) {
        if (!domain) return '';
        return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
    },

    /**
     * LoL / TFT / Valorant / Brawlhalla derecelerine göre resmi amblem / afiş URL'si döner
     */
    BRAWLHALLA_RANK_BANNERS: {
        Valhallan: 'assets/images/brawlhalla/ranks/valhallan.png',
        Diamond: 'assets/images/brawlhalla/ranks/diamond.png',
        Platinum: 'assets/images/brawlhalla/ranks/platinum.png',
        Gold: 'assets/images/brawlhalla/ranks/gold.png',
        Silver: 'assets/images/brawlhalla/ranks/silver.png',
        Bronze: 'assets/images/brawlhalla/ranks/bronze.png',
        Tin: 'assets/images/brawlhalla/ranks/tin.png'
    },

    getBrawlhallaTierFromElo(value) {
        if (!value) return '';
        const str = String(value).trim();
        const low = str.toLowerCase();
        if (!low || low.includes('unranked') || low.includes('derecesiz') || low === '—' || low.includes('belirtilmedi') || low.includes('not specified')) return '';
        if (low.includes('valhallan')) return 'Valhallan';
        if (low.includes('diamond') || low.includes('elmas')) return 'Diamond';
        if (low.includes('platinum') || low.includes('platin')) return 'Platinum';
        if (low.includes('gold') || low.includes('altın')) return 'Gold';
        if (low.includes('silver') || low.includes('gümüş')) return 'Silver';
        if (low.includes('bronze') || low.includes('bronz')) return 'Bronze';
        if (low.includes('tin') || low.includes('teneke')) return 'Tin';

        const numMatch = str.replace(/[.,\s](?=\d{3}\b)/g, '').match(/\b(\d{3,4})\b/);
        if (!numMatch) return '';
        const elo = parseInt(numMatch[1], 10);
        if (!Number.isFinite(elo) || elo <= 0) return '';
        if (elo >= 2000) return 'Diamond';
        if (elo >= 1680) return 'Platinum';
        if (elo >= 1390) return 'Gold';
        if (elo >= 1130) return 'Silver';
        if (elo >= 910) return 'Bronze';
        return 'Tin';
    },

    getRankEmblemUrl(tur, tierStr) {
        if (!tierStr) return '';
        const clean = String(tierStr).toLowerCase().trim();
        if (clean.includes('unranked') || clean.includes('derecesiz')) return '';

        if (tur === 'brawlhalla') {
            const tier = this.getBrawlhallaTierFromElo(tierStr);
            return tier ? (this.BRAWLHALLA_RANK_BANNERS[tier] || '') : '';
        }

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

        if (tur !== 'lol' && tur !== 'tft') return '';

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

        // Orijinal detaylı LoL/TFT dereceli amblemi (CommunityDragon)
        return `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-${tierKey}.png`;
    },

    _valorantGameModesCache: null,

    /**
     * Valorant API üzerinden oyun modlarını ve resmi displayIcon görsellerini çeker (önbellekli)
     */
    async getValorantGameModes() {
        if (this._valorantGameModesCache && this._valorantGameModesCache.length > 0) {
            return this._valorantGameModesCache;
        }
        try {
            const res = await fetch('https://valorant-api.com/v1/gamemodes');
            if (res.ok) {
                const json = await res.json();
                if (json && Array.isArray(json.data)) {
                    const list = json.data
                        .filter(m => m && m.displayIcon)
                        .map(m => ({
                            uuid: m.uuid || '',
                            name: String(m.displayName || '').toLowerCase(),
                            assetPath: String(m.assetPath || '').toLowerCase(),
                            icon: m.displayIcon
                        }));
                    if (list.length > 0) {
                        this._valorantGameModesCache = list;
                        return list;
                    }
                }
            }
        } catch (e) {
            console.warn('[TrophiesManager] Valorant gamemodes fetch failed:', e);
        }
        return [];
    },

    /**
     * Oyun moduna göre resmi ikon URL'si döner (yoksa boş string -> SVG fallback)
     */
    getGameModeIconUrl(tur, modeStr) {
        if (!modeStr) return '';
        const normTur = String(tur || '').toLowerCase().trim();
        const clean = String(modeStr).toLowerCase().trim();

        if (normTur === 'lol') {
            let key = '';
            if (clean.includes('aram')) key = 'aram';
            else if (clean.includes('arena')) key = 'cherry';
            else if (clean.includes('sürü') || clean.includes('swarm')) key = 'strawberry';
            else if (clean.includes('nexus')) key = 'nexusblitz';
            else if (clean.includes('urf')) key = 'urf';
            else if (clean.includes('one for all') || clean.includes('birimiz')) key = 'oneforall';
            else if (clean.includes('spellbook') || clean.includes('ulti büyü')) key = 'ultbook';
            else if (
                clean.includes('sihirdar') || clean.includes('solo') || clean.includes('flex') ||
                clean.includes('dereceli') || clean.includes('swiftplay') || clean.includes('hızlı')
            ) key = 'classic_sru';
            if (!key) return '';
            return `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/content/src/leagueclient/gamemodeassets/${key}/img/game-select-icon-active.png`;
        }

        if (normTur === 'valorant') {
            const list = this._valorantGameModesCache;
            if (!Array.isArray(list) || list.length === 0) return '';
            const findByPath = (substr) => list.find(m => m.assetPath.includes(substr))?.icon || '';
            if (clean.includes('takımlı ölüm') || clean.includes('team deathmatch')) return findByPath('teamdeathmatch');
            if (clean.includes('ölüm kalım') || clean.includes('deathmatch')) return findByPath('/deathmatch/');
            if (clean.includes('spike')) return findByPath('quickbomb');
            if (clean.includes('tam gaz') || clean.includes('swiftplay')) return findByPath('swiftplay');
            if (clean.includes('tırmanış') || clean.includes('escalation') || clean.includes('kopya')) return findByPath('gungame');
            if (clean.includes('rekabetçi') || clean.includes('competitive') || clean.includes('derecesiz') || clean.includes('unrated') || clean.includes('premier')) {
                return findByPath('/bomb/');
            }
            return '';
        }

        if (normTur === 'cs2' || normTur === 'faceit') {
            if (clean.includes('faceit')) return this.getFaviconUrl('faceit.com', 64);
            return '';
        }

        if (normTur === 'tft') {
            return 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/content/src/leagueclient/gamemodeassets/tft/img/game-select-icon-active.png';
        }

        return '';
    },

    /**
     * Oyun modu ikonu yüklenemediğinde veya diğer oyunlarda kullanılacak tema uyumlu SVG ikon
     */
    getGameModeFallbackSvg(modeStr) {
        const clean = String(modeStr || '').toLowerCase().trim();
        const base = 'viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
        if (clean.includes('aram')) {
            return `<svg ${base}><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"></path><circle cx="12" cy="12" r="2.2"></circle></svg>`;
        }
        if (clean.includes('arena')) {
            return `<svg ${base}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>`;
        }
        if (clean.includes('urf') || clean.includes('swiftplay') || clean.includes('hızlı') || clean.includes('hyper roll') || clean.includes('hiper yenileme')) {
            return `<svg ${base}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
        }
        if (clean.includes('solo') || clean.includes('flex') || clean.includes('dereceli') || clean.includes('ranked')) {
            return `<svg ${base}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>`;
        }
        if (clean.includes('one for all') || clean.includes('birimiz') || clean.includes('double up') || clean.includes('muhteşem ikili')) {
            return `<svg ${base}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
        }
        if (clean.includes('spellbook') || clean.includes('ulti büyü') || clean.includes('revival') || clean.includes('diriliş')) {
            return `<svg ${base}><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z"></path></svg>`;
        }
        if (clean.includes('sihirdar') || clean.includes('nexus')) {
            return `<svg ${base}><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"></polygon><line x1="9" y1="3" x2="9" y2="18"></line><line x1="15" y1="6" x2="15" y2="21"></line></svg>`;
        }
        if (clean.includes('premier')) {
            return `<svg ${base}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
        }
        if (clean.includes('yoldaş') || clean.includes('wingman')) {
            return `<svg ${base}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
        }
        if (clean.includes('ölüm') || clean.includes('deathmatch')) {
            return `<svg ${base}><circle cx="12" cy="12" r="9"></circle><line x1="22" y1="12" x2="18" y2="12"></line><line x1="6" y1="12" x2="2" y2="12"></line><line x1="12" y1="6" x2="12" y2="2"></line><line x1="12" y1="22" x2="12" y2="18"></line></svg>`;
        }
        if (clean.includes('silah yarışı') || clean.includes('arms race') || clean.includes('escalation') || clean.includes('tırmanış')) {
            return `<svg ${base}><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>`;
        }
        if (clean.includes('rekabetçi') || clean.includes('competitive')) {
            return `<svg ${base}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
        }
        if (clean.includes('basit') || clean.includes('casual') || clean.includes('derecesiz') || clean.includes('unrated')) {
            return `<svg ${base}><circle cx="12" cy="12" r="9"></circle><path d="M9 12l2 2 4-4"></path></svg>`;
        }
        if (clean.includes('spike')) {
            return `<svg ${base}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
        }
        if (clean.includes('taiko')) {
            return `<svg ${base}><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="3" x2="12" y2="21"></line><circle cx="8" cy="12" r="1.4" fill="currentColor" stroke="none"></circle><circle cx="16" cy="12" r="1.4" fill="currentColor" stroke="none"></circle></svg>`;
        }
        if (clean.includes('catch') || clean.includes('fruits')) {
            return `<svg ${base}><circle cx="12" cy="7" r="2.6"></circle><path d="M5 14a7 7 0 0 0 14 0"></path><line x1="4" y1="14" x2="20" y2="14"></line></svg>`;
        }
        if (clean.includes('mania')) {
            return `<svg ${base}><rect x="4" y="6" width="3" height="12" rx="1"></rect><rect x="8.8" y="9" width="3" height="9" rx="1"></rect><rect x="13.6" y="4" width="3" height="14" rx="1"></rect><rect x="18.4" y="10" width="2.4" height="8" rx="1"></rect></svg>`;
        }
        if (clean.includes('osu')) {
            return `<svg ${base}><circle cx="12" cy="12" r="9.2"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"></circle></svg>`;
        }
        return `<svg ${base}><rect x="2" y="6" width="20" height="12" rx="3"></rect><path d="M6 12h4M8 10v4"></path><circle cx="15" cy="11" r="1"></circle><circle cx="17.5" cy="13" r="1"></circle></svg>`;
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
        const lang = (typeof window !== 'undefined' && window.I18n?.getLang?.() === 'en') ? 'en' : 'tr';
        const ddLocale = lang === 'en' ? 'en_US' : 'tr_TR';
        if (this._championListCache && this._championListCache.length > 0 && this._championListLocale === ddLocale) {
            return this._championListCache;
        }
        try {
            const version = await this.getDDragonVersion();
            const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/${ddLocale}/champion.json`);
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
                    }).sort((a, b) => a.name.localeCompare(b.name, lang));

                    this._championListCache = list;
                    this._championListLocale = ddLocale;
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
    // Brawlhalla statik Legend (karakter + 2 silah) ve popüler harita listeleri
    BRAWLHALLA_LEGENDS: [
        { name: 'Ada', w1: 'Blasters', w2: 'Spear' },
        { name: 'Arcadia', w1: 'Spear', w2: 'Greatsword' },
        { name: 'Artemis', w1: 'Rocket Lance', w2: 'Scythe' },
        { name: 'Asuri', w1: 'Katars', w2: 'Sword' },
        { name: 'Azoth', w1: 'Bow', w2: 'Axe' },
        { name: 'Barraxa', w1: 'Axe', w2: 'Blasters' },
        { name: 'Bödvar', w1: 'Hammer', w2: 'Sword' },
        { name: 'Brynn', w1: 'Axe', w2: 'Spear' },
        { name: 'Caspian', w1: 'Gauntlets', w2: 'Katars' },
        { name: 'Cassidy', w1: 'Blasters', w2: 'Hammer' },
        { name: 'Cross', w1: 'Blasters', w2: 'Gauntlets' },
        { name: 'Diana', w1: 'Bow', w2: 'Blasters' },
        { name: 'Dusk', w1: 'Spear', w2: 'Orb' },
        { name: 'Ember', w1: 'Bow', w2: 'Katars' },
        { name: 'Ezio', w1: 'Sword', w2: 'Orb' },
        { name: 'Fait', w1: 'Scythe', w2: 'Orb' },
        { name: 'Gnash', w1: 'Hammer', w2: 'Spear' },
        { name: 'Hattori', w1: 'Sword', w2: 'Spear' },
        { name: 'Imugi', w1: 'Axe', w2: 'Greatsword' },
        { name: 'Isaiah', w1: 'Cannon', w2: 'Blasters' },
        { name: 'Jaeyun', w1: 'Sword', w2: 'Greatsword' },
        { name: 'Jhala', w1: 'Axe', w2: 'Sword' },
        { name: 'Jiro', w1: 'Sword', w2: 'Scythe' },
        { name: 'Kaya', w1: 'Spear', w2: 'Bow' },
        { name: 'King Zuva', w1: 'Hammer', w2: 'Battle Boots' },
        { name: 'Koji', w1: 'Bow', w2: 'Sword' },
        { name: 'Kor', w1: 'Gauntlets', w2: 'Hammer' },
        { name: 'Lin Fei', w1: 'Katars', w2: 'Cannon' },
        { name: 'Loki', w1: 'Katars', w2: 'Scythe' },
        { name: 'Lord Vraxx', w1: 'Rocket Lance', w2: 'Blasters' },
        { name: 'Lucien', w1: 'Katars', w2: 'Blasters' },
        { name: 'Magyar', w1: 'Hammer', w2: 'Greatsword' },
        { name: 'Mako', w1: 'Katars', w2: 'Greatsword' },
        { name: 'Mirage', w1: 'Scythe', w2: 'Spear' },
        { name: 'Mordex', w1: 'Scythe', w2: 'Gauntlets' },
        { name: 'Munin', w1: 'Bow', w2: 'Scythe' },
        { name: 'Nix', w1: 'Scythe', w2: 'Blasters' },
        { name: 'Onyx', w1: 'Gauntlets', w2: 'Cannon' },
        { name: 'Orion', w1: 'Rocket Lance', w2: 'Spear' },
        { name: 'Petra', w1: 'Gauntlets', w2: 'Orb' },
        { name: 'Priya', w1: 'Chakram', w2: 'Sword' },
        { name: 'Queen Nai', w1: 'Spear', w2: 'Katars' },
        { name: 'Ragnir', w1: 'Katars', w2: 'Axe' },
        { name: 'Ransom', w1: 'Chakram', w2: 'Bow' },
        { name: 'Rayman', w1: 'Gauntlets', w2: 'Axe' },
        { name: 'Red Raptor', w1: 'Orb', w2: 'Battle Boots' },
        { name: 'Reno', w1: 'Blasters', w2: 'Orb' },
        { name: 'Roland', w1: 'Rocket Lance', w2: 'Sword' },
        { name: 'Scarlet', w1: 'Hammer', w2: 'Rocket Lance' },
        { name: 'Sentinel', w1: 'Hammer', w2: 'Katars' },
        { name: 'Seven', w1: 'Spear', w2: 'Cannon' },
        { name: 'Sidra', w1: 'Cannon', w2: 'Sword' },
        { name: 'Teros', w1: 'Axe', w2: 'Hammer' },
        { name: 'Tezca', w1: 'Gauntlets', w2: 'Battle Boots' },
        { name: 'Thatch', w1: 'Sword', w2: 'Blasters' },
        { name: 'Thea', w1: 'Battle Boots', w2: 'Rocket Lance' },
        { name: 'Thor', w1: 'Hammer', w2: 'Orb' },
        { name: 'Ulgrim', w1: 'Axe', w2: 'Rocket Lance' },
        { name: 'Val', w1: 'Gauntlets', w2: 'Sword' },
        { name: 'Vector', w1: 'Rocket Lance', w2: 'Bow' },
        { name: 'Vivi', w1: 'Blasters', w2: 'Battle Boots' },
        { name: 'Volkov', w1: 'Axe', w2: 'Scythe' },
        { name: 'Wu Shang', w1: 'Gauntlets', w2: 'Spear' },
        { name: 'Xull', w1: 'Cannon', w2: 'Axe' },
        { name: 'Yumiko', w1: 'Bow', w2: 'Hammer' },
        { name: 'Zariel', w1: 'Gauntlets', w2: 'Bow' }
    ],

    BRAWLHALLA_WEAPON_ICONS: {
        'Hammer': '<path d="M5 6h10l2 2-2 2H5V6z"/><path d="M10 10v10"/>',
        'Sword': '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/>',
        'Blasters': '<path d="M4 10h12l2 2-2 2H9l-1 5H5l1-5H4v-4z"/><path d="M18 11h3"/>',
        'Rocket Lance': '<path d="M4 20l14-14"/><path d="M13 5l6 6"/><path d="M4 14l6 6"/>',
        'Spear': '<path d="M4 20L19 5"/><path d="M15 4l5 1-1 5"/>',
        'Katars': '<path d="M6 19l5-10 2 2-5 10"/><path d="M12 19l5-10 2 2-5 10"/>',
        'Axe': '<path d="M12 4v16"/><path d="M12 5c4 0 7 2 7 5s-3 5-7 5"/>',
        'Bow': '<path d="M7 4c6 4 6 12 0 16"/><path d="M7 4v16"/><path d="M4 12h15"/><path d="M16 9l3 3-3 3"/>',
        'Gauntlets': '<path d="M7 11V7a2 2 0 0 1 4 0v2"/><path d="M11 9V6a2 2 0 0 1 4 0v3"/><path d="M7 11v5a4 4 0 0 0 8 0v-5"/><path d="M5 12h2"/>',
        'Scythe': '<path d="M6 20L14 5"/><path d="M14 5c4 0 6 2 6 5-2-1-4-1.5-7-1"/>',
        'Cannon': '<rect x="3" y="9" width="14" height="7" rx="3"/><path d="M17 11h4v3h-4"/><circle cx="7" cy="18" r="2"/>',
        'Orb': '<circle cx="12" cy="12" r="7"/><path d="M5 12h14"/><path d="M12 5a10 10 0 0 1 0 14"/>',
        'Greatsword': '<path d="M17 3l4 4-11 11-4-4L17 3z"/><path d="M5 15l4 4"/><path d="M3 21l3-3"/>',
        'Battle Boots': '<path d="M8 5h5v8l6 2v4H6v-4l2-2V5z"/>',
        'Chakram': '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'
    },

    BRAWLHALLA_WEAPON_ICON_FILES: {
        'Hammer': 'hammer.png',
        'Sword': 'sword.png',
        'Blasters': 'blasters.png',
        'Rocket Lance': 'rocket-lance.png',
        'Spear': 'spear.png',
        'Katars': 'katars.png',
        'Axe': 'axe.png',
        'Bow': 'bow.png',
        'Gauntlets': 'gauntlets.png',
        'Scythe': 'scythe.png',
        'Cannon': 'cannon.png',
        'Orb': 'orb.png',
        'Greatsword': 'greatsword.png',
        'Battle Boots': 'battle-boots.png',
        'Chakram': 'chakram.png'
    },

    getBrawlhallaWeaponIconUrl(weaponName) {
        const file = this.BRAWLHALLA_WEAPON_ICON_FILES?.[String(weaponName || '').trim()] || '';
        return file ? `assets/images/brawlhalla/weapons/${file}` : '';
    },

    getBrawlhallaWeaponIconSvg(weaponName) {
        const path = this.BRAWLHALLA_WEAPON_ICONS?.[String(weaponName || '').trim()] || '';
        if (!path) return '';
        return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="bento-bh-weapon-svg" aria-hidden="true">${path}</svg>`;
    },

    _bhMediaCache: {},

    async fetchBrawlhallaLegendMedia(legendName) {
        const clean = String(legendName || '').trim();
        if (!clean) return { portrait: '', skins: [] };
        const cacheKey = clean.toLowerCase();
        if (this._bhMediaCache[cacheKey]) return this._bhMediaCache[cacheKey];

        const storageKey = `nook_bh_media_v2_${cacheKey}`;
        try {
            const stored = localStorage.getItem(storageKey);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed && parsed.ts && (Date.now() - parsed.ts) < 7 * 24 * 3600 * 1000 && parsed.data) {
                    this._bhMediaCache[cacheKey] = parsed.data;
                    return parsed.data;
                }
            }
        } catch {}

        const result = { portrait: '', skins: [] };
        const wikiTitle = clean.replace(/\s+/g, '_');
        const allowedCdn = (u) => typeof u === 'string' && (
            u.startsWith('https://static.wikia.nocookie.net/') ||
            u.startsWith('https://brawlhalla.wiki.gg/')
        );
        const uiJunkRe = /(^coin_|^icon_|^eventicon_|^battlepass_|^epic_bg_|^color_|logo|avatar|sidekick|ko_|podium|banner|weapon|stance|stats|emote|sig_|^ani)/i;

        const fetchFromWiki = async (apiBase) => {
            // 1) Varsayılan portre
            if (!result.portrait) {
                try {
                    const pUrl = `${apiBase}?action=query&titles=${encodeURIComponent(`File:${wikiTitle}.png|File:${wikiTitle}_Portrait.png`)}&prop=imageinfo&iiprop=url&format=json&origin=*`;
                    const pRes = await fetch(pUrl);
                    if (pRes.ok) {
                        const pJson = await pRes.json();
                        for (const p of Object.values(pJson?.query?.pages || {})) {
                            const u = p?.imageinfo?.[0]?.url;
                            if (allowedCdn(u)) {
                                result.portrait = u;
                                break;
                            }
                        }
                    }
                } catch {}
            }

            // 2) "List of Skins" bölümündeki gerçek kostüm dosyaları (renk varyantları YOK)
            if (result.skins.length === 0) {
                try {
                    const secUrl = `${apiBase}?action=parse&page=${encodeURIComponent(wikiTitle)}&prop=sections&format=json&origin=*`;
                    const secRes = await fetch(secUrl);
                    if (!secRes.ok) return;
                    const secJson = await secRes.json();
                    const skinSec = (secJson?.parse?.sections || []).find(s => /list of skins/i.test(String(s?.line || '')));
                    if (!skinSec?.index) return;

                    const imgListUrl = `${apiBase}?action=parse&page=${encodeURIComponent(wikiTitle)}&section=${encodeURIComponent(skinSec.index)}&prop=images&format=json&origin=*`;
                    const imgListRes = await fetch(imgListUrl);
                    if (!imgListRes.ok) return;
                    const imgListJson = await imgListRes.json();
                    const files = (imgListJson?.parse?.images || [])
                        .filter(f => /\.(png|webp)$/i.test(f) && !uiJunkRe.test(f));

                    if (files.length === 0) return;

                    const seen = new Set();
                    for (let i = 0; i < files.length; i += 40) {
                        const chunk = files.slice(i, i + 40);
                        const titlesParam = chunk.map(f => `File:${f}`).join('|');
                        const infoUrl = `${apiBase}?action=query&titles=${encodeURIComponent(titlesParam)}&prop=imageinfo&iiprop=url&format=json&origin=*`;
                        const infoRes = await fetch(infoUrl);
                        if (!infoRes.ok) continue;
                        const infoJson = await infoRes.json();
                        for (const p of Object.values(infoJson?.query?.pages || {})) {
                            const title = String(p?.title || '').replace(/^File:/i, '');
                            const u = p?.imageinfo?.[0]?.url;
                            if (!allowedCdn(u) || !/\.(png|webp)$/i.test(title) || uiJunkRe.test(title)) continue;
                            const base = title.replace(/\.(png|webp)$/i, '').replace(/_/g, ' ').trim();
                            if (!base || seen.has(base.toLowerCase())) continue;
                            if (base.toLowerCase() === clean.toLowerCase()) {
                                if (!result.portrait) result.portrait = u;
                                continue;
                            }
                            seen.add(base.toLowerCase());
                            result.skins.push({ name: base.slice(0, 60), url: u });
                        }
                    }
                } catch {}
            }
        };

        // Önce Fandom (hızlı CDN), eksikse güncel brawlhalla.wiki.gg (Priya, King Zuva vb.)
        await fetchFromWiki('https://brawlhalla.fandom.com/api.php');
        if (!result.portrait || result.skins.length === 0) {
            await fetchFromWiki('https://brawlhalla.wiki.gg/api.php');
        }

        if (result.portrait || result.skins.length > 0) {
            this._bhMediaCache[cacheKey] = result;
            try {
                localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data: result }));
            } catch {}
        }
        return result;
    },

    getBrawlhallaLegendData(name) {
        const clean = String(name || '').trim().toLowerCase();
        if (!clean || !Array.isArray(this.BRAWLHALLA_LEGENDS)) return null;
        return this.BRAWLHALLA_LEGENDS.find(l => l.name.toLowerCase() === clean) || null;
    },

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
        const lang = (typeof window !== 'undefined' && window.I18n?.getLang?.() === 'en') ? 'en' : 'tr';
        const valLocale = lang === 'en' ? 'en-US' : 'tr-TR';
        if (this._valorantAgentsCache && this._valorantAgentsCache.length > 0 && this._valorantAgentsLocale === valLocale) {
            return this._valorantAgentsCache;
        }
        try {
            const res = await fetch(`https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=${valLocale}`);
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
                        .sort((a, b) => a.name.localeCompare(b.name, lang));

                    this._valorantAgentsCache = list;
                    this._valorantAgentsLocale = valLocale;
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

    // CS2 Vitrin Seçenekleri (Oyun Tarzı Tagleri, Haritalar & Silah API)
    CS2_PLAYSTYLES: ['Agresif', 'Taktisyen', 'AWP Player', 'Clutch', 'MVP', 'Entry', 'Lurker', 'Support'],
    CS2_MAPS: ['Mirage', 'Dust II', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Vertigo', 'Train', 'Overpass'],
    VALORANT_ROLES: ['Düellocu', 'Kontrol Uzmanı', 'Öncü', 'Gözcü', 'Flex'],
    LOL_ROLES: ['Top', 'Jungle', 'Mid', 'ADC', 'Support', 'Fill'],

    OSU_MODS: ['HD', 'DT', 'NC', 'HR', 'FL', 'EZ', 'SD', 'PF', 'HT', 'SO', 'NF'],
    OSU_PLAYMODES: [
        { id: 'osu', label: 'osu!standard', short: 'STD' },
        { id: 'taiko', label: 'osu!taiko', short: 'TAIKO' },
        { id: 'fruits', label: 'osu!catch', short: 'CTB' },
        { id: 'mania', label: 'osu!mania', short: 'MANIA' }
    ],
    OSU_GEAR_PRESETS: [
        'Tablet + KB',
        'Mouse + KB',
        'Grafik Tablet',
        'Tablet',
        'Mouse'
    ],

    getOsuGearPresets() {
        const isEn = typeof window !== 'undefined' && window.I18n?.getLang?.() === 'en';
        if (isEn) {
            return [
                'Tablet + KB',
                'Mouse + KB',
                'Graphics Tablet',
                'Tablet',
                'Mouse'
            ];
        }
        return [...this.OSU_GEAR_PRESETS];
    },

    getOsuPlaymodeLabel(modeId) {
        const key = String(modeId || '').toLowerCase().trim();
        const found = this.OSU_PLAYMODES.find(m => m.id === key || m.label.toLowerCase() === key);
        return found ? found.label : 'osu!standard';
    },

    getOsuPlaymodeShort(modeId) {
        const key = String(modeId || '').toLowerCase().trim();
        const found = this.OSU_PLAYMODES.find(m => m.id === key || m.label.toLowerCase() === key);
        return found ? found.short : 'STD';
    },

    getOsuPlaymodeId(labelOrId) {
        const key = String(labelOrId || '').toLowerCase().trim();
        if (key === 'taiko' || key.includes('taiko')) return 'taiko';
        if (key === 'fruits' || key.includes('catch') || key === 'ctb') return 'fruits';
        if (key === 'mania' || key.includes('mania')) return 'mania';
        return 'osu';
    },

    getOsuBeatmapCoverUrl(beatmapsetId) {
        const clean = String(beatmapsetId || '').replace(/[^\d]/g, '').slice(0, 12);
        return clean ? `https://assets.ppy.sh/beatmaps/${clean}/covers/card@2x.jpg` : '';
    },

    getOsuBeatmapCoverFallbackUrl(beatmapsetId) {
        const clean = String(beatmapsetId || '').replace(/[^\d]/g, '').slice(0, 12);
        return clean ? `https://assets.ppy.sh/beatmaps/${clean}/covers/cover.jpg` : '';
    },

    getOsuBeatmapUrl(beatmapsetId, beatmapId = '', playmode = 'osu') {
        const setId = String(beatmapsetId || '').replace(/[^\d]/g, '').slice(0, 12);
        if (!setId) return '';
        const mapId = String(beatmapId || '').replace(/[^\d]/g, '').slice(0, 12);
        const safeMode = this.getOsuPlaymodeId(playmode);
        return mapId
            ? `https://osu.ppy.sh/beatmapsets/${setId}#${safeMode}/${mapId}`
            : `https://osu.ppy.sh/beatmapsets/${setId}`;
    },

    parseOsuBeatmapUrl(rawUrl) {
        const str = String(rawUrl || '').trim();
        if (!str) return null;
        const setMatch = str.match(/osu\.ppy\.sh\/beatmapsets\/(\d{1,12})(?:#(osu|taiko|fruits|mania)\/(\d{1,12}))?/i);
        if (setMatch) {
            return {
                beatmapsetId: setMatch[1],
                playmode: setMatch[2] ? setMatch[2].toLowerCase() : 'osu',
                beatmapId: setMatch[3] || ''
            };
        }
        const bMatch = str.match(/osu\.ppy\.sh\/b\/(\d{1,12})/i);
        if (bMatch) {
            return { beatmapsetId: '', playmode: 'osu', beatmapId: bMatch[1] };
        }
        return null;
    },

    formatDomainBadge(rawUrl) {
        const safe = this.sanitizeHttpsUrl(rawUrl);
        if (!safe) return '';
        try {
            return new URL(safe).hostname.replace(/^www\./i, '');
        } catch {
            return '';
        }
    },

    CS2_WEAPONS: [
        { name: 'AK-47', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_ak47.png' },
        { name: 'AWP', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_awp.png' },
        { name: 'M4A1-S', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_m4a1_silencer.png' },
        { name: 'M4A4', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_m4a1.png' },
        { name: 'Desert Eagle', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_deagle.png' },
        { name: 'USP-S', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_usp_silencer.png' },
        { name: 'Glock-18', image: 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/images/econ/weapons/base_weapons/weapon_glock.png' }
    ],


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
            apiSupported: true,
            availableModules: ['rank', 'peak', 'val_agents', 'stat', 'mode', 'note'],
            statPresets: ['Winrate', 'K/D', 'HS %', 'ACS', 'Oynama Süresi', 'Maç Sayısı'],
            modePresets: [
                'Rekabetçi',
                'Derecesiz',
                'Premier',
                'Tam Gaz',
                "Spike'a Hücum",
                'Ölüm Kalım',
                'Takımlı Ölüm Kalım',
                'Tırmanış',
                'Özel Oyun'
            ],
            defaultBlocks: [
                { id: 'b_val_rank', type: 'rank', span: 3, label: 'Güncel Derece', value: '' },
                { id: 'b_val_peak', type: 'peak', span: 3, label: 'Zirve', value: '' },
                { id: 'b_val_agents', type: 'val_agents', span: 6, label: 'Vitrin Ajanları', value: '', meta: { agents: [] } }
            ],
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
            apiSupported: true,
            availableModules: ['rank', 'peak', 'stat', 'lol_champion', 'mode', 'note'],
            statPresets: ['Winrate', 'KDA', 'CS/dk', 'Oynama Süresi', 'Maç Sayısı'],
            modePresets: [
                'Solo/Duo',
                'Flex 5v5',
                'Sihirdar Vadisi',
                'Hızlı Oyun',
                'ARAM',
                'Arena',
                'URF / ARURF',
                'Birimiz Hepimiz İçin',
                'Nexus Blitz',
                'Ulti Büyü Kitabı',
                'Sürü',
                'Özel Oyun'
            ],
            defaultBlocks: [
                { id: 'b_lol_solo', type: 'rank', span: 3, label: 'Solo / Duo', value: '', meta: { queue: 'solo' } },
                { id: 'b_lol_peak', type: 'peak', span: 3, label: 'Zirve', value: '' },
                { id: 'b_lol_wr', type: 'stat', span: 3, label: 'Winrate', value: '' },
                { id: 'b_lol_flex', type: 'rank', span: 3, label: 'Flex 5v5', value: '', meta: { queue: 'flex' } },
                { id: 'b_lol_champ', type: 'lol_champion', span: 6, label: 'Vitrin Şampiyonu', value: 'Morgana', sub: 'Support', meta: { champId: 'Morgana', skinNum: '0', role: 'support' } }
            ],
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
            apiSupported: true,
            availableModules: ['rank', 'peak', 'cs2_weapon', 'stat', 'main', 'mode', 'note'],
            statPresets: ['K/D', 'HS %', 'Winrate', 'ADR', 'Oynama Süresi', 'Maç Sayısı'],
            modePresets: [
                'FACEIT',
                'Premier',
                'Rekabetçi',
                'Yoldaş',
                'Basit Eğlence',
                'Ölüm Maçı',
                'Silah Yarışı',
                'Topluluk Sunucusu'
            ],
            defaultBlocks: [
                { id: 'b_cs2_faceit', type: 'rank', span: 3, label: 'FACEIT', value: '', meta: { queue: 'faceit' } },
                { id: 'b_cs2_peak', type: 'peak', span: 3, label: 'Zirve', value: '' },
                { id: 'b_cs2_kd', type: 'stat', span: 2, label: 'K/D', value: '' },
                { id: 'b_cs2_hs', type: 'stat', span: 2, label: 'HS %', value: '' },
                { id: 'b_cs2_wr', type: 'stat', span: 2, label: 'Winrate', value: '' },
                { id: 'b_cs2_weapon', type: 'cs2_weapon', span: 6, label: 'Favori Silah', value: 'AK-47', meta: { weapon: 'AK-47', skin: '', playstyle: 'Agresif' } }
            ],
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
            comingSoon: true,
            apiSupported: false,
            availableModules: ['rank', 'peak', 'stat', 'main', 'mode', 'note'],
            statPresets: ['Winrate', 'İlk 4 %', 'Ort. Sıra', 'Oynama Süresi', 'Maç Sayısı'],
            modePresets: [
                'Dereceli',
                'Normal',
                'Muhteşem İkili',
                'Hiper Yenileme',
                "Tocker'ın Sınavı",
                'Diriliş',
                'Özel Oyun'
            ],
            defaultBlocks: [
                { id: 'b_tft_std', type: 'rank', span: 3, label: 'Standart', value: '', meta: { queue: 'standard' } },
                { id: 'b_tft_peak', type: 'peak', span: 3, label: 'Zirve', value: '' },
                { id: 'b_tft_dbl', type: 'rank', span: 3, label: 'Double Up', value: '', meta: { queue: 'double' } },
                { id: 'b_tft_wr', type: 'stat', span: 3, label: 'Winrate', value: '' }
            ],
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
            alt: '1v1 & 2v2 Sezon Zirvesi, manuel kariyer Peak afişleri ve 2v2 Duo vitrini',
            domain: 'brawlhalla.com',
            accent: '#3bc9db',
            kategori: 'dovus',
            kategoriBaslik: 'Dövüş & Platform',
            girdiTipi: 'brawlhalla_id',
            girdiEtiket: 'Brawlhalla ID veya Steam64 ID',
            placeholder: 'Brawlhalla ID veya Steam64 ID',
            ornek: '76561198000000000',
            comingSoon: false,
            apiSupported: true,
            availableModules: ['bh_solo', 'bh_duo', 'bh_weapons', 'stat', 'mode', 'note'],
            statPresets: ['Winrate', 'Galibiyet', 'Oynama Süresi', 'Maç Sayısı', 'Sıralama'],
            modePresets: ['1v1 Ranked', '2v2 Ranked', 'Experimental 1v1', 'Friendly 2v2', 'Strikeout', 'Morph', 'Free-For-All', 'Kung Foot'],
            defaultBlocks: [
                { id: 'b_bh_duo', type: 'bh_duo', span: 6, label: '2v2 Duo Vitrini', value: '' },
                { id: 'b_bh_solo', type: 'bh_solo', span: 6, label: '1v1 Vitrini', value: '' },
                { id: 'b_bh_weapons', type: 'bh_weapons', span: 3, label: 'Favori Silahlar', value: '' }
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
            apiSupported: true,
            availableModules: ['rank', 'peak', 'osu_beatmap', 'stat', 'main', 'mode', 'playtime', 'note'],
            statPresets: ['Toplam PP', 'Oyun Sayısı', 'Doğruluk', 'Ülke Sırası', 'SS/S Sayıları', 'Max Kombo'],
            modePresets: ['osu!standard', 'osu!taiko', 'osu!catch', 'osu!mania'],
            defaultBlocks: [
                { type: 'rank', span: 3, label: 'Global Rank', value: '', meta: { variant: 'dual', metricKey: 'osu_rank' } },
                { type: 'stat', span: 3, label: 'Toplam PP', value: '', meta: { metricKey: 'osu_pp' } },
                { type: 'osu_beatmap', span: 6, label: 'Best Play', value: '', meta: { variant: 'best_play', metricKey: 'osu_best_play' } }
            ],
            comingSoon: false,
            tiers: [
                'Top 100 Global', '3 Digit (#100 - #999)', '4 Digit (#1K - #9.9K)',
                '5 Digit (#10K - #99K)', '6 Digit', '15.000+ PP', '10.000+ PP',
                '7.500+ PP', '5.000+ PP', '3.000+ PP'
            ]
        }
    ],

    // 3. Adımda kurulan Widgets kanadı kataloğu (Monkeytype, Chess.com, Lichess, Duolingo)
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
            apiSupported: true,
            availableModules: ['metric', 'chips', 'note'],
            defaultBlocks: [
                { type: 'metric', span: 3, label: '15 Saniye', value: '', meta: { variant: 'emblem', icon: 'keyboard', metricKey: 'time_15' } },
                { type: 'metric', span: 3, label: 'Peak WPM', value: '', meta: { variant: 'peak', icon: 'star', metricKey: 'peak_wpm' } },
                { type: 'metric', span: 3, label: '60 Saniye', value: '', meta: { variant: 'default', icon: 'clock', metricKey: 'time_60' } },
                { type: 'metric', span: 3, label: 'Aktif Seri', value: '', meta: { variant: 'default', icon: 'flame', metricKey: 'streak' } }
            ],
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
            apiSupported: true,
            availableModules: ['metric', 'chips', 'note'],
            defaultBlocks: [
                { type: 'metric', span: 3, label: 'Rapid', value: '', meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } },
                { type: 'metric', span: 3, label: 'Zirve', value: '', meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } },
                { type: 'metric', span: 3, label: 'Blitz', value: '', meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } },
                { type: 'metric', span: 3, label: 'Galibiyet', value: '', meta: { variant: 'default', icon: 'trophy', metricKey: 'wins' } }
            ],
            comingSoon: false
        },
        {
            id: 'lichess',
            tur: 'lichess',
            baslik: 'Lichess',
            alt: 'Açık kaynak satranç: Rapid, Blitz, Bullet ve Puzzle canlı eloları',
            domain: 'lichess.org',
            accent: '#94a3b8',
            kategori: 'strateji',
            kategoriBaslik: 'Strateji & Zeka',
            girdiTipi: 'username',
            girdiEtiket: 'Lichess Kullanıcı Adı',
            placeholder: 'kullanıcı_adı',
            ornek: 'magnuscarlsen',
            apiSupported: true,
            availableModules: ['metric', 'chips', 'note'],
            defaultBlocks: [
                { type: 'metric', span: 3, label: 'Rapid', value: '', meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } },
                { type: 'metric', span: 3, label: 'En Yüksek', value: '', meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } },
                { type: 'metric', span: 3, label: 'Blitz', value: '', meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } },
                { type: 'metric', span: 3, label: 'Puzzle', value: '', meta: { variant: 'default', icon: 'target', metricKey: 'puzzle' } }
            ],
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
            apiSupported: true,
            availableModules: ['metric', 'chips', 'note'],
            defaultBlocks: [
                { type: 'metric', span: 3, label: 'Günlük Seri', value: '', meta: { variant: 'emblem', icon: 'flame', metricKey: 'streak' } },
                { type: 'metric', span: 3, label: 'Toplam XP', value: '', meta: { variant: 'peak', icon: 'star', metricKey: 'total_xp' } },
                { type: 'metric', span: 3, label: 'Ana Dil Kursu', value: '', meta: { variant: 'default', icon: 'globe', metricKey: 'top_lang' } },
                { type: 'metric', span: 3, label: 'Kurs Sayısı', value: '', meta: { variant: 'default', icon: 'book', metricKey: 'courses' } }
            ],
            comingSoon: false,
            tiers: [
                '1000+ Gün Seri 🔥', '730+ Gün Seri (2 Yıl)', '365+ Gün Seri (1 Yıl)',
                '200+ Gün Seri', '100+ Gün Seri', '50+ Gün Seri', '30+ Gün Seri',
                'Elmas Lig (Diamond)', 'Obsidyen Lig', 'İnci Lig'
            ]
        }
    ],

    _localizeCatalogItem(item) {
        if (!item) return null;
        const tr = (k, fb) => (typeof window !== 'undefined' && window.I18n?.t) ? window.I18n.t(k, fb) : fb;
        return {
            ...item,
            alt: tr(`trophies.catalog.${item.id}.alt`, item.alt),
            girdiEtiket: tr(`trophies.catalog.${item.id}.inputLabel`, item.girdiEtiket),
            placeholder: tr(`trophies.catalog.${item.id}.placeholder`, item.placeholder)
        };
    },

    katalogFiltrele(arama = '', mode = 'gaming') {
        const kaynak = ((mode === 'widgets') ? this.widgetCatalog : this.catalog).map(item => this._localizeCatalogItem(item));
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
        const found = this.catalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur)
            || (this.widgetCatalog ? this.widgetCatalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) : null)
            || null;
        return found ? this._localizeCatalogItem(found) : null;
    },

    gamingKatalogOgesiBul(idVeyaTur) {
        if (!idVeyaTur) return null;
        const found = this.catalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) || null;
        return found ? this._localizeCatalogItem(found) : null;
    },

    widgetKatalogOgesiBul(idVeyaTur) {
        if (!idVeyaTur || !this.widgetCatalog) return null;
        const found = this.widgetCatalog.find(c => c.id === idVeyaTur || c.tur === idVeyaTur) || null;
        return found ? this._localizeCatalogItem(found) : null;
    },

    /**
     * Kullanıcı girdisini oyun türüne göre doğrular ve temizler.
     */
    validateInput(tur, rawValue, preferredRegion = '') {
        const tr = (k, fb) => (typeof window !== 'undefined' && window.I18n?.t) ? window.I18n.t(k, fb) : fb;
        const item = this.katalogOgesiBul(tur);
        const val = String(rawValue || '').trim().replace(/^@/, '');
        if (!val) {
            const label = item?.girdiEtiket || tr('trophies.validate.defaultLabel', 'oyuncu kimliği');
            return { ok: false, error: tr('trophies.validate.empty', 'Lütfen {label} girin.').replace('{label}', label) };
        }

        if (item?.girdiTipi === 'brawlhalla_id') {
            const steamUrlMatch = val.match(/steamcommunity\.com\/profiles\/(7656119\d{10})/i);
            const extracted = steamUrlMatch ? steamUrlMatch[1] : val;
            if (!/^\d+$/.test(extracted)) {
                return { ok: false, error: tr('trophies.validate.brawlhallaNumeric', 'Lütfen yalnızca sayısal Brawlhalla ID veya 17 haneli Steam64 ID girin.') };
            }
            if (extracted.length > 24) {
                return { ok: false, error: tr('trophies.validate.brawlhallaLen', 'Geçersiz Brawlhalla / Steam64 ID uzunluğu.') };
            }
            return { ok: true, clean: extracted };
        }

        if (val.length > 42) {
            return { ok: false, error: tr('trophies.validate.tooLong', 'Girdi çok uzun (en fazla 42 karakter).') };
        }

        if (item?.girdiTipi === 'riot_id') {
            if (!val.includes('#')) {
                if (preferredRegion) {
                    const parsed = this.parseRiotId(val, preferredRegion);
                    if (parsed.name) {
                        return { ok: true, clean: parsed.full };
                    }
                }
                return { ok: false, error: tr('trophies.validate.riotFormat', 'Lütfen Riot ID formatında girin (Örn: Oyuncu#TR1).') };
            }
            const [name, tag] = val.split('#');
            if (!name || !name.trim() || !tag || !tag.trim()) {
                return { ok: false, error: tr('trophies.validate.riotInvalid', 'Geçerli bir Ad#Tag girin (Örn: Oyuncu#TR1).') };
            }
            return { ok: true, clean: `${name.trim()}#${tag.trim().toUpperCase()}` };
        }

        if (!/^[a-zA-Z0-9_.\-\s]{1,36}$/.test(val)) {
            return { ok: false, error: tr('trophies.validate.invalidChars', 'Geçersiz karakterler içeriyor.') };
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
     * Kart verisindeki aktif Widgets (Monkeytype, Chess.com, Lichess, Duolingo) öğelerini döndürür.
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
};
