import { AppState } from '../state.js';

const _gcT = (key, fallback = '') => (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
    ? I18n.t(key, fallback)
    : fallback;

export const renderGameCardsPart = {
renderLoLRootLayout(norm) {
        if (!norm) return '';
        const soloTier = norm.soloTier || norm.heroValue || 'Silver I';
        const flexTier = norm.flexTier || 'Silver II';
        const winrate = norm.winrate || '56';
        const region = (norm.region || 'TR').toUpperCase();
        const peak = norm.peakValue || soloTier;
        const sampiyon = norm.sampiyon || 'Morgana';
        const loadingUrl = norm.champLoadingUrl || `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Morgana_0.jpg`;
        const soloEmblem = TrophiesManager.getRankEmblemUrl('lol', soloTier);
        const flexEmblem = TrophiesManager.getRankEmblemUrl('lol', flexTier);
        const peakEmblem = TrophiesManager.getRankEmblemUrl('lol', peak);
        const fallbackShield = TrophiesManager.getDefaultEloShieldSvg();

        const handleParts = String(norm.handle || '').split('#');
        const summonerName = handleParts[0] || norm.handle || _gcT('trophies.lol.summonerFallback', 'Sihirdar');
        const summonerTag = handleParts[1] ? `#${handleParts[1]}` : '';

        const renderEmblem = (url, altText) => {
            if (!url) return fallbackShield;
            return `
                <span class="trophy-lol-emblem-wrap is-loading">
                    <span class="trophy-lol-emblem-loader" aria-hidden="true">${fallbackShield}</span>
                    <img src="${this.escapeHtml(url)}" alt="${this.escapeHtml(altText)}" class="trophy-lol-rank-emblem" decoding="async" data-img-load="parent-loaded" data-img-fallback="parent-error">
                    <span class="trophy-fallback-box">${fallbackShield}</span>
                </span>
            `;
        };

        return `
            <div class="trophy-root-card trophy-lol-card" data-trophy-tur="lol" data-username="${this.escapeHtml(norm.kullanici)}">
                <!-- ANA İKİ SÜTUNLU GRİD -->
                <div class="trophy-lol-main-grid">
                    <!-- SOL KOLON: OYUNCU KİMLİĞİ + 3 ELO DÖRTGENİ + KAZANMA ORANI -->
                    <div class="trophy-lol-left-col">
                        <!-- 1. Oyuncu Kapsülü (Sol Panel Üzeri, Bağımsız Cam Kart) -->
                        <div class="trophy-lol-user-capsule">
                            <span class="trophy-lol-player-name">${this.escapeHtml(summonerName)}</span>
                            ${summonerTag ? `<span class="trophy-lol-player-tag">${this.escapeHtml(summonerTag)}</span>` : ''}
                            <span class="trophy-lol-server-badge">${this.escapeHtml(region)}</span>
                        </div>

                        <!-- 2. Info Paneli (3 Büyük Dörtgen + Kazanma Oranı) -->
                        <div class="trophy-lol-info-panel">
                            <!-- 1. Dörtgen: Peak Lider Kartı -->
                            <div class="trophy-lol-elo-card is-peak">
                                <div class="trophy-lol-elo-badge">PEAK</div>
                                <div class="trophy-lol-elo-center">
                                    ${renderEmblem(peakEmblem, peak)}
                                </div>
                                <span class="trophy-lol-elo-tier-text">${this.escapeHtml(peak)}</span>
                            </div>

                            <!-- 2. Dörtgen: Solo/Duo Kartı -->
                            <div class="trophy-lol-elo-card">
                                <div class="trophy-lol-elo-badge">SOLO / DUO</div>
                                <div class="trophy-lol-elo-center">
                                    ${renderEmblem(soloEmblem, soloTier)}
                                </div>
                                <span class="trophy-lol-elo-tier-text">${this.escapeHtml(soloTier)}</span>
                            </div>

                            <!-- 3. Dörtgen: Flex 5v5 Kartı -->
                            <div class="trophy-lol-elo-card">
                                <div class="trophy-lol-elo-badge">FLEX 5V5</div>
                                <div class="trophy-lol-elo-center">
                                    ${renderEmblem(flexEmblem, flexTier)}
                                </div>
                                <span class="trophy-lol-elo-tier-text">${this.escapeHtml(flexTier)}</span>
                            </div>

                            <!-- 4. Alt Taban: Ferah Kazanma Oranı Kartı -->
                            <div class="trophy-lol-wr-card">
                                <div class="trophy-lol-wr-left">
                                    <span class="trophy-lol-wr-icon">
                                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#38d9a9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                            <line x1="18" y1="20" x2="18" y2="10"></line>
                                            <line x1="12" y1="20" x2="12" y2="4"></line>
                                            <line x1="6" y1="20" x2="6" y2="14"></line>
                                        </svg>
                                    </span>
                                    <span class="trophy-lol-wr-label">${this.escapeHtml(_gcT('trophies.winRate', 'Kazanma Oranı'))}</span>
                                </div>
                                <span class="trophy-lol-wr-val val-wr">%${this.escapeHtml(winrate)}</span>
                            </div>
                        </div>
                    </div>

                    <!-- SAĞ PANEL: DİKEY ŞAMPİYON KARTI (İÇİNDE ALTTAN İSİM + ROL + GRADYAN) -->
                    <div class="trophy-lol-art-box" title="${this.escapeHtml(sampiyon)}">
                        <img src="${this.escapeHtml(loadingUrl)}" alt="${this.escapeHtml(sampiyon)}" class="trophy-lol-art-img" loading="lazy" data-img-fallback="src" data-img-fallback-src="https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Morgana_0.jpg">
                        <div class="trophy-lol-art-bottom-fade"></div>
                        <div class="trophy-lol-champ-caption">
                            <span class="trophy-lol-champ-name">${this.escapeHtml(sampiyon)}</span>
                            <span class="trophy-lol-champ-role">${this.escapeHtml(norm.rolEtiket || _gcT('trophies.lol.roleFallback', 'Vitrin'))}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    /**
     * Valorant Özel Kart Tasarımı:
     * - Üstte eğik Riot ID kapsülü (İsim #TAG + Bölge)
     * - Ortada 3 adet istiflenmiş yatay eğik Ajan kartı (Kompozit arka plan + portre + sol altta Ajan Adı)
     * - Altta 2 adet eğik istatistik kutusu (Elo - ... ve Win rate / RR)
     */
    renderValorantRootLayout(norm) {
        if (!norm) return '';
        const region = (norm.region || 'EU').toUpperCase();
        const eloText = norm.heroValue || 'Unranked';
        const rankEmblem = TrophiesManager.getRankEmblemUrl('valorant', eloText);
        const rr = norm.rr;
        const curStatText = (rr !== undefined && rr !== null) ? `${eloText} · ${rr} RR` : eloText;
        const peakText = (norm.peakValue && !String(norm.peakValue).startsWith('#')) ? norm.peakValue : eloText;
        const peakEmblem = TrophiesManager.getRankEmblemUrl('valorant', peakText);
        const agents = Array.isArray(norm.agents) && norm.agents.length === 3
            ? norm.agents
            : ['', '', ''];

        const handleParts = String(norm.handle || '').split('#');
        const playerName = handleParts[0] || norm.handle || _gcT('trophies.val.agentFallback', 'Ajan');
        const playerTag = handleParts[1] ? `#${handleParts[1]}` : '';

        // Ajan listesi henüz API'den çekilmediyse arka planda yükle ve görünümü tazele
        if (!TrophiesManager._valorantAgentsCache && !AppState.fetchingValAgents) {
            AppState.fetchingValAgents = true;
            TrophiesManager.getValorantAgents().then(() => {
                AppState.fetchingValAgents = false;
                if (AppState.activeTrophyDetail === 'valorant' && typeof kartVerisi !== 'undefined' && kartVerisi) {
                    this.trophiesCiz(kartVerisi);
                }
            }).catch(() => {
                AppState.fetchingValAgents = false;
            });
        }

        const emptySlotSvg = `<svg viewBox="0 0 120 80" class="trophy-val-empty-svg" fill="none" aria-hidden="true">
            <circle cx="60" cy="40" r="24" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4"/>
            <path d="M60 10V24M60 56V70M30 40H44M76 40H90" stroke="#ff4655" stroke-width="1.8"/>
            <polygon points="60,29 71,40 60,51 49,40" stroke="currentColor" stroke-width="1.5"/>
        </svg>`;

        const agentCardsHtml = agents.map((agentName) => {
            if (!agentName || !String(agentName).trim()) {
                const noAgentText = _gcT('trophies.val.noAgent', 'Ajan Seçilmedi');
                return `
                    <div class="trophy-val-agent-card is-empty" title="${this.escapeHtml(noAgentText)}">
                        <div class="trophy-val-agent-inner">
                            ${emptySlotSvg}
                            <span class="trophy-val-agent-name is-empty-label">${this.escapeHtml(noAgentText)}</span>
                        </div>
                    </div>
                `;
            }
            const art = TrophiesManager.getValorantAgentData(agentName);
            const c1 = art.colors?.[0] || '#ff4655';
            const c2 = art.colors?.[2] || '#1f2937';
            const c3 = art.colors?.[3] || '#090c14';
            return `
                <div class="trophy-val-agent-card" style="--val-c1: ${this.escapeHtml(c1)}; --val-c2: ${this.escapeHtml(c2)}; --val-c3: ${this.escapeHtml(c3)};" title="${this.escapeHtml(art.name)}">
                    <div class="trophy-val-agent-inner">
                        ${art.background ? `<img src="${this.escapeHtml(art.background)}" alt="" class="trophy-val-agent-bg" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                        ${art.bustPortrait ? `<img src="${this.escapeHtml(art.bustPortrait)}" alt="${this.escapeHtml(art.name)}" class="trophy-val-agent-portrait" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                        <div class="trophy-val-agent-fade"></div>
                        <span class="trophy-val-agent-name">${this.escapeHtml(art.name)}</span>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="trophy-root-card trophy-valorant-card" data-trophy-tur="valorant" data-username="${this.escapeHtml(norm.kullanici)}">
                <div class="trophy-val-user-capsule">
                    <div class="trophy-val-user-inner">
                        <span class="trophy-val-player-name">${this.escapeHtml(playerName)}</span>
                        ${playerTag ? `<span class="trophy-val-player-tag">${this.escapeHtml(playerTag)}</span>` : ''}
                        <span class="trophy-val-server-badge">${this.escapeHtml(region)}</span>
                    </div>
                </div>

                <div class="trophy-val-agents-stack">
                    ${agentCardsHtml}
                </div>

                <div class="trophy-val-stats-row">
                    <div class="trophy-val-stat-pill is-elo">
                        <div class="trophy-val-stat-inner">
                            ${rankEmblem ? `<img src="${this.escapeHtml(rankEmblem)}" alt="${this.escapeHtml(eloText)}" class="trophy-val-rank-emblem" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                            <span class="trophy-val-stat-text">${this.escapeHtml(curStatText)}</span>
                        </div>
                    </div>
                    <div class="trophy-val-stat-pill is-peak">
                        <div class="trophy-val-stat-inner">
                            <span class="trophy-val-peak-tag">PEAK</span>
                            ${peakEmblem ? `<img src="${this.escapeHtml(peakEmblem)}" alt="${this.escapeHtml(peakText)}" class="trophy-val-rank-emblem" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                            <span class="trophy-val-stat-text">${this.escapeHtml(peakText)}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    /**
     * Counter-Strike 2 Özel Kart Tasarımı (LoL Mimarisi + CS2 Kimliği):
     * - Üstte cs-banner.jpg arka planı
     * - Sol Kolon: Oyuncu Kapsülü + Info Paneli (FACEIT/Premier Switch'li Peak + Aktif FACEIT + K/D & HS% + Kazanma Oranı)
     * - Sağ Kolon: Statik cs-render.jpg + Karartma Fade + Favori Silah Görseli + Oyun Tarzı Tag'i
     */
    renderCS2RootLayout(norm) {
        if (!norm) return '';
        const nick = norm.handle || norm.kullanici || _gcT('trophies.cs2.playerFallback', 'Oyuncu');
        const region = (norm.region || 'EU').toUpperCase();

        const parseBoundedInt = (val, min, max) => {
            if (val === null || val === undefined || val === '') return null;
            const parsed = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
            if (!Number.isFinite(parsed)) return null;
            const intVal = Math.trunc(parsed);
            if (min !== null && intVal < min) return null;
            if (max !== null && intVal > max) return null;
            return intVal;
        };

        const lvl = parseBoundedInt(norm.level, 1, 10);
        const elo = parseBoundedInt(norm.elo, 1, null);
        const lvlColor = TrophiesManager.getFaceitLevelColor(lvl || 1);

        const faceitPeak = parseBoundedInt(norm.faceitPeak, 1, null) || elo;
        const faceitPeakLvl = parseBoundedInt(norm.faceitPeakLevel, 1, 10) || lvl;
        const faceitPeakColor = TrophiesManager.getFaceitLevelColor(faceitPeakLvl || 1);

        const premierPeak = norm.premierPeak || norm.premierRating || null;
        const premierColor = premierPeak ? TrophiesManager.getPremierColor(premierPeak) : '#de9b35';

        const kdText = norm.kd ? String(norm.kd) : '—';
        const hsText = norm.hs ? `%${norm.hs}` : '—';
        const wrText = norm.winrate ? `%${norm.winrate}` : '—';

        const playstyle = norm.playstyle || norm.rol || _gcT('trophies.playstyle.aggressive', 'Agresif');
        const silah = norm.silah || 'AK-47';
        const skin = norm.skin || '';
        const rawSkinColor = typeof norm.skinRarityColor === 'string' ? norm.skinRarityColor.trim() : '';
        const skinColor = /^#[0-9a-fA-F]{6}$/.test(rawSkinColor) ? rawSkinColor : '';

        const validateHttpsUrl = (url) => {
            if (typeof url !== 'string') return '';
            const clean = url.trim();
            if (!clean || /[\u0000-\u001F\u007F\s]/.test(clean)) return '';
            try {
                const parsed = new URL(clean);
                return parsed.protocol === 'https:' && parsed.hostname ? parsed.href : '';
            } catch {
                return '';
            }
        };
        const silahGorsel = validateHttpsUrl(norm.silahGorsel) || validateHttpsUrl(TrophiesManager.getCS2WeaponImage(silah));

        if (!TrophiesManager._cs2WeaponsCache && !AppState.fetchingCs2Weapons) {
            AppState.fetchingCs2Weapons = true;
            TrophiesManager.getCS2Weapons().then(() => {
                AppState.fetchingCs2Weapons = false;
                if ((AppState.activeTrophyDetail === 'cs2' || AppState.activeTrophyDetail === 'faceit') && typeof kartVerisi !== 'undefined' && kartVerisi) {
                    this.trophiesCiz(kartVerisi);
                }
            }).catch(() => {
                AppState.fetchingCs2Weapons = false;
            });
        }

        const makeLevelRing = (levelNum, color) => {
            const pct = levelNum ? Math.max(10, Math.min(100, levelNum * 10)) : 0;
            return `
                <div class="trophy-cs2-lvl-badge">
                    <svg viewBox="0 0 36 36" class="trophy-cs2-lvl-ring" aria-hidden="true">
                        <circle cx="18" cy="18" r="15" fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.12)" stroke-width="3"></circle>
                        ${levelNum ? `<circle cx="18" cy="18" r="15" fill="none" stroke="${this.escapeHtml(color)}" stroke-width="3" stroke-dasharray="${(pct * 0.942).toFixed(1)} 100" stroke-linecap="round" transform="rotate(-90 18 18)"></circle>` : ''}
                    </svg>
                    <span class="trophy-cs2-lvl-num">${levelNum !== null && levelNum !== undefined ? this.escapeHtml(levelNum) : '—'}</span>
                </div>
            `;
        };

        return `
            <div class="trophy-root-card trophy-cs2-card" data-trophy-tur="cs2" data-username="${this.escapeHtml(norm.kullanici)}">
                <div class="trophy-cs2-main-grid">
                    <!-- SOL KOLON: OYUNCU KAPSÜLÜ + INFO PANELİ -->
                    <div class="trophy-cs2-left-col">
                        <div class="trophy-cs2-user-capsule">
                            <span class="trophy-cs2-player-name">${this.escapeHtml(nick)}</span>
                            <span class="trophy-cs2-server-badge">${this.escapeHtml(region)}</span>
                        </div>

                        <div class="trophy-cs2-info-panel">
                            <!-- 1. PEAK KUTUSU (Sağ üstte FACEIT <-> Premier Switch) -->
                            <div class="trophy-cs2-elo-card is-peak" data-peak-mode="faceit">
                                <div class="trophy-cs2-elo-top-row">
                                    <span class="trophy-cs2-elo-badge">PEAK</span>
                                    ${premierPeak ? `
                                        <button type="button" class="trophy-cs2-peak-switch" title="${this.escapeHtml(_gcT('trophies.cs2.peakSwitchTitle', 'FACEIT Peak / Premier Peak Geçişi'))}">FACEIT ⇄</button>
                                    ` : ''}
                                </div>

                                <div class="trophy-cs2-peak-view" data-mode="faceit" style="display: flex;">
                                    <div class="trophy-cs2-elo-center">
                                        ${makeLevelRing(faceitPeakLvl, faceitPeakColor)}
                                    </div>
                                    <span class="trophy-cs2-elo-tier-text">${faceitPeak ? `${this.escapeHtml(faceitPeak.toLocaleString('en-US'))} ELO` : (faceitPeakLvl ? `Level ${this.escapeHtml(faceitPeakLvl)}` : '—')}</span>
                                </div>

                                ${premierPeak ? `
                                    <div class="trophy-cs2-peak-view" data-mode="premier" style="display: none; --cs2-premier-color: ${this.escapeHtml(premierColor)};">
                                        <div class="trophy-cs2-elo-center">
                                            <div class="trophy-cs2-premier-bars" aria-hidden="true">
                                                <span></span><span></span>
                                            </div>
                                        </div>
                                        <span class="trophy-cs2-elo-tier-text is-premier-val">${this.escapeHtml(premierPeak)}</span>
                                    </div>
                                ` : ''}
                            </div>

                            <!-- 2. FAVORİ SİLAH VİTRİN BLOĞU -->
                            <div class="trophy-cs2-weapon-card">
                                <div class="trophy-cs2-elo-top-row">
                                    <span class="trophy-cs2-elo-badge">${this.escapeHtml(_gcT('trophies.cs2.favWeapon', 'FAVORİ SİLAH'))}</span>
                                </div>
                                <div class="trophy-cs2-weapon-center">
                                    ${silahGorsel ? `<img src="${this.escapeHtml(silahGorsel)}" alt="${this.escapeHtml(silah)}" class="trophy-cs2-weapon-showcase-img" loading="lazy" data-img-fallback="hide">` : ''}
                                </div>
                                <div class="trophy-cs2-weapon-labels">
                                    <span class="trophy-cs2-weapon-name">${this.escapeHtml(silah)}</span>
                                    ${skin ? `<span class="trophy-cs2-weapon-skin" ${skinColor ? `style="color: ${this.escapeHtml(skinColor)};"` : ''}>${this.escapeHtml(skin)}</span>` : ''}
                                </div>
                            </div>

                            <!-- 3. AKTİF FACEIT KAPSÜLÜ -->
                            <div class="trophy-cs2-active-faceit-card">
                                <span class="trophy-cs2-active-faceit-label">FACEIT</span>
                                <span class="trophy-cs2-active-faceit-val">${elo ? `${this.escapeHtml(elo.toLocaleString('en-US'))} ELO` : (lvl ? `Level ${this.escapeHtml(lvl)}` : this.escapeHtml(_gcT('trophies.cs2.connected', 'Bağlı')))}</span>
                            </div>

                            <!-- 4. KOMPAKT PERFORMANS KAPSÜLLERİ (K/D & HS%) -->
                            <div class="trophy-cs2-metrics-row">
                                <div class="trophy-cs2-metric-pill">
                                    <span class="trophy-cs2-metric-label">K/D</span>
                                    <span class="trophy-cs2-metric-val">${this.escapeHtml(kdText)}</span>
                                </div>
                                <div class="trophy-cs2-metric-pill">
                                    <span class="trophy-cs2-metric-label">HS %</span>
                                    <span class="trophy-cs2-metric-val">${this.escapeHtml(hsText)}</span>
                                </div>
                            </div>

                            <!-- 5. ALT TABAN: KAZANMA ORANI KARTI -->
                            <div class="trophy-cs2-wr-card">
                                <div class="trophy-cs2-wr-left">
                                    <span class="trophy-cs2-wr-icon">
                                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#38d9a9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                            <line x1="18" y1="20" x2="18" y2="10"></line>
                                            <line x1="12" y1="20" x2="12" y2="4"></line>
                                            <line x1="6" y1="20" x2="6" y2="14"></line>
                                        </svg>
                                    </span>
                                    <span class="trophy-cs2-wr-label">${this.escapeHtml(_gcT('trophies.winRate', 'Kazanma Oranı'))}</span>
                                </div>
                                <span class="trophy-cs2-wr-val">${this.escapeHtml(wrText)}</span>
                            </div>
                        </div>
                    </div>

                    <!-- SAĞ KOLON: STATİK CS-RENDER + KARARTMA FADE + OYUN TARZI TAG -->
                    <div class="trophy-cs2-art-box">
                        <img src="assets/images/cs-render.webp" alt="Counter-Strike 2" class="trophy-cs2-art-img" width="600" height="900" loading="lazy">
                        <div class="trophy-cs2-art-bottom-fade"></div>
                        <div class="trophy-cs2-art-caption">
                            <span class="trophy-cs2-playstyle-tag">${this.escapeHtml(playstyle)}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
};
