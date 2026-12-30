import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

export const TrophiesView = {
    _isWidgetTur(tur) {
        if (tur && typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.widgetKatalogOgesiBul === 'function') {
            if (TrophiesManager.widgetKatalogOgesiBul(tur)) return true;
        }
        return AppState.activeLeftWingMode === 'widgets';
    },

    _aktifModListesiniAl(tur = null) {
        if (typeof TrophiesManager === 'undefined') return [];
        if (this._isWidgetTur(tur)) {
            return TrophiesManager.aktifWidgetlariAl(kartVerisi);
        }
        return TrophiesManager.aktifOyunlariAl(kartVerisi);
    },

    init() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        const detailView = document.getElementById('trophiesDetailView');
        if (!detailView || !trophiesCompanion) return;

        const editToggleBtn = document.getElementById('trophiesEditToggleBtn');
        const deleteActiveBtn = document.getElementById('trophiesDeleteActiveBtn');

        // Master listede sıralama desteğini bağla
        if (EditManager.CompanionViews && typeof EditManager.CompanionViews.initMasterListReorder === 'function') {
            EditManager.CompanionViews.initMasterListReorder();
        }

        // 1. DÜZENLEME MODU TOGGLE BUTONU (Gaming & Widgets ortak BentoEditor)
        if (editToggleBtn) {
            editToggleBtn.onclick = (e) => {
                e.stopPropagation();
                const activeTur = AppState.activeTrophyDetail;
                if (!activeTur || !EditManager.BentoEditor) return;
                if (EditManager.BentoEditor.isOpenFor(activeTur)) {
                    EditManager.BentoEditor.close(true);
                } else {
                    EditManager.BentoEditor.open(activeTur, false);
                }
            };
        }

        // 2. AKTİF OYUNU / WIDGET'I SİLME BUTONU
        if (deleteActiveBtn) {
            deleteActiveBtn.onclick = async (e) => {
                e.stopPropagation();
                const activeTur = AppState.activeTrophyDetail;
                if (!activeTur) return;
                const meta = (typeof TrophiesManager !== 'undefined' && TrophiesManager.katalogOgesiBul(activeTur)) || { baslik: activeTur };
                await this.trophySil(activeTur, meta.baslik);
            };
        }
    },

    async saveBentoEntry(tur, temizKullanici, snap) {
        if (!tur || !temizKullanici || typeof TrophiesManager === 'undefined') return false;
        const meta = TrophiesManager.katalogOgesiBul(tur) || { baslik: tur };
        const isWidget = this._isWidgetTur(tur);
        const listKey = isWidget ? 'widgets' : 'gaming';

        const prevList = JSON.parse(JSON.stringify(kartVerisi[listKey] || []));
        const prevTrophies = Array.isArray(kartVerisi.trophies) ? JSON.parse(JSON.stringify(kartVerisi.trophies)) : kartVerisi.trophies;
        const prevActiveDetail = AppState.activeTrophyDetail || null;

        const mevcutListe = JSON.parse(JSON.stringify(this._aktifModListesiniAl(tur)));
        const idx = mevcutListe.findIndex(x => x.tur === tur);
        if (idx > -1) {
            mevcutListe[idx].kullanici = temizKullanici;
            mevcutListe[idx].snap = snap;
        } else {
            mevcutListe.push({ tur, kullanici: temizKullanici, snap });
        }
        kartVerisi[listKey] = mevcutListe;

        const hadMigratedTrophy = Array.isArray(kartVerisi.trophies) && kartVerisi.trophies.some(x => x && x.tur === tur);
        if (hadMigratedTrophy) {
            kartVerisi.trophies = kartVerisi.trophies.filter(x => x && x.tur !== tur);
        }

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
        AppState.activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        if (typeof supabaseClient !== 'undefined' && supabaseClient && kartVerisi?.auth_id) {
            const updateField = { [listKey]: kartVerisi[listKey] };
            if (hadMigratedTrophy) updateField.trophies = kartVerisi.trophies;
            try {
                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save(updateField, { requireRow: false, syncCache: false });
                } else {
                    const { error } = await supabaseClient.from('profiles').update(updateField).eq('auth_id', kartVerisi.auth_id);
                    if (error) throw error;
                }
                if (EditManager.state?.orijinalVeri) {
                    EditManager.state.orijinalVeri[listKey] = JSON.parse(JSON.stringify(kartVerisi[listKey] || []));
                    if (hadMigratedTrophy) {
                        EditManager.state.orijinalVeri.trophies = JSON.parse(JSON.stringify(kartVerisi.trophies || []));
                    }
                }
                if (typeof yerelOnbellekKaydet === 'function') yerelOnbellekKaydet(kartVerisi);
            } catch (err) {
                console.error('[saveBentoEntry] Veritabanı güncelleme hatası:', err);
                kartVerisi[listKey] = prevList;
                kartVerisi.trophies = prevTrophies;
                AppState.activeTrophyDetail = prevActiveDetail;
                if (trophiesCompanion) trophiesCompanion.classList.add('is-detail-editing');
                RenderEngine.trophiesCiz(kartVerisi);
                const errMsg = err?.message || ownerT('owner.common.connectionError', 'Bağlantı hatası');
                EditManager.Global.toastGoster(ownerT('owner.trophy.saveError', { name: meta.baslik, msg: errMsg }, `${meta.baslik} profili kaydedilemedi: ${errMsg}`), 'error');
                return false;
            }
        } else {
            EditManager.Global.degisiklikYapildi();
        }

        EditManager.Global.toastGoster(ownerT('owner.trophy.saved', { name: meta.baslik }, `${meta.baslik} profili güncellendi.`), 'success');
        return true;
    },

    async saveGamingEntry(tur, temizKullanici, snap) {
        return this.saveBentoEntry(tur, temizKullanici, snap);
    },

    async trophySil(tur, baslik = 'Oyun') {
        if (!tur) return;
        const isWidget = this._isWidgetTur(tur);

        const prevGaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
        const prevWidgets = JSON.parse(JSON.stringify(kartVerisi.widgets || []));
        const prevTrophies = Array.isArray(kartVerisi.trophies) ? JSON.parse(JSON.stringify(kartVerisi.trophies)) : kartVerisi.trophies;
        const prevLive = kartVerisi._canli_trophies?.[tur];

        const mevcutListe = this._aktifModListesiniAl(tur);
        if (isWidget) {
            kartVerisi.widgets = mevcutListe.filter(x => x.tur !== tur);
        } else {
            kartVerisi.gaming = mevcutListe.filter(x => x.tur !== tur);
        }
        if (Array.isArray(kartVerisi.trophies)) {
            kartVerisi.trophies = kartVerisi.trophies.filter(x => x && x.tur !== tur);
        }

        if (kartVerisi._canli_trophies) {
            delete kartVerisi._canli_trophies[tur];
        }

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

        AppState.activeTrophyDetail = null;
        AppState.manualTrophyMaster = true;
        RenderEngine.trophiesCiz(kartVerisi);
        EditManager.Global.degisiklikYapildi();

        EditManager.Global.showUndoToast(ownerT('owner.trophy.removed', { name: baslik }, `${baslik} vitrinden kaldırıldı`), () => {
            kartVerisi.gaming = prevGaming;
            kartVerisi.widgets = prevWidgets;
            kartVerisi.trophies = prevTrophies;
            if (prevLive !== undefined) {
                if (!kartVerisi._canli_trophies) kartVerisi._canli_trophies = {};
                kartVerisi._canli_trophies[tur] = prevLive;
            }
            AppState.activeTrophyDetail = tur;
            AppState.manualTrophyMaster = false;
            RenderEngine.trophiesCiz(kartVerisi);
            EditManager.Global.degisiklikYapildi();
        });
    },

    acTrophyFormu(tur, mevcutKullanici = '') {
        if (!tur || typeof TrophiesManager === 'undefined' || typeof EditManager === 'undefined' || !EditManager.BentoEditor) return;
        EditManager.BentoEditor.open(tur, !mevcutKullanici);
    },

    acMonkeytypeFormu(mevcutKullanici = '') {
        this.acTrophyFormu('monkeytype', mevcutKullanici);
    },

    acChessFormu(mevcutKullanici = '') {
        this.acTrophyFormu('chess', mevcutKullanici);
    }
};
// #endregion

export const TrophyPicker = {
    _aramaMetni: '',
    _inited: false,

    init() {
        const modal = document.getElementById('trophy-picker-modal');
        const closeBtn = document.getElementById('trophy-picker-close');
        const backdrop = document.getElementById('trophy-picker-backdrop');
        const searchInput = document.getElementById('trophyPickerSearchInput');
        const searchClear = document.getElementById('trophyPickerSearchClear');

        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();

        if (searchInput && !this._inited) {
            searchInput.oninput = (e) => {
                this._aramaMetni = e.target.value || '';
                if (searchClear) {
                    searchClear.classList.toggle('is-visible', !!this._aramaMetni.trim());
                }
                this.renderListe();
            };

            searchInput.onkeydown = (e) => {
                if (e.key === 'Escape') {
                    if (this._aramaMetni) {
                        e.stopPropagation();
                        searchInput.value = '';
                        this._aramaMetni = '';
                        if (searchClear) searchClear.classList.remove('is-visible');
                        this.renderListe();
                    } else {
                        this.kapat();
                    }
                }
            };
        }

        if (searchClear && !this._inited) {
            searchClear.onclick = () => {
                if (searchInput) searchInput.value = '';
                this._aramaMetni = '';
                searchClear.classList.remove('is-visible');
                this.renderListe();
                if (searchInput) searchInput.focus();
            };
        }

        this._inited = true;
    },

    ac() {
        const modal = document.getElementById('trophy-picker-modal');
        const titleEl = document.getElementById('trophyPickerTitle');
        const searchInput = document.getElementById('trophyPickerSearchInput');
        const searchClear = document.getElementById('trophyPickerSearchClear');

        if (!modal) return;
        this.init();

        this._aramaMetni = '';
        const isWidgetsMode = (AppState.activeLeftWingMode === 'widgets');
        if (titleEl) {
            titleEl.textContent = isWidgetsMode
                ? ownerT('owner.trophyPicker.titleWidget', 'Widget Ekle')
                : ownerT('owner.trophyPicker.titleGame', 'Oyun Ekle');
        }
        if (searchInput) {
            searchInput.value = '';
            searchInput.placeholder = isWidgetsMode
                ? ownerT('owner.trophyPicker.searchWidget', 'Widget ara (Monkeytype, Chess, Lichess, Duolingo)...')
                : ownerT('owner.trophyPicker.searchGame', 'Oyun ara (Valorant, LoL, CS2, Faceit...)...');
        }
        if (searchClear) searchClear.classList.remove('is-visible');

        this.renderListe();
        modal.classList.add('is-open');

        setTimeout(() => {
            if (searchInput) searchInput.focus();
        }, 100);
    },

    kapat() {
        const modal = document.getElementById('trophy-picker-modal');
        if (modal) modal.classList.remove('is-open');
    },

    renderListe() {
        const list = document.getElementById('trophyPickerList');
        if (!list) return;

        if (typeof TrophiesManager === 'undefined' || !Array.isArray(TrophiesManager.catalog)) {
            list.innerHTML = `<div class="trophy-picker-empty">${EditManager.escapeHtml(ownerT('owner.trophyPicker.catalogFailed', 'Katalog yüklenemedi.'))}</div>`;
            return;
        }

        const mode = AppState.activeLeftWingMode || 'gaming';
        const isWidgetsMode = (mode === 'widgets');
        const items = TrophiesManager.katalogFiltrele(this._aramaMetni, mode);

        if (items.length === 0) {
            const kindLabel = isWidgetsMode
                ? ownerT('owner.trophyPicker.kindWidget', 'widget')
                : ownerT('owner.trophyPicker.kindGame', 'oyun');
            const emptyMsg = this._aramaMetni
                ? ownerT('owner.trophyPicker.emptyMatch', { query: `"${this._aramaMetni}"`, kind: kindLabel }, `"${this._aramaMetni}" ile eşleşen ${kindLabel} bulunamadı.`)
                : ownerT('owner.trophyPicker.emptyGeneric', { kind: kindLabel }, `Eşleşen ${kindLabel} bulunamadı.`);
            list.innerHTML = `
                <div class="trophy-picker-empty">
                    <span style="font-size: 1.6rem; opacity: 0.6; margin-bottom: 4px;">🔍</span>
                    <span>${RenderEngine.escapeHtml(emptyMsg)}</span>
                </div>
            `;
            return;
        }

        const aktifler = isWidgetsMode
            ? TrophiesManager.aktifWidgetlariAl(kartVerisi)
            : TrophiesManager.aktifOyunlariAl(kartVerisi);

        list.innerHTML = items.map(item => {
            const varMi = aktifler.some(t => t.tur === item.id);

            const itemClasses = ['section-picker-item'];
            if (varMi) itemClasses.push('is-already-added');
            if (item.comingSoon) itemClasses.push('is-coming-soon');

            let badgeHtml = '';
            if (varMi) {
                badgeHtml = `<span class="picker-added-badge">${EditManager.escapeHtml(ownerT('owner.trophyPicker.badgeAdded', 'Vitrinde'))}</span>`;
            } else if (item.comingSoon) {
                badgeHtml = `<span class="picker-soon-badge">${EditManager.escapeHtml(ownerT('owner.trophyPicker.badgeSoon', 'Beta Sürecinde'))}</span>`;
            }

            const faviconUrl = TrophiesManager.getFaviconUrl(item.domain, 128);
            const fallbackHarfler = (item.baslik || 'NK').substring(0, 2).toUpperCase();

            return `
                <div class="${itemClasses.join(' ')}" data-trophy-type="${EditManager.escapeHtml(item.id)}" ${item.comingSoon ? 'data-coming-soon="true"' : ''}>
                    <div class="picker-item-icon" style="background: rgba(255, 255, 255, 0.05); display: flex; align-items: center; justify-content: center;">
                        <img src="${EditManager.escapeHtml(faviconUrl)}" class="picker-item-favicon" loading="lazy" alt="${EditManager.escapeHtml(item.baslik)}" data-img-fallback="next-inline-flex">
                        <span class="picker-item-fallback-icon" style="display:none;">${EditManager.escapeHtml(fallbackHarfler)}</span>
                    </div>
                    <div class="picker-item-info">
                        <div class="picker-item-title-row">
                            <span class="picker-item-title">${EditManager.escapeHtml(item.baslik)}</span>
                            ${badgeHtml}
                        </div>
                        <span class="picker-item-desc">${EditManager.escapeHtml(item.alt)}</span>
                    </div>
                    <div class="picker-item-action">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                    </div>
                </div>
            `;
        }).join('');

        list.querySelectorAll('.section-picker-item').forEach(el => {
            el.onclick = () => {
                const isSoon = el.dataset.comingSoon === 'true';
                if (isSoon) {
                    const soonMsg = ownerT('owner.trophyPicker.soonToast', 'Bu oyun desteği beta sürecinde çok yakında eklenecektir!');
                    if (typeof window.toastBildirimiGoster === 'function') {
                        window.toastBildirimiGoster(soonMsg, 3000, 'warning');
                    } else if (typeof EditManager.Global?.toastGoster === 'function') {
                        EditManager.Global.toastGoster(soonMsg, 'warning');
                    }
                    this.kapat();
                    return;
                }

                const trophyType = el.dataset.trophyType;
                this.kapat();

                if (trophyType && EditManager.TrophiesView) {
                    const mevcutOge = aktifler.find(t => t.tur === trophyType);
                    if (EditManager.BentoEditor) {
                        EditManager.BentoEditor.open(trophyType, !mevcutOge);
                    } else {
                        const existingUser = mevcutOge ? mevcutOge.kullanici : '';
                        EditManager.TrophiesView.acTrophyFormu(trophyType, existingUser);
                    }
                }
            };
        });
    }
};
// #endregion
