import { AppState } from '../state.js';

const _bbT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

export const renderBentoBlocksPart = {
    renderTrustBadge(trustLevel, compact = false) {
        if (trustLevel === 'verified') {
            const label = _bbT('trophies.verifiedBadge', 'Onaylı');
            const title = _bbT('trophies.verifiedTitle', 'Hesap sahipliği doğrulanmış');
            return `<span class="trophy-verify-badge is-verified" title="${this.escapeHtml(title)}" aria-label="${this.escapeHtml(label)}"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>${compact ? '' : `<span>${this.escapeHtml(label)}</span>`}</span>`;
        }
        return '';
    },

    _renderBentoBlockToolbar(block, isTemplated = false, options = {}) {
        const isLockedApi = block.source === 'api';
        const isDual = block.type === 'rank' && block.meta?.variant === 'dual';
        if (isTemplated) {
            const canEdit = !isLockedApi || isDual || block.type === 'osu_beatmap';
            const slotId = block.meta?.slotId || '';
            const showAddHero2 = Boolean(options.canAddHero2 && (slotId === 'val_hero_1' || slotId === 'lol_hero_1' || (options.osuHero1Slot && slotId === options.osuHero1Slot)));
            const showHideHero2 = slotId === 'val_hero_2' || slotId === 'lol_hero_2' || Boolean(options.osuHero2Slot && slotId === options.osuHero2Slot);
            const showHideExtra = block.meta?.optional === '1' && !showHideHero2 && (!isLockedApi || String(slotId).startsWith('osu_'));
            const addHero2Lbl = _bbT('bento.addHero2Short', '+ 2. Afiş');
            const hideHero2Lbl = _bbT('bento.hideHero2Short', 'Gizle');
            return `
                <div class="bento-block-toolbar is-templated">
                    <span class="bento-slot-badge${isLockedApi && !isDual ? ' is-api' : ''}">${this.escapeHtml(isLockedApi && !isDual ? 'API' : (block.label || ''))}</span>
                    <div class="bento-tool-right">
                        ${showAddHero2 ? `<button type="button" class="bento-hero-toggle-btn" data-action="show-hero-2">${this.escapeHtml(addHero2Lbl)}</button>` : ''}
                        ${showHideHero2 ? `<button type="button" class="bento-hero-toggle-btn" data-action="hide-hero-2">${this.escapeHtml(hideHero2Lbl)}</button>` : ''}
                        ${canEdit ? `
                            <button type="button" class="bento-tool-btn bento-edit-btn" data-action="edit-block" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.editTitle', 'Bloğu düzenle'))}" aria-label="${this.escapeHtml(_bbT('bento.editTitle', 'Bloğu düzenle'))}">
                                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                            </button>
                        ` : ''}
                        ${showHideExtra ? `<button type="button" class="bento-tool-btn bento-del-btn" data-action="hide-extra" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.deleteTitle', 'Kaldır'))}" aria-label="${this.escapeHtml(_bbT('bento.deleteTitle', 'Kaldır'))}">&times;</button>` : ''}
                    </div>
                </div>
            `;
        }
        return `
            <div class="bento-block-toolbar">
                <button type="button" class="bento-tool-btn bento-drag-handle" data-block-id="${this.escapeHtml(block.id)}" title="${this.escapeHtml(_bbT('bento.dragTitle', 'Sürükle ve sırala'))}" aria-label="${this.escapeHtml(_bbT('bento.dragTitle', 'Sürükle ve sırala'))}">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"></circle><circle cx="15" cy="6" r="1.6"></circle><circle cx="9" cy="12" r="1.6"></circle><circle cx="15" cy="12" r="1.6"></circle><circle cx="9" cy="18" r="1.6"></circle><circle cx="15" cy="18" r="1.6"></circle></svg>
                </button>
                <div class="bento-tool-right">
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

    _getLegoIconSvg(iconName, size = 14) {
        const s = Number(size) || 14;
        const base = `viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
        switch (String(iconName || '').toLowerCase()) {
            case 'flame':
                return `<svg ${base}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>`;
            case 'bolt':
                return `<svg ${base}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
            case 'clock':
                return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;
            case 'star':
                return `<svg ${base}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
            case 'shield':
                return `<svg ${base}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
            case 'trophy':
                return `<svg ${base}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>`;
            case 'keyboard':
                return `<svg ${base}><rect x="2" y="5" width="20" height="14" rx="2"></rect><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"></path></svg>`;
            case 'chess':
                return `<svg ${base}><path d="M5 20h14"></path><path d="M7 20v-2a3 3 0 0 1 2-2.83V11H8V9h1.5L10 6h4l.5 3H16v2h-1v4.17A3 3 0 0 1 17 18v2"></path><circle cx="12" cy="4" r="2"></circle></svg>`;
            case 'globe':
                return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`;
            case 'tag':
                return `<svg ${base}><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>`;
            case 'bar':
                return `<svg ${base}><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`;
            case 'target':
                return `<svg ${base}><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.5"></circle></svg>`;
            case 'book':
                return `<svg ${base}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>`;
            default:
                return '';
        }
    },

    _renderMetricLego(block, norm) {
        const meta = block.meta || {};
        const variant = String(meta.variant || 'default').toLowerCase();
        const label = block.label || (typeof TrophiesManager !== 'undefined' && TrophiesManager.getModuleLabel?.(block.type)) || block.type;
        const val = block.value || '';
        const sub = block.sub || '';
        const iconName = String(meta.icon || '').trim();

        if (variant === 'peak') {
            const emblemUrl = (typeof TrophiesManager !== 'undefined' && val)
                ? TrophiesManager.getRankEmblemUrl?.(norm.tur, val)
                : '';
            const iconSvg = !emblemUrl && iconName ? this._getLegoIconSvg(iconName, 16) : '';
            return `
                <div class="bento-metric-layout is-rank-like is-peak ${emblemUrl || iconSvg ? 'has-emblem' : ''}">
                    ${emblemUrl ? `
                        <div class="bento-emblem-wrap">
                            <img src="${this.escapeHtml(emblemUrl)}" alt="${this.escapeHtml(val)}" class="bento-emblem-img" decoding="async" data-img-fallback="hide">
                        </div>
                    ` : (iconSvg ? `<div class="bento-emblem-wrap is-lego-icon">${iconSvg}</div>` : '')}
                    <div class="bento-metric-text">
                        <span class="bento-block-label">★ ${this.escapeHtml(label)}</span>
                        <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                        ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (variant === 'emblem') {
            const emblemUrl = (typeof TrophiesManager !== 'undefined' && val)
                ? TrophiesManager.getRankEmblemUrl?.(norm.tur, val)
                : '';
            const iconSvg = !emblemUrl ? this._getLegoIconSvg(iconName || 'bar', 18) : '';
            return `
                <div class="bento-metric-layout is-rank-like ${emblemUrl || iconSvg ? 'has-emblem' : ''}">
                    ${emblemUrl ? `
                        <div class="bento-emblem-wrap">
                            <img src="${this.escapeHtml(emblemUrl)}" alt="${this.escapeHtml(val)}" class="bento-emblem-img" decoding="async" data-img-fallback="hide">
                        </div>
                    ` : (iconSvg ? `<div class="bento-emblem-wrap is-lego-icon">${iconSvg}</div>` : '')}
                    <div class="bento-metric-text">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                        ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
        }

        if (variant === 'badge') {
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

        const span = Number(block.span) || 3;
        if (iconName && span >= 3) {
            const softIcon = this._getLegoIconSvg(iconName, 16);
            if (softIcon) {
                return `
                    <div class="bento-metric-layout is-rank-like is-soft-metric has-emblem">
                        <div class="bento-emblem-wrap is-lego-icon is-soft">${softIcon}</div>
                        <div class="bento-metric-text">
                            <span class="bento-block-label">${this.escapeHtml(label)}</span>
                            <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                            ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                        </div>
                    </div>
                `;
            }
        }

        const inlineIcon = iconName ? this._getLegoIconSvg(iconName, 11) : '';
        return `
            <div class="bento-metric-layout is-stat">
                <span class="bento-block-label">${inlineIcon ? `${inlineIcon}<span>${this.escapeHtml(label)}</span>` : this.escapeHtml(label)}</span>
                <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
            </div>
        `;
    },

    _renderChipsLego(block) {
        const meta = block.meta || {};
        const label = block.label || (typeof TrophiesManager !== 'undefined' && TrophiesManager.getModuleLabel?.('chips')) || 'Etiketler';
        const items = Array.isArray(meta.items) && meta.items.length > 0
            ? meta.items.map(x => String(x || '').trim()).filter(Boolean).slice(0, 4)
            : String(block.value || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 4);
        const chipsHtml = items.length > 0
            ? items.map(it => `<span class="bento-chip">${this.escapeHtml(it)}</span>`).join('')
            : `<span class="bento-block-value">—</span>`;
        return `
            <div class="bento-metric-layout is-chips">
                <span class="bento-block-label">${this.escapeHtml(label)}</span>
                <div class="bento-chips-row">${chipsHtml}</div>
            </div>
        `;
    },

    _renderBentoBlockInner(block, norm, isEditing) {
        const type = block.type;
        const label = block.label || (typeof TrophiesManager !== 'undefined' && TrophiesManager.getModuleLabel?.(type)) || type;
        const val = block.value || '';
        const sub = block.sub || '';
        const meta = block.meta || {};

        if (type === 'metric') {
            return this._renderMetricLego(block, norm);
        }

        if (type === 'chips') {
            return this._renderChipsLego(block);
        }

        if (type === 'rank' || type === 'peak') {
            const isPlaceholderVal = (v) => !v || v === '—' || v === 'Belirtilmedi' || v === 'Not specified';
            const isLolEmblem = norm.tur === 'lol' || norm.tur === 'tft';
            const renderRankLayer = (layerLabel, layerVal, layerSub, allowEmblem, extraClass = '') => {
                const isPremier = (norm.tur === 'cs2' || norm.tur === 'faceit') && meta.queue === 'premier';
                const premierColor = (isPremier && typeof TrophiesManager !== 'undefined' && layerVal && !isPlaceholderVal(layerVal))
                    ? TrophiesManager.getPremierColor?.(layerVal) || '#de9b35'
                    : '';
                const emblemUrl = (!isPremier && allowEmblem && typeof TrophiesManager !== 'undefined' && layerVal && !isPlaceholderVal(layerVal))
                    ? TrophiesManager.getRankEmblemUrl?.(norm.tur, layerVal)
                    : '';
                const isBhBanner = norm.tur === 'brawlhalla' && Boolean(emblemUrl);
                return `
                    <div class="bento-metric-layout is-rank-like ${(emblemUrl || isPremier) ? 'has-emblem' : ''} ${extraClass}">
                        ${isPremier ? `
                            <div class="bento-premier-pill" style="--premier-color: ${this.escapeHtml(premierColor || '#de9b35')};" aria-hidden="true"><span></span><span></span></div>
                        ` : (emblemUrl ? `
                            <div class="bento-emblem-wrap${isLolEmblem ? ' is-lol-emblem' : ''}${isBhBanner ? ' is-bh-banner' : ''}">
                                <img src="${this.escapeHtml(emblemUrl)}" alt="${this.escapeHtml(layerVal)}" class="bento-emblem-img" decoding="async" data-img-fallback="hide">
                            </div>
                        ` : '')}
                        <div class="bento-metric-text">
                            <span class="bento-block-label">${this.escapeHtml(layerLabel)}</span>
                            <span class="bento-block-value">${this.escapeHtml(layerVal || '—')}</span>
                            ${layerSub ? `<span class="bento-block-sub">${this.escapeHtml(layerSub)}</span>` : ''}
                        </div>
                    </div>
                `;
            };

            if (type === 'rank' && (meta.variant === 'dual' || meta.peakValue)) {
                const hasPeak = !isPlaceholderVal(meta.peakValue);
                const hasCur = !isPlaceholderVal(val);
                const peakLbl = `★ ${meta.peakLabel || _bbT('bento.mod.peak', 'Zirve')}`;
                const curAllowEmblem = norm.tur !== 'brawlhalla';
                if (hasPeak && hasCur) {
                    const swapIcon = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"></path><path d="M20 7H4"></path><path d="M8 21l-4-4 4-4"></path><path d="M4 17h16"></path></svg>`;
                    return `
                        <div class="bento-dual-rank" title="${this.escapeHtml(_bbT('bento.dualFlipHint', 'Zirve / güncel derece arasında geç'))}">
                            ${renderRankLayer(peakLbl, meta.peakValue, meta.peakSub || '', true, 'bento-dual-layer is-primary is-peak')}
                            ${renderRankLayer(label, val, sub, curAllowEmblem, 'bento-dual-layer is-secondary is-current')}
                            <span class="bento-dual-badge" aria-hidden="true">${swapIcon}</span>
                        </div>
                    `;
                }
                if (hasPeak && !hasCur) {
                    return renderRankLayer(peakLbl, meta.peakValue, meta.peakSub || '', true, 'is-peak');
                }
                return renderRankLayer(label, val || '—', sub, curAllowEmblem);
            }

            // Brawlhalla'da gerçek rank afişi YALNIZCA kullanıcının elle girdiği Peak bloklarında gösterilir.
            const shouldShowEmblem = !(norm.tur === 'brawlhalla' && type === 'rank');
            const isPeak = type === 'peak';
            const displayLabel = isPeak ? `★ ${label}` : label;
            return renderRankLayer(displayLabel, val || '—', sub, shouldShowEmblem);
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
            if (norm.tur === 'osu' && meta.variant === 'osu_skin') {
                const safeLink = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                    ? TrophiesManager.sanitizeHttpsUrl(meta.link || '')
                    : '';
                const domainLabel = (safeLink && typeof TrophiesManager !== 'undefined' && TrophiesManager.formatDomainBadge)
                    ? TrophiesManager.formatDomainBadge(safeLink)
                    : '';
                const displayVal = val || domainLabel || '—';
                const showDomainSub = Boolean(val && domainLabel);
                const extIcon = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
                return `
                    <div class="bento-metric-layout is-main is-osu-skin">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        <div class="bento-osu-skin-row">
                            ${(safeLink && !isEditing)
                                ? `<a href="${this.escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="bento-osu-skin-link" title="${this.escapeHtml(safeLink)}"><span class="bento-block-value is-text">${this.escapeHtml(displayVal)}</span>${extIcon}</a>`
                                : `<span class="bento-block-value is-text">${this.escapeHtml(displayVal)}</span>`}
                        </div>
                        ${showDomainSub ? `<span class="bento-osu-skin-domain">${this.escapeHtml(domainLabel)}</span>` : ''}
                    </div>
                `;
            }
            if (norm.tur === 'osu' && meta.variant === 'osu_gear') {
                const safeLink = (typeof TrophiesManager !== 'undefined' && TrophiesManager.sanitizeHttpsUrl)
                    ? TrophiesManager.sanitizeHttpsUrl(meta.link || '')
                    : '';
                const domainLabel = (safeLink && typeof TrophiesManager !== 'undefined' && TrophiesManager.formatDomainBadge)
                    ? TrophiesManager.formatDomainBadge(safeLink)
                    : '';
                const gearVal = String(val || '').trim();
                const gearLow = gearVal.toLowerCase();
                const isMouseOnly = gearLow.includes('mouse') && !gearLow.includes('tablet');
                const gearIconSvg = isMouseOnly
                    ? `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6"></rect><line x1="12" y1="7" x2="12" y2="11"></line></svg>`
                    : `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2.5"></rect><path d="M17 3l-6 8"></path><line x1="6" y1="10" x2="6" y2="14"></line></svg>`;
                const extIcon = `<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
                const hasDetail = Boolean(String(sub || '').trim() || safeLink);
                const primaryHtml = `
                    <div class="bento-metric-layout is-rank-like is-osu-gear has-emblem${hasDetail ? ' bento-dual-layer is-primary' : ''}">
                        <div class="bento-emblem-wrap is-lego-icon is-soft">${gearIconSvg}</div>
                        <div class="bento-metric-text">
                            <span class="bento-block-label">${this.escapeHtml(label)}</span>
                            <span class="bento-block-value is-text">${this.escapeHtml(gearVal || '—')}</span>
                        </div>
                    </div>
                `;
                if (!hasDetail) return primaryHtml;
                const swapIcon = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"></path><path d="M20 7H4"></path><path d="M8 21l-4-4 4-4"></path><path d="M4 17h16"></path></svg>`;
                return `
                    <div class="bento-dual-rank is-gear-dual" title="${this.escapeHtml(_bbT('bento.osu.gearFlipHint', 'Ekipman detayını gör'))}">
                        ${primaryHtml}
                        <div class="bento-metric-layout is-osu-gear-detail bento-dual-layer is-secondary">
                            <span class="bento-block-label">${this.escapeHtml(_bbT('bento.osu.gearDetail', 'Ekipman Detayı'))}</span>
                            ${sub ? `<span class="bento-block-value is-text bento-osu-gear-model">${this.escapeHtml(sub)}</span>` : ''}
                            ${(safeLink && !isEditing)
                                ? `<a href="${this.escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="bento-osu-skin-domain is-link">${this.escapeHtml(domainLabel || safeLink)}${extIcon}</a>`
                                : (domainLabel ? `<span class="bento-osu-skin-domain">${this.escapeHtml(domainLabel)}</span>` : '')}
                        </div>
                        <span class="bento-dual-badge" aria-hidden="true">${swapIcon}</span>
                    </div>
                `;
            }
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
            const isDualTime = meta.variant === 'dual' && Boolean(String(meta.peakValue || '').trim()) && Boolean(String(val || '').trim());
            const clockSvg = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;
            const primaryHtml = `
                <div class="bento-metric-layout is-playtime${isDualTime ? ' bento-dual-layer is-primary' : ''}">
                    <span class="bento-block-label">${clockSvg}<span>${this.escapeHtml(label)}</span></span>
                    <span class="bento-block-value">${this.escapeHtml(val || '—')}</span>
                    ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                </div>
            `;
            if (!isDualTime) return primaryHtml;
            const swapIcon = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"></path><path d="M20 7H4"></path><path d="M8 21l-4-4 4-4"></path><path d="M4 17h16"></path></svg>`;
            const secLabel = meta.peakLabel || _bbT('bento.slot.osuPlayCount', 'Oyun Sayısı');
            return `
                <div class="bento-dual-rank is-playtime-dual" title="${this.escapeHtml(_bbT('bento.osu.playtimeFlipHint', 'Süre / oyun sayısı arasında geç'))}">
                    ${primaryHtml}
                    <div class="bento-metric-layout is-playtime bento-dual-layer is-secondary">
                        <span class="bento-block-label">${this.escapeHtml(secLabel)}</span>
                        <span class="bento-block-value">${this.escapeHtml(meta.peakValue)}</span>
                        ${meta.peakSub ? `<span class="bento-block-sub">${this.escapeHtml(meta.peakSub)}</span>` : ''}
                    </div>
                    <span class="bento-dual-badge" aria-hidden="true">${swapIcon}</span>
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
            const displayVal = String(val || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || val;
            const activeModes = Array.isArray(meta.items)
                ? meta.items.map(x => String(x || '').replace(/\s*\([^)]*\)\s*$/, '').trim()).filter(Boolean).slice(0, 3)
                : [];
            const primaryModeHtml = `
                <div class="bento-metric-layout is-mode ${modeIconUrl || modeFallbackSvg ? 'has-emblem' : ''}${activeModes.length > 0 ? ' bento-dual-layer is-primary' : ''}">
                    <div class="bento-emblem-wrap is-mode-icon">
                        ${modeIconUrl ? `
                            <img src="${this.escapeHtml(modeIconUrl)}" alt="${this.escapeHtml(displayVal || label)}" class="bento-emblem-img" decoding="async" data-img-fallback="next-inline-flex">
                            <span class="bento-mode-svg-fallback" style="display:none;align-items:center;justify-content:center;">${modeFallbackSvg}</span>
                        ` : `
                            <span class="bento-mode-svg-fallback" style="display:inline-flex;align-items:center;justify-content:center;">${modeFallbackSvg}</span>
                        `}
                    </div>
                    <div class="bento-metric-text">
                        <span class="bento-block-label">${this.escapeHtml(label)}</span>
                        <span class="bento-block-value">${this.escapeHtml(displayVal || '—')}</span>
                        ${sub ? `<span class="bento-block-sub">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                </div>
            `;
            if (activeModes.length > 0) {
                const swapIcon = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"></path><path d="M20 7H4"></path><path d="M8 21l-4-4 4-4"></path><path d="M4 17h16"></path></svg>`;
                return `
                    <div class="bento-dual-rank is-mode-dual" title="${this.escapeHtml(_bbT('bento.modeFlipHint', 'Favori / sevilen oyun modları arasında geç'))}">
                        ${primaryModeHtml}
                        <div class="bento-metric-layout is-active-modes bento-dual-layer is-secondary">
                            <span class="bento-block-label">${this.escapeHtml(_bbT('bento.activeModes', 'Sevilen Modlar'))}</span>
                            <div class="bento-active-modes-row">${activeModes.map(m => `<span class="bento-chip">${this.escapeHtml(m)}</span>`).join('')}</div>
                        </div>
                        <span class="bento-dual-badge" aria-hidden="true">${swapIcon}</span>
                    </div>
                `;
            }
            return primaryModeHtml;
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
            if (String(meta.variant || '').toLowerCase() === 'status') {
                return `
                    <div class="bento-status-row">
                        <span class="bento-status-dot" aria-hidden="true"></span>
                        <span class="bento-status-text">${this.escapeHtml(val || _bbT('bento.emptyValue', '—'))}</span>
                        ${sub ? `<span class="bento-status-meta">${this.escapeHtml(sub)}</span>` : ''}
                    </div>
                `;
            }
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
            const visibleAgents = block.meta?.slotId ? agents.slice(0, 1) : agents.slice(0, maxVisible);

            // Tek ajan (veya şablon afiş satırı) => Tam genişlik Yatay Hero düzeni (isim solda, ajan sağda)
            if (visibleAgents.length === 1 && (span >= 4 || block.meta?.slotId)) {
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

        if (type === 'osu_beatmap') {
            const setId = String(meta.beatmapsetId || '').replace(/[^\d]/g, '').slice(0, 12);
            const mapId = String(meta.beatmapId || '').replace(/[^\d]/g, '').slice(0, 12);
            const playmode = String(meta.playmode || 'osu').toLowerCase();
            const isBestPlay = String(meta.variant || '').toLowerCase() === 'best_play';
            const kickerLabel = label || (isBestPlay ? 'Best Play' : _bbT('bento.slot.osuFavMap', 'Favori Beatmap'));
            const coverUrl = (setId && typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuBeatmapCoverUrl)
                ? TrophiesManager.getOsuBeatmapCoverUrl(setId)
                : '';
            const coverFallback = (setId && typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuBeatmapCoverFallbackUrl)
                ? TrophiesManager.getOsuBeatmapCoverFallbackUrl(setId)
                : '';
            const mapUrl = (setId && typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuBeatmapUrl)
                ? TrophiesManager.getOsuBeatmapUrl(setId, mapId, playmode)
                : '';
            const mods = Array.isArray(meta.items)
                ? meta.items.map(x => String(x || '').trim().toUpperCase()).filter(Boolean).slice(0, 4)
                : [];
            const grade = String(meta.grade || '').toUpperCase().trim();
            const gradeCls = grade ? ` is-grade-${grade.toLowerCase()}` : '';
            const stars = String(meta.stars || '').trim();
            const bpm = String(meta.bpm || '').trim();
            const pp = String(meta.pp || '').trim();
            const acc = String(meta.acc || '').trim();
            const combo = String(meta.combo || '').trim();
            const hasScore = Boolean(pp || acc || grade || combo);

            if (!val && !setId) {
                return `
                    <div class="bento-empty-visual">
                        <span class="bento-block-label">${this.escapeHtml(kickerLabel)}</span>
                        <span class="bento-block-sub">${this.escapeHtml(_bbT('bento.osu.selectBeatmap', 'Beatmap seçmek için düzenle'))}</span>
                    </div>
                `;
            }

            const extIcon = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
            const fallbackRings = `<svg class="bento-osu-rings" viewBox="0 0 160 120" fill="none" aria-hidden="true"><circle cx="122" cy="54" r="46" stroke="currentColor" stroke-width="2" opacity="0.22"></circle><circle cx="122" cy="54" r="28" stroke="currentColor" stroke-width="3" opacity="0.34"></circle><circle cx="122" cy="54" r="9" fill="currentColor" opacity="0.38"></circle></svg>`;
            const scoreRightHtml = hasScore
                ? `
                    ${pp ? `<span class="bento-osu-pp">${this.escapeHtml(pp)}</span>` : ''}
                    ${(acc || combo) ? `<span class="bento-osu-score-sub">${this.escapeHtml([acc, combo].filter(Boolean).join(' · '))}</span>` : ''}
                `
                : `
                    ${stars ? `<span class="bento-osu-pp">★ ${this.escapeHtml(stars)}</span>` : ''}
                    ${bpm ? `<span class="bento-osu-score-sub">${this.escapeHtml(bpm)} BPM</span>` : ''}
                `;

            return `
                <div class="bento-osu-beatmap${coverUrl ? ' has-cover' : ' is-no-cover'}">
                    ${coverUrl
                        ? `<img src="${this.escapeHtml(coverUrl)}" alt="${this.escapeHtml(val || kickerLabel)}" class="bento-osu-cover" loading="eager" decoding="async" referrerpolicy="no-referrer" data-img-fallback="src" data-img-fallback-src="${this.escapeHtml(coverFallback)}">`
                        : `<div class="bento-osu-fallback-art" aria-hidden="true">${fallbackRings}</div>`}
                    <div class="bento-osu-fade" aria-hidden="true"></div>
                    <div class="bento-osu-top">
                        <div class="bento-osu-top-left">
                            <span class="bento-osu-kicker">${this.escapeHtml(kickerLabel)}</span>
                            ${stars ? `<span class="bento-osu-star-pill">★ ${this.escapeHtml(stars)}</span>` : ''}
                        </div>
                        <div class="bento-osu-top-right">
                            ${mods.length > 0 ? `<div class="bento-osu-mods">${mods.map(md => `<span class="bento-osu-mod-chip">${this.escapeHtml(md)}</span>`).join('')}</div>` : ''}
                            ${grade ? `<span class="bento-osu-grade${gradeCls}">${this.escapeHtml(grade)}</span>` : ''}
                            ${(!isEditing && mapUrl) ? `<a href="${this.escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer" class="bento-osu-map-link" title="${this.escapeHtml(_bbT('bento.osu.openBeatmap', "Haritayı osu!'da aç"))}" aria-label="${this.escapeHtml(_bbT('bento.osu.openBeatmap', "Haritayı osu!'da aç"))}">${extIcon}</a>` : ''}
                        </div>
                    </div>
                    <div class="bento-osu-bottom">
                        <div class="bento-osu-title-wrap">
                            <span class="bento-osu-title">${this.escapeHtml(val || '—')}</span>
                            ${sub ? `<span class="bento-osu-sub">${this.escapeHtml(sub)}</span>` : ''}
                        </div>
                        <div class="bento-osu-score-col">${scoreRightHtml}</div>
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

            const isCasualBh = meta.variant === 'casual';
            if (isCasualBh) {
                const bhLeg = (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.getBrawlhallaLegendData === 'function')
                    ? TrophiesManager.getBrawlhallaLegendData(myLegend)
                    : null;
                const renderW = (w) => {
                    if (!w) return '';
                    const iconUrl = TrophiesManager.getBrawlhallaWeaponIconUrl?.(w) || '';
                    const svgFallback = TrophiesManager.getBrawlhallaWeaponIconSvg?.(w) || '';
                    const iconHtml = iconUrl
                        ? `<img src="${this.escapeHtml(iconUrl)}" alt="${this.escapeHtml(w)}" class="bento-bh-weapon-img" width="14" height="14" decoding="async" data-img-fallback="next-inline-flex"><span class="bento-bh-weapon-svg-fb" style="display:none;align-items:center;">${svgFallback}</span>`
                        : svgFallback;
                    return `<span class="bento-chip is-weapon">${iconHtml}<span>${this.escapeHtml(w)}</span></span>`;
                };
                return `
                    <div class="bento-bh-stage bento-bh-solo is-casual-stage">
                        <div class="bento-duo-side is-solo-hero">
                            <div class="bento-duo-portrait-wrap">
                                ${myImg
                                    ? `<img src="${this.escapeHtml(myImg)}" alt="${this.escapeHtml(myLegend || myName)}"${mySkin ? ` title="${this.escapeHtml(mySkin)}"` : ''} class="bento-duo-portrait" loading="eager" decoding="async" referrerpolicy="no-referrer" data-img-fallback="hide">`
                                    : `<span class="bento-duo-monogram">${this.escapeHtml((myLegend || myName || '?').slice(0, 2).toUpperCase())}</span>`}
                            </div>
                        </div>
                        <div class="bento-duo-center is-solo-stats">
                            <span class="bento-duo-legend is-solo-legend-title">${this.escapeHtml(myLegend || myName)}</span>
                            ${mySkin ? `<span class="bento-duo-skin-sub">${this.escapeHtml(mySkin)}</span>` : ''}
                            ${bhLeg ? `<div class="bento-bh-casual-weapons">${renderW(bhLeg.w1)}${renderW(bhLeg.w2)}</div>` : ''}
                        </div>
                    </div>
                `;
            }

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

            const isCasualDuo = meta.variant === 'casual';
            if (isCasualDuo) {
                return `
                    <div class="bento-bh-stage bento-bh-duo is-casual-stage">
                        ${renderSide(myName, myLegend, mySkin, myImg, 'is-left')}
                        <div class="bento-duo-center">
                            <span class="bento-bh-casual-duo-pill">DUO</span>
                        </div>
                        ${renderSide(partnerName, partnerLegend, partnerSkin, partnerImg, 'is-right')}
                    </div>
                `;
            }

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
        const rawBlocks = Array.isArray(norm.blocks) ? norm.blocks : [];
        const isTemplated = options.isTemplated !== undefined
            ? Boolean(options.isTemplated)
            : rawBlocks.some(b => Boolean(b?.meta?.slotId));
        const osuHeroBlocks = rawBlocks.filter(b => b && b.type === 'osu_beatmap');
        const osuHero1Slot = osuHeroBlocks[0]?.meta?.slotId || '';
        const osuHero2Slot = osuHeroBlocks[1]?.meta?.slotId || '';
        const hasHiddenHero2 = rawBlocks.some(b => (b?.meta?.slotId === 'val_hero_2' || b?.meta?.slotId === 'lol_hero_2' || (osuHero2Slot && b?.meta?.slotId === osuHero2Slot)) && b?.meta?.hidden === '1');

        let blocks = rawBlocks.filter(b => b && b.meta?.hidden !== '1');
        if (!isEditing) {
            blocks = blocks.filter(b => {
                if (b.type === 'note' && !String(b.value || '').trim()) return false;
                if (b.meta?.optional === '1' && !b.meta?.link && (!String(b.value || '').trim() || b.value === '—')) return false;
                return true;
            });
        }

        if (isTemplated) {
            // Kısa notu (<= 32 karakter) üstteki veri satırına al; 3'ten az extraRow varsa yanına ekle
            const noteIdx = blocks.findIndex(b => b.type === 'note' && String(b.value || '').trim().length > 0 && String(b.value || '').trim().length <= 32);
            if (noteIdx > -1) {
                const noteBlk = blocks[noteIdx];
                const extraIndices = [];
                blocks.forEach((b, idx) => {
                    if (b.meta?.extraRow === '1') extraIndices.push(idx);
                });
                const firstHeroIdx = blocks.findIndex(b => ['val_agents', 'lol_champion', 'bh_solo', 'bh_duo', 'cs2_weapon', 'osu_beatmap'].includes(b.type));
                if (extraIndices.length === 1) {
                    const lastExtra = extraIndices[0];
                    blocks.splice(noteIdx, 1);
                    const targetIdx = lastExtra - (noteIdx < lastExtra ? 1 : 0) + 1;
                    blocks.splice(targetIdx, 0, { ...noteBlk, meta: { ...(noteBlk.meta || {}), extraRow: '1' } });
                } else if (firstHeroIdx > -1 && noteIdx > firstHeroIdx) {
                    blocks.splice(noteIdx, 1);
                    blocks.splice(firstHeroIdx, 0, noteBlk);
                }
            }

            // Ek bilgi/istatistik satırını (extraRow === '1') hem düzenlemede hem ziyaretçide 6 sütuna temiz yay
            const balanced = [];
            let i = 0;
            while (i < blocks.length) {
                if (blocks[i].meta?.extraRow === '1') {
                    const row = [];
                    while (i < blocks.length && blocks[i].meta?.extraRow === '1' && row.length < 3) {
                        row.push(blocks[i]);
                        i += 1;
                    }
                    if (row.length === 1) balanced.push({ ...row[0], span: 6 });
                    else if (row.length === 2) balanced.push({ ...row[0], span: 3 }, { ...row[1], span: 3 });
                    else balanced.push({ ...row[0], span: 2 }, { ...row[1], span: 2 }, { ...row[2], span: 2 });
                } else {
                    balanced.push(blocks[i]);
                    i += 1;
                }
            }
            blocks = balanced;
        }

        const heroTypes = new Set(['val_agents', 'lol_champion', 'bh_solo', 'bh_duo', 'cs2_weapon', 'osu_beatmap']);
        const heroBlocksList = blocks.filter(b => heroTypes.has(b.type));
        const activeHeroCount = heroBlocksList.length;
        const stretchHeroTypes = activeHeroCount >= 2
            ? new Set(['val_agents', 'lol_champion', 'bh_solo', 'bh_duo', 'osu_beatmap'])
            : new Set(['val_agents', 'lol_champion', 'osu_beatmap']);
        let gridRowsAttr = '';
        if (isTemplated && activeHeroCount > 0 && !isEditing) {
            const heroMin = activeHeroCount >= 2 ? 'var(--bento-row-hero-pair-sm)' : 'var(--bento-row-hero-sm)';
            const rowTracks = [];
            let rowSpan = 0;
            let rowHasStretchHero = false;
            for (const blk of blocks) {
                const sp = Math.min(6, Number(blk.span) || 3);
                if (rowSpan > 0 && rowSpan + sp > 6) {
                    rowTracks.push(rowHasStretchHero ? `minmax(${heroMin}, 1fr)` : 'auto');
                    rowSpan = 0;
                    rowHasStretchHero = false;
                }
                rowSpan += sp;
                if (stretchHeroTypes.has(blk.type)) rowHasStretchHero = true;
                if (rowSpan === 6) {
                    rowTracks.push(rowHasStretchHero ? `minmax(${heroMin}, 1fr)` : 'auto');
                    rowSpan = 0;
                    rowHasStretchHero = false;
                }
            }
            if (rowSpan > 0) {
                rowTracks.push(rowHasStretchHero ? `minmax(${heroMin}, 1fr)` : 'auto');
            }
            if (rowTracks.length > 0) {
                gridRowsAttr = ` style="--bento-grid-rows: ${rowTracks.join(' ')};"`;
            }
        }
        const nonHeroSpanSum = blocks.reduce((acc, b) => acc + (heroTypes.has(b.type) ? 0 : (Number(b.span) || 3)), 0);
        const nonHeroRows = Math.ceil(nonHeroSpanSum / 6);
        const fallbackHarf = (norm.baslik || 'NK').substring(0, 2).toUpperCase();
        const region = norm.region ? String(norm.region).toUpperCase() : '';
        const trustLevel = norm.trustLevel || (norm.verified ? 'verified' : 'manual');
        const isPhVal = (v) => !v || v === '—' || v === 'Belirtilmedi' || v === 'Not specified';

        const blocksHtml = blocks.map(b => {
            const isSelected = isEditing && activeBlockId && b.id === activeBlockId;
            const variant = String(b.meta?.variant || (b.type === 'peak' ? 'peak' : (b.type === 'rank' ? 'emblem' : 'default')));
            const isDualActive = b.type === 'rank' && !isPhVal(b.meta?.peakValue) && !isPhVal(b.value);
            const isDualMode = b.type === 'mode' && Array.isArray(b.meta?.items) && b.meta.items.some(x => String(x || '').trim());
            const isDualGear = b.type === 'main' && b.meta?.variant === 'osu_gear' && Boolean(String(b.sub || '').trim() || String(b.meta?.link || '').trim());
            const isDualPlaytime = b.type === 'playtime' && b.meta?.variant === 'dual' && !isPhVal(b.meta?.peakValue) && !isPhVal(b.value);
            let effectiveSize = b.meta?.size || '';
            if (isTemplated && heroTypes.has(b.type)) {
                if (activeHeroCount === 1) {
                    if (nonHeroRows <= 1) effectiveSize = 'hero-xl';
                    else if (nonHeroRows === 2) effectiveSize = 'hero-lg';
                    else effectiveSize = 'hero-sm';
                } else if (activeHeroCount >= 2) {
                    if (nonHeroRows <= 1) effectiveSize = 'hero-pair-lg';
                    else if (nonHeroRows === 2) effectiveSize = 'hero-pair-md';
                    else effectiveSize = 'hero-pair-sm';
                }
            }
            const sizeAttr = effectiveSize ? ` data-size="${this.escapeHtml(effectiveSize)}"` : '';
            const dualA11y = ((isDualActive || isDualMode || isDualGear || isDualPlaytime) && !isEditing)
                ? ` tabindex="0" role="button" aria-pressed="false" aria-label="${this.escapeHtml(isDualPlaytime ? _bbT('bento.osu.playtimeFlipHint', 'Süre / oyun sayısı arasında geç') : (isDualGear ? _bbT('bento.osu.gearFlipHint', 'Ekipman detayını gör') : (isDualMode ? _bbT('bento.modeFlipHint', 'Favori / sevilen oyun modları arasında geç') : _bbT('bento.dualFlipHint', 'Zirve / güncel derece arasında geç'))))}"`
                : '';
            const classes = [
                'bento-block',
                `bento-type-${b.type}`,
                b.source === 'api' ? 'is-api-source' : 'is-manual-source',
                isDualActive ? 'has-dual-rank' : '',
                isDualMode ? 'has-dual-mode' : '',
                isDualGear ? 'has-dual-gear' : '',
                isDualPlaytime ? 'has-dual-playtime' : '',
                isSelected ? 'is-block-editing' : ''
            ].filter(Boolean).join(' ');
            return `
                <div class="${classes}" data-block-id="${this.escapeHtml(b.id)}" data-block-type="${this.escapeHtml(b.type)}" data-variant="${this.escapeHtml(variant)}" data-span="${b.span || 3}"${sizeAttr}${dualA11y}>
                    ${isEditing ? this._renderBentoBlockToolbar(b, isTemplated, { canAddHero2: hasHiddenHero2, osuHero1Slot, osuHero2Slot }) : ''}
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
                            <img src="${this.escapeHtml(norm.faviconUrl)}" alt="${this.escapeHtml(norm.baslik)}" data-img-fallback="next-inline-flex">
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
            <div class="trophy-root-card bento-card ${isEditing ? 'is-editing' : ''}${isTemplated ? ' is-templated' : ''}" data-hero-count="${activeHeroCount}" style="--game-accent: ${this.escapeHtml(norm.accent || '#5c7cfa')};" data-trophy-tur="${this.escapeHtml(norm.tur)}" data-username="${this.escapeHtml(norm.kullanici)}">
                ${headerHtml}

                ${isEditing ? '<div class="bento-edit-identity-slot"></div>' : ''}

                ${blocks.length > 0 ? `
                    <div class="bento-grid"${gridRowsAttr}>${blocksHtml}</div>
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
