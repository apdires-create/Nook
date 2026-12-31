import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';
import { bentoModalsPart } from './bento-modals.js';

const RIOT_DEFAULT_TAGS = {
    tr: 'TR1', euw: 'EUW', eune: 'EUNE', na: 'NA1',
    kr: 'KR1', br: 'BR1', lan: 'LAN', las: 'LAS',
    oce: 'OCE', jp: 'JP1', ru: 'RU1'
};
const RIOT_DEFAULT_TAG_SET = new Set(Object.values(RIOT_DEFAULT_TAGS));

const _esc = (v) => (typeof NookShared !== 'undefined' && typeof NookShared.escapeHtml === 'function')
    ? NookShared.escapeHtml(v)
    : ((typeof RenderEngine !== 'undefined' && typeof RenderEngine.escapeHtml === 'function')
        ? RenderEngine.escapeHtml(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'));

export const BentoEditor = {
    draft: null,
    activeBlockId: null,
    _apiStatus: null,
    _apiMenuOpen: false,
    _idHelpOpen: false,
    _escHandler: null,
    _editorKeyHandler: null,
    _apiDocClickHandler: null,

    isOpenFor(tur) {
        return Boolean(this.draft && this.draft.tur === tur);
    },

    open(tur, isNew = false) {
        if (!tur || typeof TrophiesManager === 'undefined') return;
        const meta = TrophiesManager.katalogOgesiBul?.(tur) || TrophiesManager.gamingKatalogOgesiBul?.(tur);
        if (!meta) return;

        const isWidget = Boolean(TrophiesManager.widgetKatalogOgesiBul?.(tur));
        const aktifler = isWidget ? TrophiesManager.aktifWidgetlariAl(kartVerisi) : TrophiesManager.aktifOyunlariAl(kartVerisi);
        const existingItem = aktifler.find(t => t.tur === tur) || null;
        const existingSnap = existingItem?.snap || null;
        const rawLive = kartVerisi?._canli_trophies?.[tur] || (existingItem ? TrophiesManager._getCache(tur, existingItem.kullanici, existingSnap?.region || '') : null) || null;

        let initialBlocks = [];
        let verification = 'manual';
        let apiSyncedAt = null;
        const isRiot = meta.girdiTipi === 'riot_id';
        let region = existingSnap?.region
            ? String(existingSnap.region).toLowerCase().replace(/[0-9]/g, '')
            : (isRiot ? 'tr' : '');
        let kuyruk = existingSnap?.kuyruk || '';
        let raw = existingSnap?.raw ? JSON.parse(JSON.stringify(existingSnap.raw)) : null;

        if (existingItem) {
            const norm = TrophiesManager.getNormalizedTrophyData(tur, existingItem.kullanici, rawLive, existingSnap);
            initialBlocks = JSON.parse(JSON.stringify(norm.blocks || []));
            verification = existingSnap?.verification || (existingSnap?.verified ? 'verified' : norm.trustLevel || 'manual');
            apiSyncedAt = existingSnap?.apiSyncedAt || null;
            if (!region && isRiot && norm.region) region = String(norm.region).toLowerCase().replace(/[0-9]/g, '');
        } else {
            initialBlocks = TrophiesManager.buildDefaultBlocksForItem
                ? TrophiesManager.buildDefaultBlocksForItem(tur)
                : TrophiesManager.buildDefaultBlocksForGame(tur);
            verification = 'manual';
        }

        if (raw && !existingSnap?.raw) {
            raw = TrophiesManager._compactRawSnapshot(raw);
        }

        const isTemplated = Boolean(TrophiesManager.hasTemplatesForItem?.(tur));
        const templates = isTemplated ? (TrophiesManager.getTemplatesForItem?.(tur) || []) : [];
        const resolvedTemplate = isTemplated
            ? ((templates.some(t => t.id === existingSnap?.template) && existingSnap.template) || templates[0]?.id || 'competitive')
            : '';
        const blockStash = JSON.parse(JSON.stringify(initialBlocks || []));
        let startBlocks = isTemplated
            ? TrophiesManager.applyTemplateToBlocks(tur, resolvedTemplate, blockStash, { preserveSavedVisibility: Boolean(existingSnap?.template && existingSnap.template === resolvedTemplate) })
            : TrophiesManager.sanitizeBentoBlocks(initialBlocks);
        if (isTemplated && (rawLive || raw)) {
            startBlocks = this._hydrateDraftFromRaw(startBlocks, tur, existingItem?.kullanici || '', rawLive || raw);
        }

        this.draft = {
            tur,
            isWidget,
            isTemplated,
            template: resolvedTemplate,
            isNew: Boolean(isNew || !existingItem),
            step: (!existingItem && meta.apiSupported) ? 1 : 2,
            kullanici: existingItem?.kullanici || '',
            region: region || (isRiot ? 'tr' : ''),
            kuyruk,
            verification,
            verified: Boolean(existingSnap?.verified === true || verification === 'verified'),
            apiSyncedAt,
            raw,
            _blockStash: blockStash,
            blocks: startBlocks
        };
        this.activeBlockId = null;
        this._apiStatus = null;

        const wasDifferentDetail = AppState.activeTrophyDetail !== tur;
        AppState.activeTrophyDetail = tur;
        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.add('is-detail-editing');

        if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') {
            if (wasDifferentDetail) Router.pushNavState('trophy-detail');
            Router.pushNavState('bento-edit');
        }

        RenderEngine.trophiesCiz(kartVerisi);
    },

    close(restore = true) {
        this.closeModal(false);
        this._unbindApiMenuClose();
        this._unbindEditorKeydown();
        const wasNew = Boolean(this.draft?.isNew);
        this.draft = null;
        this.activeBlockId = null;
        this._apiStatus = null;
        this._apiMenuOpen = false;

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

        if (restore && wasNew) {
            AppState.activeTrophyDetail = null;
            AppState.manualTrophyMaster = true;
        }
        if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
            if (restore && wasNew && !Router._handlingPopstate) {
                Router.popNavState('trophy-detail');
            } else {
                Router.popNavState('bento-edit');
            }
        }
        RenderEngine.trophiesCiz(kartVerisi);
    },

    selectTemplate(templateId) {
        if (!this.draft || !this.draft.isTemplated) return;
        const d = this.draft;
        const stash = Array.isArray(d._blockStash) ? [...d._blockStash] : [];
        for (const blk of (d.blocks || [])) {
            const copy = JSON.parse(JSON.stringify(blk));
            const sIdx = stash.findIndex(x => {
                if (copy.meta?.slotId || x.meta?.slotId) {
                    return Boolean(copy.meta?.slotId && x.meta?.slotId === copy.meta.slotId);
                }
                return x.type === copy.type
                    && String(x.meta?.queue || '') === String(copy.meta?.queue || '')
                    && String(x.meta?.variant || '') === String(copy.meta?.variant || '')
                    && (copy.type !== 'stat' || String(x.label || '') === String(copy.label || ''));
            });
            if (sIdx > -1) stash[sIdx] = copy;
            else stash.push(copy);
        }
        d._blockStash = stash;
        d.template = templateId;
        let nextBlocks = TrophiesManager.applyTemplateToBlocks(d.tur, templateId, stash, { resetVisibility: true });
        const cachedRaw = d.raw || kartVerisi?._canli_trophies?.[d.tur] || (d.kullanici ? TrophiesManager._getCache?.(d.tur, d.kullanici, d.region || '') : null);
        if (cachedRaw) {
            nextBlocks = this._hydrateDraftFromRaw(nextBlocks, d.tur, d.kullanici, cachedRaw);
        }
        d.blocks = nextBlocks;
        this.closeModal(false);
        this._refresh();
    },

    _hydrateDraftFromRaw(blocks, tur, kullanici, rawData) {
        if (!Array.isArray(blocks) || !rawData || typeof TrophiesManager === 'undefined') return blocks;
        const adapter = TrophiesManager.ADAPTERS?.[tur];
        if (typeof adapter?.toBlocks !== 'function') return blocks;
        try {
            const mapped = adapter?.map ? adapter.map(rawData, kullanici || '') : null;
            const apiBlocks = adapter.toBlocks(mapped, rawData, null, true);
            if (!Array.isArray(apiBlocks) || apiBlocks.length === 0) return blocks;
            return TrophiesManager.syncApiBlocksIntoExisting(blocks, apiBlocks, { appendMissing: false });
        } catch {
            return blocks;
        }
    },

    async ensureApiHydratedForBlock(blk) {
        if (!this.draft || !blk || !this.draft.kullanici || typeof TrophiesManager === 'undefined') return false;
        const d = this.draft;
        const meta = TrophiesManager.katalogOgesiBul?.(d.tur);
        if (!meta?.apiSupported) return false;
        let live = d.raw
            || kartVerisi?._canli_trophies?.[d.tur]
            || TrophiesManager._getCache?.(d.tur, d.kullanici, d.region || '')
            || null;
        if (!live) {
            live = await TrophiesManager.canliVeriCek(d.tur, d.kullanici, false, d.region);
            if (!this.draft || !live) return false;
            d.raw = TrophiesManager._compactRawSnapshot(live);
            d.apiSyncedAt = Date.now();
            if (!d.verified) d.verification = 'api';
            if (!kartVerisi._canli_trophies) kartVerisi._canli_trophies = {};
            kartVerisi._canli_trophies[d.tur] = live;
        }
        d.blocks = this._hydrateDraftFromRaw(d.blocks, d.tur, d.kullanici, live);
        return true;
    },

    getRenderNorm(tur, baseNorm) {
        if (!this.isOpenFor(tur) || !this.draft) return baseNorm;
        const d = this.draft;
        const blocks = TrophiesManager.sanitizeBentoBlocks(d.blocks, { fixedLayout: d.isTemplated, allowDraftHidden: d.isTemplated });
        const trustLevel = TrophiesManager.deriveTrustLevel(
            { verification: d.verification, verified: d.verified },
            blocks
        );
        return {
            ...baseNorm,
            kullanici: d.kullanici || baseNorm.kullanici,
            handle: d.kullanici || baseNorm.baslik,
            region: d.region ? d.region.toUpperCase() : baseNorm.region,
            blocks,
            trustLevel,
            verified: trustLevel === 'verified',
            useBento: true
        };
    },

    _unbindApiMenuClose() {
        if (this._apiDocClickHandler) {
            document.removeEventListener('click', this._apiDocClickHandler);
            this._apiDocClickHandler = null;
        }
    },

    _unbindEditorKeydown() {
        if (this._editorKeyHandler) {
            document.removeEventListener('keydown', this._editorKeyHandler);
            this._editorKeyHandler = null;
        }
    },

    _bindEditorKeydown(detailBody) {
        this._unbindEditorKeydown();
        this._editorKeyHandler = (e) => {
            if (e.key !== 'Enter' || e.isComposing || !this.draft) return;
            const target = e.target;
            const modal = document.getElementById('bento-editor-modal');
            if (modal && modal.classList.contains('is-open')) {
                if (target && target.tagName === 'INPUT') {
                    const inputType = String(target.type || 'text').toLowerCase();
                    if (!['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(inputType)) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.closeModal(true);
                    }
                }
                return;
            }
            if (this.draft.step !== 2) return;
            const saveBtn = detailBody?.querySelector('[data-action="bento-save"]');
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                e.stopPropagation();
                this._saveDraft(detailBody, saveBtn);
                return;
            }
            if (target && target.closest?.('.bento-identity-row')) return;
            const tag = target?.tagName || '';
            if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || target?.isContentEditable) return;
            const trophiesCompanion = document.getElementById('trophiesCompanionCard');
            if (!trophiesCompanion || !trophiesCompanion.classList.contains('is-detail-editing')) return;
            e.preventDefault();
            e.stopPropagation();
            this._saveDraft(detailBody, saveBtn);
        };
        document.addEventListener('keydown', this._editorKeyHandler);
    },

    _refresh() {
        if (!this.draft) return;
        const detailBody = document.getElementById('trophiesDetailBody');
        if (detailBody) detailBody._lastTrophyHtml = '';
        RenderEngine.trophiesCiz(kartVerisi);
    },

    _readIdentityFromDom(rootEl) {
        if (!this.draft || !rootEl) return;
        const meta = TrophiesManager.katalogOgesiBul?.(this.draft.tur);
        const isRiot = meta?.girdiTipi === 'riot_id';
        const regionSel = rootEl.querySelector('.bento-region-select');
        if (regionSel) this.draft.region = regionSel.value;

        if (isRiot) {
            const nEl = rootEl.querySelector('.bento-riot-name');
            const tEl = rootEl.querySelector('.bento-riot-tag');
            if (nEl) {
                const name = nEl.value.trim();
                const tag = (tEl?.value || '').trim().replace(/^#/, '');
                this.draft.kullanici = name ? (tag ? `${name}#${tag}` : name) : '';
            }
        } else {
            const uEl = rootEl.querySelector('.bento-user-input');
            if (uEl) this.draft.kullanici = uEl.value.trim();
        }
    },

    _ensureModalEl() {
        let modal = document.getElementById('bento-editor-modal');
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'bento-editor-modal';
        modal.className = 'bento-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
            <div class="bento-modal-backdrop" data-action="close-modal"></div>
            <div class="bento-modal-panel" style="--game-accent: var(--accent-color);">
                <div class="bento-modal-header">
                    <div class="bento-modal-title-wrap">
                        <h3 class="bento-modal-title" id="bentoModalTitle"></h3>
                        <span class="bento-modal-badge" id="bentoModalBadge" style="display:none;"></span>
                    </div>
                    <button type="button" class="bento-modal-close" data-action="close-modal" aria-label="${_esc(ownerT('owner.common.close', 'Kapat'))}">&times;</button>
                </div>
                <div class="bento-modal-body" id="bentoModalBody"></div>
                <div class="bento-modal-footer" id="bentoModalFooter"></div>
            </div>
        `;
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-action="close-modal"]')) {
                e.stopPropagation();
                this.closeModal(true);
            }
        });
        document.body.appendChild(modal);
        return modal;
    },

    _bindEscape() {
        if (this._escHandler) document.removeEventListener('keydown', this._escHandler);
        this._escHandler = (e) => {
            if (e.key === 'Escape') {
                const modal = document.getElementById('bento-editor-modal');
                if (modal && modal.classList.contains('is-open')) {
                    e.stopPropagation();
                    this.closeModal(true);
                }
            }
        };
        document.addEventListener('keydown', this._escHandler);
    },

    closeModal(refreshCard = true) {
        const modal = document.getElementById('bento-editor-modal');
        const wasOpen = Boolean(modal && modal.classList.contains('is-open'));
        if (modal) modal.classList.remove('is-open');
        if (this._escHandler) {
            document.removeEventListener('keydown', this._escHandler);
            this._escHandler = null;
        }
        this.activeBlockId = null;
        if (wasOpen && typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
            Router.popNavState('bento-modal');
        }
        if (refreshCard && this.draft) {
            this._refresh();
        }
    },

    bindDom(detailBody) {
        if (!detailBody || !this.draft) return;
        const d = this.draft;
        const meta = TrophiesManager.katalogOgesiBul?.(d.tur);
        if (!meta) return;

        // 1. Kimlik ve Ayrık API Şeridi
        const idSlot = detailBody.querySelector('.bento-edit-identity-slot');
        if (idSlot) {
            const isRiot = meta.girdiTipi === 'riot_id';
            let riotName = '';
            let riotTag = '';
            if (isRiot) {
                if (d.kullanici && d.kullanici.includes('#')) {
                    const parts = d.kullanici.split('#');
                    riotName = parts[0] || '';
                    riotTag = parts[1] || '';
                } else {
                    riotName = d.kullanici || '';
                    riotTag = RIOT_DEFAULT_TAGS[d.region] || 'TR1';
                }
            }
            const statusHtml = this._apiStatus
                ? `<div class="bento-api-status is-${_esc(this._apiStatus.kind)}">${_esc(this._apiStatus.text)}</div>`
                : '';

            const isBh = d.tur === 'brawlhalla';
            const idHelpBtnHtml = isBh ? `
                <button type="button" class="bento-id-help-btn${this._idHelpOpen ? ' is-open' : ''}" data-action="toggle-id-help" title="${_esc(ownerT('owner.bento.steamIdHelpTitle', 'Steam ID nasıl bulunur?'))}" aria-label="${_esc(ownerT('owner.bento.steamIdHelpTitle', 'Steam ID nasıl bulunur?'))}" aria-expanded="${this._idHelpOpen ? 'true' : 'false'}">?</button>
            ` : '';
            const idHelpBoxHtml = (isBh && this._idHelpOpen) ? `
                <div class="bento-id-help-box" role="note">
                    <strong>${_esc(ownerT('owner.bento.steamIdHelpTitle', 'Steam ID nasıl bulunur?'))}</strong> ${ownerT('owner.bento.steamIdHelpBody', "Steam'e gir → Sağ üstten kullanıcı adına tıkla → <em>Hesap Detayları</em> bölümüne git → Üst kısımdaki 17 haneli Steam ID'yi (<code>7656...</code>) kopyalayıp buraya yapıştır.")}
                </div>
            ` : '';

            const isCs2NoApiTpl = d.tur === 'cs2' && (d.template === 'premier' || d.template === 'casual');
            const userPlaceholder = isCs2NoApiTpl
                ? ownerT('owner.bento.cs2NamePlaceholder', 'CS2 / Steam Oyuncu Adı')
                : (meta.placeholder || ownerT('owner.trophy.defaultInputLabel', 'Oyuncu Kimliği'));
            const identityFieldsHtml = isRiot ? `
                <div class="mt-riot-id-group bento-riot-group">
                    <input type="text" class="mt-form-input bento-riot-name" maxlength="32" autocomplete="off" spellcheck="false" placeholder="${_esc(ownerT('owner.trophy.riotNamePlaceholder', 'Oyuncu Adı'))}" value="${_esc(riotName)}">
                    <span class="mt-riot-hash" aria-hidden="true">#</span>
                    <input type="text" class="mt-form-input bento-riot-tag" maxlength="8" autocomplete="off" spellcheck="false" placeholder="${_esc(RIOT_DEFAULT_TAGS[d.region] || 'TR1')}" value="${_esc(riotTag)}">
                </div>
                <select class="mt-form-input is-select bento-region-select" title="${_esc(ownerT('owner.trophy.regionTitle', 'Sunucu / Bölge Seçin'))}">
                    ${['tr', 'euw', 'eune', 'na', 'kr', 'br', 'lan', 'las', 'oce', 'jp', 'ru'].map(r => `<option value="${r}" ${d.region === r ? 'selected' : ''}>${r.toUpperCase()}</option>`).join('')}
                </select>
            ` : `
                <input type="text" class="mt-form-input bento-user-input${isBh ? ' is-compact-id' : ''}" maxlength="42" autocomplete="off" spellcheck="false" placeholder="${_esc(userPlaceholder)}" value="${_esc(d.kullanici)}">
                ${idHelpBtnHtml}
            `;

            if (d.step === 1) {
                const cs2Shortcuts = d.tur === 'cs2' ? `
                    <button type="button" class="bento-manual-link-btn" data-action="cs2-start-premier">
                        ${_esc(ownerT('owner.bento.cs2StartPremier', 'Premier olarak kur →'))}
                    </button>
                ` : '';
                idSlot.innerHTML = `
                    <div class="bento-step1-card">
                        <p class="bento-step1-desc">${_esc(ownerT('owner.bento.step1Desc', 'Oyuncu kimliğini gir, istatistiklerini otomatik getirelim.'))}</p>
                        <div class="bento-identity-row">${identityFieldsHtml}</div>
                        ${idHelpBoxHtml}
                        ${statusHtml}
                        <div class="bento-step1-actions">
                            <button type="button" class="mt-action-btn mt-btn-submit bento-step1-fetch" data-action="api-sync-step1">
                                ${_esc(ownerT('owner.bento.fetchWithApi', 'Kullanıcı Sorgula'))}
                            </button>
                            <div class="bento-step1-sub-actions">
                                ${cs2Shortcuts}
                                <button type="button" class="bento-manual-link-btn" data-action="skip-to-manual">
                                    ${_esc(ownerT('owner.bento.manualContinue', 'Manuel olarak doldur →'))}
                                </button>
                                <button type="button" class="bento-manual-link-btn is-muted" data-action="bento-cancel">
                                    ${_esc(ownerT('owner.common.cancel', 'İptal'))}
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            } else {
                const isApiConnected = Boolean(
                    d.verification === 'api' ||
                    d.verified ||
                    d.blocks.some(b => b && b.source === 'api')
                );
                const isApiFresh = isApiConnected && (
                    !d.apiSyncedAt || (Date.now() - Number(d.apiSyncedAt)) < (24 * 60 * 60 * 1000)
                );
                const apiTooltip = isApiFresh
                    ? ownerT('owner.bento.apiConnected', 'Veriler Bağlı')
                    : (isApiConnected
                        ? ownerT('owner.bento.apiStaleTitle', 'Güncelleme Gerekli')
                        : ownerT('owner.bento.apiDisconnectedTitle', 'Bağlı Değil'));
                const showApiBtn = meta.apiSupported && !isCs2NoApiTpl;
                const apiInlineHtml = showApiBtn ? `
                    <div class="bento-api-wrap">
                        <button type="button" class="bento-api-inline-btn ${isApiFresh ? 'is-online' : 'is-offline'}" data-action="api-inline-trigger" title="${_esc(apiTooltip)}" aria-label="${_esc(apiTooltip)}" aria-expanded="${isApiConnected && this._apiMenuOpen ? 'true' : 'false'}">
                            <span class="bento-api-status-dot ${isApiFresh ? 'is-online' : 'is-offline'}" aria-hidden="true"></span>
                            <span>${_esc(ownerT('owner.bento.apiShort', 'Verileri Güncelle'))}</span>
                        </button>
                        ${(isApiConnected && this._apiMenuOpen) ? `
                            <div class="bento-api-popover" role="menu">
                                <button type="button" class="bento-api-popover-item" role="menuitem" data-action="api-sync">${_esc(ownerT('owner.bento.apiRefreshShort', 'Verileri Güncelle'))}</button>
                                <button type="button" class="bento-api-popover-item is-danger" role="menuitem" data-action="api-disconnect">${_esc(ownerT('owner.bento.apiDisconnect', 'Bağlantıyı Kapat'))}</button>
                            </div>
                        ` : ''}
                    </div>
                ` : '';

                const templates = d.isTemplated ? (TrophiesManager.getTemplatesForItem?.(d.tur) || []) : [];
                const templateBarHtml = templates.length > 1 ? `
                    <div class="bento-template-bar" role="tablist" aria-label="${_esc(ownerT('owner.bento.templatePick', 'Şablon Seç'))}">
                        ${templates.map(tpl => {
                            const active = d.template === tpl.id;
                            const label = TrophiesManager.getTemplateLabel?.(tpl) || tpl.defaultLabel || tpl.id;
                            return `<button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="bento-template-btn${active ? ' is-active' : ''}" data-select-template="${_esc(tpl.id)}">${_esc(label)}</button>`;
                        }).join('')}
                    </div>
                ` : '';

                const premierNoticeHtml = (d.tur === 'cs2' && d.template === 'premier') ? `
                    <div class="bento-template-notice" role="note">
                        ${_esc(ownerT('owner.bento.cs2PremierNotice', "Valve resmi Premier verilerini dış API'lara açmadığı için CS Rating bilgileri manuel girilir (canlı API yalnızca FACEIT şablonunda çalışır)."))}
                    </div>
                ` : '';

                let bhStageBarHtml = '';
                if (d.tur === 'brawlhalla' && d.isTemplated) {
                    const soloBlk = d.blocks.find(b => b.meta?.slotId === 'bh_solo');
                    const duoBlk = d.blocks.find(b => b.meta?.slotId === 'bh_duo');
                    const soloOn = soloBlk && soloBlk.meta?.hidden !== '1';
                    const duoOn = duoBlk && duoBlk.meta?.hidden !== '1';
                    const curMode = (soloOn && duoOn) ? 'both' : (duoOn ? 'duo' : 'solo');
                    bhStageBarHtml = `
                        <div class="bento-stage-bar" role="group">
                            <button type="button" class="bento-template-btn${curMode === 'solo' ? ' is-active' : ''}" data-bh-stage="solo">1v1</button>
                            <button type="button" class="bento-template-btn${curMode === 'duo' ? ' is-active' : ''}" data-bh-stage="duo">2v2</button>
                            <button type="button" class="bento-template-btn${curMode === 'both' ? ' is-active' : ''}" data-bh-stage="both">${_esc(ownerT('owner.bento.bhStageBoth', '1v1 + 2v2'))}</button>
                        </div>
                    `;
                }

                idSlot.innerHTML = `
                    <div class="bento-identity-editor">
                        <div class="bento-identity-row">
                            ${identityFieldsHtml}
                            ${apiInlineHtml}
                        </div>
                        ${idHelpBoxHtml}
                        ${statusHtml}
                    </div>
                    ${templateBarHtml}
                    ${premierNoticeHtml}
                    ${bhStageBarHtml}
                `;

                idSlot.querySelectorAll('[data-select-template]').forEach(btn => {
                    btn.onclick = (e) => {
                        e.stopPropagation();
                        this._readIdentityFromDom(idSlot);
                        this.selectTemplate(btn.dataset.selectTemplate);
                    };
                });

                idSlot.querySelectorAll('[data-bh-stage]').forEach(btn => {
                    btn.onclick = (e) => {
                        e.stopPropagation();
                        this._readIdentityFromDom(idSlot);
                        const stage = btn.dataset.bhStage;
                        const setHidden = (slotId, hide) => {
                            const blk = this.draft?.blocks.find(b => b.meta?.slotId === slotId);
                            if (!blk) return;
                            blk.meta = { ...(blk.meta || {}) };
                            if (hide) blk.meta.hidden = '1';
                            else delete blk.meta.hidden;
                        };
                        if (stage === 'solo') { setHidden('bh_solo', false); setHidden('bh_duo', true); }
                        else if (stage === 'duo') { setHidden('bh_solo', true); setHidden('bh_duo', false); }
                        else if (stage === 'both') { setHidden('bh_solo', false); setHidden('bh_duo', false); }
                        this._refresh();
                    };
                });
            }

            const nameInp = idSlot.querySelector('.bento-riot-name');
            const tagInp = idSlot.querySelector('.bento-riot-tag');
            const regionSel = idSlot.querySelector('.bento-region-select');
            const userInp = idSlot.querySelector('.bento-user-input');

            if (nameInp && tagInp) {
                nameInp.addEventListener('input', () => {
                    if (nameInp.value.includes('#')) {
                        const [nPart, ...rest] = nameInp.value.split('#');
                        const tPart = rest.join('').replace(/#/g, '').trim().toUpperCase();
                        nameInp.value = nPart.trimEnd();
                        if (tPart) tagInp.value = tPart.slice(0, 8);
                        tagInp.focus();
                    }
                    this._readIdentityFromDom(idSlot);
                });
                tagInp.addEventListener('input', () => this._readIdentityFromDom(idSlot));
            }
            if (regionSel && tagInp) {
                regionSel.addEventListener('change', () => {
                    const nextDefault = RIOT_DEFAULT_TAGS[regionSel.value] || 'TR1';
                    const curTag = tagInp.value.trim().toUpperCase();
                    if (!curTag || RIOT_DEFAULT_TAG_SET.has(curTag)) {
                        tagInp.value = nextDefault;
                    }
                    tagInp.placeholder = nextDefault;
                    this._readIdentityFromDom(idSlot);
                });
            }
            if (userInp) {
                userInp.addEventListener('input', () => this._readIdentityFromDom(idSlot));
            }
            const onIdentityEnter = (e) => {
                if (e.key !== 'Enter' || e.isComposing) return;
                e.preventDefault();
                e.stopPropagation();
                if (d.step === 1 || (d.step === 2 && meta.apiSupported && !isCs2NoApiTpl)) {
                    this._runApiSync(idSlot);
                } else {
                    const saveBtn = detailBody.querySelector('[data-action="bento-save"]');
                    this._saveDraft(detailBody, saveBtn);
                }
            };
            [nameInp, tagInp, userInp].forEach(el => {
                if (el) el.addEventListener('keydown', onIdentityEnter);
            });
            const idHelpBtn = idSlot.querySelector('[data-action="toggle-id-help"]');
            if (idHelpBtn) {
                idHelpBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._readIdentityFromDom(idSlot);
                    this._idHelpOpen = !this._idHelpOpen;
                    this._refresh();
                };
            }

            this._unbindApiMenuClose();
            const isApiConnectedNow = Boolean(
                d.verification === 'api' ||
                d.verified ||
                d.blocks.some(b => b && b.source === 'api')
            );
            const inlineTrigger = idSlot.querySelector('[data-action="api-inline-trigger"]');
            if (inlineTrigger) {
                inlineTrigger.onclick = (e) => {
                    e.stopPropagation();
                    if (!isApiConnectedNow) {
                        this._apiMenuOpen = false;
                        this._runApiSync(idSlot);
                        return;
                    }
                    this._readIdentityFromDom(idSlot);
                    this._apiMenuOpen = !this._apiMenuOpen;
                    this._refresh();
                };
            }
            if (isApiConnectedNow && this._apiMenuOpen) {
                this._apiDocClickHandler = (ev) => {
                    if (!ev.target.closest('.bento-api-wrap')) {
                        this._apiMenuOpen = false;
                        this._unbindApiMenuClose();
                        this._refresh();
                    }
                };
                setTimeout(() => {
                    if (this._apiDocClickHandler) {
                        document.addEventListener('click', this._apiDocClickHandler);
                    }
                }, 0);
            }
            const apiBtn = idSlot.querySelector('[data-action="api-sync"], [data-action="api-sync-step1"]');
            if (apiBtn) {
                apiBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._apiMenuOpen = false;
                    this._unbindApiMenuClose();
                    this._runApiSync(idSlot);
                };
            }
            const disconnectBtn = idSlot.querySelector('[data-action="api-disconnect"]');
            if (disconnectBtn) {
                disconnectBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._readIdentityFromDom(idSlot);
                    this._apiMenuOpen = false;
                    this._unbindApiMenuClose();
                    this.draft.verification = this.draft.verified ? 'verified' : 'manual';
                    this.draft.apiSyncedAt = null;
                    this.draft.blocks = this.draft.blocks.map(b => ({ ...b, source: 'manual' }));
                    this._apiStatus = null;
                    this._refresh();
                };
            }
            const cs2PremierBtn = idSlot.querySelector('[data-action="cs2-start-premier"]');
            if (cs2PremierBtn) {
                cs2PremierBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._readIdentityFromDom(idSlot);
                    this.draft.step = 2;
                    this._apiStatus = null;
                    this.selectTemplate('premier');
                };
            }
            const skipBtn = idSlot.querySelector('[data-action="skip-to-manual"]');
            if (skipBtn) {
                skipBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._readIdentityFromDom(idSlot);
                    this.draft.step = 2;
                    this._apiStatus = null;
                    this._refresh();
                };
            }
            const step1Cancel = idSlot.querySelector('[data-action="bento-cancel"]');
            if (step1Cancel) {
                step1Cancel.onclick = (e) => {
                    e.stopPropagation();
                    this.close(true);
                };
            }
            if (d.step === 1) {
                this._unbindEditorKeydown();
                const focusTarget = nameInp || userInp;
                if (focusTarget) setTimeout(() => focusTarget.focus(), 40);
                return;
            }
        }

        this._bindEditorKeydown(detailBody);

        // 2. Pürüzsüz Taşıma — Yalnızca şablonsuz (Widgets / legacy) kartlarda aktif
        const gridEl = detailBody.querySelector('.bento-grid');
        if (!d.isTemplated && gridEl && typeof EditManager !== 'undefined' && typeof EditManager.initPointerSortable === 'function') {
            EditManager.initPointerSortable(gridEl, {
                itemSelector: '.bento-block',
                axis: 'both',
                excludedDragSelectors: 'button:not(.bento-drag-handle), input, select, textarea, a',
                canDrag: (item, target) => Boolean(target && typeof target.closest === 'function' && target.closest('.bento-drag-handle')),
                onDrop: () => {
                    if (!this.draft) return;
                    const orderIds = [...gridEl.querySelectorAll('.bento-block')].map(el => el.dataset.blockId).filter(Boolean);
                    const byId = new Map(this.draft.blocks.map(b => [b.id, b]));
                    const next = orderIds.map(id => byId.get(id)).filter(Boolean);
                    if (next.length === this.draft.blocks.length) {
                        this.draft.blocks = next;
                    }
                }
            });
        }

        detailBody.querySelectorAll('.bento-block [data-action="delete-block"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                const id = btn.dataset.blockId;
                this.draft.blocks = this.draft.blocks.filter(b => b.id !== id);
                if (this.activeBlockId === id) this.closeModal(false);
                this._refresh();
            };
        });

        detailBody.querySelectorAll('.bento-block [data-action="show-hero-2"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                const osuHero2 = this.draft?.blocks.filter(b => b && b.type === 'osu_beatmap')[1] || null;
                const hero2 = this.draft?.blocks.find(b => b.meta?.slotId === 'val_hero_2' || b.meta?.slotId === 'lol_hero_2') || osuHero2;
                if (hero2) {
                    hero2.meta = { ...(hero2.meta || {}) };
                    delete hero2.meta.hidden;
                    this._refresh();
                }
            };
        });

        detailBody.querySelectorAll('.bento-block [data-action="hide-hero-2"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                const osuHero2 = this.draft?.blocks.filter(b => b && b.type === 'osu_beatmap')[1] || null;
                const hero2 = this.draft?.blocks.find(b => b.meta?.slotId === 'val_hero_2' || b.meta?.slotId === 'lol_hero_2') || osuHero2;
                if (hero2) {
                    hero2.meta = { ...(hero2.meta || {}), hidden: '1' };
                    this._refresh();
                }
            };
        });

        detailBody.querySelectorAll('.bento-block [data-action="hide-extra"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                const blk = this.draft?.blocks.find(b => b.id === btn.dataset.blockId);
                if (blk) {
                    blk.meta = { ...(blk.meta || {}), hidden: '1' };
                    if (this.activeBlockId === blk.id) this.closeModal(false);
                    this._refresh();
                }
            };
        });

        detailBody.querySelectorAll('.bento-block [data-action="edit-block"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                const blk = this.draft?.blocks.find(b => b.id === btn.dataset.blockId);
                if (this.draft?.isTemplated && blk && blk.type === 'note') {
                    this.openExtrasModal(blk.id);
                    return;
                }
                this.openBlockModal(btn.dataset.blockId);
            };
        });

        detailBody.querySelectorAll('.bento-block').forEach(blockEl => {
            blockEl.onclick = (e) => {
                if (e.target.closest('.bento-block-toolbar, button, input, select, textarea')) return;
                const blk = this.draft?.blocks.find(b => b.id === blockEl.dataset.blockId);
                if (!blk) return;
                const isDual = blk.type === 'rank' && blk.meta?.variant === 'dual';
                const isOsuBeatmap = blk.type === 'osu_beatmap';
                if (blk.source === 'api' && !isDual && !isOsuBeatmap) return;
                this._readIdentityFromDom(detailBody);
                if (this.draft?.isTemplated && blk.type === 'note') {
                    this.openExtrasModal(blk.id);
                    return;
                }
                this.openBlockModal(blockEl.dataset.blockId);
            };
        });

        // 3. Alt Çubuk: Şablonlu Gaming kartlarında birleşik pop-up tetikleyici; şablonsuzlarda + Blok Kataloğu
        const footerSlot = detailBody.querySelector('.bento-edit-footer-slot');
        if (footerSlot) {
            const extraRowBlocks = d.isTemplated ? d.blocks.filter(b => b && b.meta?.extraRow === '1') : [];
            const noteBlock = d.isTemplated ? (d.blocks.find(b => b && b.type === 'note') || null) : null;
            const activeExtraRowCount = extraRowBlocks.filter(b => b.meta?.hidden !== '1').length;
            const hasNoteActive = Boolean(noteBlock && noteBlock.meta?.hidden !== '1' && String(noteBlock.value || '').trim());
            const activeOptionalCount = activeExtraRowCount + (hasNoteActive ? 1 : 0);
            const maxExtras = typeof TrophiesManager.getMaxExtraRowBlocks === 'function'
                ? TrophiesManager.getMaxExtraRowBlocks(d.tur)
                : (d.tur === 'osu' ? 6 : 3);
            const maxSecondarySummary = noteBlock ? (maxExtras + 1) : maxExtras;
            const showExtrasTrigger = d.isTemplated && (extraRowBlocks.length > 0 || Boolean(noteBlock));

            footerSlot.innerHTML = `
                <div class="bento-edit-footer">
                    ${d.isTemplated ? (showExtrasTrigger ? `
                        <button type="button" class="bento-add-mod-trigger bento-extras-trigger" data-action="open-extras-modal">
                            <span>+ ${_esc(ownerT('owner.bento.extrasTrigger', 'İçerik / İstatistik Düzenle'))}</span>
                            <span class="bento-mod-count">${activeOptionalCount}/${maxSecondarySummary}</span>
                        </button>
                    ` : '') : `
                        <button type="button" class="bento-add-mod-trigger" data-action="open-mod-modal">
                            <span>+ ${_esc(ownerT('owner.bento.catalogTitle', 'Blok Kataloğu'))}</span>
                            <span class="bento-mod-count">${d.blocks.length}/${TrophiesManager.MAX_BENTO_BLOCKS}</span>
                        </button>
                    `}
                    <div class="mt-form-actions-bar bento-actions-bar">
                        <button type="button" class="mt-action-btn mt-btn-cancel" data-action="bento-cancel">${_esc(ownerT('owner.common.cancel', 'İptal'))}</button>
                        <button type="button" class="mt-action-btn mt-btn-submit" data-action="bento-save">${_esc(ownerT('owner.common.save', 'Kaydet'))}</button>
                    </div>
                </div>
            `;

            footerSlot.querySelector('[data-action="open-extras-modal"]')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                this.openExtrasModal(null);
            });

            footerSlot.querySelector('[data-action="open-mod-modal"]')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this._readIdentityFromDom(detailBody);
                this.openAddModuleModal();
            });
            footerSlot.querySelector('[data-action="bento-cancel"]')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.close(true);
            });
            const saveBtn = footerSlot.querySelector('[data-action="bento-save"]');
            if (saveBtn) {
                saveBtn.onclick = (e) => {
                    e.stopPropagation();
                    this._saveDraft(detailBody, saveBtn);
                };
            }
        }
    },

    _getAvailableApiMetricBlocks() {
        if (!this.draft) return [];
        const d = this.draft;
        const live = d.raw
            || kartVerisi?._canli_trophies?.[d.tur]
            || (d.kullanici ? TrophiesManager._getCache(d.tur, d.kullanici, d.region || '') : null)
            || null;
        if (!live) return [];
        const adapter = TrophiesManager.ADAPTERS?.[d.tur];
        if (typeof adapter?.toBlocks !== 'function') return [];
        const mapped = adapter?.map ? adapter.map(live, d.kullanici || '') : null;
        const generated = adapter.toBlocks(mapped, live, null, true);
        if (!Array.isArray(generated)) return [];
        return TrophiesManager.sanitizeBentoBlocks(
            generated.filter(b => b && b.source === 'api' && ['metric', 'chips', 'rank', 'peak', 'stat'].includes(b.type))
        );
    },

    _metricMatchKey(b) {
        if (!b) return '';
        const mk = b.meta?.metricKey ? `:${String(b.meta.metricKey).toLowerCase()}` : '';
        const q = b.meta?.queue ? `:${String(b.meta.queue).toLowerCase()}` : '';
        const lbl = ((b.type === 'stat' || (b.type === 'metric' && !mk)) && b.label) ? `:${String(b.label).toLowerCase()}` : '';
        return `${b.type}${mk}${q}${lbl}`;
    },

    _insertBlockPaired(newBlock) {
        if (!this.draft || !newBlock) return;
        const blocks = this.draft.blocks;
        const getSpan = (b) => (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.getIdealSpanForBlock === 'function')
            ? TrophiesManager.getIdealSpanForBlock(b)
            : (Number(b?.span) || 3);
        const span = getSpan(newBlock);
        newBlock.span = span;

        if (span >= 6 || blocks.length === 0) {
            blocks.push(newBlock);
            return;
        }

        const perRow = Math.floor(6 / span);
        let i = 0;
        while (i < blocks.length) {
            if (getSpan(blocks[i]) !== span) {
                i += 1;
                continue;
            }
            let end = i;
            while (end < blocks.length && getSpan(blocks[end]) === span) {
                end += 1;
            }
            if ((end - i) % perRow !== 0) {
                blocks.splice(end, 0, newBlock);
                return;
            }
            i = end;
        }

        blocks.push(newBlock);
    },

    async _runApiSync(idSlot) {
        if (!this.draft) return;
        this._readIdentityFromDom(idSlot);
        const check = TrophiesManager.validateInput(this.draft.tur, this.draft.kullanici, this.draft.region);
        if (!check.ok) {
            this._apiStatus = { kind: 'warn', text: check.error };
            this._refresh();
            return;
        }
        this.draft.kullanici = check.clean;
        this._apiStatus = { kind: 'loading', text: ownerT('owner.bento.apiLoading', 'Canlı veriler sorgulanıyor...') };
        this._refresh();

        const live = await TrophiesManager.canliVeriCek(this.draft.tur, check.clean, true, this.draft.region);
        if (!this.draft) return;

        if (!live) {
            this._apiStatus = { kind: 'warn', text: ownerT('owner.bento.apiFallback', 'API şu an yanıt vermedi; bloklarını manuel olarak düzenleyebilirsin.') };
            this._refresh();
            return;
        }

        const adapter = TrophiesManager.ADAPTERS?.[this.draft.tur];
        const mapped = adapter?.map ? adapter.map(live, check.clean) : null;
        const apiBlocks = adapter?.toBlocks ? adapter.toBlocks(mapped, live, null, true) : [];
        if (apiBlocks.length > 0) {
            if (this.draft.isTemplated) {
                this.draft._blockStash = [...(this.draft._blockStash || []), ...apiBlocks];
                this.draft.blocks = TrophiesManager.syncApiBlocksIntoExisting(this.draft.blocks, apiBlocks, { appendMissing: false });
            } else {
                const hasExistingContent = this.draft.blocks.some(b => !TrophiesManager.isBentoBlockEmpty(b));
                const shouldAppend = this.draft.step === 1 || !hasExistingContent;
                const synced = TrophiesManager.syncApiBlocksIntoExisting(this.draft.blocks, apiBlocks, { appendMissing: shouldAppend });
                this.draft.blocks = shouldAppend && typeof TrophiesManager.sortBlocksByPriority === 'function'
                    ? TrophiesManager.sanitizeBentoBlocks(TrophiesManager.sortBlocksByPriority(synced))
                    : synced;
            }
        }
        this.draft.raw = TrophiesManager._compactRawSnapshot(live);
        this.draft.apiSyncedAt = Date.now();
        this.draft.step = 2;
        if (this.draft.tur === 'osu' && live.playmode) {
            this.draft.kuyruk = String(live.playmode).toLowerCase();
        }
        if (live.region) this.draft.region = String(live.region).toLowerCase().replace(/[0-9]/g, '');
        if (!this.draft.verified) this.draft.verification = 'api';
        if (!kartVerisi._canli_trophies) kartVerisi._canli_trophies = {};
        kartVerisi._canli_trophies[this.draft.tur] = live;

        this._apiStatus = { kind: 'ok', text: ownerT('owner.bento.apiSuccess', '✓ API verileri bloklara aktarıldı.') };
        this._refresh();
    },

    async _saveDraft(detailBody, saveBtn) {
        if (!this.draft) return;
        this._readIdentityFromDom(detailBody);
        const d = this.draft;
        const check = TrophiesManager.validateInput(d.tur, d.kullanici, d.region);
        if (!check.ok) {
            EditManager.Global.toastGoster(check.error, 'warning');
            return;
        }
        const cleanBlocks = TrophiesManager.sanitizeBentoBlocks(d.blocks, { fixedLayout: d.isTemplated })
            .filter(b => b.meta?.hidden !== '1')
            .filter(b => d.isTemplated
                ? !(b.type === 'note' && !String(b.value || '').trim()) && !(b.meta?.optional === '1' && TrophiesManager.isBentoBlockEmpty(b))
                : !TrophiesManager.isBentoBlockEmpty(b));
        const summary = TrophiesManager.deriveSummaryFromBlocks(cleanBlocks);
        const verification = d.verified ? 'verified' : (d.verification === 'api' || cleanBlocks.some(b => b.source === 'api') ? 'api' : 'manual');

        const snap = {
            v: 2,
            ts: Date.now(),
            verification,
            blocks: cleanBlocks
        };
        if (d.isTemplated && d.template) snap.template = d.template;
        if (d.region && !d.isWidget) snap.region = d.region.toUpperCase();
        if (d.kuyruk) snap.kuyruk = d.kuyruk;
        if (d.apiSyncedAt) snap.apiSyncedAt = d.apiSyncedAt;
        if (summary.aktif) snap.aktif = summary.aktif;
        if (summary.peak) snap.peak = summary.peak;
        if (d.raw) snap.raw = d.raw;
        if (d.verified) snap.verified = true;

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = ownerT('owner.common.saving', 'Kaydediliyor...');
        }

        const saveFn = EditManager.TrophiesView.saveBentoEntry || EditManager.TrophiesView.saveGamingEntry;
        const saved = await saveFn.call(EditManager.TrophiesView, d.tur, check.clean, snap);
        if (saved) {
            this.closeModal(false);
            this._unbindApiMenuClose();
            this._unbindEditorKeydown();
            this.draft = null;
            this.activeBlockId = null;
            this._apiStatus = null;
            if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
                Router.popNavState('bento-edit');
            }
        } else if (saveBtn && saveBtn.isConnected) {
            saveBtn.disabled = false;
            saveBtn.textContent = ownerT('owner.common.save', 'Kaydet');
        }
    }
};

Object.assign(BentoEditor, bentoModalsPart);
