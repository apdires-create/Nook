import { ownerT } from './i18n-owner.js';

const SPAN_LABELS = { 2: '1/3', 3: '1/2', 4: '2/3', 6: '1/1' };

const _esc = (v) => (typeof NookShared !== 'undefined' && typeof NookShared.escapeHtml === 'function')
    ? NookShared.escapeHtml(v)
    : ((typeof RenderEngine !== 'undefined' && typeof RenderEngine.escapeHtml === 'function')
        ? RenderEngine.escapeHtml(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'));

export const bentoModalsPart = {
    openAddModuleModal() {
        if (!this.draft) return;
        const d = this.draft;
        const modal = this._ensureModalEl();
        const meta = TrophiesManager.katalogOgesiBul?.(d.tur);
        const panel = modal.querySelector('.bento-modal-panel');
        if (panel) panel.style.setProperty('--game-accent', meta?.accent || 'var(--accent-color)');

        modal.querySelector('#bentoModalTitle').textContent = ownerT('owner.bento.catalogTitle', 'Blok Kataloğu');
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
                <div class="bento-metric-section-label is-api">${_esc(ownerT('owner.bento.apiToggleLabel', 'Canlı API Verileri (Aç / Kapa)'))}</div>
                <div class="bento-metric-list">
                    ${apiMetrics.map((blk, idx) => {
                        const isAdded = existingIds.has(blk.id) || existingKeys.has(this._metricMatchKey(blk));
                        const disabled = !isAdded && limitReached;
                        return `
                            <button type="button" class="bento-metric-item${isAdded ? ' is-selected' : ''}" data-toggle-api-idx="${idx}" aria-pressed="${isAdded ? 'true' : 'false'}" ${disabled ? 'disabled' : ''}>
                                <span class="bento-metric-item-left">
                                    <span class="bento-metric-item-name">${_esc(blk.label || TrophiesManager.getModuleLabel(blk.type))}</span>
                                    <span class="bento-metric-item-val">${_esc(blk.value || '—')}${blk.sub ? ` · ${_esc(blk.sub)}` : ''}</span>
                                </span>
                                <span class="bento-metric-item-tag is-api${isAdded ? ' is-selected' : ''}">${_esc(isAdded ? ownerT('owner.bento.activeTag', '✓ Aktif') : ownerT('owner.bento.addShort', '+ Ekle'))}</span>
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
        const availableDefs = TrophiesManager.getAvailableModulesForGame(d.tur)
            .filter(def => !(['rank', 'peak', 'stat'].includes(def.type) && apiCoveredTypes.has(def.type)));
        const countByType = {};
        d.blocks.forEach(b => { countByType[b.type] = (countByType[b.type] || 0) + 1; });

        const manualSectionHtml = availableDefs.length > 0 ? `
            <div class="bento-metric-section">
                <div class="bento-metric-section-label">${_esc(ownerT('owner.bento.manualModulesLabel', 'Özel & Manuel Bloklar'))}</div>
                <div class="bento-modal-mod-grid">
                    ${availableDefs.map(def => {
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
            </div>
        ` : '';

        const body = modal.querySelector('#bentoModalBody');
        body.innerHTML = `<div class="bento-catalog-wrap">${apiSectionHtml}${manualSectionHtml}</div>`;

        modal.querySelector('#bentoModalFooter').innerHTML = `
            <button type="button" class="mt-action-btn mt-btn-submit bento-modal-done" data-action="close-modal">${_esc(ownerT('owner.bento.done', 'Tamam'))}</button>
        `;

        body.querySelectorAll('[data-toggle-api-idx]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const blk = apiMetrics[Number(btn.dataset.toggleApiIdx)];
                if (!blk) return;
                const matchKey = this._metricMatchKey(blk);
                const existingIdx = this.draft.blocks.findIndex(b => b.id === blk.id || this._metricMatchKey(b) === matchKey);
                if (existingIdx > -1) {
                    this.draft.blocks.splice(existingIdx, 1);
                } else {
                    if (this.draft.blocks.length >= TrophiesManager.MAX_BENTO_BLOCKS) return;
                    this._insertBlockPaired({
                        ...blk,
                        id: existingIds.has(blk.id) ? TrophiesManager.createBlockId(blk.type) : blk.id,
                        source: 'api',
                        ...(blk.meta ? { meta: { ...blk.meta } } : {})
                    });
                }
                this._refresh();
                this.openAddModuleModal();
            };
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
                    ...(type === 'osu_beatmap' ? { meta: { variant: 'fav_beatmap' } } : {}),
                    ...(type === 'chips' ? { meta: { items: [] } } : {}),
                    ...(type === 'mode' && Array.isArray(meta?.modePresets) && meta.modePresets.length > 0 ? { value: meta.modePresets[0] } : {})
                };
                this._insertBlockPaired(newBlock);
                this._refresh();
                this.openBlockModal(newBlock.id);
            };
        });

        if (!modal.classList.contains('is-open')) {
            modal.classList.add('is-open');
            if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') Router.pushNavState('bento-modal');
        }
        this._bindEscape();
    },

    openExtrasModal(focusBlockId = null) {
        if (!this.draft || !this.draft.isTemplated) return;
        const d = this.draft;
        const modal = this._ensureModalEl();
        const meta = TrophiesManager.katalogOgesiBul?.(d.tur);
        const panel = modal.querySelector('.bento-modal-panel');
        if (panel) panel.style.setProperty('--game-accent', meta?.accent || 'var(--accent-color)');

        const extraBlocks = d.blocks.filter(b => b && b.meta?.extraRow === '1');
        const noteBlock = d.blocks.find(b => b && b.type === 'note') || null;

        const getActiveExtrasCount = () => extraBlocks.filter(b => b.meta?.hidden !== '1').length;

        modal.querySelector('#bentoModalTitle').textContent = ownerT('owner.bento.extrasModalTitle', 'İkincil Satır & Not');
        const badge = modal.querySelector('#bentoModalBadge');
        badge.style.display = extraBlocks.length > 0 ? 'inline-flex' : 'none';
        badge.className = 'bento-modal-badge';
        badge.textContent = `${getActiveExtrasCount()}/3`;

        const getPreviewValue = (blk) => {
            const val = String(blk.value || '').trim();
            if (val && val !== '—') return val;
            if (blk.meta?.link && typeof TrophiesManager.formatDomainBadge === 'function') {
                return TrophiesManager.formatDomainBadge(blk.meta.link);
            }
            if (blk.type === 'rank' && blk.meta?.peakValue) return String(blk.meta.peakValue).trim();
            return '';
        };

        const activeCountNow = getActiveExtrasCount();
        const extraRowsHtml = extraBlocks.length > 0 ? `
            <div class="bento-metric-section">
                <div class="bento-metric-section-label">${_esc(ownerT('owner.bento.extrasRowSection', 'İkincil Satır Öğeleri (maks. 3)'))}</div>
                <div class="bento-extras-rows">
                    ${extraBlocks.map(blk => {
                        const isApi = blk.source === 'api';
                        const canToggle = !isApi || blk.meta?.optional === '1';
                        const isActive = blk.meta?.hidden !== '1';
                        const disabledToggle = !isActive && activeCountNow >= 3;
                        const lbl = blk.label || TrophiesManager.getModuleLabel(blk.type);
                        const preview = getPreviewValue(blk);
                        return `
                            <div class="bento-extra-editor-row is-toggle-only${isActive ? ' is-active' : ''}${focusBlockId === blk.id ? ' is-focused' : ''}" data-extra-row-id="${_esc(blk.id)}">
                                ${canToggle ? `
                                    <button type="button" class="bento-extra-toggle-btn${isActive ? ' is-on' : ''}" data-extra-toggle="${_esc(blk.id)}" aria-pressed="${isActive ? 'true' : 'false'}" ${disabledToggle ? 'disabled' : ''} title="${_esc(lbl)}">${isActive ? '✓' : '+'}</button>
                                ` : `
                                    <span class="bento-extra-api-badge" title="${_esc(ownerT('owner.bento.apiConnected', 'API Bağlı'))}">API</span>
                                `}
                                <div class="bento-extra-row-main is-compact">
                                    <span class="bento-extra-row-label">${_esc(lbl)}${(isApi && canToggle) ? ` <span class="bento-extra-api-pill">API</span>` : ''}</span>
                                    ${preview ? `<span class="bento-extra-preview-val">${_esc(preview)}</span>` : ''}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        const getNoteStatusInfo = (len) => {
            if (len <= 0) return { cls: 'is-hidden', text: ownerT('owner.bento.noteStatusHidden', 'Gizli') };
            if (len <= 32) return { cls: 'is-short', text: ownerT('owner.bento.noteStatusShort', 'Kısa Not · İkincil satır') };
            return { cls: 'is-long', text: ownerT('owner.bento.noteStatusLong', 'Uzun Not · Ayrı satır') };
        };

        const noteValClean = noteBlock ? String(noteBlock.value || '').replace(/\s*[\r\n]+\s*/g, ' ') : '';
        const noteLen = noteValClean.trim().length;
        const noteInfo = getNoteStatusInfo(noteLen);
        const noteVariant = String(noteBlock?.meta?.variant || 'note');

        const noteSectionHtml = noteBlock ? `
            <div class="bento-metric-section">
                <div class="bento-metric-section-label">${_esc(ownerT('owner.bento.extrasNoteSection', 'Kısa / Uzun Not'))}</div>
                <div class="bento-extra-note-box${focusBlockId === noteBlock.id ? ' is-focused' : ''}">
                    <div class="bento-extra-note-top">
                        <input type="text" class="mt-form-input bento-extra-note-input" maxlength="180" placeholder="${_esc(ownerT('owner.bento.notePlaceholder', 'Kısa bir not yaz...'))}" value="${_esc(noteValClean)}">
                        <select class="mt-form-input is-select bento-extra-note-variant">
                            <option value="note" ${noteVariant !== 'status' ? 'selected' : ''}>${_esc(ownerT('owner.bento.noteTypeNote', 'Not'))}</option>
                            <option value="status" ${noteVariant === 'status' ? 'selected' : ''}>${_esc(ownerT('owner.bento.noteTypeStatus', 'Durum'))}</option>
                        </select>
                    </div>
                    <div class="bento-extra-note-meta">
                        <span class="bento-note-mode-pill ${noteInfo.cls}" id="bentoNoteModePill">${_esc(noteInfo.text)}</span>
                        <span class="bento-extra-note-count" id="bentoNoteCount">${noteLen}/180</span>
                    </div>
                    <p class="bento-extra-note-hint">${_esc(ownerT('owner.bento.noteShortHint', 'Kısa not (≤32 krk) ikincil satırla paylaşılır; uzun not ayrı satıra iner.'))}</p>
                </div>
            </div>
        ` : '';

        const body = modal.querySelector('#bentoModalBody');
        body.innerHTML = `<div class="bento-extras-modal-wrap">${extraRowsHtml}${noteSectionHtml}</div>`;

        modal.querySelector('#bentoModalFooter').innerHTML = `
            <button type="button" class="mt-action-btn mt-btn-submit bento-modal-done" data-action="close-modal">${_esc(ownerT('owner.bento.done', 'Tamam'))}</button>
        `;

        const syncExtraStates = () => {
            const count = getActiveExtrasCount();
            badge.textContent = `${count}/3`;
            body.querySelectorAll('[data-extra-toggle]').forEach(btn => {
                const blk = extraBlocks.find(b => b.id === btn.dataset.extraToggle);
                if (!blk) return;
                const isOn = blk.meta?.hidden !== '1';
                btn.classList.toggle('is-on', isOn);
                btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                btn.textContent = isOn ? '✓' : '+';
                btn.disabled = !isOn && count >= 3;
                const rowEl = btn.closest('.bento-extra-editor-row');
                if (rowEl) rowEl.classList.toggle('is-active', isOn);
            });
        };

        body.querySelectorAll('[data-extra-toggle]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const blk = extraBlocks.find(b => b.id === btn.dataset.extraToggle);
                if (!blk || (blk.source === 'api' && blk.meta?.optional !== '1')) return;
                const isOn = blk.meta?.hidden !== '1';
                blk.meta = { ...(blk.meta || {}) };
                if (isOn) {
                    blk.meta.hidden = '1';
                } else {
                    if (getActiveExtrasCount() >= 3) return;
                    delete blk.meta.hidden;
                    if (!blk.value) {
                        const v = blk.meta?.variant || '';
                        if (v === 'osu_gear' && typeof TrophiesManager.getOsuGearPresets === 'function') blk.value = TrophiesManager.getOsuGearPresets()[0] || 'Tablet + KB';
                        else if (v === 'val_role' && Array.isArray(TrophiesManager.VALORANT_ROLES)) blk.value = TrophiesManager.VALORANT_ROLES[0] || '';
                        else if (v === 'lol_role' && Array.isArray(TrophiesManager.LOL_ROLES)) blk.value = 'Mid';
                        else if (v === 'cs2_map' && Array.isArray(TrophiesManager.CS2_MAPS)) blk.value = 'Mirage';
                        else if (blk.type === 'mode' && Array.isArray(meta?.modePresets) && meta.modePresets.length > 0 && !blk.meta?.metricKey) blk.value = meta.modePresets[0];
                        else if (blk.meta?.metricKey && typeof this.ensureApiHydratedForBlock === 'function') {
                            this.ensureApiHydratedForBlock(blk).then((ok) => {
                                if (ok && modal.classList.contains('is-open')) this.openExtrasModal(null);
                            }).catch(() => {});
                        }
                    }
                }
                syncExtraStates();
            });
        });

        if (noteBlock) {
            const noteInp = body.querySelector('.bento-extra-note-input');
            const noteVar = body.querySelector('.bento-extra-note-variant');
            const notePill = body.querySelector('#bentoNoteModePill');
            const noteCount = body.querySelector('#bentoNoteCount');

            noteInp?.addEventListener('input', () => {
                const clean = noteInp.value.replace(/\s*[\r\n]+\s*/g, ' ').slice(0, 180);
                if (clean !== noteInp.value) noteInp.value = clean;
                noteBlock.value = clean;
                noteBlock.meta = { ...(noteBlock.meta || {}) };
                const len = clean.trim().length;
                if (len > 0) delete noteBlock.meta.hidden;
                else noteBlock.meta.hidden = '1';
                const info = getNoteStatusInfo(len);
                if (notePill) {
                    notePill.className = `bento-note-mode-pill ${info.cls}`;
                    notePill.textContent = info.text;
                }
                if (noteCount) noteCount.textContent = `${len}/180`;
            });
            noteVar?.addEventListener('change', () => {
                noteBlock.meta = { ...(noteBlock.meta || {}), variant: noteVar.value };
            });
        }

        if (!modal.classList.contains('is-open')) {
            modal.classList.add('is-open');
            if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') Router.pushNavState('bento-modal');
        }
        this._bindEscape();

        if (focusBlockId) {
            setTimeout(() => {
                const target = (noteBlock && focusBlockId === noteBlock.id)
                    ? body.querySelector('.bento-extra-note-input')
                    : body.querySelector(`[data-extra-input="${focusBlockId}"]`);
                target?.focus?.();
            }, 40);
        }
    },

    openBlockModal(blockId) {
        if (!this.draft || !blockId) return;
        const block = this.draft.blocks.find(b => b.id === blockId);
        if (!block) return;
        const isDual = block.type === 'rank' && block.meta?.variant === 'dual';
        if (block.source === 'api' && !isDual && block.type !== 'osu_beatmap') return;
        const def = TrophiesManager.getModuleDef(block.type);
        const meta = TrophiesManager.katalogOgesiBul?.(this.draft.tur);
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

        if (!modal.classList.contains('is-open')) {
            modal.classList.add('is-open');
            if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') Router.pushNavState('bento-modal');
        }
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
            if (m.slotId) {
                const cur = ag[0] || '';
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(block.label || ownerT('owner.bento.agentSlot', 'Ajan'))}</label>
                        <select class="mt-form-input is-select bento-val-agent" data-idx="0">
                            <option value="${_esc(cur)}" selected>${_esc(cur || ownerT('owner.bento.addAgent', 'Ajan ekle'))}</option>
                        </select>
                    </div>
                `;
            }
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
            const isCasualBh = m.variant === 'casual';
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.bhViewLabel', 'Vitrin Görünümü'))}</label>
                    <div class="bento-bh-variant-bar" role="group">
                        <button type="button" class="bento-template-btn${!isCasualBh ? ' is-active' : ''}" data-bh-variant="ranked">${_esc(ownerT('owner.bento.bhVariantRanked', 'Rekabetçi (Elo)'))}</button>
                        <button type="button" class="bento-template-btn${isCasualBh ? ' is-active' : ''}" data-bh-variant="casual">${_esc(ownerT('owner.bento.bhVariantCasual', 'Casual (Ranksız)'))}</button>
                    </div>
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhMainLegend', 'Ana Legend'))}</label>
                        <select class="mt-form-input is-select bento-bh-solo-legend">${renderLegendOpts(myLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhSkin', 'Kostüm'))}</label>
                        <select class="mt-form-input is-select bento-bh-solo-skin">
                            <option value="">${_esc(ownerT('owner.bento.bhSkinDefault', 'Varsayılan'))}</option>
                            ${mySkin ? `<option value="${_esc(mySkin)}" data-url="${_esc(m.myImg || '')}" selected>${_esc(mySkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field bento-bh-peak-field-wrap"${isCasualBh ? ' style="display:none;"' : ''}>
                    <label class="mt-field-label">1v1 Peak ELO <span class="bento-bh-tier-hint">${previewTier ? `→ ${_esc(previewTier)}` : '(2000+ → Diamond)'}</span></label>
                    <input type="text" class="mt-form-input bento-bh-solo-peak" maxlength="60" placeholder="${_esc(ownerT('owner.bento.bhPeakPh', 'Örn: 2009 veya Valhallan'))}" value="${_esc(peakVal)}">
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
            const isCasualDuo = m.variant === 'casual';
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.bhViewLabel', 'Vitrin Görünümü'))}</label>
                    <div class="bento-bh-variant-bar" role="group">
                        <button type="button" class="bento-template-btn${!isCasualDuo ? ' is-active' : ''}" data-bh-variant="ranked">${_esc(ownerT('owner.bento.bhVariantRanked', 'Rekabetçi (Elo)'))}</button>
                        <button type="button" class="bento-template-btn${isCasualDuo ? ' is-active' : ''}" data-bh-variant="casual">${_esc(ownerT('owner.bento.bhVariantCasual', 'Casual (Ranksız)'))}</button>
                    </div>
                </div>
                ${teams2v2.length > 0 ? `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhTeamsLabel', 'Bu Sezonki 2v2 Takım Arkadaşların'))}</label>
                        <select class="mt-form-input is-select bento-bh-duo-team-pick">
                            <option value="">${_esc(ownerT('owner.bento.bhTeamPickPh', 'Takım arkadaşı seç...'))}</option>
                            ${teams2v2.map(t => `<option value="${_esc(t.partnerName || '')}" data-peak="${_esc(String(t.peak_rating || ''))}" ${partnerName.toLowerCase() === String(t.partnerName || '').toLowerCase() ? 'selected' : ''}>${_esc(t.partnerName || ownerT('owner.bento.bhTeamFallback', 'Takım'))} — ${_esc(String(t.peak_rating || ''))} ELO (${_esc(String(t.games || 0))} ${_esc(ownerT('owner.bento.bhTeamMatches', 'maç'))})</option>`).join('')}
                        </select>
                    </div>
                ` : ''}
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhMyLegend', "Senin Legend'in"))}</label>
                        <select class="mt-form-input is-select bento-bh-duo-my-legend">${renderLegendOpts(myLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhMySkin', 'Senin Kostümün'))}</label>
                        <select class="mt-form-input is-select bento-bh-duo-my-skin">
                            <option value="">${_esc(ownerT('owner.bento.bhSkinDefault', 'Varsayılan'))}</option>
                            ${mySkin ? `<option value="${_esc(mySkin)}" data-url="${_esc(m.myImg || '')}" selected>${_esc(mySkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.bhPartnerName', 'Takım Arkadaşı Adı'))}</label>
                    <input type="text" class="mt-form-input bento-bh-duo-partner-name" maxlength="60" placeholder="${_esc(ownerT('owner.bento.bhPartnerNamePh', 'Örn: Duo Nick'))}" value="${_esc(partnerName)}">
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhPartnerLegend', "Arkadaşın Legend'i"))}</label>
                        <select class="mt-form-input is-select bento-bh-duo-partner-legend">${renderLegendOpts(partnerLegend)}</select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.bhPartnerSkin', 'Arkadaşın Kostümü'))}</label>
                        <select class="mt-form-input is-select bento-bh-duo-partner-skin">
                            <option value="">${_esc(ownerT('owner.bento.bhSkinDefault', 'Varsayılan'))}</option>
                            ${partnerSkin ? `<option value="${_esc(partnerSkin)}" data-url="${_esc(m.partnerImg || '')}" selected>${_esc(partnerSkin)}</option>` : ''}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field bento-bh-peak-field-wrap"${m.variant === 'casual' ? ' style="display:none;"' : ''}>
                    <label class="mt-field-label">2v2 Peak ELO <span class="bento-bh-tier-hint">${previewTier ? `→ ${_esc(previewTier)}` : ''}</span></label>
                    <input type="text" class="mt-form-input bento-bh-duo-peak" maxlength="60" placeholder="${_esc(ownerT('owner.bento.bhDuoPeakPh', 'Örn: 2050 ELO veya Valhallan'))}" value="${_esc(duoPeak)}">
                </div>
            `;
        }
        if (type === 'osu_beatmap') {
            const hasUserId = Boolean(this.draft?.raw?.userId);
            const curMods = Array.isArray(m.items) ? m.items.map(x => String(x || '').toUpperCase()).filter(Boolean) : [];
            const gradeOpts = ['', 'SSH', 'SS', 'SH', 'S', 'A', 'B', 'C', 'D'];
            const curGrade = String(m.grade || '').toUpperCase();
            const mapUrlVal = (m.beatmapsetId && typeof TrophiesManager.getOsuBeatmapUrl === 'function')
                ? TrophiesManager.getOsuBeatmapUrl(m.beatmapsetId, m.beatmapId || '', m.playmode || this.draft?.kuyruk || 'osu')
                : '';
            const previewCover = m.beatmapsetId ? (TrophiesManager.getOsuBeatmapCoverUrl?.(m.beatmapsetId) || '') : '';
            const allMods = Array.isArray(TrophiesManager.OSU_MODS) ? TrophiesManager.OSU_MODS : ['HD', 'DT', 'NC', 'HR', 'FL', 'EZ', 'SD', 'PF', 'HT', 'SO', 'NF'];
            return `
                <div class="bento-osu-search-section">
                    <div class="bento-osu-search-tabs" role="tablist">
                        <button type="button" role="tab" aria-selected="true" class="bento-osu-tab is-active" data-osu-tab="search">${_esc(ownerT('owner.bento.osuTabSearch', 'Ara'))}</button>
                        ${hasUserId ? `
                            <button type="button" role="tab" aria-selected="false" class="bento-osu-tab" data-osu-tab="favourite">${_esc(ownerT('owner.bento.osuTabFav', 'Favorilerim'))}</button>
                            <button type="button" role="tab" aria-selected="false" class="bento-osu-tab" data-osu-tab="most_played">${_esc(ownerT('owner.bento.osuTabMost', 'En Çok Oynanan'))}</button>
                        ` : ''}
                    </div>
                    <div class="bento-osu-search-bar">
                        <input type="text" class="mt-form-input bento-osu-q" maxlength="80" placeholder="${_esc(ownerT('owner.bento.osuSearchPh', 'Şarkı veya sanatçı ara...'))}">
                        <button type="button" class="mt-action-btn mt-btn-submit bento-osu-search-btn">${_esc(ownerT('owner.bento.osuSearchBtn', 'Ara'))}</button>
                    </div>
                    <div class="bento-osu-search-status" id="bentoOsuSearchStatus"></div>
                    <div class="bento-osu-search-results" id="bentoOsuSearchResults"></div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.osuUrlLabel', 'Beatmap Linki (Otomatik Kapak)'))}</label>
                    <div class="bento-osu-url-row">
                        <input type="url" class="mt-form-input bento-osu-url-parse" maxlength="200" placeholder="https://osu.ppy.sh/beatmapsets/..." value="${_esc(mapUrlVal)}">
                        ${previewCover ? `<img class="bento-osu-url-thumb" src="${_esc(previewCover)}" alt="" data-img-fallback="hide">` : `<img class="bento-osu-url-thumb" src="" alt="" style="display:none;" data-img-fallback="hide">`}
                    </div>
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuTitleLabel', 'Şarkı Adı'))}</label>
                        <input type="text" class="mt-form-input bento-osu-title-inp" maxlength="80" placeholder="Freedom Dive" value="${_esc(block.value || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuSubLabel', 'Sanatçı · Zorluk'))}</label>
                        <input type="text" class="mt-form-input bento-osu-sub-inp" maxlength="60" placeholder="xi · FOUR DIMENSIONS" value="${_esc(block.sub || '')}">
                    </div>
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuStarsLabel', 'Yıldız (★)'))}</label>
                        <input type="text" class="mt-form-input bento-osu-stars-inp" maxlength="12" placeholder="7.57" value="${_esc(m.stars || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">BPM</label>
                        <input type="text" class="mt-form-input bento-osu-bpm-inp" maxlength="12" placeholder="222" value="${_esc(m.bpm || '')}">
                    </div>
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">PP</label>
                        <input type="text" class="mt-form-input bento-osu-pp-inp" maxlength="20" placeholder="850 PP" value="${_esc(m.pp || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuAccLabel', 'Doğruluk (%)'))}</label>
                        <input type="text" class="mt-form-input bento-osu-acc-inp" maxlength="20" placeholder="%99.12" value="${_esc(m.acc || '')}">
                    </div>
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuComboLabel', 'Kombo'))}</label>
                        <input type="text" class="mt-form-input bento-osu-combo-inp" maxlength="20" placeholder="2385x" value="${_esc(m.combo || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Grade</label>
                        <select class="mt-form-input is-select bento-osu-grade-sel">
                            ${gradeOpts.map(g => `<option value="${_esc(g)}" ${curGrade === g ? 'selected' : ''}>${g || '—'}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.osuModsLabel', 'Skor Modları (maks. 4)'))} <span class="bento-bh-tier-hint bento-osu-mods-count">${curMods.length}/4</span></label>
                    <div class="bento-osu-mods-picker">
                        ${allMods.map(md => {
                            const on = curMods.includes(md);
                            return `<button type="button" class="bento-bh-weapon-pick${on ? ' is-selected' : ''}" data-osu-mod="${_esc(md)}" aria-pressed="${on ? 'true' : 'false'}">${_esc(md)}</button>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }
        if (type === 'main') {
            if (m.variant === 'osu_skin') {
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuSkinNameLabel', 'Skin Adı'))}</label>
                        <input type="text" class="mt-form-input bento-inp-value" maxlength="80" placeholder="${_esc(ownerT('owner.bento.osuSkinNamePh', 'Örn: WhiteCat 1.0, Rafis HDDT...'))}" value="${_esc(block.value || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuLinkLabel', 'Link (Opsiyonel, https://)'))}</label>
                        <input type="url" class="mt-form-input bento-osu-link" maxlength="300" placeholder="https://skins.osuck.net/..." value="${_esc(m.link || '')}">
                        <span class="bento-osu-link-hint" id="bentoOsuLinkHint"></span>
                    </div>
                `;
            }
            if (m.variant === 'osu_gear') {
                const gears = typeof TrophiesManager.getOsuGearPresets === 'function'
                    ? TrophiesManager.getOsuGearPresets()
                    : ['Grafik Tablet + Klavye', 'Mouse + Klavye', 'Grafik Tablet', 'Tablet', 'Mouse'];
                const curGear = String(block.value || gears[0]).trim();
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuGearTypeLabel', 'Ekipman Türü'))}</label>
                        <select class="mt-form-input is-select bento-inp-value">
                            ${gears.map(g => `<option value="${_esc(g)}" ${curGear === g ? 'selected' : ''}>${_esc(g)}</option>`).join('')}
                            ${!gears.includes(curGear) && curGear ? `<option value="${_esc(curGear)}" selected>${_esc(curGear)}</option>` : ''}
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuGearModelLabel', 'Model / Detay (Opsiyonel)'))}</label>
                        <input type="text" class="mt-form-input bento-inp-sub" maxlength="60" placeholder="${_esc(ownerT('owner.bento.osuGearModelPh', 'Örn: Wacom CTL-472 · Wooting 60HE'))}" value="${_esc(block.sub || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.osuLinkLabel', 'Link (Opsiyonel, https://)'))}</label>
                        <input type="url" class="mt-form-input bento-osu-link" maxlength="300" placeholder="https://..." value="${_esc(m.link || '')}">
                        <span class="bento-osu-link-hint" id="bentoOsuLinkHint"></span>
                    </div>
                `;
            }
            if (m.variant === 'val_role' && Array.isArray(TrophiesManager.VALORANT_ROLES)) {
                const curRole = String(block.value || TrophiesManager.VALORANT_ROLES[0]).trim();
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.roleLabel', 'Ana Rol'))}</label>
                        <select class="mt-form-input is-select bento-inp-value">
                            ${TrophiesManager.VALORANT_ROLES.map(r => `<option value="${_esc(r)}" ${curRole === r ? 'selected' : ''}>${_esc(r)}</option>`).join('')}
                        </select>
                    </div>
                `;
            }
            if (m.variant === 'lol_role' && Array.isArray(TrophiesManager.LOL_ROLES)) {
                const curRole = String(block.value || TrophiesManager.LOL_ROLES[2]).trim();
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.roleLabel', 'Ana Rol'))}</label>
                        <select class="mt-form-input is-select bento-inp-value">
                            ${TrophiesManager.LOL_ROLES.map(r => `<option value="${_esc(r)}" ${curRole === r ? 'selected' : ''}>${_esc(r)}</option>`).join('')}
                        </select>
                    </div>
                `;
            }
            if (m.variant === 'cs2_map' && Array.isArray(TrophiesManager.CS2_MAPS)) {
                const curMap = String(block.value || 'Mirage').trim();
                return `
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.cs2MapLabel', 'Favori Harita'))}</label>
                        <select class="mt-form-input is-select bento-inp-value">
                            ${TrophiesManager.CS2_MAPS.map(mp => `<option value="${_esc(mp)}" ${curMap === mp ? 'selected' : ''}>${_esc(mp)}</option>`).join('')}
                        </select>
                    </div>
                `;
            }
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
            const selectedActive = Array.isArray(m.items) ? m.items.map(x => String(x || '').trim()).filter(Boolean) : [];
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(TrophiesManager.getModuleLabel('mode'))}</label>
                    <select class="mt-form-input is-select bento-inp-value">
                        ${meta.modePresets.map(mp => `<option value="${_esc(mp)}" ${curVal === mp ? 'selected' : ''}>${_esc(mp)}</option>`).join('')}
                        ${!meta.modePresets.includes(curVal) && curVal ? `<option value="${_esc(curVal)}" selected>${_esc(curVal)}</option>` : ''}
                    </select>
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.activeModesLabel', 'Sevilen Modlar (maks. 3)'))} <span class="bento-bh-tier-hint bento-active-modes-count">${selectedActive.length}/3</span></label>
                    <div class="bento-active-modes-picker">
                        ${meta.modePresets.map(mp => {
                            const isAct = selectedActive.includes(mp);
                            return `<button type="button" class="bento-bh-weapon-pick${isAct ? ' is-selected' : ''}" data-active-mode="${_esc(mp)}" aria-pressed="${isAct ? 'true' : 'false'}">${_esc(mp)}</button>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }
        if (type === 'metric') {
            const curVariant = String(m.variant || 'default');
            const curIcon = String(m.icon || '');
            const variantOpts = [
                { id: 'default', label: ownerT('owner.bento.metricVarDefault', 'Standart') },
                { id: 'emblem', label: ownerT('owner.bento.metricVarEmblem', 'Vurgulu (İkonlu)') },
                { id: 'peak', label: ownerT('owner.bento.metricVarPeak', 'Zirve (★)') },
                { id: 'badge', label: ownerT('owner.bento.metricVarBadge', 'Değer + Rozet') }
            ];
            const iconOpts = [
                { id: '', label: ownerT('owner.bento.iconNone', 'İkon yok') },
                { id: 'star', label: ownerT('owner.bento.iconStar', 'Yıldız') },
                { id: 'flame', label: ownerT('owner.bento.iconFlame', 'Alev (Seri)') },
                { id: 'trophy', label: ownerT('owner.bento.iconTrophy', 'Kupa') },
                { id: 'keyboard', label: ownerT('owner.bento.iconKeyboard', 'Klavye') },
                { id: 'chess', label: ownerT('owner.bento.iconChess', 'Satranç') },
                { id: 'target', label: ownerT('owner.bento.iconTarget', 'Hedef / Bulmaca') },
                { id: 'globe', label: ownerT('owner.bento.iconGlobe', 'Dil / Dünya') },
                { id: 'book', label: ownerT('owner.bento.iconBook', 'Kitap / Kurs') },
                { id: 'bolt', label: ownerT('owner.bento.iconBolt', 'Hız') },
                { id: 'clock', label: ownerT('owner.bento.iconClock', 'Saat') },
                { id: 'shield', label: ownerT('owner.bento.iconShield', 'Kalkan') },
                { id: 'bar', label: ownerT('owner.bento.iconBar', 'Grafik') }
            ];
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.labelPh', 'Etiket'))}</label>
                    <input type="text" class="mt-form-input bento-inp-label" maxlength="32" value="${_esc(block.label || '')}">
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.valuePh', 'Değer'))}</label>
                    <input type="text" class="mt-form-input bento-inp-value" maxlength="${def.valueMaxLen || 80}" placeholder="${_esc(ownerT('owner.bento.valuePh', 'Değer'))}" value="${_esc(block.value || '')}">
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.subPh', 'Alt Bilgi (isteğe bağlı)'))}</label>
                    <input type="text" class="mt-form-input bento-inp-sub" maxlength="60" placeholder="${_esc(ownerT('owner.bento.subHint', 'Örn: %98 doğruluk, 3 Dil...'))}" value="${_esc(block.sub || '')}">
                </div>
                <div class="bento-inline-grid-2">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.metricAppearance', 'Görünüm'))}</label>
                        <select class="mt-form-input is-select bento-metric-variant">
                            ${variantOpts.map(v => `<option value="${v.id}" ${curVariant === v.id ? 'selected' : ''}>${_esc(v.label)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${_esc(ownerT('owner.bento.metricIcon', 'İkon'))}</label>
                        <select class="mt-form-input is-select bento-metric-icon">
                            ${iconOpts.map(ic => `<option value="${ic.id}" ${curIcon === ic.id ? 'selected' : ''}>${_esc(ic.label)}</option>`).join('')}
                        </select>
                    </div>
                </div>
            `;
        }
        if (type === 'chips') {
            const itemsStr = Array.isArray(m.items) ? m.items.join(', ') : (block.value || '');
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.labelPh', 'Etiket'))}</label>
                    <input type="text" class="mt-form-input bento-inp-label" maxlength="32" value="${_esc(block.label || '')}">
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.chipsLabel', 'Öğeler (virgülle ayır, en fazla 4)'))}</label>
                    <input type="text" class="mt-form-input bento-inp-chips" maxlength="160" placeholder="${_esc(ownerT('owner.bento.chipsPh', 'Örn: İngilizce, Japonca, İspanyolca'))}" value="${_esc(itemsStr)}">
                </div>
            `;
        }
        const tiers = (type === 'rank' || type === 'peak') && Array.isArray(meta?.tiers) ? meta.tiers : [];
        if (type === 'rank' && m.variant === 'dual') {
            const isCurApi = block.source === 'api';
            return `
                <div class="mt-form-field">
                    <label class="mt-field-label">★ ${_esc(ownerT('owner.bento.dualPeakLabel', 'Zirve (Peak) Derece'))}</label>
                    <input type="text" class="mt-form-input bento-dual-peak" maxlength="60" placeholder="${_esc(ownerT('owner.bento.dualPeakPlaceholder', 'Örn: Immortal 2, Emerald I...'))}" value="${_esc(m.peakValue || '')}">
                    ${tiers.length > 0 ? `
                        <select class="mt-form-input is-select bento-dual-peak-pick">
                            <option value="">${_esc(ownerT('owner.bento.tierQuickPick', 'Hızlı derece seç...'))}</option>
                            ${tiers.map(t => `<option value="${_esc(t)}">${_esc(t)}</option>`).join('')}
                        </select>
                    ` : ''}
                </div>
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.dualCurrentLabel', 'Güncel Derece'))}</label>
                    ${isCurApi ? `
                        <div class="bento-api-lock-box">
                            <div class="bento-api-lock-title">${_esc(block.value || '—')}${block.sub ? ` · ${_esc(block.sub)}` : ''}</div>
                            <div class="bento-api-lock-desc">${_esc(ownerT('owner.bento.dualApiCurrentHint', 'Güncel derece API ile otomatik yenilenir.'))}</div>
                        </div>
                    ` : `
                        <input type="text" class="mt-form-input bento-inp-value" maxlength="${def.valueMaxLen || 80}" placeholder="${_esc(ownerT('owner.bento.valuePh', 'Değer'))}" value="${_esc(block.value || '')}">
                        ${tiers.length > 0 ? `
                            <select class="mt-form-input is-select bento-tier-pick">
                                <option value="">${_esc(ownerT('owner.bento.tierQuickPick', 'Hızlı derece seç...'))}</option>
                                ${tiers.map(t => `<option value="${_esc(t)}">${_esc(t)}</option>`).join('')}
                            </select>
                        ` : ''}
                        <input type="text" class="mt-form-input bento-inp-sub" maxlength="60" placeholder="${_esc(ownerT('owner.bento.dualCurrentSub', 'LP / RR (Opsiyonel)'))}" value="${_esc(block.sub || '')}">
                    `}
                </div>
            `;
        }
        const presets = type === 'stat' && Array.isArray(meta?.statPresets) ? meta.statPresets : [];
        const isNote = type === 'note';
        const noteVariant = String(m.variant || 'note');
        const cleanNoteVal = isNote ? String(block.value || '').replace(/\s*[\r\n]+\s*/g, ' ') : String(block.value || '');
        const valueField = isNote
            ? `<input type="text" class="mt-form-input bento-inp-value" maxlength="180" placeholder="${_esc(ownerT('owner.bento.notePlaceholder', 'Kısa bir not yaz...'))}" value="${_esc(cleanNoteVal)}">`
            : `<input type="text" class="mt-form-input bento-inp-value" maxlength="${def.valueMaxLen || 80}" placeholder="${_esc(ownerT('owner.bento.valuePh', 'Değer'))}" value="${_esc(block.value || '')}">`;

        const isBhPeak = this.draft?.tur === 'brawlhalla' && type === 'peak';
        const bhTierPreview = isBhPeak ? (TrophiesManager.getBrawlhallaTierFromElo?.(block.value) || '') : '';
        return `
            ${isNote ? `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.metricAppearance', 'Görünüm'))}</label>
                    <select class="mt-form-input is-select bento-metric-variant">
                        <option value="note" ${noteVariant !== 'status' ? 'selected' : ''}>${_esc(ownerT('owner.bento.noteOptShort', 'Kısa Not'))}</option>
                        <option value="status" ${noteVariant === 'status' ? 'selected' : ''}>${_esc(ownerT('owner.bento.noteOptStatus', 'Durum Şeridi'))}</option>
                    </select>
                </div>
            ` : ''}
            ${def.supportsLabel ? `
                <div class="mt-form-field">
                    <label class="mt-field-label">${_esc(ownerT('owner.bento.labelPh', 'Etiket'))}</label>
                    <input type="text" class="mt-form-input bento-inp-label" maxlength="32" value="${_esc(block.label || '')}">
                    ${presets.length > 0 ? `<div class="bento-quick-chips">${presets.map(p => `<button type="button" class="bento-quick-chip" data-fill-label="${_esc(p)}">${_esc(p)}</button>`).join('')}</div>` : ''}
                </div>
            ` : ''}
            <div class="mt-form-field">
                <label class="mt-field-label bento-label-with-hint">
                    <span>${_esc(ownerT('owner.bento.valuePh', 'Değer'))}${isBhPeak ? ` <span class="bento-bh-tier-hint">${bhTierPreview ? `→ ${_esc(bhTierPreview)}` : '(2000+ → Diamond)'}</span>` : ''}</span>
                </label>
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
        body.querySelector('.bento-inp-sub')?.addEventListener('input', (e) => {
            block.sub = e.target.value.slice(0, 60);
        });
        body.querySelector('.bento-metric-variant')?.addEventListener('change', (e) => {
            block.meta = { ...(block.meta || {}), variant: e.target.value };
        });
        body.querySelector('.bento-metric-icon')?.addEventListener('change', (e) => {
            const val = e.target.value;
            const nextMeta = { ...(block.meta || {}) };
            if (val) nextMeta.icon = val;
            else delete nextMeta.icon;
            block.meta = nextMeta;
        });
        body.querySelector('.bento-inp-chips')?.addEventListener('input', (e) => {
            const items = e.target.value.split(',').map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 4);
            block.meta = { ...(block.meta || {}), items };
            block.value = items.join(', ').slice(0, def.valueMaxLen || 80);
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
        const valInpEl = body.querySelector('.bento-inp-value');
        if (valInpEl) {
            if (valInpEl.tagName === 'SELECT' && !block.value && valInpEl.value) {
                block.value = valInpEl.value.slice(0, def.valueMaxLen || 80);
                if (type === 'mode' || type === 'main') block.source = 'manual';
            }
            const syncVal = (e) => {
                const rawVal = type === 'note' ? e.target.value.replace(/\s*[\r\n]+\s*/g, ' ') : e.target.value;
                if (type === 'note' && rawVal !== e.target.value) e.target.value = rawVal;
                block.value = rawVal.slice(0, def.valueMaxLen || 80);
                if (type === 'mode' || type === 'main') block.source = 'manual';
                updateBhPeakHint();
            };
            valInpEl.addEventListener('input', syncVal);
            valInpEl.addEventListener('change', syncVal);
        }
        body.querySelector('.bento-tier-pick')?.addEventListener('change', (e) => {
            if (!e.target.value) return;
            block.value = e.target.value;
            const valInp = body.querySelector('.bento-inp-value');
            if (valInp) valInp.value = e.target.value;
            updateBhPeakHint();
            e.target.value = '';
        });

        if (type === 'rank' && block.meta?.variant === 'dual') {
            body.querySelector('.bento-dual-peak')?.addEventListener('input', (e) => {
                block.meta = { ...(block.meta || {}), peakValue: e.target.value.slice(0, 60), peakSource: 'manual' };
            });
            body.querySelector('.bento-dual-peak-pick')?.addEventListener('change', (e) => {
                if (!e.target.value) return;
                block.meta = { ...(block.meta || {}), peakValue: e.target.value.slice(0, 60), peakSource: 'manual' };
                const pInp = body.querySelector('.bento-dual-peak');
                if (pInp) pInp.value = e.target.value;
                e.target.value = '';
            });
        }

        if (type === 'bh_solo' || type === 'bh_duo') {
            body.querySelectorAll('[data-bh-variant]').forEach(vBtn => {
                vBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    const v = vBtn.dataset.bhVariant === 'casual' ? 'casual' : 'ranked';
                    block.meta = { ...(block.meta || {}), variant: v };
                    body.querySelectorAll('[data-bh-variant]').forEach(btn => btn.classList.toggle('is-active', btn.dataset.bhVariant === v));
                    const peakWrap = body.querySelector('.bento-bh-peak-field-wrap');
                    if (peakWrap) peakWrap.style.display = v === 'casual' ? 'none' : '';
                });
            });
        }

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
                const opts = [`<option value="" data-url="${_esc(media.portrait || '')}">${_esc(ownerT('owner.bento.bhSkinDefault', 'Varsayılan'))}</option>`];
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
                const opts = [`<option value="" data-url="${_esc(media.portrait || '')}">${_esc(ownerT('owner.bento.bhSkinDefault', 'Varsayılan'))}</option>`];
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

        if (type === 'mode') {
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            const activeSet = new Set(
                (Array.isArray(block.meta.items) ? block.meta.items : [])
                    .map(x => String(x || '').trim())
                    .filter(Boolean)
                    .slice(0, 3)
            );
            const countEl = body.querySelector('.bento-active-modes-count');
            const btns = [...body.querySelectorAll('[data-active-mode]')];
            const syncModes = () => {
                block.meta.items = [...activeSet];
                if (countEl) countEl.textContent = `${activeSet.size}/3`;
                btns.forEach(b => {
                    const on = activeSet.has(b.dataset.activeMode);
                    b.classList.toggle('is-selected', on);
                    b.setAttribute('aria-pressed', on ? 'true' : 'false');
                });
            };
            btns.forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    const mv = b.dataset.activeMode;
                    if (!mv) return;
                    if (activeSet.has(mv)) activeSet.delete(mv);
                    else if (activeSet.size < 3) activeSet.add(mv);
                    syncModes();
                });
            });
        }

        if (type === 'main' && (block.meta?.variant === 'osu_skin' || block.meta?.variant === 'osu_gear')) {
            const linkInp = body.querySelector('.bento-osu-link');
            const linkHint = body.querySelector('#bentoOsuLinkHint');
            linkInp?.addEventListener('input', () => {
                const raw = linkInp.value.trim();
                block.meta = { ...(block.meta || {}) };
                if (!raw) {
                    delete block.meta.link;
                    if (linkHint) linkHint.textContent = '';
                    return;
                }
                const safe = TrophiesManager.sanitizeHttpsUrl?.(raw) || '';
                if (safe && safe.length <= 300) {
                    block.meta.link = safe;
                    block.source = 'manual';
                    if (linkHint) linkHint.textContent = '';
                } else {
                    delete block.meta.link;
                    if (linkHint) linkHint.textContent = ownerT('owner.bento.osuLinkInvalid', 'Yalnızca geçerli https:// linkleri kaydedilir.');
                }
            });
        }

        if (type === 'osu_beatmap') {
            if (!block.meta || typeof block.meta !== 'object') block.meta = {};
            const qInp = body.querySelector('.bento-osu-q');
            const searchBar = body.querySelector('.bento-osu-search-bar');
            const searchBtn = body.querySelector('.bento-osu-search-btn');
            const statusEl = body.querySelector('#bentoOsuSearchStatus');
            const resultsEl = body.querySelector('#bentoOsuSearchResults');
            const urlInp = body.querySelector('.bento-osu-url-parse');
            const urlThumb = body.querySelector('.bento-osu-url-thumb');
            const titleInp = body.querySelector('.bento-osu-title-inp');
            const subInp = body.querySelector('.bento-osu-sub-inp');
            const starsInp = body.querySelector('.bento-osu-stars-inp');
            const bpmInp = body.querySelector('.bento-osu-bpm-inp');
            const ppInp = body.querySelector('.bento-osu-pp-inp');
            const accInp = body.querySelector('.bento-osu-acc-inp');
            const comboInp = body.querySelector('.bento-osu-combo-inp');
            const gradeSel = body.querySelector('.bento-osu-grade-sel');
            const modCountEl = body.querySelector('.bento-osu-mods-count');
            const modBtns = [...body.querySelectorAll('[data-osu-mod]')];
            const modSet = new Set((Array.isArray(block.meta.items) ? block.meta.items : []).map(x => String(x || '').toUpperCase()).filter(Boolean).slice(0, 4));
            let activeTab = 'search';

            const syncModsUi = () => {
                block.meta.items = [...modSet];
                if (modCountEl) modCountEl.textContent = `${modSet.size}/4`;
                modBtns.forEach(b => {
                    const on = modSet.has(b.dataset.osuMod);
                    b.classList.toggle('is-selected', on);
                    b.setAttribute('aria-pressed', on ? 'true' : 'false');
                });
            };
            modBtns.forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    const md = b.dataset.osuMod;
                    if (!md) return;
                    if (modSet.has(md)) modSet.delete(md);
                    else if (modSet.size < 4) modSet.add(md);
                    block.source = 'manual';
                    syncModsUi();
                });
            });

            const updateThumb = (setId) => {
                if (!urlThumb) return;
                const url = setId ? (TrophiesManager.getOsuBeatmapCoverUrl?.(setId) || '') : '';
                if (url) {
                    urlThumb.src = url;
                    urlThumb.style.display = 'block';
                } else {
                    urlThumb.style.display = 'none';
                }
            };

            const markManualMeta = (key, value) => {
                block.source = 'manual';
                const clean = String(value || '').trim().slice(0, 60);
                if (clean) block.meta[key] = clean;
                else delete block.meta[key];
            };

            urlInp?.addEventListener('input', () => {
                const parsed = TrophiesManager.parseOsuBeatmapUrl?.(urlInp.value);
                block.source = 'manual';
                if (!parsed) return;
                if (parsed.beatmapsetId) {
                    block.meta.beatmapsetId = parsed.beatmapsetId;
                    updateThumb(parsed.beatmapsetId);
                }
                if (parsed.beatmapId) block.meta.beatmapId = parsed.beatmapId;
                if (parsed.playmode) block.meta.playmode = parsed.playmode;
            });
            titleInp?.addEventListener('input', () => { block.source = 'manual'; block.value = titleInp.value.slice(0, 80); });
            subInp?.addEventListener('input', () => { block.source = 'manual'; block.sub = subInp.value.slice(0, 60); });
            starsInp?.addEventListener('input', () => markManualMeta('stars', starsInp.value));
            bpmInp?.addEventListener('input', () => markManualMeta('bpm', bpmInp.value));
            ppInp?.addEventListener('input', () => markManualMeta('pp', ppInp.value));
            accInp?.addEventListener('input', () => markManualMeta('acc', accInp.value));
            comboInp?.addEventListener('input', () => markManualMeta('combo', comboInp.value));
            gradeSel?.addEventListener('change', () => markManualMeta('grade', gradeSel.value));

            const renderDifficultyStep = (setItem) => {
                if (!resultsEl) return;
                const bms = Array.isArray(setItem.beatmaps) ? setItem.beatmaps : [];
                resultsEl.innerHTML = `
                    <button type="button" class="bento-osu-back-sets">${_esc(ownerT('owner.bento.osuBackSets', '← Harita listesine dön'))}</button>
                    <div class="bento-osu-diff-head">${_esc(setItem.title)} · ${_esc(setItem.artist)}</div>
                    <div class="bento-osu-diff-list">
                        ${bms.length > 0 ? bms.map(bm => `
                            <button type="button" class="bento-osu-diff-item" data-pick-diff="${_esc(bm.beatmapId)}">
                                <span class="bento-osu-diff-star">★ ${_esc(bm.stars || '—')}</span>
                                <span class="bento-osu-diff-ver">${_esc(bm.version || 'Normal')}</span>
                                <span class="bento-osu-diff-mode">${_esc(TrophiesManager.getOsuPlaymodeShort?.(bm.mode) || 'STD')}</span>
                            </button>
                        `).join('') : `<div class="bento-osu-empty">${_esc(ownerT('owner.bento.osuNoDiffs', 'Zorluk bulunamadı.'))}</div>`}
                    </div>
                `;
                resultsEl.querySelector('.bento-osu-back-sets')?.addEventListener('click', () => {
                    if (activeTab === 'search') runSearch('search');
                    else runSearch(activeTab);
                });
                resultsEl.querySelectorAll('[data-pick-diff]').forEach(dBtn => {
                    dBtn.addEventListener('click', async () => {
                        const chosen = bms.find(x => x.beatmapId === dBtn.dataset.pickDiff);
                        if (!chosen) return;
                        block.source = 'manual';
                        block.value = String(setItem.title || '').slice(0, 80);
                        block.sub = [setItem.artist, chosen.version].filter(Boolean).join(' · ').slice(0, 60);
                        block.meta = {
                            ...block.meta,
                            beatmapsetId: setItem.beatmapsetId,
                            beatmapId: chosen.beatmapId,
                            playmode: chosen.mode || 'osu',
                            ...(chosen.stars ? { stars: String(chosen.stars) } : {}),
                            ...(chosen.bpm ? { bpm: String(chosen.bpm) } : {})
                        };
                        if (titleInp) titleInp.value = block.value;
                        if (subInp) subInp.value = block.sub;
                        if (starsInp) starsInp.value = chosen.stars || '';
                        if (bpmInp) bpmInp.value = chosen.bpm || '';
                        if (urlInp) urlInp.value = TrophiesManager.getOsuBeatmapUrl?.(setItem.beatmapsetId, chosen.beatmapId, chosen.mode || 'osu') || '';
                        updateThumb(setItem.beatmapsetId);

                        const userId = this.draft?.raw?.userId || '';
                        if (userId && statusEl) {
                            statusEl.textContent = ownerT('owner.bento.osuCheckingScore', 'Skor kontrol ediliyor...');
                            const score = await TrophiesManager.fetchOsuBeatmapScore?.(chosen.beatmapId, userId, chosen.mode || 'osu');
                            if (!body.isConnected) return;
                            if (score) {
                                block.meta.pp = score.pp || '';
                                block.meta.acc = score.acc || '';
                                block.meta.grade = score.grade || '';
                                block.meta.combo = score.combo || '';
                                modSet.clear();
                                (Array.isArray(score.mods) ? score.mods : []).slice(0, 4).forEach(md => modSet.add(String(md).toUpperCase()));
                                syncModsUi();
                                if (ppInp) ppInp.value = block.meta.pp;
                                if (accInp) accInp.value = block.meta.acc;
                                if (comboInp) comboInp.value = block.meta.combo;
                                if (gradeSel) gradeSel.value = block.meta.grade;
                                statusEl.textContent = ownerT('owner.bento.osuScoreLoaded', '✓ Skorun otomatik dolduruldu.');
                            } else {
                                delete block.meta.pp;
                                delete block.meta.acc;
                                delete block.meta.grade;
                                delete block.meta.combo;
                                modSet.clear();
                                syncModsUi();
                                if (ppInp) ppInp.value = '';
                                if (accInp) accInp.value = '';
                                if (comboInp) comboInp.value = '';
                                if (gradeSel) gradeSel.value = '';
                                statusEl.textContent = ownerT('owner.bento.osuNoScore', 'Bu zorlukta kayıtlı skor bulunamadı; temiz harita vitrini olarak eklendi.');
                            }
                        } else if (statusEl) {
                            statusEl.textContent = ownerT('owner.bento.osuMapSelected', '✓ Harita seçildi.');
                        }
                        resultsEl.innerHTML = '';
                    });
                });
            };

            const runSearch = async (source) => {
                if (!resultsEl || !statusEl) return;
                const q = qInp?.value.trim() || '';
                if (source === 'search' && !q) {
                    statusEl.textContent = ownerT('owner.bento.osuEnterQuery', 'Aramak için şarkı veya sanatçı yaz.');
                    return;
                }
                statusEl.textContent = ownerT('owner.bento.osuSearching', 'Haritalar aranıyor...');
                resultsEl.innerHTML = '';
                const resp = await TrophiesManager.searchOsuBeatmaps?.({
                    source,
                    q,
                    userId: this.draft?.raw?.userId || '',
                    playmode: this.draft?.kuyruk || ''
                });
                if (!body.isConnected) return;
                if (resp?.apiUnavailable) {
                    statusEl.textContent = ownerT('owner.bento.osuApiUnavailable', 'osu! arama servisi şu an kapalı; aşağıdan link veya isimle manuel ekleyebilirsin.');
                    return;
                }
                const items = Array.isArray(resp?.items) ? resp.items : [];
                if (items.length === 0) {
                    statusEl.textContent = ownerT('owner.bento.osuNoResults', 'Eşleşen beatmap bulunamadı.');
                    return;
                }
                statusEl.textContent = ownerT('owner.bento.osuPickSetHint', 'Zorluk seçmek için bir haritaya tıkla.');
                resultsEl.innerHTML = items.map(it => {
                    const cov = TrophiesManager.getOsuBeatmapCoverUrl?.(it.beatmapsetId) || '';
                    return `
                        <button type="button" class="bento-osu-set-item" data-pick-set="${_esc(it.beatmapsetId)}">
                            ${cov ? `<img src="${_esc(cov)}" alt="" class="bento-osu-set-thumb" loading="lazy" data-img-fallback="hide">` : ''}
                            <span class="bento-osu-set-meta">
                                <span class="bento-osu-set-title">${_esc(it.title)}</span>
                                <span class="bento-osu-set-sub">${_esc(it.artist)} · ${_esc(String(it.beatmaps?.length || 0))} diff</span>
                            </span>
                        </button>
                    `;
                }).join('');
                resultsEl.querySelectorAll('[data-pick-set]').forEach(sBtn => {
                    sBtn.addEventListener('click', () => {
                        const found = items.find(x => x.beatmapsetId === sBtn.dataset.pickSet);
                        if (found) renderDifficultyStep(found);
                    });
                });
            };

            body.querySelectorAll('[data-osu-tab]').forEach(tBtn => {
                tBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    activeTab = tBtn.dataset.osuTab || 'search';
                    body.querySelectorAll('[data-osu-tab]').forEach(x => {
                        const act = x.dataset.osuTab === activeTab;
                        x.classList.toggle('is-active', act);
                        x.setAttribute('aria-selected', act ? 'true' : 'false');
                    });
                    if (searchBar) searchBar.style.display = activeTab === 'search' ? 'flex' : 'none';
                    if (activeTab !== 'search') runSearch(activeTab);
                    else {
                        if (statusEl) statusEl.textContent = '';
                        if (resultsEl) resultsEl.innerHTML = '';
                    }
                });
            });
            searchBtn?.addEventListener('click', (e) => {
                e.preventDefault();
                runSearch('search');
            });
            qInp?.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    runSearch('search');
                }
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
    }
};
