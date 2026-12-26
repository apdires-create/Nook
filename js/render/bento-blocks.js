import { AppState } from '../state.js';

const _bbT = (key, fallback = '') => (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
    ? I18n.t(key, fallback)
    : fallback;

const SPAN_LABEL_MAP = {
    2: '1/3',
    3: '1/2',
    4: '2/3',
    6: '1/1'
};

export const renderBentoBlocksPart = {
    renderTrustBadge(trustLevel, compact = false) {
        if (trustLevel === 'verified') {
            const label = _bbT('trophies.verifiedBadge', 'Onaylı');
            const title = _bbT('trophies.verifiedTitle', 'Hesap sahipliği doğrulanmış');
            return `<span class="trophy-verify-badge is-verified" title="${this.escapeHtml(title)}" aria-label="${this.escapeHtml(label)}"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>${compact ? '' : `<span>${this.escapeHtml(label)}</span>`}</span>`;
        }
        return '';
    },

    _renderBentoBlockToolbar(block) {
        const spanText = SPAN_LABEL_MAP[block.span] || '1/2';
        const isLockedApi = block.source === 'api';
        return `
            <div class="bento-block-toolbar">
                <button type="button" class="bento-tool-btn bento-drag-handle" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.dragTitle', 'Sürükle ve sırala'))}" aria-label="${this.escapeHtml(_bbT('bento.dragTitle', 'Sürükle ve sırala'))}">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"></circle><circle cx="15" cy="6" r="1.6"></circle><circle cx="9" cy="12" r="1.6"></circle><circle cx="15" cy="12" r="1.6"></circle><circle cx="9" cy="18" r="1.6"></circle><circle cx="15" cy="18" r="1.6"></circle></svg>
                </button>
                <div class="bento-tool-right">
                    <div class="bento-span-wrap" data-block-id="${this.escapeHtml(block.id)}">
                        <button type="button" class="bento-tool-btn bento-span-pill" data-action="toggle-span-menu" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.resizeTitle', 'Boyut değiştir'))}" aria-expanded="false">${this.escapeHtml(spanText)}</button>
                    </div>
                    ${!isLockedApi ? `
                        <button type="button" class="bento-tool-btn bento-edit-btn" data-action="edit-block" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.editTitle', 'Bloğu düzenle'))}" aria-label="${this.escapeHtml(_bbT('bento.editTitle', 'Bloğu düzenle'))}">
                            <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                        </button>
                    ` : ''}
                    <button type="button" class="bento-tool-btn bento-del-btn" data-action="delete-block" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.deleteTitle', 'Bloğu sil'))}" aria-label="${this.escapeHtml(_bbT('bento.deleteTitle', 'Bloğu sil'))}">&times;</button>
                </div>
            </div>
        `;
    },

    _renderBentoBlockInner(block, norm, isEditing) {
        const type = block.type;
        const label = block.label || (typeof TrophiesManager !== 'undefined' && TrophiesManager.getModuleLabel?.(type)) || type;
        const val = block.value || '';
        const sub = block.sub || '';
        const meta = block.meta || {};

        if (type === 'rank' || type === 'peak') {
            // Brawlhalla'da gerçek rank afişi YALNIZCA kullanıcının elle girdiği Peak bloklarında gösterilir.
            const shouldShowEmblem = !(norm.tur === 'brawlhalla' && type === 'rank');
            const emblemUrl = (shouldShowEmblem && typeof TrophiesManager !== 'undefined' && val)
                ? TrophiesManager.getRankEmblemUrl?.(norm.tur, val)
                : '';
            const isPeak = type === 'peak';
            const displayLabel = isPeak ? `★ ${label}` : label;
            const isLolEmblem = norm.tur === 'lol' || norm.tur === 'tft';
            const isBhBanner = norm.tur === 'brawlhalla' && Boolean(emblemUrl);
            return `
                <div class="bento-metric-layout is-rank-like ${emblemUrl ? 'has-emblem' : ''}">
                    ${emblemUrl ? `
                        <div class="bento-emblem-wrap${isLolEmblem ? ' is-lol-emblem' : ''}${isBhBanner ? ' is-bh-banner' : ''}">
                            <img src="${this.escapeHtml(emblemUrl)}" alt="${this.escapeHtml(val)}" class="bento-emblem-img" decoding="async" data-img-fallback="hide">
                        </div>
                    ` : ''}
                    <div class="bento-metric-text">
                        <span class="bento-block-label">${this.escapeHtml(displayLabel)}</span>
                        <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                        ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (type === 'stat') {
            return `
                <div class="bento-metric-layout is-stat">
                    <span class="bento-block-label">${this.escapeHtml(label)}</span>
                    <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                    ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                </div>
            `;
        }

        if (type === 'main') {
            if (norm.tur === 'brawlhalla') {
                const bhLegend = (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.getBrawlhallaLegendData === 'function')
                    ? TrophiesManager.getBrawlhallaLegendData(val)
                    : null;
                const legendName = bhLegend ? bhLegend.name : String(val || '').trim();
                const span = Number(block.span) || 3;
                const safeImg = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                    ? TrophiesManager.sanitizeHttpsUrl(meta.image || '')
                    : '';
                const cachedMedia = (legendName && typeof TrophiesManager !== 'undefined' && TrophiesManager._bhMediaCache)
                    ? TrophiesManager._bhMediaCache[legendName.toLowerCase()]
                    : null;
                const portraitUrl = safeImg || cachedMedia?.portrait || '';

                if (legendName && !portraitUrl && typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.fetchBrawlhallaLegendMedia === 'function') {
                    const fetchKey = `bh_leg_${legendName.toLowerCase()}`;
                    if (!AppState[fetchKey]) {
                        AppState[fetchKey] = true;
                        TrophiesManager.fetchBrawlhallaLegendMedia(legendName).then((m) => {
                            if (m?.portrait && AppState.activeTrophyDetail === 'brawlhalla' && typeof kartVerisi !== 'undefined' && kartVerisi) {
                                this.trophiesCiz(kartVerisi);
                            }
                        }).catch(() => {});
                    }
                }

                const renderBhWeaponChip = (w, showText = true) => {
                    const iconUrl = TrophiesManager.getBrawlhallaWeaponIconUrl?.(w) || '';
                    const svgFallback = TrophiesManager.getBrawlhallaWeaponIconSvg?.(w) || '';
                    const iconHtml = iconUrl
                        ? `<img src="${this.escapeHtml(iconUrl)}" alt="${this.escapeHtml(w)}" class="bento-bh-weapon-img" width="14" height="14" decoding="async" data-img-fallback="next-inline-flex"><span class="bento-bh-weapon-svg-fb" style="display:none;align-items:center;">${svgFallback}</span>`
                        : svgFallback;
                    return `<span class="bento-chip is-weapon${showText ? '' : ' is-icon-only'}" title="${this.escapeHtml(w)}">${iconHtml}${showText ? `<span>${this.escapeHtml(w)}</span>` : ''}</span>`;
                };

                const showWeaponChips = Boolean(bhLegend && span >= 3);
                const showWeaponNames = span >= 4;
                const weaponsHtml = showWeaponChips
                    ? `<div class="bento-bh-main-weapons">${renderBhWeaponChip(bhLegend.w1, showWeaponNames)}${renderBhWeaponChip(bhLegend.w2, showWeaponNames)}</div>`
                    : '';

                return `
                    <div class="bento-bh-main" data-span="${span}">
                        ${portraitUrl
                            ? `<div class="bento-bh-main-art"><img src="${this.escapeHtml(portraitUrl)}" alt="${this.escapeHtml(legendName)}" class="bento-bh-main-img" loading="eager" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide"></div>`
                            : `<div class="bento-bh-main-art is-empty"><span>${this.escapeHtml((legendName || '?').slice(0, 2).toUpperCase())}</span></div>`}
                        <div class="bento-bh-main-info">
                            ${span >= 4 ? `<span class="bento-block-label">${this.escapeHtml(label)}</span>` : ''}
                            <div class="bento-bh-main-row">
                                <span class="bento-bh-main-name">${this.escapeHtml(legendName || '—')}</span>
                                ${weaponsHtml}
                            </div>
                        </div>
                    </div>
                `;
            }
            return `
                <div class="bento-metric-layout is-main">
                    <span class="bento-block-label">${this.escapeHtml(label)}</span>
                    <div class="bento-main-row">
                        <span class="bento-block-value is-text">${this.escapeHtml(val || '—')}</span>
                        ${sub ? `<span class="bento-chip">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (type === 'playtime') {
            return `
                <div class="bento-metric-layout is-playtime">
                    <span class="bento-block-label">
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                        <span>${this.escapeHtml(label)}</span>
                    </span>
                    <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                    ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                </div>
            `;
        }

        if (type === 'mode') {
            if (norm.tur === 'valorant' && typeof TrophiesManager !== 'undefined' && !TrophiesManager._valorantGameModesCache && !AppState.fetchingValGameModes) {
                AppState.fetchingValGameModes = true;
                TrophiesManager.getValorantGameModes().then((list) => {
                    AppState.fetchingValGameModes = false;
                    if (list && list.length > 0 && AppState.activeTrophyDetail === 'valorant' && typeof kartVerisi !== 'undefined' && kartVerisi) {
                        this.trophiesCiz(kartVerisi);
                    }
                }).catch(() => {
                    AppState.fetchingValGameModes = false;
                });
            }
            const modeIconUrl = (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.getGameModeIconUrl === 'function')
                ? TrophiesManager.getGameModeIconUrl(norm.tur, val)
                : '';
            const modeFallbackSvg = (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.getGameModeFallbackSvg === 'function')
                ? TrophiesManager.getGameModeFallbackSvg(val)
                : '';
            return `
                <div class="bento-metric-layout is-mode ${modeIconUrl || modeFallbackSvg ? 'has-emblem' : ''}">
                    <div class="bento-emblem-wrap is-mode-icon">
                        ${modeIconUrl ? `
                            <img src="${this.escapeHtml(modeIconUrl)}" alt="${this.escapeHtml(val || label)}" class="bento-emblem-img" decoding="async" data-img-fallback="next-inline-flex">
                            <span class="bento-mode-svg-fallback" style="display:none;align-items:center;justify-content:center;">${modeFallbackSvg}</span>
                        ` : `
                            <span class="bento-mode-svg-fallback" style="display:inline-flex;align-items:center;justify-content:center;">${modeFallbackSvg}</span>
                        `}
                    </div>
                    <div class="bento-metric-text">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                        ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (type === 'status') {
            return `
                <div class="bento-status-row">
                    <span class="bento-status-dot" aria-hidden="true"></span>
                    <span class="bento-status-text">${this.escapeHtml(val || _bbT('bento.emptyValue', '—'))}</span>
                    ${sub ? `<span class="bento-status-meta">${this.escapeHtml(sub)}</span>` : ''}
                </div>
            `;
        }

        if (type === 'note') {
            return `
                <div class="bento-note-layout">
                    ${label ? `<span class="bento-block-label">${this.escapeHtml(label)}</span>` : ''}
                    <p class="bento-note-text">${this.escapeHtml(val || (isEditing ? _bbT('bento.notePlaceholder', 'Kısa bir not yaz...') : '—'))}</p>
                </div>
            `;
        }

        if (type === 'lol_champion') {
            const champId = String(meta.champId || val || 'Morgana').trim();
            const skinNum = Number.isFinite(Number(meta.skinNum)) ? Math.max(0, Math.trunc(Number(meta.skinNum))) : 0;
            const champDisplay = (typeof TrophiesManager !== 'undefined' && TrophiesManager.formatChampionName)
                ? TrophiesManager.formatChampionName(champId)
                : champId;
            const roleLabel = sub || meta.role || '';
            const useSplash = block.span >= 4;
            const artUrl = useSplash
                ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(champId)}_${skinNum}.jpg`
                : `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${skinNum}.jpg`;
            const fallbackUrl = useSplash
                ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Morgana_0.jpg`
                : `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Morgana_0.jpg`;
            return `
                <div class="bento-art-card is-lol-champ ${useSplash ? 'is-landscape' : 'is-portrait'}">
                    <img src="${this.escapeHtml(artUrl)}" alt="${this.escapeHtml(champDisplay)}" class="bento-art-img" loading="eager" decoding="async" data-img-fallback="src" data-img-fallback-src="${this.escapeHtml(fallbackUrl)}">
                    <div class="bento-art-fade" aria-hidden="true"></div>
                    <div class="bento-art-caption">
                        <span class="bento-art-title">${this.escapeHtml(champDisplay)}</span>
                        ${roleLabel ? `<span class="bento-art-badge">${this.escapeHtml(roleLabel)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (type === 'val_agents') {
            if (typeof TrophiesManager !== 'undefined' && !TrophiesManager._valorantAgentsCache && !AppState.fetchingValAgents) {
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
            const agents = Array.isArray(meta.agents) ? meta.agents.filter(Boolean).slice(0, 3) : [];
            if (agents.length === 0) {
                return `
                    <div class="bento-empty-visual">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        <span class="bento-block-sub">${this.escapeHtml(_bbT('bento.selectAgents', 'Ajan seçmek için düzenle'))}</span>
                    </div>
                `;
            }
            const span = Number(block.span) || 6;
            const maxVisible = span >= 6 ? 3 : (span >= 4 ? 2 : 1);
            const visibleAgents = agents.slice(0, maxVisible);

            // Geniş blok (2/3 veya 1/1) + tek ajan => Yatay Hero düzeni (isim solda, ajan sağda)
            if (visibleAgents.length === 1 && span >= 4) {
                const art = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getValorantAgentData)
                    ? TrophiesManager.getValorantAgentData(visibleAgents[0])
                    : { name: visibleAgents[0], bustPortrait: '', background: '', colors: ['#ff4655', '#1f2937', '#111827', '#090c14'] };
                const c1 = art.colors?.[0] || '#ff4655';
                const c2 = art.colors?.[2] || '#1f2937';
                return `
                    <div class="bento-val-hero" style="--val-c1: ${this.escapeHtml(c1)}; --val-c2: ${this.escapeHtml(c2)};" title="${this.escapeHtml(art.name)}">
                        ${art.background ? `<img src="${this.escapeHtml(art.background)}" alt="" class="bento-val-hero-bg" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                        <div class="bento-val-hero-fade" aria-hidden="true"></div>
                        <div class="bento-val-hero-caption">
                            <span class="bento-val-hero-kicker">${this.escapeHtml(label)}</span>
                            <span class="bento-val-hero-name">${this.escapeHtml(art.name)}</span>
                        </div>
                        ${art.bustPortrait ? `<img src="${this.escapeHtml(art.bustPortrait)}" alt="${this.escapeHtml(art.name)}" class="bento-val-hero-portrait" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                    </div>
                `;
            }

            const tilesHtml = visibleAgents.map(name => {
                const art = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getValorantAgentData)
                    ? TrophiesManager.getValorantAgentData(name)
                    : { name, bustPortrait: '', background: '', colors: ['#ff4655', '#1f2937', '#111827', '#090c14'] };
                const c1 = art.colors?.[0] || '#ff4655';
                const c2 = art.colors?.[2] || '#1f2937';
                return `
                    <div class="bento-val-tile" style="--val-c1: ${this.escapeHtml(c1)}; --val-c2: ${this.escapeHtml(c2)};" title="${this.escapeHtml(art.name)}">
                        ${art.background ? `<img src="${this.escapeHtml(art.background)}" alt="" class="bento-val-bg" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                        ${art.bustPortrait ? `<img src="${this.escapeHtml(art.bustPortrait)}" alt="${this.escapeHtml(art.name)}" class="bento-val-portrait" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                        <div class="bento-art-fade" aria-hidden="true"></div>
                        <span class="bento-val-name">${this.escapeHtml(art.name)}</span>
                    </div>
                `;
            }).join('');
            return `<div class="bento-val-strip" data-count="${visibleAgents.length}" data-span="${span}">${tilesHtml}</div>`;
        }

        if (type === 'cs2_weapon') {
            if (typeof TrophiesManager !== 'undefined' && !TrophiesManager._cs2WeaponsCache && !AppState.fetchingCs2Weapons) {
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
            const weaponName = String(meta.weapon || val || 'AK-47').trim();
            const skinName = String(meta.skin || sub || '').trim();
            const rawRarity = String(meta.rarityColor || '').trim();
            const rarityColor = /^#[0-9a-fA-F]{6}$/.test(rawRarity) ? rawRarity : '';
            const safeImg = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                ? (TrophiesManager.sanitizeHttpsUrl(meta.image || '') || TrophiesManager.sanitizeHttpsUrl(TrophiesManager.getCS2WeaponImage?.(weaponName) || ''))
                : '';
            return `
                <div class="bento-weapon-card">
                    <div class="bento-weapon-head">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        ${meta.playstyle ? `<span class="bento-chip is-accent">${this.escapeHtml(meta.playstyle)}</span>` : ''}
                    </div>
                    <div class="bento-weapon-visual">
                        ${safeImg ? `<img src="${this.escapeHtml(safeImg)}" alt="${this.escapeHtml(weaponName)}" class="bento-weapon-img" loading="eager" decoding="async" data-img-fallback="hide">` : ''}
                    </div>
                    <div class="bento-weapon-meta">
                        <span class="bento-weapon-name">${this.escapeHtml(weaponName)}</span>
                        ${skinName ? `<span class="bento-weapon-skin" ${rarityColor ? `style="color: ${this.escapeHtml(rarityColor)};"` : ''}>${this.escapeHtml(skinName)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (type === 'bh_solo') {
            const myName = String(norm.handle || '').split('(#')[0].trim() || _bbT('bento.duo.you', 'Sen');
            const myLegend = String(meta.myLegend || '').trim();
            const mySkin = String(meta.mySkin || '').trim();
            const myImg = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                ? TrophiesManager.sanitizeHttpsUrl(meta.myImg || '')
                : '';

            const peakVal = String(val || '').trim();
            const bannerUrl = (typeof TrophiesManager !== 'undefined' && peakVal)
                ? TrophiesManager.getRankEmblemUrl?.('brawlhalla', peakVal)
                : '';

            const games1v1 = Number(norm.raw?.games ?? 0) || 0;
            const seasonPeak = (games1v1 > 0 && Number(norm.raw?.peakRating) > 0) ? `${norm.raw.peakRating} ELO` : 'Unranked';

            return `
                <div class="bento-bh-stage bento-bh-solo">
                    <span class="bento-block-label bento-bh-tag">1v1</span>
                    <div class="bento-duo-side is-solo-hero">
                        <div class="bento-duo-portrait-wrap">
                            ${myImg
                                ? `<img src="${this.escapeHtml(myImg)}" alt="${this.escapeHtml(myLegend || myName)}"${mySkin ? ` title="${this.escapeHtml(mySkin)}"` : ''} class="bento-duo-portrait" loading="eager" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide">`
                                : `<span class="bento-duo-monogram">${this.escapeHtml((myLegend || myName || '?').slice(0, 2).toUpperCase())}</span>`}
                        </div>
                        <div class="bento-duo-meta">
                            ${myLegend ? `<span class="bento-duo-legend is-solo-legend-title">${this.escapeHtml(myLegend)}</span>` : ''}
                        </div>
                    </div>
                    <div class="bento-duo-center is-solo-stats">
                        ${bannerUrl ? `<img src="${this.escapeHtml(bannerUrl)}" alt="${this.escapeHtml(peakVal)}" class="bento-duo-banner" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide">` : ''}
                        <span class="bento-duo-peak-val">${this.escapeHtml(peakVal || '—')}</span>
                        <span class="bento-duo-season">${this.escapeHtml(`Sezon: ${seasonPeak}`)}</span>
                    </div>
                </div>
            `;
        }

        if (type === 'bh_duo') {
            const myName = String(norm.handle || '').split('(#')[0].trim() || _bbT('bento.duo.you', 'Sen');
            const myLegend = String(meta.myLegend || '').trim();
            const mySkin = String(meta.mySkin || '').trim();
            const myImg = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                ? TrophiesManager.sanitizeHttpsUrl(meta.myImg || '')
                : '';

            const partnerName = String(meta.partnerName || '').trim() || _bbT('bento.duo.partner', 'Duo');
            const partnerLegend = String(meta.partnerLegend || '').trim();
            const partnerSkin = String(meta.partnerSkin || '').trim();
            const partnerImg = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                ? TrophiesManager.sanitizeHttpsUrl(meta.partnerImg || '')
                : '';

            const duoPeakVal = String(meta.duoPeak || val || '').trim();
            const duoBannerUrl = (typeof TrophiesManager !== 'undefined' && duoPeakVal)
                ? TrophiesManager.getRankEmblemUrl?.('brawlhalla', duoPeakVal)
                : '';

            // Sezonluk 2v2 bilgisini yalnızca gerçekten oynanmış bir takım verisi varsa göster ("Unranked" yazma).
            let season2v2Text = '';
            const teams = Array.isArray(norm.raw?.teams2v2) ? norm.raw.teams2v2 : [];
            const partnerLow = partnerName.toLowerCase();
            const matchedTeam = partnerLow
                ? teams.find(t => String(t?.partnerName || '').toLowerCase() === partnerLow && Number(t?.peak_rating) > 0)
                : null;
            if (matchedTeam) {
                season2v2Text = `Sezon: ${matchedTeam.peak_rating} ELO`;
            } else if (norm.raw?.games2v2 > 0 && Number(norm.raw?.peak2v2) > 0) {
                season2v2Text = `Sezon: ${norm.raw.peak2v2} ELO`;
            }

            const renderSide = (sideName, legend, skin, imgUrl, sideClass) => `
                <div class="bento-duo-side ${sideClass}">
                    <div class="bento-duo-portrait-wrap">
                        ${imgUrl
                            ? `<img src="${this.escapeHtml(imgUrl)}" alt="${this.escapeHtml(legend || sideName)}"${skin ? ` title="${this.escapeHtml(skin)}"` : ''} class="bento-duo-portrait" loading="eager" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide">`
                            : `<span class="bento-duo-monogram">${this.escapeHtml((legend || sideName || '?').slice(0, 2).toUpperCase())}</span>`}
                    </div>
                    <div class="bento-duo-meta">
                        <span class="bento-duo-player">${this.escapeHtml(sideName)}</span>
                        ${legend ? `<span class="bento-duo-legend">${this.escapeHtml(legend)}</span>` : ''}
                    </div>
                </div>
            `;

            return `
                <div class="bento-bh-stage bento-bh-duo">
                    <span class="bento-block-label bento-bh-tag">2v2</span>
                    ${renderSide(myName, myLegend, mySkin, myImg, 'is-left')}
                    <div class="bento-duo-center">
                        ${duoBannerUrl ? `<img src="${this.escapeHtml(duoBannerUrl)}" alt="${this.escapeHtml(duoPeakVal)}" class="bento-duo-banner" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide">` : ''}
                        <span class="bento-duo-peak-val">${this.escapeHtml(duoPeakVal || '—')}</span>
                        ${season2v2Text ? `<span class="bento-duo-season">${this.escapeHtml(season2v2Text)}</span>` : ''}
                    </div>
                    ${renderSide(partnerName, partnerLegend, partnerSkin, partnerImg, 'is-right')}
                </div>
            `;
        }

        if (type === 'bh_weapons') {
            const rawList = Array.isArray(meta.agents)
                ? meta.agents.map(w => String(w || '').trim()).filter(Boolean).slice(0, 3)
                : String(val || '').split(',').map(w => w.trim()).filter(Boolean).slice(0, 3);
            const span = Number(block.span) || 3;
            const showNames = span >= 4;
            const itemsHtml = rawList.length > 0
                ? rawList.map(w => {
                    const iconUrl = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getBrawlhallaWeaponIconUrl?.(w)) || '';
                    const svgFallback = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getBrawlhallaWeaponIconSvg?.(w)) || '';
                    const iconHtml = iconUrl
                        ? `<img src="${this.escapeHtml(iconUrl)}" alt="${this.escapeHtml(w)}" class="bento-bh-weapons-img" loading="eager" decoding="async" data-img-fallback="next-inline-flex"><span class="bento-bh-weapon-svg-fb" style="display:none;align-items:center;">${svgFallback}</span>`
                        : svgFallback;
                    return `<div class="bento-bh-weapons-item" title="${this.escapeHtml(w)}">${iconHtml}${showNames ? `<span class="bento-bh-weapons-name">${this.escapeHtml(w)}</span>` : ''}</div>`;
                }).join('')
                : `<span class="bento-block-value">—</span>`;

            return `
                <div class="bento-metric-layout bento-bh-weapons-block">
                    <span class="bento-block-label">${this.escapeHtml(label || 'Favori Silahlar')}</span>
                    <div class="bento-bh-weapons-row">${itemsHtml}</div>
                </div>
            `;
        }

        return `
            <div class="bento-metric-layout">
                <span class="bento-block-label">${this.escapeHtml(label)}</span>
                <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
            </div>
        `;
    },

    renderGamingBentoCard(norm, options = {}) {
        if (!norm) return '';
        const isEditing = Boolean(options.isEditing);
        const setupStep = options.setupStep ?? 2;
        const activeBlockId = options.activeBlockId || null;
        const blocks = Array.isArray(norm.blocks) ? norm.blocks : [];
        const fallbackHarf = (norm.baslik || 'NK').substring(0, 2).toUpperCase();
        const region = norm.region ? String(norm.region).toUpperCase() : '';
        const trustLevel = norm.trustLevel || (norm.verified ? 'verified' : 'manual');

        const blocksHtml = blocks.map(b => {
            const isSelected = isEditing && activeBlockId && b.id === activeBlockId;
            const classes = [
                'bento-block',
                `bento-type-${b.type}`,
                b.source === 'api' ? 'is-api-source' : 'is-manual-source',
                isSelected ? 'is-block-editing' : ''
            ].filter(Boolean).join(' ');
            return `
                <div class="${classes}" data-block-id="${this.escapeHtml(b.id)}" data-block-type="${this.escapeHtml(b.type)}" data-span="${b.span || 3}">
                    ${isEditing ? this._renderBentoBlockToolbar(b) : ''}
                    <div class="bento-block-content">
                        ${this._renderBentoBlockInner(b, norm, isEditing)}
                    </div>
                </div>
            `;
        }).join('');

        const headerHtml = !isEditing ? `
            <div class="bento-game-header is-compact">
                <div class="bento-header-left">
                    <div class="bento-game-icon">
                        ${norm.faviconUrl ? `
                            <img src="${this.escapeHtml(norm.faviconUrl)}" alt="${this.escapeHtml(norm.baslik)}" loading="lazy" data-img-fallback="next-inline-flex">
                            <span style="display:none;">${this.escapeHtml(fallbackHarf)}</span>
                        ` : `
                            <span style="display:inline-flex;">${this.escapeHtml(fallbackHarf)}</span>
                        `}
                    </div>
                    <div class="bento-header-handle-row">
                        <span class="bento-header-handle" title="${this.escapeHtml((norm.tur === 'brawlhalla' && /^7656119\d{10}$/.test(String(norm.handle || '').trim())) ? norm.baslik : norm.handle)}">${this.escapeHtml((norm.tur === 'brawlhalla' && /^7656119\d{10}$/.test(String(norm.handle || '').trim())) ? norm.baslik : (norm.handle || norm.baslik))}</span>
                        ${this.renderTrustBadge(trustLevel, true)}
                    </div>
                </div>
                ${region ? `<span class="bento-region-badge">${this.escapeHtml(region)}</span>` : ''}
            </div>
        ` : '';

        if (isEditing && setupStep === 1) {
            return `
                <div class="trophy-root-card bento-card is-editing is-step-1" style="--game-accent: ${this.escapeHtml(norm.accent || '#5c7cfa')};" data-trophy-tur="${this.escapeHtml(norm.tur)}" data-username="${this.escapeHtml(norm.kullanici)}">
                    <div class="bento-edit-identity-slot"></div>
                </div>
            `;
        }

        return `
            <div class="trophy-root-card bento-card ${isEditing ? 'is-editing' : ''}" style="--game-accent: ${this.escapeHtml(norm.accent || '#5c7cfa')};" data-trophy-tur="${this.escapeHtml(norm.tur)}" data-username="${this.escapeHtml(norm.kullanici)}">
                ${headerHtml}

                ${isEditing ? '<div class="bento-edit-identity-slot"></div>' : ''}

                ${blocks.length > 0 ? `
                    <div class="bento-grid">${blocksHtml}</div>
                ` : `
                    <div class="bento-empty-grid">
                        <span>${this.escapeHtml(_bbT('bento.emptyBlocks', 'Henüz modül bloğu eklenmemiş.'))}</span>
                    </div>
                `}

                ${isEditing ? '<div class="bento-edit-footer-slot"></div>' : ''}
            </div>
        `;
    }
};
