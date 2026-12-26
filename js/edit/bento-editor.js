import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

const RIOT_DEFAULT_TAGS = {
    tr: 'TR1', euw: 'EUW', eune: 'EUNE', na: 'NA1',
    kr: 'KR1', br: 'BR1', lan: 'LAN', las: 'LAS',
    oce: 'OCE', jp: 'JP1', ru: 'RU1'
};
const RIOT_DEFAULT_TAG_SET = new Set(Object.values(RIOT_DEFAULT_TAGS));
const SPAN_LABELS = { 2: '1/3', 3: '1/2', 4: '2/3', 6: '1/1' };

const _esc = (v) => (typeof RenderEngine !== 'undefined' && typeof RenderEngine.escapeHtml === 'function')
    ? RenderEngine.escapeHtml(v)
    : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const BentoEditor = {
    draft: null,
    activeBlockId: null,
    _apiStatus: null,
    _apiMenuOpen: false,
    _idHelpOpen: false,
    _escHandler: null,
    _apiDocClickHandler: null,
    _spanDocClickHandler: null,

    isOpenFor(tur) {
        return Boolean(this.draft && this.draft.tur === tur);
    },

    open(tur, isNew = false) {
        if (!tur || typeof TrophiesManager === 'undefined') return;
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(tur);
        if (!meta) return;

        const aktifler = TrophiesManager.aktifOyunlariAl(kartVerisi);
        const existingItem = aktifler.find(t => t.tur === tur) || null;
        const existingSnap = existingItem?.snap || null;
        const rawLive = kartVerisi?._canli_trophies?.[tur] || (existingItem ? TrophiesManager._getCache(tur, existingItem.kullanici, existingSnap?.region || '') : null) || null;

        let initialBlocks = [];
        let verification = 'manual';
        let apiSyncedAt = null;
        let region = existingSnap?.region ? String(existingSnap.region).toLowerCase().replace(/[0-9]/g, '') : 'tr';
        let kuyruk = existingSnap?.kuyruk || '';
        let raw = existingSnap?.raw ? JSON.parse(JSON.stringify(existingSnap.raw)) : null;

        if (existingItem) {
            const norm = TrophiesManager.getNormalizedTrophyData(tur, existingItem.kullanici, rawLive, existingSnap);
            initialBlocks = JSON.parse(JSON.stringify(norm.blocks || []));
            verification = existingSnap?.verification || (existingSnap?.verified ? 'verified' : norm.trustLevel || 'manual');
            apiSyncedAt = existingSnap?.apiSyncedAt || null;
            if (!region && norm.region) region = String(norm.region).toLowerCase().replace(/[0-9]/g, '');
        } else {
            initialBlocks = TrophiesManager.buildDefaultBlocksForGame(tur);
            verification = 'manual';
        }

        if (raw && !existingSnap?.raw) {
            raw = TrophiesManager._compactRawSnapshot(raw);
        }

        this.draft = {
            tur,
            isNew: Boolean(isNew || !existingItem),
            step: (!existingItem && meta.apiSupported) ? 1 : 2,
            kullanici: existingItem?.kullanici || '',
            region: region || 'tr',
            kuyruk,
            verification,
            verified: Boolean(existingSnap?.verified === true || verification === 'verified'),
            apiSyncedAt,
            raw,
            blocks: TrophiesManager.sanitizeBentoBlocks(initialBlocks)
        };
        this.activeBlockId = null;
        this._apiStatus = null;

        AppState.activeTrophyDetail = tur;
        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.add('is-detail-editing');

        RenderEngine.trophiesCiz(kartVerisi);
    },

    close(restore = true) {
        this.closeModal(false);
        this._unbindApiMenuClose();
        this._closeSpanMenus();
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
        RenderEngine.trophiesCiz(kartVerisi);
    },

    getRenderNorm(tur, baseNorm) {
        if (!this.isOpenFor(tur) || !this.draft) return baseNorm;
        const d = this.draft;
        const blocks = TrophiesManager.sanitizeBentoBlocks(d.blocks);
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

    _closeSpanMenus() {
        document.querySelectorAll('.bento-span-menu').forEach(m => m.remove());
        document.querySelectorAll('.bento-block.is-span-open').forEach(b => b.classList.remove('is-span-open'));
        document.querySelectorAll('.bento-span-pill[aria-expanded="true"]').forEach(p => p.setAttribute('aria-expanded', 'false'));
        if (this._spanDocClickHandler) {
            document.removeEventListener('click', this._spanDocClickHandler);
            this._spanDocClickHandler = null;
        }
    },

    _unbindApiMenuClose() {
        if (this._apiDocClickHandler) {
            document.removeEventListener('click', this._apiDocClickHandler);
            this._apiDocClickHandler = null;
        }
    },

    _refresh() {
        if (!this.draft) return;
        const detailBody = document.getElementById('trophiesDetailBody');
        if (detailBody) detailBody._lastTrophyHtml = '';
        RenderEngine.trophiesCiz(kartVerisi);
    },

    _readIdentityFromDom(rootEl) {
        if (!this.draft || !rootEl) return;
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(this.draft.tur);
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
        if (modal) modal.classList.remove('is-open');
        if (this._escHandler) {
            document.removeEventListener('keydown', this._escHandler);
            this._escHandler = null;
        }
        this.activeBlockId = null;
        if (refreshCard && this.draft) {
            this._refresh();
        }
    },

    bindDom(detailBody) {
        if (!detailBody || !this.draft) return;
        const d = this.draft;
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(d.tur);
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
                <button type="button" class="bento-id-help-btn${this._idHelpOpen ? ' is-open' : ''}" data-action="toggle-id-help" title="Steam ID nasıl bulunur?" aria-label="Steam ID nasıl bulunur?" aria-expanded="${this._idHelpOpen ? 'true' : 'false'}">?</button>
            ` : '';
            const idHelpBoxHtml = (isBh && this._idHelpOpen) ? `
                <div class="bento-id-help-box" role="note">
                    <strong>Steam ID nasıl bulunur?</strong> Steam'e gir → Sağ üstten kullanıcı adına tıkla → <em>Hesap Detayları</em> bölümüne git → Üst kısımdaki 17 haneli Steam ID'yi (<code>7656...</code>) kopyalayıp buraya yapıştır.
                </div>
            ` : '';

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
                <input type="text" class="mt-form-input bento-user-input${isBh ? ' is-compact-id' : ''}" maxlength="42" autocomplete="off" spellcheck="false" placeholder="${_esc(meta.placeholder || ownerT('owner.trophy.defaultInputLabel', 'Oyuncu Kimliği'))}" value="${_esc(d.kullanici)}">
                ${idHelpBtnHtml}
            `;

            if (d.step === 1) {
                idSlot.innerHTML = `
                    <div class="bento-step1-card">
                        <p class="bento-step1-desc">${_esc(ownerT('owner.bento.step1Desc', 'Oyuncu kimliğini gir, istatistiklerini otomatik getirelim.'))}</p>
                        <div class="bento-identity-row">${identityFieldsHtml}</div>
                        ${idHelpBoxHtml}
                        ${statusHtml}
                        <div class="bento-step1-actions">
                            <button type="button" class="mt-action-btn mt-btn-submit bento-step1-fetch" data-action="api-sync-step1">
                                ${_esc(ownerT('owner.bento.fetchWithApi', 'API ile Getir'))}
                            </button>
                            <div class="bento-step1-sub-actions">
                                <button type="button" class="bento-manual-link-btn" data-action="skip-to-manual">
                                    ${_esc(ownerT('owner.bento.manualContinue', 'API olmadan manuel doldur →'))}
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
                    !d.apiSyncedAt || (Date.now() - Number(d.apiSyncedAt)) < (7 * 24 * 60 * 60 * 1000)
                );
                const apiTooltip = isApiFresh
                    ? ownerT('owner.bento.apiConnected', 'API Bağlı')
                    : (isApiConnected
                        ? ownerT('owner.bento.apiStaleTitle', 'API Güncel Değil')
                        : ownerT('owner.bento.apiDisconnectedTitle', 'API Bağlı Değil'));
                const apiInlineHtml = meta.apiSupported ? `
                    <div class="bento-api-wrap">
                        <button type="button" class="bento-api-inline-btn ${isApiFresh ? 'is-online' : 'is-offline'}" data-action="api-inline-trigger" title="${_esc(apiTooltip)}" aria-label="${_esc(apiTooltip)}" aria-expanded="${isApiConnected && this._apiMenuOpen ? 'true' : 'false'}">
                            <span class="bento-api-status-dot ${isApiFresh ? 'is-online' : 'is-offline'}" aria-hidden="true"></span>
                            <span>${_esc(ownerT('owner.bento.apiShort', 'API'))}</span>
                        </button>
                        ${(isApiConnected && this._apiMenuOpen) ? `
                            <div class="bento-api-popover" role="menu">
                                <button type="button" class="bento-api-popover-item" role="menuitem" data-action="api-sync">${_esc(ownerT('owner.bento.apiRefreshShort', 'Yenile'))}</button>
                                <button type="button" class="bento-api-popover-item is-danger" role="menuitem" data-action="api-disconnect">${_esc(ownerT('owner.bento.apiDisconnect', 'Bağlantıyı Kapat'))}</button>
                            </div>
                        ` : ''}
                    </div>
                ` : '';

                idSlot.innerHTML = `
                    <div class="bento-identity-editor">
                        <div class="bento-identity-row">
                            ${identityFieldsHtml}
                            ${apiInlineHtml}
                        </div>
                        ${idHelpBoxHtml}
                        ${statusHtml}
                    </div>
                `;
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
                const focusTarget = nameInp || userInp;
                if (focusTarget) setTimeout(() => focusTarget.focus(), 40);
                return;
            }
        }

        // 2. Pürüzsüz Taşıma — Mevcut initPointerSortable motoru (axis: 'both')
        const gridEl = detailBody.querySelector('.bento-grid');
        if (gridEl && typeof EditManager !== 'undefined' && typeof EditManager.initPointerSortable === 'function') {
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

        detailBody.querySelectorAll('.bento-block [data-action="toggle-span-menu"]').forEach(pillBtn => {
            pillBtn.onclick = (e) => {
                e.stopPropagation();
                const id = pillBtn.dataset.blockId;
                const blk = this.draft?.blocks.find(b => b.id === id);
                if (!blk) return;
                const wrap = pillBtn.closest('.bento-span-wrap');
                const blockEl = pillBtn.closest('.bento-block');
                const alreadyOpen = wrap?.querySelector('.bento-span-menu');
                this._closeSpanMenus();
                if (alreadyOpen || !wrap) return;

                const def = TrophiesManager.getModuleDef(blk.type);
                const allowed = Array.isArray(def?.allowedSpans) && def.allowedSpans.length > 0 ? def.allowedSpans : [2, 3, 4, 6];
                const options = [6, 4, 3, 2].filter(sp => allowed.includes(sp) && sp !== Number(blk.span));
                if (options.length === 0) return;

                const menu = document.createElement('div');
                menu.className = 'bento-span-menu';
                menu.setAttribute('role', 'menu');
                menu.innerHTML = options.map(sp => `
                    <button type="button" class="bento-span-option" role="menuitem" data-span-val="${sp}">${_esc(SPAN_LABELS[sp] || sp)}</button>
                `).join('');
                wrap.appendChild(menu);
                pillBtn.setAttribute('aria-expanded', 'true');
                if (blockEl) blockEl.classList.add('is-span-open');

                menu.querySelectorAll('.bento-span-option').forEach(optBtn => {
                    optBtn.onclick = (ev) => {
                        ev.stopPropagation();
                        const newSpan = Number(optBtn.dataset.spanVal) || 3;
                        blk.span = newSpan;
                        if (blockEl) blockEl.dataset.span = String(newSpan);
                        pillBtn.textContent = SPAN_LABELS[newSpan] || String(newSpan);
                        this._closeSpanMenus();
                    };
                });

                this._spanDocClickHandler = (ev) => {
                    if (!ev.target.closest('.bento-span-wrap')) {
                        this._closeSpanMenus();
                    }
                };
                setTimeout(() => {
                    if (this._spanDocClickHandler) {
                        document.addEventListener('click', this._spanDocClickHandler);
                    }
                }, 0);
            };
        });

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

        detailBody.querySelectorAll('.bento-block [data-action="edit-block"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this._closeSpanMenus();
                this._readIdentityFromDom(detailBody);
                this.openBlockModal(btn.dataset.blockId);
            };
        });

        detailBody.querySelectorAll('.bento-block').forEach(blockEl => {
            blockEl.onclick = (e) => {
                if (e.target.closest('.bento-block-toolbar, button, input, select, textarea, .bento-span-menu')) return;
                const blk = this.draft?.blocks.find(b => b.id === blockEl.dataset.blockId);
                if (!blk || blk.source === 'api') return;
                this._closeSpanMenus();
                this._readIdentityFromDom(detailBody);
                this.openBlockModal(blockEl.dataset.blockId);
            };
        });

        // 3. Alt Çubuk: + Modül Ekle Pop-up + İptal / Kaydet
        const footerSlot = detailBody.querySelector('.bento-edit-footer-slot');
        if (footerSlot) {
            const canAddMore = d.blocks.length < TrophiesManager.MAX_BENTO_BLOCKS;
            footerSlot.innerHTML = `
                <div class="bento-edit-footer">
                    ${canAddMore ? `
                        <button type="button" class="bento-add-mod-trigger" data-action="open-mod-modal">
                            <span>+ ${_esc(ownerT('owner.bento.addModule', 'Modül Ekle'))}</span>
                            <span class="bento-mod-count">${d.blocks.length}/${TrophiesManager.MAX_BENTO_BLOCKS}</span>
                        </button>
                    ` : ''}
                    <div class="mt-form-actions-bar bento-actions-bar">
                        <button type="button" class="mt-action-btn mt-btn-cancel" data-action="bento-cancel">${_esc(ownerT('owner.common.cancel', 'İptal'))}</button>
                        <button type="button" class="mt-action-btn mt-btn-submit" data-action="bento-save">${_esc(ownerT('owner.common.save', 'Kaydet'))}</button>
                    </div>
                </div>
            `;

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
            generated.filter(b => b && b.source === 'api' && ['rank', 'peak', 'stat'].includes(b.type))
        );
    },

    _metricMatchKey(b) {
        if (!b) return '';
        const q = b.meta?.queue ? `:${String(b.meta.queue).toLowerCase()}` : '';
        const lbl = (b.type === 'stat' && b.label) ? `:${String(b.label).toLowerCase()}` : '';
        return `${b.type}${q}${lbl}`;
    },

    openAddModuleModal() {
        if (!this.draft) return;
        const d = this.draft;
        const modal = this._ensureModalEl();
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(d.tur);
        const panel = modal.querySelector('.bento-modal-panel');
        if (panel) panel.style.setProperty('--game-accent', meta?.accent || 'var(--accent-color)');

        modal.querySelector('#bentoModalTitle').textContent = ownerT('owner.bento.addModuleTitle', 'Modül Ekle');
        const badge = modal.querySelector('#bentoModalBadge');
        badge.style.display = 'inline-flex';
        badge.className = 'bento-modal-badge';
        badge.textContent = `${d.blocks.length}/${TrophiesManager.MAX_BENTO_BLOCKS}`;

        const availableDefs = TrophiesManager.getAvailableModulesForGame(d.tur);
        const hasRankOrPeak = availableDefs.some(def => def.type === 'rank' || def.type === 'peak');
        const metricTypes = new Set(['rank', 'peak', 'stat']);
        const hasMetricsGroup = hasRankOrPeak && availableDefs.some(def => metricTypes.has(def.type));
        const otherDefs = hasMetricsGroup ? availableDefs.filter(def => !metricTypes.has(def.type)) : availableDefs;
        const countByType = {};
        d.blocks.forEach(b => { countByType[b.type] = (countByType[b.type] || 0) + 1; });
        const limitReached = d.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS;

        const metricsCardHtml = hasMetricsGroup ? `
            <button type="button" class="bento-mod-pick-btn is-grouped-metrics" data-open-metrics="1" ${limitReached ? 'disabled' : ''}>
                <span class="bento-mod-pick-top">
                    <span class="bento-mod-pick-name">+ ${_esc(ownerT('owner.bento.metricsGroupTitle', 'Derece / İstatistik'))}</span>
                    <span class="bento-mod-span-hint">${_esc(ownerT('owner.bento.metricsGroupHint', 'API / Manuel'))}</span>
                </span>
                <span class="bento-mod-pick-desc">${_esc(ownerT('owner.bento.metricsGroupDesc', 'Derece, zirve, winrate, KDA ve diğer metrikler'))}</span>
            </button>
        ` : '';

        const body = modal.querySelector('#bentoModalBody');
        body.innerHTML = `
            <div class="bento-modal-mod-grid">
                ${metricsCardHtml}
                ${otherDefs.map(def => {
                    const used = countByType[def.type] || 0;
                    const disabled = limitReached || used >= (def.maxPerCard || 4);
                    return `
                        <button type="button" class="bento-mod-pick-btn" data-add-mod="${_esc(def.type)}" ${disabled ? 'disabled' : ''}>
                            <span class="bento-mod-pick-top">
                                <span class="bento-mod-pick-name">+ ${_esc(TrophiesManager.getModuleLabel(def.type))}</span>
                                <span class="bento-mod-span-hint">${_esc(SPAN_LABELS[def.defaultSpan] || '1/2')}</span>
                            </span>
                            ${TrophiesManager.getModuleDesc?.(def.type) ? `<span class="bento-mod-pick-desc">${_esc(TrophiesManager.getModuleDesc(def.type))}</span>` : ''}
                        </button>
                    `;
                }).join('')}
            </div>
        `;

        modal.querySelector('#bentoModalFooter').innerHTML = `
            <button type="button" class="mt-action-btn mt-btn-cancel" data-action="close-modal">${_esc(ownerT('owner.common.close', 'Kapat'))}</button>
        `;

        body.querySelector('[data-open-metrics]')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openMetricPickerModal();
        });

        body.querySelectorAll('[data-add-mod]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const type = btn.dataset.addMod;
                const def = TrophiesManager.getModuleDef(type);
                if (!def || this.draft.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS) return;
                const isBhStat = d.tur === 'brawlhalla' && type === 'stat';
                const bhGames = Number(d.raw?.games ?? 0) || 0;
                const bhWins = Number(d.raw?.wins ?? 0) || 0;
                const bhWrVal = (isBhStat && bhGames > 0 && d.raw?.wins != null)
                    ? `%${Math.round((bhWins / bhGames) * 100)}`
                    : '';
                const newBlock = {
                    id: TrophiesManager.createBlockId(type),
                    type,
                    span: def.defaultSpan || 3,
                    source: 'manual',
                    label: isBhStat ? 'Winrate' : TrophiesManager.getModuleLabel(type),
                    value: bhWrVal,
                    ...(type === 'lol_champion' ? { value: 'Morgana', sub: 'Support', meta: { champId: 'Morgana', skinNum: '0', role: 'support' } } : {}),
                    ...(type === 'val_agents' ? { meta: { agents: [] } } : {}),
                    ...(type === 'bh_weapons' ? { meta: { agents: [] } } : {}),
                    ...(type === 'cs2_weapon' ? { value: 'AK-47', meta: { weapon: 'AK-47', skin: '', playstyle: 'Agresif' } } : {}),
                    ...(type === 'mode' && Array.isArray(meta?.modePresets) && meta.modePresets.length > 0 ? { value: meta.modePresets[0] } : {})
                };
                this.draft.blocks.push(newBlock);
                this._refresh();
                this.openBlockModal(newBlock.id);
            };
        });

        modal.classList.add('is-open');
        this._bindEscape();
    },

    openMetricPickerModal() {
        if (!this.draft) return;
        const d = this.draft;
        const modal = this._ensureModalEl();
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(d.tur);
        const panel = modal.querySelector('.bento-modal-panel');
        if (panel) panel.style.setProperty('--game-accent', meta?.accent || 'var(--accent-color)');

        modal.querySelector('#bentoModalTitle').textContent = ownerT('owner.bento.metricsGroupTitle', 'Derece / İstatistik');
        const badge = modal.querySelector('#bentoModalBadge');
        badge.style.display = 'inline-flex';
        badge.className = 'bento-modal-badge';
        badge.textContent = `${d.blocks.length}/${TrophiesManager.MAX_BENTO_BLOCKS}`;

        const apiMetrics = this._getAvailableApiMetricBlocks();
        const existingKeys = new Set(d.blocks.map(b => this._metricMatchKey(b)));
        const existingIds = new Set(d.blocks.map(b => b.id));
        const limitReached = d.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS;

        const apiSectionHtml = apiMetrics.length > 0 ? `
            <div class="bento-metric-section">
                <div class="bento-metric-section-label is-api">${_esc(ownerT('owner.bento.apiMetricsLabel', 'API ile Otomatik'))}</div>
                <div class="bento-metric-list">
                    ${apiMetrics.map((blk, idx) => {
                        const alreadyAdded = existingIds.has(blk.id) || existingKeys.has(this._metricMatchKey(blk));
                        const disabled = limitReached || alreadyAdded;
                        return `
                            <button type="button" class="bento-metric-item" data-add-api-idx="${idx}" ${disabled ? 'disabled' : ''}>
                                <span class="bento-metric-item-left">
                                    <span class="bento-metric-item-name">${_esc(blk.label || TrophiesManager.getModuleLabel(blk.type))}</span>
                                    <span class="bento-metric-item-val">${_esc(blk.value)}${blk.sub ? ` · ${_esc(blk.sub)}` : ''}</span>
                                </span>
                                <span class="bento-metric-item-tag is-api">${_esc(alreadyAdded ? ownerT('owner.bento.addedTag', 'Eklendi') : 'API')}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        const isApiConnected = Boolean(
            d.verification === 'api' ||
            d.verified ||
            d.blocks.some(b => b && b.source === 'api')
        );
        const apiCoveredTypes = new Set(isApiConnected ? apiMetrics.map(b => b.type) : []);
        const countByType = {};
        d.blocks.forEach(b => { countByType[b.type] = (countByType[b.type] || 0) + 1; });
        const availableTypes = new Set(TrophiesManager.getAvailableModulesForGame(d.tur).map(def => def.type));
        const manualDefs = ['rank', 'peak', 'stat']
            .filter(t => availableTypes.has(t) && !apiCoveredTypes.has(t))
            .map(t => TrophiesManager.getModuleDef(t))
            .filter(Boolean);

        const manualSectionHtml = manualDefs.length > 0 ? `
            <div class="bento-metric-section">
                <div class="bento-metric-section-label">${_esc(ownerT('owner.bento.manualMetricsLabel', 'Manuel Ekle'))}</div>
                <div class="bento-metric-list">
                    ${manualDefs.map(def => {
                        const used = countByType[def.type] || 0;
                        const disabled = limitReached || used >= (def.maxPerCard || 4);
                        return `
                            <button type="button" class="bento-metric-item" data-add-manual-metric="${_esc(def.type)}" ${disabled ? 'disabled' : ''}>
                                <span class="bento-metric-item-left">
                                    <span class="bento-metric-item-name">+ ${_esc(TrophiesManager.getModuleLabel(def.type))}</span>
                                    <span class="bento-metric-item-val">${_esc(TrophiesManager.getModuleDesc?.(def.type) || '')}</span>
                                </span>
                                <span class="bento-metric-item-tag">${_esc(SPAN_LABELS[def.defaultSpan] || '1/2')}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        const body = modal.querySelector('#bentoModalBody');
        body.innerHTML = `${apiSectionHtml}${manualSectionHtml}`;

        modal.querySelector('#bentoModalFooter').innerHTML = `
            <button type="button" class="mt-action-btn mt-btn-cancel" data-action="back-to-mods">← ${_esc(ownerT('owner.common.back', 'Geri'))}</button>
            <button type="button" class="mt-action-btn mt-btn-cancel" data-action="close-modal">${_esc(ownerT('owner.common.close', 'Kapat'))}</button>
        `;

        modal.querySelector('[data-action="back-to-mods"]')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openAddModuleModal();
        });

        body.querySelectorAll('[data-add-api-idx]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                if (this.draft.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS) return;
                const blk = apiMetrics[Number(btn.dataset.addApiIdx)];
                if (!blk) return;
                const copy = {
                    ...blk,
                    id: existingIds.has(blk.id) ? TrophiesManager.createBlockId(blk.type) : blk.id,
                    source: 'api',
                    ...(blk.meta ? { meta: { ...blk.meta } } : {})
                };
                this.draft.blocks.push(copy);
                this._refresh();
                this.openMetricPickerModal();
            };
        });

        body.querySelectorAll('[data-add-manual-metric]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const type = btn.dataset.addManualMetric;
                const def = TrophiesManager.getModuleDef(type);
                if (!def || this.draft.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS) return;
                const newBlock = {
                    id: TrophiesManager.createBlockId(type),
                    type,
                    span: def.defaultSpan || 3,
                    source: 'manual',
                    label: TrophiesManager.getModuleLabel(type),
                    value: ''
                };
                this.draft.blocks.push(newBlock);
                this._refresh();
                this.openBlockModal(newBlock.id);
            };
        });

        modal.classList.add('is-open');
        this._bindEscape();
    },

    openBlockModal(blockId) {
        if (!this.draft || !blockId) return;
        const block = this.draft.blocks.find(b => b.id === blockId);
        if (!block || block.source === 'api') return;
        const def = TrophiesManager.getModuleDef(block.type);
        const meta = TrophiesManager.gamingKatalogOgesiBul?.(this.draft.tur);
        if (!def) return;

        this.activeBlockId = blockId;
        const modal = this._ensureModalEl();
        const panel = modal.querySelector('.bento-modal-panel');
        if (panel) panel.style.setProperty('--game-accent', meta?.accent || 'var(--accent-color)');

        modal.querySelector('#bentoModalTitle').textContent = TrophiesManager.getModuleLabel(block.type);
        const badge = modal.querySelector('#bentoModalBadge');
        badge.style.display = 'none';

        const body = modal.querySelector('#bentoModalBody');
        body.innerHTML = this._buildBlockFieldsHtml(block, def, meta);

        modal.querySelector('#bentoModalFooter').innerHTML = `
            <button type="button" class="mt-action-btn mt-btn-submit bento-modal-done" data-action="close-modal">${_esc(ownerT('owner.bento.done', 'Tamam'))}</button>
        `;

        this._bindBlockFieldListeners(body, block, def);

        modal.classList.add('is-open');
        this._bindEscape();
    },

    _buildBlockFieldsHtml(block, def, meta) {
        const type = block.type;
        const m = block.meta || {};
        if (type === 'lol_champion') {
            const champId = String(m.champId || 'Morgana').trim();
            const skinNum = Number.isFinite(Number(m.skinNum)) ? Math.max(0, Math.trunc(Number(m.skinNum))) : 0;
            const previewUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${skinNum}.jpg`;
            return `
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.trophy.lolChamp', 'Vitrin Şampiyonu'))}</label>
                        <select class="mt-form-input is-select bento-lol-champ">
                            <option value="${_esc(champId)}" selected>${_esc(TrophiesManager.formatChampionName(champId))}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.trophy.lolRole', 'Ana Rol'))}</label>
                        <select class="mt-form-input is-select bento-lol-role">
                            ${['support', 'mid', 'adc', 'top', 'jungle'].map(r => `<option value="${r}" ${(m.role || 'support') === r ? 'selected' : ''}>${_esc(ownerT(`owner.trophy.role.${r}`, r))}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.trophy.lolSkin', 'Vitrin Kostümü'))}</label>
                    <div class="bento-lol-skin-row">
                        <select class="mt-form-input is-select bento-lol-skin">
                            <option value="${skinNum}">${_esc(ownerT('owner.trophy.skinsLoading', 'Kostümler yükleniyor...'))}</option>
                        </select>
                        <div class="bento-lol-skin-thumb" title="${_esc(ownerT('owner.trophy.skinPreviewTitle', 'Kostüm Önizleme'))}">
                            <img class="bento-lol-skin-preview-img" src="${_esc(previewUrl)}" alt="${_esc(ownerT('owner.trophy.skinPreviewTitle', 'Kostüm Önizleme'))}" data-img-fallback="opacity-dim">
                        </div>
                    </div>
                </div>
            `;
        }
        if (type === 'bh_weapons') {
            const allWeapons = Object.keys(TrophiesManager.BRAWLHALLA_WEAPON_ICON_FILES || {});
            const selected = Array.isArray(m.agents)
                ? m.agents.map(w => String(w || '').trim()).filter(Boolean).slice(0, 3)
                : [];
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">Favori Silahlar <span class="bento-bh-tier-hint bento-bh-weapon-count">${selected.length}/3</span></label>
                    <div class="bento-bh-weapon-picker">
                        ${allWeapons.map(w => {
                            const isActive = selected.includes(w);
                            const iconUrl = TrophiesManager.getBrawlhallaWeaponIconUrl?.(w) || '';
                            const svgFallback = TrophiesManager.getBrawlhallaWeaponIconSvg?.(w) || '';
                            const iconHtml = iconUrl
                                ? `<img src="${_esc(iconUrl)}" alt="${_esc(w)}" class="bento-bh-weapon-img" width="16" height="16" decoding="async" data-img-fallback="next-inline-flex"><span class="bento-bh-weapon-svg-fb" style="display:none;align-items:center;">${svgFallback}</span>`
                                : svgFallback;
                            return `<button type="button" class="bento-bh-weapon-pick${isActive ? ' is-selected' : ''}" data-weapon="${_esc(w)}" aria-pressed="${isActive ? 'true' : 'false'}">${iconHtml}<span>${_esc(w)}</span></button>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }
        if (type === 'val_agents') {
            const ag = Array.isArray(m.agents) ? m.agents : [];
            const span = Number(block.span) || 6;
            const maxVisible = span >= 6 ? 3 : (span >= 4 ? 2 : 1);
            const selectedCount = ag.filter(Boolean).length;
            const hintKey = selectedCount > maxVisible
                ? ownerT('owner.bento.valCapWarn', { n: maxVisible }, `Bu genişlikte ilk ${maxVisible} ajan görünür.`)
                : ownerT('owner.bento.valCapInfo', { n: maxVisible }, `Bu genişlikte en fazla ${maxVisible} ajan görünür.`);
            return `
                <div class="bento-inline-grid-3">
                    ${[0, 1, 2].map(idx => `
                        <div class="mt-form-field">
                            <label class="mt-field-label">${idx + 1}. ${_esc(ownerT('owner.bento.agentSlot', 'Ajan'))}</label>
                            <select class="mt-form-input is-select bento-val-agent" data-idx="${idx}">
                                <option value="${_esc(ag[idx] || '')}" selected>${_esc(ag[idx] || ownerT('owner.bento.addAgent', 'Ajan ekle'))}</option>
                            </select>
                        </div>
                    `).join('')}
                </div>
                <p class="bento-field-hint" style="margin:6px 0 0;font-size:0.72rem;opacity:0.72;">${_esc(hintKey)}</p>
            `;
        }
        if (type === 'cs2_weapon') {
            const playstyles = TrophiesManager.CS2_PLAYSTYLES || ['Agresif', 'Taktisyen', 'AWP Player', 'Clutch', 'MVP'];
            return `
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.trophy.cs2Weapon', 'Favori Silah'))}</label>
                        <select class="mt-form-input is-select bento-cs2-weapon">
                            <option value="${_esc(m.weapon || 'AK-47')}" selected>${_esc(m.weapon || 'AK-47')}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.trophy.cs2Playstyle', 'Oyun Tarzı'))}</label>
                        <select class="mt-form-input is-select bento-cs2-playstyle">
                            <option value="">—</option>
                            ${playstyles.map(p => `<option value="${_esc(p)}" ${m.playstyle === p ? 'selected' : ''}>${_esc(p)}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.trophy.cs2Skin', 'Silah Skini'))}</label>
                    <select class="mt-form-input is-select bento-cs2-skin">
                        <option value="" ${!m.skin ? 'selected' : ''}>${_esc(ownerT('owner.trophy.cs2SkinDefault', 'Varsayılan (Base)'))}</option>
                        ${m.skin ? `<option value="${_esc(m.skin)}" data-image="${_esc(m.image || '')}" data-color="${_esc(m.rarityColor || '')}" selected>${_esc(m.skin)}</option>` : ''}
                    </select>
                </div>
            `;
        }
        if (type === 'bh_solo') {
            const legends = Array.isArray(TrophiesManager.BRAWLHALLA_LEGENDS) ? TrophiesManager.BRAWLHALLA_LEGENDS : [];
            const myLegend = String(m.myLegend || '').trim();
            const mySkin = String(m.mySkin || '').trim();
            const peakVal = String(block.value || '').trim();
            const previewTier = TrophiesManager.getBrawlhallaTierFromElo?.(peakVal) || '';
            const renderLegendOpts = (selected) => `<option value="">—</option>` + legends.map(l =>
                `<option value="${_esc(l.name)}" ${selected.toLowerCase() === l.name.toLowerCase() ? 'selected' : ''}>${_esc(l.name)}</option>`
            ).join('');
            return `
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">Ana Legend</label>
                        <select class="mt-form-input is-select bento-bh-solo-legend">${renderLegendOpts(myLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Kostüm</label>
                        <select class="mt-form-input is-select bento-bh-solo-skin">
                            <option value="">Varsayılan</option>
                            ${mySkin ? `<option value="${_esc(mySkin)}" data-url="${_esc(m.myImg || '')}" selected>${_esc(mySkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">1v1 Peak ELO <span class="bento-bh-tier-hint">${previewTier ? `→ ${_esc(previewTier)}` : '(2000+ → Diamond)'}</span></label>
                    <input type="text" class="mt-form-input bento-bh-solo-peak" maxlength="60" placeholder="Örn: 2009 veya Valhallan" value="${_esc(peakVal)}">
                </div>
            `;
        }
        if (type === 'bh_duo') {
            const legends = Array.isArray(TrophiesManager.BRAWLHALLA_LEGENDS) ? TrophiesManager.BRAWLHALLA_LEGENDS : [];
            const myLegend = String(m.myLegend || '').trim();
            const mySkin = String(m.mySkin || '').trim();
            const partnerName = String(m.partnerName || '').trim();
            const partnerLegend = String(m.partnerLegend || '').trim();
            const partnerSkin = String(m.partnerSkin || '').trim();
            const duoPeak = String(m.duoPeak || block.value || '').trim();
            const previewTier = TrophiesManager.getBrawlhallaTierFromElo?.(duoPeak) || '';
            const teams2v2 = Array.isArray(this.draft?.raw?.teams2v2) ? this.draft.raw.teams2v2 : [];
            const renderLegendOpts = (selected) => `<option value="">—</option>` + legends.map(l =>
                `<option value="${_esc(l.name)}" ${selected.toLowerCase() === l.name.toLowerCase() ? 'selected' : ''}>${_esc(l.name)}</option>`
            ).join('');
            return `
                ${teams2v2.length > 0 ? `
                    <div class="mt-form-field">
                        <label class="mt-field-label">Bu Sezonki 2v2 Takım Arkadaşların</label>
                        <select class="mt-form-input is-select bento-bh-duo-team-pick">
                            <option value="">Takım arkadaşı seç...</option>
                            ${teams2v2.map(t => `<option value="${_esc(t.partnerName || '')}" data-peak="${_esc(String(t.peak_rating || ''))}" ${partnerName.toLowerCase() === String(t.partnerName || '').toLowerCase() ? 'selected' : ''}>${_esc(t.partnerName || 'Takım')} — ${_esc(String(t.peak_rating || ''))} ELO (${_esc(String(t.games || 0))} maç)</option>`).join('')}
                        </select>
                    </div>
                ` : ''}
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">Senin Legend'in</label>
                        <select class="mt-form-input is-select bento-bh-duo-my-legend">${renderLegendOpts(myLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Senin Kostümün</label>
                        <select class="mt-form-input is-select bento-bh-duo-my-skin">
                            <option value="">Varsayılan</option>
                            ${mySkin ? `<option value="${_esc(mySkin)}" data-url="${_esc(m.myImg || '')}" selected>${_esc(mySkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">Takım Arkadaşı Adı</label>
                    <input type="text" class="mt-form-input bento-bh-duo-partner-name" maxlength="60" placeholder="Örn: Duo Nick" value="${_esc(partnerName)}">
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">Arkadaşın Legend'i</label>
                        <select class="mt-form-input is-select bento-bh-duo-partner-legend">${renderLegendOpts(partnerLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Arkadaşın Kostümü</label>
                        <select class="mt-form-input is-select bento-bh-duo-partner-skin">
                            <option value="">Varsayılan</option>
                            ${partnerSkin ? `<option value="${_esc(partnerSkin)}" data-url="${_esc(m.partnerImg || '')}" selected>${_esc(partnerSkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">2v2 Peak ELO <span class="bento-bh-tier-hint">${previewTier ? `→ ${_esc(previewTier)}` : ''}</span></label>
                    <input type="text" class="mt-form-input bento-bh-duo-peak" maxlength="60" placeholder="Örn: 2050 ELO veya Valhallan" value="${_esc(duoPeak)}">
                </div>
            `;
        }
        if (type === 'main') {
            if (this.draft?.tur === 'brawlhalla' && Array.isArray(TrophiesManager.BRAWLHALLA_LEGENDS)) {
                const curVal = String(block.value || '').trim();
                const legends = TrophiesManager.BRAWLHALLA_LEGENDS;
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhLegendPick', 'Ana Legend (Karakter)'))}</label>
                        <select class="mt-form-input is-select bento-bh-legend">
                            <option value="">—</option>
                            ${legends.map(l => `<option value="${_esc(l.name)}" data-weapons="${_esc(`${l.w1} · ${l.w2}`)}" ${curVal.toLowerCase() === l.name.toLowerCase() ? 'selected' : ''}>${_esc(l.name)} — ${_esc(l.w1)} / ${_esc(l.w2)}</option>`).join('')}
                        </select>
                    </div>
                `;
            }
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(TrophiesManager.getModuleLabel('main'))}</label>
                    <input type="text" class="mt-form-input bento-inp-value" maxlength="${def.valueMaxLen || 80}" placeholder="${_esc(ownerT('owner.bento.mainPh', 'Örn: Ahri, Jett, AK-47...'))}" value="${_esc(block.value || '')}">
                </div>
            `;
        }
        if (type === 'mode' && Array.isArray(meta?.modePresets) && meta.modePresets.length > 0) {
            const curVal = block.value || meta.modePresets[0];
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(TrophiesManager.getModuleLabel('mode'))}</label>
                    <select class="mt-form-input is-select bento-inp-value">
                        ${meta.modePresets.map(mp => `<option value="${_esc(mp)}" ${curVal === mp ? 'selected' : ''}>${_esc(mp)}</option>`).join('')}
                        ${!meta.modePresets.includes(curVal) && curVal ? `<option value="${_esc(curVal)}" selected>${_esc(curVal)}</option>` : ''}
                    </select>
                </div>
            `;
        }
        const tiers = (type === 'rank' || type === 'peak') && Array.isArray(meta?.tiers) ? meta.tiers : [];
        const presets = type === 'stat' && Array.isArray(meta?.statPresets) ? meta.statPresets : [];
        const valueField = type === 'note'
            ? `<textarea class="mt-form-input bento-inp-value bento-note-textarea" rows="3" maxlength="180" placeholder="${_esc(ownerT('owner.bento.valuePh', 'Değer'))}">${_esc(block.value || '')}</textarea>`
            : `<input type="text" class="mt-form-input bento-inp-value" maxlength="${def.valueMaxLen || 80}" placeholder="${_esc(ownerT('owner.bento.valuePh', 'Değer'))}" value="${_esc(block.value || '')}">`;

        const isBhPeak = this.draft?.tur === 'brawlhalla' && type === 'peak';
        const bhTierPreview = isBhPeak ? (TrophiesManager.getBrawlhallaTierFromElo?.(block.value) || '') : '';
        return `
            ${def.supportsLabel ? `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.labelPh', 'Etiket'))}</label>
                    <input type="text" class="mt-form-input bento-inp-label" maxlength="32" value="${_esc(block.label || '')}">
                    ${presets.length > 0 ? `<div class="bento-quick-chips">${presets.map(p => `<button type="button" class="bento-quick-chip" data-fill-label="${_esc(p)}">${_esc(p)}</button>`).join('')}</div>` : ''}
                </div>
            ` : ''}
            <div class="mt-form-field">
                <label class="mt-field-label">${_esc(ownerT('owner.bento.valuePh', 'Değer'))}${isBhPeak ? ` <span class="bento-bh-tier-hint">${bhTierPreview ? `→ ${_esc(bhTierPreview)}` : '(2000+ → Diamond)'}</span>` : ''}</label>
                ${valueField}
                ${tiers.length > 0 ? `
                    <select class="mt-form-input is-select bento-tier-pick">
                        <option value="">${_esc(ownerT('owner.bento.tierQuickPick', 'Hızlı derece seç...'))}</option>
                        ${tiers.map(t => `<option value="${_esc(t)}">${_esc(t)}</option>`).join('')}
                    </select>
                ` : ''}
            </div>
        `;
    },

    _bindBlockFieldListeners(body, block, def) {
        const type = block.type;
        body.querySelector('.bento-inp-label')?.addEventListener('input', (e) => {
            block.label = e.target.value.slice(0, 32);
        });
        body.querySelector('.bento-bh-legend')?.addEventListener('change', (e) => {
            const opt = e.target.selectedOptions?.[0];
            const legName = e.target.value.slice(0, def.valueMaxLen || 80);
            block.value = legName;
            block.sub = (opt?.dataset?.weapons || '').slice(0, 60);
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            block.meta.image = '';
            if (legName && typeof TrophiesManager.fetchBrawlhallaLegendMedia === 'function') {
                TrophiesManager.fetchBrawlhallaLegendMedia(legName).then((media) => {
                    if (media?.portrait && block.value === legName) {
                        block.meta.image = media.portrait;
                    }
                }).catch(() => {});
            }
        });
        const updateBhPeakHint = () => {
            if (this.draft?.tur !== 'brawlhalla' || type !== 'peak') return;
            const hint = body.querySelector('.bento-bh-tier-hint');
            if (!hint) return;
            const tier = TrophiesManager.getBrawlhallaTierFromElo?.(block.value) || '';
            hint.textContent = tier ? `→ ${tier}` : '(2000+ → Diamond)';
        };
        body.querySelector('.bento-inp-value')?.addEventListener('input', (e) => {
            block.value = e.target.value.slice(0, def.valueMaxLen || 80);
            updateBhPeakHint();
        });
        body.querySelector('.bento-tier-pick')?.addEventListener('change', (e) => {
            if (!e.target.value) return;
            block.value = e.target.value;
            const valInp = body.querySelector('.bento-inp-value');
            if (valInp) valInp.value = e.target.value;
            updateBhPeakHint();
            e.target.value = '';
        });

        if (type === 'bh_solo') {
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            const legSel = body.querySelector('.bento-bh-solo-legend');
            const skinSel = body.querySelector('.bento-bh-solo-skin');
            const peakInp = body.querySelector('.bento-bh-solo-peak');
            const hint = body.querySelector('.bento-bh-tier-hint');

            const loadSkins = async (legendName, currentSkin) => {
                if (!legendName || !skinSel || !TrophiesManager.fetchBrawlhallaLegendMedia) return;
                const media = await TrophiesManager.fetchBrawlhallaLegendMedia(legendName);
                if (!currentSkin && media.portrait) block.meta.myImg = media.portrait;
                const opts = [`<option value="" data-url="${_esc(media.portrait || '')}">Varsayılan</option>`];
                for (const s of (media.skins || [])) {
                    const sel = currentSkin && currentSkin.toLowerCase() === s.name.toLowerCase() ? 'selected' : '';
                    opts.push(`<option value="${_esc(s.name)}" data-url="${_esc(s.url)}" ${sel}>${_esc(s.name)}</option>`);
                }
                skinSel.innerHTML = opts.join('');
                const activeOpt = skinSel.selectedOptions?.[0];
                if (activeOpt?.dataset?.url) block.meta.myImg = activeOpt.dataset.url;
            };

            if (legSel?.value) loadSkins(legSel.value, block.meta.mySkin || '');

            legSel?.addEventListener('change', (e) => {
                block.meta.myLegend = e.target.value.slice(0, 60);
                block.meta.mySkin = '';
                block.meta.myImg = '';
                if (e.target.value) loadSkins(e.target.value, '');
            });
            skinSel?.addEventListener('change', (e) => {
                const opt = e.target.selectedOptions?.[0];
                block.meta.mySkin = e.target.value.slice(0, 60);
                if (opt?.dataset?.url) block.meta.myImg = opt.dataset.url;
            });
            peakInp?.addEventListener('input', (e) => {
                const v = e.target.value.slice(0, 60);
                block.value = v;
                if (hint) {
                    const tier = TrophiesManager.getBrawlhallaTierFromElo?.(v) || '';
                    hint.textContent = tier ? `→ ${tier}` : '(2000+ → Diamond)';
                }
            });
        }

        if (type === 'bh_duo') {
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            const loadSideSkins = async (legendName, skinSel, imgKey, skinKey, currentSkin) => {
                if (!legendName || !TrophiesManager.fetchBrawlhallaLegendMedia) return;
                const media = await TrophiesManager.fetchBrawlhallaLegendMedia(legendName);
                if (!currentSkin && media.portrait) {
                    block.meta[imgKey] = media.portrait;
                }
                const opts = [`<option value="" data-url="${_esc(media.portrait || '')}">Varsayılan</option>`];
                for (const s of (media.skins || [])) {
                    const sel = currentSkin && currentSkin.toLowerCase() === s.name.toLowerCase() ? 'selected' : '';
                    opts.push(`<option value="${_esc(s.name)}" data-url="${_esc(s.url)}" ${sel}>${_esc(s.name)}</option>`);
                }
                skinSel.innerHTML = opts.join('');
                const activeOpt = skinSel.selectedOptions?.[0];
                if (activeOpt?.dataset?.url) {
                    block.meta[imgKey] = activeOpt.dataset.url;
                } else if (!currentSkin) {
                    block.meta[skinKey] = '';
                }
            };

            const myLegSel = body.querySelector('.bento-bh-duo-my-legend');
            const mySkinSel = body.querySelector('.bento-bh-duo-my-skin');
            const pNameInp = body.querySelector('.bento-bh-duo-partner-name');
            const pLegSel = body.querySelector('.bento-bh-duo-partner-legend');
            const pSkinSel = body.querySelector('.bento-bh-duo-partner-skin');
            const duoPeakInp = body.querySelector('.bento-bh-duo-peak');
            const duoHint = body.querySelector('.bento-bh-tier-hint');
            const teamPickSel = body.querySelector('.bento-bh-duo-team-pick');

            teamPickSel?.addEventListener('change', (e) => {
                const opt = e.target.selectedOptions?.[0];
                const chosen = e.target.value.slice(0, 60);
                if (!chosen) return;
                block.meta.partnerName = chosen;
                if (pNameInp) pNameInp.value = chosen;
                const teamPeak = opt?.dataset?.peak;
                if (teamPeak && (!block.meta.duoPeak || !String(block.meta.duoPeak).trim())) {
                    const formatted = `${teamPeak} ELO`;
                    block.meta.duoPeak = formatted;
                    block.value = formatted;
                    if (duoPeakInp) duoPeakInp.value = formatted;
                    if (duoHint) {
                        const tier = TrophiesManager.getBrawlhallaTierFromElo?.(formatted) || '';
                        duoHint.textContent = tier ? `→ ${tier}` : '';
                    }
                }
            });

            if (myLegSel?.value && mySkinSel) {
                loadSideSkins(myLegSel.value, mySkinSel, 'myImg', 'mySkin', block.meta.mySkin || '');
            }
            if (pLegSel?.value && pSkinSel) {
                loadSideSkins(pLegSel.value, pSkinSel, 'partnerImg', 'partnerSkin', block.meta.partnerSkin || '');
            }

            myLegSel?.addEventListener('change', (e) => {
                block.meta.myLegend = e.target.value.slice(0, 60);
                block.meta.mySkin = '';
                block.meta.myImg = '';
                if (mySkinSel && e.target.value) {
                    loadSideSkins(e.target.value, mySkinSel, 'myImg', 'mySkin', '');
                }
            });
            mySkinSel?.addEventListener('change', (e) => {
                const opt = e.target.selectedOptions?.[0];
                block.meta.mySkin = e.target.value.slice(0, 60);
                if (opt?.dataset?.url) block.meta.myImg = opt.dataset.url;
            });
            pNameInp?.addEventListener('input', (e) => {
                block.meta.partnerName = e.target.value.slice(0, 60);
            });
            pLegSel?.addEventListener('change', (e) => {
                block.meta.partnerLegend = e.target.value.slice(0, 60);
                block.meta.partnerSkin = '';
                block.meta.partnerImg = '';
                if (pSkinSel && e.target.value) {
                    loadSideSkins(e.target.value, pSkinSel, 'partnerImg', 'partnerSkin', '');
                }
            });
            pSkinSel?.addEventListener('change', (e) => {
                const opt = e.target.selectedOptions?.[0];
                block.meta.partnerSkin = e.target.value.slice(0, 60);
                if (opt?.dataset?.url) block.meta.partnerImg = opt.dataset.url;
            });
            duoPeakInp?.addEventListener('input', (e) => {
                const v = e.target.value.slice(0, 60);
                block.meta.duoPeak = v;
                block.value = v;
                if (duoHint) {
                    const tier = TrophiesManager.getBrawlhallaTierFromElo?.(v) || '';
                    duoHint.textContent = tier ? `→ ${tier}` : '';
                }
            });
        }
        body.querySelectorAll('[data-fill-label]').forEach(chip => {
            chip.onclick = () => {
                block.label = chip.dataset.fillLabel;
                const lblInp = body.querySelector('.bento-inp-label');
                if (lblInp) lblInp.value = block.label;
            };
        });

        if (type === 'lol_champion') {
            const champSel = body.querySelector('.bento-lol-champ');
            const roleSel = body.querySelector('.bento-lol-role');
            const skinSel = body.querySelector('.bento-lol-skin');
            const previewImg = body.querySelector('.bento-lol-skin-preview-img');
            const roleMap = { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' };
            const updateSkinPreview = (champId, num) => {
                if (!previewImg) return;
                const safeNum = Number.isFinite(Number(num)) ? Math.max(0, Math.trunc(Number(num))) : 0;
                previewImg.style.opacity = '1';
                previewImg.src = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${safeNum}.jpg`;
            };
            const loadSkins = async (champId, targetNum = '0') => {
                if (!skinSel) return;
                const skins = await TrophiesManager.getLoLSkins(champId);
                if (!skinSel.isConnected) return;
                skinSel.innerHTML = skins.map(s => `<option value="${Number(s.num) || 0}" ${String(s.num) === String(targetNum) ? 'selected' : ''}>${_esc(s.name)}</option>`).join('');
                updateSkinPreview(champId, skinSel.value);
            };
            TrophiesManager.getLoLChampions().then(list => {
                if (!champSel || !champSel.isConnected) return;
                const cur = block.meta?.champId || 'Morgana';
                champSel.innerHTML = list.map(c => `<option value="${_esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${_esc(c.name)}</option>`).join('');
            }).catch(() => {});
            loadSkins(block.meta?.champId || 'Morgana', block.meta?.skinNum || '0');

            champSel?.addEventListener('change', () => {
                block.meta = { ...(block.meta || {}), champId: champSel.value, skinNum: '0' };
                block.value = TrophiesManager.formatChampionName(champSel.value);
                updateSkinPreview(champSel.value, 0);
                loadSkins(champSel.value, '0');
            });
            roleSel?.addEventListener('change', () => {
                block.meta = { ...(block.meta || {}), role: roleSel.value };
                block.sub = roleMap[roleSel.value] || roleSel.value;
            });
            skinSel?.addEventListener('change', () => {
                block.meta = { ...(block.meta || {}), skinNum: String(skinSel.value || '0') };
                updateSkinPreview(champSel?.value || block.meta?.champId || 'Morgana', skinSel.value);
            });
        }

        if (type === 'bh_weapons') {
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            const current = new Set(
                (Array.isArray(block.meta.agents) ? block.meta.agents : [])
                    .map(w => String(w || '').trim())
                    .filter(Boolean)
                    .slice(0, 3)
            );
            const countEl = body.querySelector('.bento-bh-weapon-count');
            const buttons = [...body.querySelectorAll('.bento-bh-weapon-pick')];
            const syncUi = () => {
                const arr = [...current];
                block.meta.agents = arr;
                block.value = arr.join(', ');
                if (countEl) countEl.textContent = `${arr.length}/3`;
                buttons.forEach(btn => {
                    const active = current.has(btn.dataset.weapon);
                    btn.classList.toggle('is-selected', active);
                    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
            };
            buttons.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    const w = btn.dataset.weapon;
                    if (!w) return;
                    if (current.has(w)) {
                        current.delete(w);
                    } else if (current.size < 3) {
                        current.add(w);
                    }
                    syncUi();
                });
            });
        }

        if (type === 'val_agents') {
            const selects = [...body.querySelectorAll('.bento-val-agent')];
            const currentAgents = Array.isArray(block.meta?.agents) ? block.meta.agents : [];
            TrophiesManager.getValorantAgents().then(list => {
                if (!body.isConnected) return;
                selects.forEach((sel, idx) => {
                    const defVal = currentAgents[idx] || '';
                    sel.innerHTML = `<option value="">${_esc(ownerT('owner.bento.addAgent', 'Ajan ekle'))}</option>` + list.map(a => `<option value="${_esc(a.name)}" ${defVal.toLowerCase() === a.name.toLowerCase() ? 'selected' : ''}>${_esc(a.name)}</option>`).join('');
                });
            }).catch(() => {});
            selects.forEach(sel => {
                sel.addEventListener('change', () => {
                    const vals = selects.map(s => s.value.trim()).filter(Boolean).slice(0, 3);
                    block.meta = { ...(block.meta || {}), agents: vals };
                    block.value = vals.join(', ');
                    const hintEl = body.querySelector('.bento-field-hint');
                    if (hintEl) {
                        const span = Number(block.span) || 6;
                        const maxVisible = span >= 6 ? 3 : (span >= 4 ? 2 : 1);
                        hintEl.textContent = vals.length > maxVisible
                            ? ownerT('owner.bento.valCapWarn', { n: maxVisible }, `Bu genişlikte ilk ${maxVisible} ajan görünür.`)
                            : ownerT('owner.bento.valCapInfo', { n: maxVisible }, `Bu genişlikte en fazla ${maxVisible} ajan görünür.`);
                    }
                });
            });
        }

        if (type === 'cs2_weapon') {
            const wSel = body.querySelector('.bento-cs2-weapon');
            const sSel = body.querySelector('.bento-cs2-skin');
            const pSel = body.querySelector('.bento-cs2-playstyle');
            TrophiesManager.getCS2Weapons().then(list => {
                if (!wSel || !wSel.isConnected) return;
                const cur = block.meta?.weapon || 'AK-47';
                wSel.innerHTML = list.map(w => `<option value="${_esc(w.name)}" ${w.name.toLowerCase() === cur.toLowerCase() ? 'selected' : ''}>${_esc(w.name)}</option>`).join('');
            }).catch(() => {});

            const loadSkins = async () => {
                if (!sSel || !wSel || sSel.dataset.loadedFor === wSel.value || sSel.dataset.loading === '1') return;
                sSel.dataset.loading = '1';
                const prev = sSel.value;
                try {
                    const skins = await TrophiesManager.getCS2WeaponSkins(wSel.value);
                    if (!sSel.isConnected) return;
                    sSel.innerHTML = skins.map(s => `<option value="${_esc(s.name)}" data-image="${_esc(s.image)}" data-color="${_esc(s.color || '')}" ${prev === s.name ? 'selected' : ''}>${_esc(s.label)}</option>`).join('');
                    sSel.dataset.loadedFor = wSel.value;
                } finally {
                    delete sSel.dataset.loading;
                }
            };
            sSel?.addEventListener('pointerdown', loadSkins);
            sSel?.addEventListener('focus', loadSkins);
            wSel?.addEventListener('change', () => {
                block.meta = { ...(block.meta || {}), weapon: wSel.value, skin: '', image: TrophiesManager.getCS2WeaponImage(wSel.value), rarityColor: '' };
                block.value = wSel.value;
                block.sub = '';
                if (sSel) { sSel.dataset.loadedFor = ''; sSel.innerHTML = `<option value="">${_esc(ownerT('owner.trophy.cs2SkinDefault', 'Varsayılan (Base)'))}</option>`; }
            });
            sSel?.addEventListener('change', () => {
                const opt = sSel.selectedOptions?.[0];
                const skin = sSel.value || '';
                const img = skin && opt?.dataset?.image ? TrophiesManager.sanitizeHttpsUrl(opt.dataset.image) : TrophiesManager.getCS2WeaponImage(wSel?.value || 'AK-47');
                const color = skin && opt?.dataset?.color ? TrophiesManager.sanitizeHexColor(opt.dataset.color) : '';
                block.meta = { ...(block.meta || {}), skin, image: img, rarityColor: color || '' };
                block.sub = skin;
            });
            pSel?.addEventListener('change', () => {
                block.meta = { ...(block.meta || {}), playstyle: pSel.value };
            });
        }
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
            this.draft.blocks = TrophiesManager.syncApiBlocksIntoExisting(this.draft.blocks, apiBlocks);
        }
        this.draft.raw = TrophiesManager._compactRawSnapshot(live);
        this.draft.apiSyncedAt = Date.now();
        this.draft.step = 2;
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
        const cleanBlocks = TrophiesManager.sanitizeBentoBlocks(d.blocks)
            .filter(b => !TrophiesManager.isBentoBlockEmpty(b));
        const summary = TrophiesManager.deriveSummaryFromBlocks(cleanBlocks);
        const verification = d.verified ? 'verified' : (d.verification === 'api' || cleanBlocks.some(b => b.source === 'api') ? 'api' : 'manual');

        const snap = {
            v: 2,
            ts: Date.now(),
            verification,
            blocks: cleanBlocks
        };
        if (d.region) snap.region = d.region.toUpperCase();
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

        const saved = await EditManager.TrophiesView.saveGamingEntry(d.tur, check.clean, snap);
        if (saved) {
            this.closeModal(false);
            this.draft = null;
            this.activeBlockId = null;
            this._apiStatus = null;
        } else if (saveBtn && saveBtn.isConnected) {
            saveBtn.disabled = false;
            saveBtn.textContent = ownerT('owner.common.save', 'Kaydet');
        }
    }
};
