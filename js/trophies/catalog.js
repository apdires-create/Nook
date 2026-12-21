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
};
