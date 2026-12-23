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

        // 1. DÜZENLEME MODU TOGGLE BUTONU
        if (editToggleBtn) {
            editToggleBtn.onclick = (e) => {
                e.stopPropagation();
                const activeTur = AppState.activeTrophyDetail;
                const isGaming = Boolean(activeTur && !this._isWidgetTur(activeTur) && EditManager.BentoEditor);
                if (isGaming) {
                    if (EditManager.BentoEditor.isOpenFor(activeTur)) {
                        EditManager.BentoEditor.close(true);
                    } else {
                        EditManager.BentoEditor.open(activeTur, false);
                    }
                    return;
                }
                const isNowEditing = trophiesCompanion.classList.toggle('is-detail-editing');
                editToggleBtn.classList.toggle('is-active', isNowEditing);
                editToggleBtn.title = isNowEditing
                    ? ownerT('owner.companion.finishEdit', 'Düzenlemeyi Bitir')
                    : ((AppState.activeLeftWingMode === 'widgets')
                        ? ownerT('owner.trophy.editWidget', 'Widget Düzenle')
                        : ownerT('owner.trophy.editGame', 'Oyun Düzenle'));
                RenderEngine.trophiesCiz(kartVerisi);
                this.init();
                if (isNowEditing && activeTur) {
                    const aktifler = this._aktifModListesiniAl(activeTur);
                    const mevcut = aktifler.find(x => x.tur === activeTur);
                    this.acTrophyFormu(activeTur, mevcut ? mevcut.kullanici : '');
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

        // 3. İNLİNE FOOTER KULLANICI / RIOT ID INPUT'U
        const linkInput = document.getElementById('trophiesFooterLinkInput');
        if (linkInput) {
            let isSaving = false;
            const kaydetUser = async () => {
                if (isSaving) return;
                const activeTur = linkInput.dataset.trophyTur || AppState.activeTrophyDetail;
                if (!activeTur || typeof TrophiesManager === 'undefined') return;

                const aktifler = this._aktifModListesiniAl(activeTur);
                const mevcutOge = aktifler.find(x => x.tur === activeTur);
                const eskiUser = mevcutOge ? mevcutOge.kullanici : '';
                const hamDeger = linkInput.value.trim();

                if (!hamDeger || hamDeger === eskiUser) return;

                const check = TrophiesManager.validateInput(activeTur, hamDeger);
                if (!check.ok) {
                    EditManager.Global.toastGoster(check.error, 'warning');
                    linkInput.focus();
                    return;
                }

                isSaving = true;
                await this.trophyKaydet(activeTur, check.clean);
                isSaving = false;
            };

            linkInput.onblur = kaydetUser;
            linkInput.onkeydown = (ke) => {
                if (ke.key === 'Enter') {
                    ke.preventDefault();
                    linkInput.blur();
                }
            };
        }
    },

    async saveGamingEntry(tur, temizKullanici, snap) {
        if (!tur || !temizKullanici || typeof TrophiesManager === 'undefined') return false;
        const meta = TrophiesManager.katalogOgesiBul(tur) || { baslik: tur };
        const prevGaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
        const prevTrophies = Array.isArray(kartVerisi.trophies) ? JSON.parse(JSON.stringify(kartVerisi.trophies)) : kartVerisi.trophies;
        const prevActiveDetail = AppState.activeTrophyDetail || null;

        const mevcutListe = JSON.parse(JSON.stringify(TrophiesManager.aktifOyunlariAl(kartVerisi)));
        const idx = mevcutListe.findIndex(x => x.tur === tur);
        if (idx > -1) {
            mevcutListe[idx].kullanici = temizKullanici;
            mevcutListe[idx].snap = snap;
        } else {
            mevcutListe.push({ tur, kullanici: temizKullanici, snap });
        }
        kartVerisi.gaming = mevcutListe;

        const hadMigratedTrophy = Array.isArray(kartVerisi.trophies) && kartVerisi.trophies.some(x => x && x.tur === tur);
        if (hadMigratedTrophy) {
            kartVerisi.trophies = kartVerisi.trophies.filter(x => x && x.tur !== tur);
        }

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
        AppState.activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        if (typeof supabaseClient !== 'undefined' && supabaseClient && kartVerisi?.auth_id) {
            const updateField = { gaming: kartVerisi.gaming };
            if (hadMigratedTrophy) updateField.trophies = kartVerisi.trophies;
            try {
                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save(updateField, { requireRow: false, syncCache: false });
                } else {
                    const { error } = await supabaseClient.from('profiles').update(updateField).eq('auth_id', kartVerisi.auth_id);
                    if (error) throw error;
                }
                if (EditManager.state?.orijinalVeri) {
                    EditManager.state.orijinalVeri.gaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
                    if (hadMigratedTrophy) {
                        EditManager.state.orijinalVeri.trophies = JSON.parse(JSON.stringify(kartVerisi.trophies || []));
                    }
                }
                if (typeof yerelOnbellekKaydet === 'function') yerelOnbellekKaydet(kartVerisi);
            } catch (err) {
                console.error('[saveGamingEntry] Veritabanı güncelleme hatası:', err);
                kartVerisi.gaming = prevGaming;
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

    async trophyKaydet(tur, temizKullanici, manualAktif = '', manualPeak = '', preFetchedLive = null, kuyruk = '', region = '', extraSnap = {}) {
        if (!tur || !temizKullanici || typeof TrophiesManager === 'undefined') return;
        const meta = TrophiesManager.katalogOgesiBul(tur) || { baslik: tur };
        const isWidget = this._isWidgetTur(tur);
        const isManualAllowed = (tur === 'brawlhalla');

        const canliVeri = preFetchedLive || await TrophiesManager.canliVeriCek(tur, temizKullanici, true, region);
        if (canliVeri) {
            if (!kartVerisi._canli_trophies) kartVerisi._canli_trophies = {};
            kartVerisi._canli_trophies[tur] = canliVeri;
            if (tur === 'monkeytype') kartVerisi.canli_monkeytype = canliVeri;
        }

        const effectiveManualAktif = isManualAllowed ? manualAktif : '';
        const effectiveManualPeak = isManualAllowed ? manualPeak : '';

        const snap = TrophiesManager.buildSnapshot(tur, temizKullanici, canliVeri, effectiveManualAktif, effectiveManualPeak, kuyruk);
        if (region) snap.region = region.toUpperCase();
        else if (canliVeri?.region) snap.region = canliVeri.region.toUpperCase();

        if (extraSnap && typeof extraSnap === 'object') {
            Object.assign(snap, extraSnap);
        }

        const prevWidgets = JSON.parse(JSON.stringify(kartVerisi.widgets || []));
        const prevGaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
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

        if (isWidget) {
            kartVerisi.widgets = mevcutListe;
        } else {
            kartVerisi.gaming = mevcutListe;
        }

        // Eski trophies dizisinde aynı kayıt kalmışsa temizle
        const hadMigratedTrophy = Array.isArray(kartVerisi.trophies) && kartVerisi.trophies.some(x => x && x.tur === tur);
        if (hadMigratedTrophy) {
            kartVerisi.trophies = kartVerisi.trophies.filter(x => x && x.tur !== tur);
        }

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

        AppState.activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        // Kalıcı kayıt (await + hata durumunda rollback)
        if (typeof supabaseClient !== 'undefined' && supabaseClient && kartVerisi?.auth_id) {
            const updateField = isWidget
                ? { widgets: kartVerisi.widgets }
                : { gaming: kartVerisi.gaming };
            if (hadMigratedTrophy) {
                updateField.trophies = kartVerisi.trophies;
            }

            try {
                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save(updateField, { requireRow: false, syncCache: false });
                } else {
                    const { error } = await supabaseClient
                        .from('profiles')
                        .update(updateField)
                        .eq('auth_id', kartVerisi.auth_id);
                    if (error) throw error;
                }

                if (EditManager.state?.orijinalVeri) {
                    if (isWidget) {
                        EditManager.state.orijinalVeri.widgets = JSON.parse(JSON.stringify(kartVerisi.widgets || []));
                    } else {
                        EditManager.state.orijinalVeri.gaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
                    }
                    if (hadMigratedTrophy) {
                        EditManager.state.orijinalVeri.trophies = JSON.parse(JSON.stringify(kartVerisi.trophies || []));
                    }
                }
                if (typeof yerelOnbellekKaydet === 'function') {
                    yerelOnbellekKaydet(kartVerisi);
                }
            } catch (err) {
                console.error('[trophyKaydet] Veritabanı güncelleme hatası:', err);
                kartVerisi.widgets = prevWidgets;
                kartVerisi.gaming = prevGaming;
                kartVerisi.trophies = prevTrophies;
                AppState.activeTrophyDetail = prevActiveDetail;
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
        if (!tur || typeof TrophiesManager === 'undefined') return;
        if (!this._isWidgetTur(tur) && typeof EditManager !== 'undefined' && EditManager.BentoEditor) {
            EditManager.BentoEditor.open(tur, !mevcutKullanici);
            return;
        }
        const meta = TrophiesManager.katalogOgesiBul(tur);
        if (!meta) return;

        AppState.activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.add('is-detail-editing');

        const editToggleBtn = document.getElementById('trophiesEditToggleBtn');
        if (editToggleBtn) {
            editToggleBtn.classList.add('is-active');
            editToggleBtn.title = ownerT('owner.companion.finishEdit', 'Düzenlemeyi Bitir');
        }

        const deleteActiveBtn = document.getElementById('trophiesDeleteActiveBtn');
        if (deleteActiveBtn) {
            deleteActiveBtn.style.display = mevcutKullanici ? 'inline-flex' : 'none';
        }

        const detailTitle = document.getElementById('trophiesDetailTitle');
        if (detailTitle) {
            detailTitle.textContent = meta.baslik;
        }

        const detailBody = document.getElementById('trophiesDetailBody');
        const body = detailBody || document.getElementById('trophiesMasterList');
        if (!body) return;

        const existingForm = body.querySelector('.mt-form-card, .mt-form-wrap');
        if (existingForm) existingForm.remove();

        const isManualAllowed = (tur === 'brawlhalla');
        const isRiotGame = (tur === 'lol' || tur === 'tft' || tur === 'valorant');
        const hasStep2 = (tur === 'lol' || tur === 'valorant' || tur === 'cs2' || tur === 'faceit');
        const isProgressiveNew = Boolean(!mevcutKullanici && hasStep2);
        let currentStep = isProgressiveNew ? 1 : 2;
        const aktifler = this._aktifModListesiniAl(tur);
        const mevcutOge = aktifler.find(t => t.tur === tur) || null;
        const mevcutSnap = mevcutOge?.snap || {};
        const tiers = Array.isArray(meta.tiers) ? meta.tiers : [];

        // Aktif bölge belirleme (önce Riot ID etiketinden, yoksa mevcut kayıttan)
        const RIOT_DEFAULT_TAGS = {
            tr: 'TR1', euw: 'EUW', eune: 'EUNE', na: 'NA1',
            kr: 'KR1', br: 'BR1', lan: 'LAN', las: 'LAS',
            oce: 'OCE', jp: 'JP1', ru: 'RU1'
        };
        const RIOT_DEFAULT_TAG_SET = new Set(Object.values(RIOT_DEFAULT_TAGS));
        let aktifBolge = 'tr';
        let riotNameVal = '';
        let riotTagVal = '';

        if (isRiotGame && mevcutKullanici) {
            const parsed = TrophiesManager.parseRiotId(mevcutKullanici);
            riotNameVal = parsed.name || '';
            riotTagVal = parsed.tag || '';
            if (mevcutKullanici.includes('#') && parsed.displayRegion) {
                aktifBolge = parsed.displayRegion.toLowerCase().replace(/[0-9]/g, '');
            } else if (mevcutSnap.region) {
                aktifBolge = String(mevcutSnap.region).toLowerCase().replace(/[0-9]/g, '');
            }
        } else if (mevcutSnap.region) {
            aktifBolge = String(mevcutSnap.region).toLowerCase().replace(/[0-9]/g, '');
        }
        if (isRiotGame && !riotTagVal) {
            riotTagVal = RIOT_DEFAULT_TAGS[aktifBolge] || 'TR1';
        }

        const buildTierOptions = (selectedVal, defaultLabel) => {
            let html = `<option value="">${RenderEngine.escapeHtml(defaultLabel)}</option>`;
            tiers.forEach(tier => {
                const isSel = selectedVal && selectedVal === tier ? 'selected' : '';
                html += `<option value="${RenderEngine.escapeHtml(tier)}" ${isSel}>${RenderEngine.escapeHtml(tier)}</option>`;
            });
            return html;
        };

        const faviconUrl = TrophiesManager.getFaviconUrl(meta.domain, 128);
        const fallbackHarf = (meta.baslik || 'NK').substring(0, 2).toUpperCase();

        const formWrap = document.createElement('div');
        formWrap.className = 'mt-form-card';
        formWrap.dataset.gameTur = tur;
        formWrap.style.setProperty('--form-accent', meta.accent || '#3b5bdb');
        formWrap.innerHTML = `
            <div class="mt-form-header">
                <div class="mt-form-icon-wrap">
                    <img src="${RenderEngine.escapeHtml(faviconUrl)}" alt="${RenderEngine.escapeHtml(meta.baslik)}" data-img-fallback="next-inline-flex">
                    <span style="display:none; font-weight:800; font-size:0.75rem;">${RenderEngine.escapeHtml(fallbackHarf)}</span>
                </div>
                <div class="mt-form-title-group">
                    <div class="mt-form-title">${RenderEngine.escapeHtml(meta.baslik)}</div>
                    <div class="mt-form-subtitle">${RenderEngine.escapeHtml(meta.domain || ownerT('owner.trophy.defaultSubtitle', 'Profil Entegrasyonu'))}</div>
                </div>
                ${isProgressiveNew ? `
                    <div class="mt-form-steps" aria-label="Form adımları">
                        <span class="mt-step-pill is-active" data-step="1">${RenderEngine.escapeHtml(ownerT('owner.trophy.step1Account', '1. Hesap'))}</span>
                        <span class="mt-step-sep" aria-hidden="true">›</span>
                        <span class="mt-step-pill" data-step="2">${RenderEngine.escapeHtml(ownerT('owner.trophy.step2Showcase', '2. Vitrin'))}</span>
                    </div>
                ` : ''}
            </div>

            <div class="mt-form-field">
                <label class="mt-field-label">${RenderEngine.escapeHtml(meta.girdiEtiket || ownerT('owner.trophy.defaultInputLabel', 'Oyuncu Kimliği'))}</label>
                <div class="mt-form-row">
                    ${isRiotGame ? `
                        <div class="mt-riot-id-group">
                            <input type="text" class="mt-form-input mt-riot-name-input" placeholder="${RenderEngine.escapeHtml(ownerT('owner.trophy.riotNamePlaceholder', 'Oyuncu Adı'))}" value="${RenderEngine.escapeHtml(riotNameVal)}" maxlength="32" autocomplete="off" spellcheck="false" aria-label="${RenderEngine.escapeHtml(ownerT('owner.trophy.riotNameAria', 'Riot Oyuncu Adı'))}">
                            <span class="mt-riot-hash" aria-hidden="true">#</span>
                            <input type="text" class="mt-form-input mt-riot-tag-input" placeholder="${RenderEngine.escapeHtml(RIOT_DEFAULT_TAGS[aktifBolge] || 'TR1')}" value="${RenderEngine.escapeHtml(riotTagVal)}" maxlength="8" autocomplete="off" spellcheck="false" aria-label="${RenderEngine.escapeHtml(ownerT('owner.trophy.riotTagAria', 'Riot Etiketi'))}">
                        </div>
                    ` : `
                        <input type="text" class="mt-form-input mt-user-input" style="flex: 1; min-width: 0;" placeholder="${RenderEngine.escapeHtml(meta.placeholder || 'username')} (${RenderEngine.escapeHtml(ownerT('owner.trophy.examplePrefix', { ex: meta.ornek || '' }, `Örn: ${meta.ornek || ''}`))})" value="${RenderEngine.escapeHtml(mevcutKullanici)}" maxlength="42" autocomplete="off" spellcheck="false">
                    `}
                    ${isRiotGame ? `
                        <select class="mt-form-input is-select mt-region-select" style="width: 78px; flex-shrink: 0; text-align: center; font-weight: 700;" title="${RenderEngine.escapeHtml(ownerT('owner.trophy.regionTitle', 'Sunucu / Bölge Seçin'))}">
                            <option value="tr" ${aktifBolge === 'tr' ? 'selected' : ''}>TR</option>
                            <option value="euw" ${aktifBolge === 'euw' ? 'selected' : ''}>EUW</option>
                            <option value="eune" ${aktifBolge === 'eune' ? 'selected' : ''}>EUNE</option>
                            <option value="na" ${aktifBolge === 'na' ? 'selected' : ''}>NA</option>
                            <option value="kr" ${aktifBolge === 'kr' ? 'selected' : ''}>KR</option>
                            <option value="br" ${aktifBolge === 'br' ? 'selected' : ''}>BR</option>
                            <option value="lan" ${aktifBolge === 'lan' ? 'selected' : ''}>LAN</option>
                            <option value="las" ${aktifBolge === 'las' ? 'selected' : ''}>LAS</option>
                            <option value="oce" ${aktifBolge === 'oce' ? 'selected' : ''}>OCE</option>
                            <option value="jp" ${aktifBolge === 'jp' ? 'selected' : ''}>JP</option>
                            <option value="ru" ${aktifBolge === 'ru' ? 'selected' : ''}>RU</option>
                        </select>
                    ` : ''}
                    <button type="button" class="mt-lookup-btn mt-form-lookup" title="${RenderEngine.escapeHtml(ownerT('owner.trophy.lookupTitle', 'Canlı Bilgileri Sorgula'))}">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                        <span>${RenderEngine.escapeHtml(ownerT('owner.trophy.lookupBtn', 'Sorgula'))}</span>
                    </button>
                </div>
            </div>

            <div class="mt-status-box mt-lookup-status" style="display: none;"></div>

            ${hasStep2 ? `<div class="mt-form-step-2" ${isProgressiveNew ? 'style="display: none;"' : ''}>` : ''}
            ${tur === 'lol' ? `
                <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.lolChamp', 'Vitrin Şampiyonu'))}</label>
                        <select class="mt-form-input is-select mt-lol-champ-select">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.sampiyon || 'Morgana')}" selected>${RenderEngine.escapeHtml(TrophiesManager.formatChampionName(mevcutSnap.sampiyon || 'Morgana'))}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.lolRole', 'Ana Rol / Pozisyon'))}</label>
                        <select class="mt-form-input is-select mt-lol-role-select">
                            <option value="support" ${(mevcutSnap.rol || 'support') === 'support' ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.role.support', 'Destek (Support)'))}</option>
                            <option value="mid" ${(mevcutSnap.rol || '') === 'mid' ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.role.mid', 'Orta Koridor (Mid)'))}</option>
                            <option value="adc" ${(mevcutSnap.rol || '') === 'adc' ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.role.adc', 'Alt Koridor (ADC)'))}</option>
                            <option value="top" ${(mevcutSnap.rol || '') === 'top' ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.role.top', 'Üst Koridor (Top)'))}</option>
                            <option value="jungle" ${(mevcutSnap.rol || '') === 'jungle' ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.role.jungle', 'Orman (Jungle)'))}</option>
                        </select>
                    </div>
                </div>
                <div class="mt-form-field" style="margin-top: 4px;">
                    <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.lolSkin', 'Vitrin Kostümü'))}</label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <select class="mt-form-input is-select mt-lol-skin-select" style="flex: 1; min-width: 0;">
                            <option value="${Number(mevcutSnap.kostumNo || 0)}">${RenderEngine.escapeHtml(ownerT('owner.trophy.skinsLoading', 'Kostümler yükleniyor...'))}</option>
                        </select>
                        <div class="mt-lol-skin-preview-thumb" style="width: 32px; height: 38px; border-radius: 6px; overflow: hidden; border: 1px solid rgba(212, 175, 55, 0.4); flex-shrink: 0; background: #0a0d14; display: flex; align-items: center; justify-content: center;" title="${RenderEngine.escapeHtml(ownerT('owner.trophy.skinPreviewTitle', 'Kostüm Önizleme'))}">
                            <img class="mt-lol-skin-preview-img" src="https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(mevcutSnap.sampiyon || 'Morgana')}_${Number(mevcutSnap.kostumNo || 0)}.jpg" alt="${RenderEngine.escapeHtml(ownerT('owner.trophy.skinPreviewTitle', 'Kostüm Önizleme'))}" style="width: 100%; height: 100%; object-fit: cover;" data-img-fallback="opacity-dim">
                        </div>
                    </div>
                </div>
            ` : ''}

            ${tur === 'valorant' ? `
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.valAgent1', '1. Vitrin Ajanı'))}</label>
                        <select class="mt-form-input is-select mt-val-agent-1">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan1 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan1 || ownerT('owner.trophy.valSelectAgent', '— Ajan Seç —'))}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.valAgent2', '2. Vitrin Ajanı'))}</label>
                        <select class="mt-form-input is-select mt-val-agent-2">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan2 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan2 || ownerT('owner.trophy.valSelectAgent', '— Ajan Seç —'))}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.valAgent3', '3. Vitrin Ajanı'))}</label>
                        <select class="mt-form-input is-select mt-val-agent-3">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan3 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan3 || ownerT('owner.trophy.valSelectAgent', '— Ajan Seç —'))}</option>
                        </select>
                    </div>
                </div>
            ` : ''}

            ${(tur === 'cs2' || tur === 'faceit') ? `
                <div style="display: grid; grid-template-columns: 1fr 1.25fr; gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2Playstyle', 'Oyun Tarzı (Tag)'))}</label>
                        <select class="mt-form-input is-select mt-cs2-playstyle-select">
                            ${(TrophiesManager.CS2_PLAYSTYLES || ['Agresif', 'Taktisyen', 'AWP Player', 'Clutch', 'MVP']).map(r => `
                                <option value="${RenderEngine.escapeHtml(r)}" ${(mevcutSnap.playstyle || mevcutSnap.rol || 'Agresif') === r ? 'selected' : ''}>${RenderEngine.escapeHtml(r)}</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2Weapon', 'Favori Silah'))}</label>
                        <select class="mt-form-input is-select mt-cs2-weapon-select">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.silah || 'AK-47')}" selected>${RenderEngine.escapeHtml(mevcutSnap.silah || 'AK-47')}</option>
                        </select>
                    </div>
                </div>
                <div class="mt-form-field" style="margin-top: 4px;">
                    <label class="mt-field-label">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2Skin', 'Silah Skini'))} <span style="opacity:0.6;font-weight:500;">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2SkinHint', '(Seçmek için tıkla)'))}</span></label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <select class="mt-form-input is-select mt-cs2-skin-select" style="flex: 1; min-width: 0;">
                            <option value="" ${!mevcutSnap.skin ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2SkinDefault', 'Varsayılan (Base)'))}</option>
                            ${mevcutSnap.skin ? `<option value="${RenderEngine.escapeHtml(mevcutSnap.skin)}" data-image="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHttpsUrl(mevcutSnap.silahGorsel || ''))}" data-color="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHexColor(mevcutSnap.skinRarityColor || ''))}" selected>${RenderEngine.escapeHtml(mevcutSnap.skin)}</option>` : ''}
                        </select>
                        <div style="width: 48px; height: 34px; border-radius: 6px; overflow: hidden; border: 1px solid rgba(222, 155, 53, 0.4); flex-shrink: 0; background: #0a0d14; display: flex; align-items: center; justify-content: center; padding: 2px;" title="${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2WeaponPreviewTitle', 'Silah / Skin Önizleme'))}">
                            <img class="mt-cs2-weapon-preview-img" src="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHttpsUrl(mevcutSnap.silahGorsel) || TrophiesManager.getCS2WeaponImage(mevcutSnap.silah || 'AK-47'))}" alt="${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2WeaponAlt', 'Silah'))}" style="width: 100%; height: 100%; object-fit: contain;">
                        </div>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">FACEIT Peak ELO <span style="opacity:0.6;font-weight:500;">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2Optional', '(Opsiyonel)'))}</span></label>
                        <input type="text" class="mt-form-input mt-cs2-faceit-peak-input" placeholder="${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2FaceitPeakPlaceholder', 'Örn: 2650'))}" maxlength="6" value="${RenderEngine.escapeHtml(mevcutSnap.faceitPeak || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Premier Peak <span style="opacity:0.6;font-weight:500;">${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2Optional', '(Opsiyonel)'))}</span></label>
                        <input type="text" class="mt-form-input mt-cs2-premier-input" placeholder="${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2PremierPlaceholder', 'Örn: 21450'))}" maxlength="10" value="${RenderEngine.escapeHtml(mevcutSnap.premierPeak || mevcutSnap.premierRating || '')}">
                    </div>
                </div>
            ` : ''}
            ${hasStep2 ? `</div>` : ''}

            ${isManualAllowed ? `
                <div class="mt-form-field">
                    <label class="mt-field-label" style="color: #f59f00;">${RenderEngine.escapeHtml(ownerT('owner.trophy.manualPeakLabel', 'Kariyer Zirvesi (Peak ELO / Kademe)'))}</label>
                    <input type="text" class="mt-form-input mt-peak-input" placeholder="${RenderEngine.escapeHtml(ownerT('owner.trophy.manualPeakPlaceholder', 'Örn: 2150 veya Diamond'))}" maxlength="24" value="${RenderEngine.escapeHtml(mevcutSnap.manualPeak ? (mevcutSnap.peak || '') : '')}">
                </div>
            ` : ''}

            <div class="mt-form-actions-bar">
                <button type="button" class="mt-action-btn mt-btn-cancel mt-form-cancel">${RenderEngine.escapeHtml(ownerT('owner.common.cancel', 'İptal'))}</button>
                <button type="button" class="mt-action-btn mt-btn-submit mt-form-save">${RenderEngine.escapeHtml(isProgressiveNew ? ownerT('owner.trophy.verifyAndContinue', 'Doğrula ve Devam Et') : ownerT('owner.common.save', 'Kaydet'))}</button>
            </div>
        `;

        let sonSorgulananCanliVeri = null;

        const unlockStep2 = () => {
            if (currentStep === 2) return;
            currentStep = 2;
            const step2El = formWrap.querySelector('.mt-form-step-2');
            if (step2El) step2El.style.display = 'flex';
            const step1Pill = formWrap.querySelector('.mt-step-pill[data-step="1"]');
            const step2Pill = formWrap.querySelector('.mt-step-pill[data-step="2"]');
            if (step1Pill) {
                step1Pill.classList.remove('is-active');
                step1Pill.classList.add('is-done');
            }
            if (step2Pill) step2Pill.classList.add('is-active');
            const saveBtnEl = formWrap.querySelector('.mt-form-save');
            if (saveBtnEl) saveBtnEl.textContent = ownerT('owner.common.save', 'Kaydet');
        };

        const lookupBtn = formWrap.querySelector('.mt-form-lookup');
        const statusEl = formWrap.querySelector('.mt-lookup-status');
        const regionSelect = formWrap.querySelector('.mt-region-select');
        const riotNameInput = formWrap.querySelector('.mt-riot-name-input');
        const riotTagInput = formWrap.querySelector('.mt-riot-tag-input');

        if (isRiotGame && riotNameInput && riotTagInput) {
            riotNameInput.addEventListener('input', () => {
                const raw = riotNameInput.value;
                if (!raw.includes('#')) return;
                const [nPart, ...rest] = raw.split('#');
                const tPart = rest.join('').replace(/#/g, '').trim().toUpperCase();
                riotNameInput.value = nPart.trimEnd();
                if (tPart) {
                    riotTagInput.value = tPart.slice(0, 8);
                    const parsed = TrophiesManager.parseRiotId(`${riotNameInput.value}#${riotTagInput.value}`);
                    if (regionSelect && parsed.displayRegion) {
                        const rCode = parsed.displayRegion.toLowerCase();
                        if ([...regionSelect.options].some(o => o.value === rCode)) {
                            regionSelect.value = rCode;
                        }
                    }
                }
                riotTagInput.focus();
                riotTagInput.select();
            });

            if (regionSelect) {
                regionSelect.addEventListener('change', () => {
                    const nextDefault = RIOT_DEFAULT_TAGS[regionSelect.value] || 'TR1';
                    const curTag = riotTagInput.value.trim().toUpperCase();
                    if (!curTag || RIOT_DEFAULT_TAG_SET.has(curTag)) {
                        riotTagInput.value = nextDefault;
                    }
                    riotTagInput.placeholder = nextDefault;
                });
            }
        }

        const getCombinedUserInput = () => {
            if (isRiotGame && riotNameInput) {
                const n = riotNameInput.value.trim();
                const t = riotTagInput ? riotTagInput.value.trim().replace(/^#/, '') : '';
                if (!n) return '';
                return t ? `${n}#${t}` : n;
            }
            const input = formWrap.querySelector('.mt-user-input');
            return input ? input.value : '';
        };

        const runLookup = async () => {
            const input = formWrap.querySelector('.mt-user-input');
            const secilenBolge = regionSelect ? regionSelect.value : '';
            const check = TrophiesManager.validateInput(tur, getCombinedUserInput(), secilenBolge);
            if (!check.ok) {
                EditManager.Global.toastGoster(check.error, 'warning');
                return null;
            }
            if (isRiotGame && riotNameInput && riotTagInput && check.clean.includes('#')) {
                const [cn, ct] = check.clean.split('#');
                riotNameInput.value = cn;
                riotTagInput.value = ct;
            } else if (input && check.clean) {
                input.value = check.clean;
            }

            if (lookupBtn) {
                lookupBtn.disabled = true;
                lookupBtn.innerHTML = '<span>...</span>';
            }
            if (statusEl) {
                statusEl.style.display = 'flex';
                statusEl.className = 'mt-status-box mt-lookup-status';
                const bolgeStr = secilenBolge ? ` (${secilenBolge.toUpperCase()})` : '';
                statusEl.textContent = ownerT('owner.trophy.lookupLoading', { name: meta.baslik, region: bolgeStr }, `${meta.baslik}${bolgeStr} sunucusundan sorgulanıyor...`);
            }

            const live = await TrophiesManager.canliVeriCek(tur, check.clean, true, secilenBolge);
            if (lookupBtn) {
                lookupBtn.disabled = false;
                lookupBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <span>${RenderEngine.escapeHtml(ownerT('owner.trophy.lookupBtn', 'Sorgula'))}</span>
                `;
            }

            if (live) {
                sonSorgulananCanliVeri = live;
                if (isProgressiveNew) unlockStep2();
                const norm = TrophiesManager.getNormalizedTrophyData(tur, check.clean, live, null);
                if (statusEl) {
                    statusEl.style.display = 'flex';
                    statusEl.className = 'mt-status-box mt-lookup-status is-success';
                    const unranked = ownerT('owner.trophy.unranked', 'Derecesiz');
                    if (tur === 'lol') {
                        const s = `Solo: ${live.solo?.tier || unranked}`;
                        const f = `Flex: ${live.flex?.tier || unranked}`;
                        statusEl.textContent = ownerT('owner.trophy.verifiedLol', { solo: s, flex: f }, `✓ Doğrulandı: ${s} • ${f}`);
                    } else if (tur === 'tft') {
                        const st = live.standard?.tier || unranked;
                        const d = live.doubleUp?.tier || unranked;
                        statusEl.textContent = ownerT('owner.trophy.verifiedTft', { std: st, dbl: d }, `✓ Doğrulandı: Standart: ${st} • İkili: ${d}`);
                    } else if (tur === 'cs2' || tur === 'faceit') {
                        const elo = live.elo ? `${live.elo} ELO` : '';
                        const lvl = live.level ? `Level ${live.level}` : '';
                        const info = [lvl, elo].filter(Boolean).join(' • ') || ownerT('owner.trophy.faceitActive', 'FACEIT Aktif');
                        statusEl.textContent = ownerT('owner.trophy.verifiedFaceit', { name: live.nickname || check.clean, info }, `✓ Doğrulandı: ${live.nickname || check.clean} (${info})`);
                    } else if (tur === 'chess') {
                        const rapid = live.chess_rapid?.last?.rating || live.rapid || '';
                        const blitz = live.chess_blitz?.last?.rating || live.blitz || '';
                        const cInfo = [rapid ? `Rapid: ${rapid}` : '', blitz ? `Blitz: ${blitz}` : ''].filter(Boolean).join(' • ') || ownerT('owner.trophy.chessProfileFallback', 'Satranç Profili');
                        statusEl.textContent = ownerT('owner.trophy.verifiedChess', { name: live.username || check.clean, info: cInfo }, `✓ Doğrulandı: ${live.username || check.clean} (${cInfo})`);
                    } else if (tur === 'duolingo') {
                        statusEl.textContent = ownerT('owner.trophy.verifiedDuolingo', { name: live.username || check.clean, streak: live.streak ?? 0, lang: live.topLang || ownerT('owner.trophy.langFallback', 'Dil') }, `✓ Doğrulandı: ${live.username || check.clean} (${live.streak ?? 0} Gün Seri 🔥 • ${live.topLang || 'Dil'})`);
                    } else {
                        statusEl.textContent = ownerT('owner.trophy.verifiedGeneric', { active: norm.heroValue, peak: norm.peakValue }, `✓ Doğrulandı: Aktif ${norm.heroValue} • Zirve ${norm.peakValue}`);
                    }
                }
                return live;
            } else {
                if (statusEl) {
                    statusEl.style.display = 'flex';
                    if (isManualAllowed) {
                        statusEl.className = 'mt-status-box mt-lookup-status is-warn';
                        statusEl.textContent = ownerT('owner.trophy.manualApiFallback', 'Canlı API yanıt vermedi; aşağıdan Aktif ve Peak kademeni seçip kaydedebilirsin.');
                    } else {
                        statusEl.className = 'mt-status-box mt-lookup-status is-error';
                        if (isRiotGame) {
                            const bUpper = (secilenBolge || 'TR').toUpperCase();
                            statusEl.textContent = ownerT('owner.trophy.notFoundRiot', { region: bUpper }, `✕ Oyuncu ${bUpper} sunucusunda bulunamadı. Lütfen Riot ID ve bölgeyi kontrol edin.`);
                        } else if (tur === 'cs2' || tur === 'faceit') {
                            statusEl.textContent = ownerT('owner.trophy.notFoundFaceit', '✕ FACEIT oyuncusu bulunamadı. Lütfen oyuncu adını kontrol edin.');
                        } else {
                            statusEl.textContent = ownerT('owner.trophy.notFoundGeneric', { name: meta.baslik }, `✕ ${meta.baslik} hesabı bulunamadı. Lütfen kullanıcı adını kontrol edin.`);
                        }
                    }
                }
                return null;
            }
        };

        if (lookupBtn) {
            lookupBtn.onclick = async (e) => {
                e.stopPropagation();
                await runLookup();
            };
        }

        formWrap.querySelector('.mt-form-cancel').onclick = (e) => {
            e.stopPropagation();
            formWrap.remove();
            if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
            const guncelAktifler = this._aktifModListesiniAl(tur);
            const hasCurrent = guncelAktifler.some(t => t.tur === tur);
            if (!mevcutKullanici && !hasCurrent) {
                AppState.activeTrophyDetail = null;
                AppState.manualTrophyMaster = true;
            }
            RenderEngine.trophiesCiz(kartVerisi);
        };

        const kaydetAction = async (e) => {
            if (e) e.stopPropagation();
            const secilenBolge = regionSelect ? regionSelect.value : '';
            const check = TrophiesManager.validateInput(tur, getCombinedUserInput(), secilenBolge);
            if (!check.ok) {
                EditManager.Global.toastGoster(check.error, 'warning');
                return;
            }

            const saveBtn = formWrap.querySelector('.mt-form-save');
            if (isProgressiveNew && currentStep === 1) {
                if (saveBtn) {
                    saveBtn.disabled = true;
                    saveBtn.textContent = ownerT('owner.common.verifying', 'Doğrulanıyor...');
                }
                const live = await runLookup();
                if (!live) {
                    if (saveBtn) {
                        saveBtn.disabled = false;
                        saveBtn.textContent = ownerT('owner.trophy.verifyAndContinue', 'Doğrula ve Devam Et');
                    }
                    if (isRiotGame) {
                        const bUpper = (secilenBolge || 'TR').toUpperCase();
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedRiot', { region: bUpper }, `Oyuncu ${bUpper} sunucusunda doğrulanamadı. Lütfen geçerli bir Riot ID girin.`), 'warning');
                    } else if (tur === 'cs2' || tur === 'faceit') {
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedFaceit', 'FACEIT oyuncusu bulunamadı. Vitrine eklemek için geçerli bir FACEIT nicki girmelisiniz.'), 'warning');
                    } else {
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedGeneric', { name: meta.baslik }, `${meta.baslik} hesabı doğrulanamadı. Vitrine eklemek için geçerli bir hesap belirtmelisiniz.`), 'warning');
                    }
                    return;
                }
                if (saveBtn) saveBtn.disabled = false;
                return;
            }
            const normExistingUser = String(mevcutKullanici || '').trim().toLowerCase();
            const normNewUser = String(check.clean || '').trim().toLowerCase();
            const isSameUser = Boolean(normExistingUser && normExistingUser === normNewUser);
            const isSameRegion = !regionSelect || (String(secilenBolge || '').toLowerCase() === String(aktifBolge || '').toLowerCase());
            const existingLive = mevcutSnap.raw
                || kartVerisi?._canli_trophies?.[tur]
                || TrophiesManager._getCache(tur, check.clean, secilenBolge);

            // Kullanıcı adı ve bölge değişmediyse ve elde mevcut/önbellek canlı verisi varsa API sorgusunu atla
            let canli = sonSorgulananCanliVeri;
            if (!canli && isSameUser && isSameRegion && existingLive) {
                canli = existingLive;
            }

            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.textContent = (!isManualAllowed && !canli)
                    ? ownerT('owner.common.verifying', 'Doğrulanıyor...')
                    : ownerT('owner.common.saving', 'Kaydediliyor...');
            }

            // Yalnızca yeni hesap eklenirken veya kullanıcı adı/bölge değiştiğinde API doğrula
            if (!isManualAllowed && !canli) {
                canli = await runLookup();
                if (!canli) {
                    if (saveBtn) {
                        saveBtn.disabled = false;
                        saveBtn.textContent = ownerT('owner.common.save', 'Kaydet');
                    }
                    if (isRiotGame) {
                        const bUpper = (secilenBolge || 'TR').toUpperCase();
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedRiot', { region: bUpper }, `Oyuncu ${bUpper} sunucusunda doğrulanamadı. Lütfen geçerli bir Riot ID girin.`), 'warning');
                    } else if (tur === 'cs2' || tur === 'faceit') {
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedFaceit', 'FACEIT oyuncusu bulunamadı. Vitrine eklemek için geçerli bir FACEIT nicki girmelisiniz.'), 'warning');
                    } else {
                        EditManager.Global.toastGoster(ownerT('owner.trophy.verifyFailedGeneric', { name: meta.baslik }, `${meta.baslik} hesabı doğrulanamadı. Vitrine eklemek için geçerli bir hesap belirtmelisiniz.`), 'warning');
                    }
                    return;
                }
            }

            const peakInput = formWrap.querySelector('.mt-peak-input');
            const rawPeakText = peakInput ? peakInput.value.trim() : '';
            const secilenAktif = '';
            const secilenPeak = /^\d+$/.test(rawPeakText) ? `${rawPeakText} ELO` : rawPeakText;
            const mevcutKuyruk = mevcutSnap.kuyruk || '';

            const extraSnap = {};
            if (tur === 'lol') {
                const champSelect = formWrap.querySelector('.mt-lol-champ-select');
                const roleSelect = formWrap.querySelector('.mt-lol-role-select');
                const skinSelect = formWrap.querySelector('.mt-lol-skin-select');
                if (champSelect) extraSnap.sampiyon = champSelect.value;
                if (roleSelect) extraSnap.rol = roleSelect.value;
                if (skinSelect) extraSnap.kostumNo = parseInt(skinSelect.value, 10) || 0;
            }
            if (tur === 'valorant') {
                const a1 = formWrap.querySelector('.mt-val-agent-1');
                const a2 = formWrap.querySelector('.mt-val-agent-2');
                const a3 = formWrap.querySelector('.mt-val-agent-3');
                if (a1) extraSnap.ajan1 = a1.value;
                if (a2) extraSnap.ajan2 = a2.value;
                if (a3) extraSnap.ajan3 = a3.value;
            }
            if (tur === 'cs2' || tur === 'faceit') {
                const styleSel = formWrap.querySelector('.mt-cs2-playstyle-select');
                const weaponSel = formWrap.querySelector('.mt-cs2-weapon-select');
                const skinSel = formWrap.querySelector('.mt-cs2-skin-select');
                const faceitPeakInp = formWrap.querySelector('.mt-cs2-faceit-peak-input');
                const premierInp = formWrap.querySelector('.mt-cs2-premier-input');
                if (styleSel) extraSnap.playstyle = styleSel.value;
                if (weaponSel) {
                    extraSnap.silah = weaponSel.value;
                    const selectedSkinVal = skinSel ? skinSel.value : '';
                    const selectedOpt = skinSel ? skinSel.selectedOptions?.[0] : null;
                    extraSnap.skin = selectedSkinVal;
                    if (selectedSkinVal && selectedOpt?.dataset?.image) {
                        extraSnap.silahGorsel = selectedOpt.dataset.image;
                        extraSnap.skinRarityColor = selectedOpt.dataset.color || '';
                    } else if (selectedSkinVal && selectedSkinVal === mevcutSnap.skin && mevcutSnap.silahGorsel) {
                        extraSnap.silahGorsel = mevcutSnap.silahGorsel;
                        extraSnap.skinRarityColor = mevcutSnap.skinRarityColor || '';
                    } else {
                        extraSnap.silahGorsel = TrophiesManager.getCS2WeaponImage(weaponSel.value);
                        extraSnap.skinRarityColor = '';
                    }
                }
                if (faceitPeakInp) {
                    extraSnap.faceitPeak = faceitPeakInp.value.replace(/[^\d]/g, '').slice(0, 5);
                }
                if (premierInp) {
                    const cleanRating = premierInp.value.replace(/[^\d]/g, '').slice(0, 6);
                    extraSnap.premierPeak = cleanRating;
                    extraSnap.premierRating = cleanRating;
                }
            }

            await this.trophyKaydet(tur, check.clean, secilenAktif, secilenPeak, canli, mevcutKuyruk, secilenBolge, extraSnap);
            if (formWrap.isConnected) formWrap.remove();
        };

        formWrap.querySelector('.mt-form-save').onclick = kaydetAction;

        body.prepend(formWrap);

        // LoL Şampiyon & Kostüm Dinamik Seçici Entegrasyonu
        if (tur === 'lol') {
            const champSelect = formWrap.querySelector('.mt-lol-champ-select');
            const roleSelect = formWrap.querySelector('.mt-lol-role-select');
            const skinSelect = formWrap.querySelector('.mt-lol-skin-select');
            const previewImg = formWrap.querySelector('.mt-lol-skin-preview-img');

            const updatePreview = (champId, num) => {
                if (!previewImg) return;
                previewImg.style.opacity = '1';
                previewImg.src = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(champId)}_${num}.jpg`;
            };

            const loadSkinsForChampion = async (champId, targetNum = 0) => {
                if (!skinSelect) return;
                const safeTargetNum = Number.isFinite(Number(targetNum)) ? Math.trunc(Number(targetNum)) : 0;
                skinSelect.disabled = true;
                skinSelect.innerHTML = `<option value="${safeTargetNum}">${RenderEngine.escapeHtml(ownerT('owner.trophy.skinsLoading', 'Kostümler yükleniyor...'))}</option>`;
                try {
                    const skins = await TrophiesManager.getLoLSkins(champId);
                    if (!skinSelect.isConnected) return;
                    skinSelect.innerHTML = skins.map(s => {
                        const safeNum = Number.isFinite(Number(s.num)) ? Math.trunc(Number(s.num)) : 0;
                        const isSel = safeNum === safeTargetNum;
                        const safeName = EditManager.escapeHtml(s.name);
                        return `<option value="${safeNum}" ${isSel ? 'selected' : ''}>${safeName}</option>`;
                    }).join('');
                    skinSelect.disabled = false;
                    updatePreview(champId, skinSelect.value);
                } catch (err) {
                    if (skinSelect.isConnected) {
                        skinSelect.disabled = false;
                        skinSelect.innerHTML = `<option value="0">${RenderEngine.escapeHtml(ownerT('owner.trophy.skinClassic', 'Klasik Kostüm'))}</option>`;
                        updatePreview(champId, 0);
                    }
                }
            };

            const initialChamp = mevcutSnap.sampiyon || 'Morgana';
            const initialKostum = Number(mevcutSnap.kostumNo || 0);

            // 1. DataDragon'dan tüm şampiyonları çekip dropdown'ı doldur
            TrophiesManager.getLoLChampions().then(allChamps => {
                if (!champSelect || !formWrap.isConnected) return;
                champSelect.innerHTML = allChamps.map(c => `
                    <option value="${EditManager.escapeHtml(c.id)}" ${c.id === initialChamp ? 'selected' : ''}>${EditManager.escapeHtml(c.name)}</option>
                `).join('');
            }).catch(() => {});

            // 2. Seçili şampiyonun kostümlerini çek
            loadSkinsForChampion(initialChamp, initialKostum);

            // 3. Şampiyon değiştiğinde kostümleri ve varsayılan rolü güncelle
            if (champSelect) {
                champSelect.addEventListener('change', () => {
                    const selectedId = champSelect.value;
                    loadSkinsForChampion(selectedId, 0);
                    const foundChamp = (TrophiesManager._championListCache || TrophiesManager.LOL_CHAMPIONS || []).find(c => c.id === selectedId);
                    if (foundChamp && foundChamp.defaultRole && roleSelect) {
                        roleSelect.value = foundChamp.defaultRole;
                    }
                });
            }

            // 4. Kostüm değiştiğinde görseli güncelle
            if (skinSelect) {
                skinSelect.addEventListener('change', () => {
                    const currentChamp = champSelect ? champSelect.value : initialChamp;
                    updatePreview(currentChamp, skinSelect.value);
                });
            }
        }

        // Valorant 3'lü Ajan Dinamik Seçici Entegrasyonu
        if (tur === 'valorant') {
            const agentSelects = [
                { el: formWrap.querySelector('.mt-val-agent-1'), def: mevcutSnap.ajan1 || '' },
                { el: formWrap.querySelector('.mt-val-agent-2'), def: mevcutSnap.ajan2 || '' },
                { el: formWrap.querySelector('.mt-val-agent-3'), def: mevcutSnap.ajan3 || '' }
            ];
            TrophiesManager.getValorantAgents().then(allAgents => {
                if (!formWrap.isConnected) return;
                agentSelects.forEach(({ el, def }) => {
                    if (!el) return;
                    const emptyOpt = `<option value="" ${!def ? 'selected' : ''}>${RenderEngine.escapeHtml(ownerT('owner.trophy.valSelectAgent', '— Ajan Seç —'))}</option>`;
                    const listOpts = allAgents.map(a => {
                        const isSel = def && (a.name.toLowerCase() === String(def).toLowerCase() || a.uuid === def);
                        return `<option value="${RenderEngine.escapeHtml(a.name)}" ${isSel ? 'selected' : ''}>${RenderEngine.escapeHtml(a.name)}</option>`;
                    }).join('');
                    el.innerHTML = emptyOpt + listOpts;
                });
            }).catch(() => {});
        }

        // CS2 Base Weapons & Tıklamalı Lazy Skin Seçici Entegrasyonu (ByMykel/CSGO-API)
        if (tur === 'cs2' || tur === 'faceit') {
            const weaponSel = formWrap.querySelector('.mt-cs2-weapon-select');
            const skinSel = formWrap.querySelector('.mt-cs2-skin-select');
            const previewImg = formWrap.querySelector('.mt-cs2-weapon-preview-img');
            const initialWeapon = mevcutSnap.silah || 'AK-47';

            TrophiesManager.getCS2Weapons().then(allWeapons => {
                if (!weaponSel || !formWrap.isConnected) return;
                weaponSel.innerHTML = allWeapons.map(w => {
                    const isSel = w.name.toLowerCase() === initialWeapon.toLowerCase();
                    return `<option value="${RenderEngine.escapeHtml(w.name)}" ${isSel ? 'selected' : ''}>${RenderEngine.escapeHtml(w.name)}</option>`;
                }).join('');
            }).catch(() => {});

            const loadSkinsOnDemand = async () => {
                if (!skinSel || !weaponSel) return;
                const curWeapon = weaponSel.value || initialWeapon;
                if (skinSel.dataset.loadedFor === curWeapon || skinSel.dataset.loading === '1') return;

                skinSel.dataset.loading = '1';
                const prevSkin = skinSel.value;
                skinSel.innerHTML = `<option value="${RenderEngine.escapeHtml(prevSkin)}" selected>${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2SkinsLoading', 'Skinler yükleniyor...'))}</option>`;

                try {
                    const skins = await TrophiesManager.getCS2WeaponSkins(curWeapon);
                    if (!skinSel.isConnected) return;
                    skinSel.innerHTML = skins.map(s => {
                        const isSel = prevSkin && s.name.toLowerCase() === prevSkin.toLowerCase();
                        return `<option value="${RenderEngine.escapeHtml(s.name)}" data-image="${RenderEngine.escapeHtml(s.image)}" data-color="${RenderEngine.escapeHtml(s.color || '')}" ${isSel ? 'selected' : ''}>${RenderEngine.escapeHtml(s.label)}</option>`;
                    }).join('');
                    skinSel.dataset.loadedFor = curWeapon;
                } catch {
                    if (skinSel.isConnected) {
                        skinSel.innerHTML = `<option value="" selected>${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2SkinDefault', 'Varsayılan (Base)'))}</option>`;
                    }
                } finally {
                    delete skinSel.dataset.loading;
                }
            };

            if (skinSel) {
                skinSel.addEventListener('pointerdown', loadSkinsOnDemand);
                skinSel.addEventListener('focus', loadSkinsOnDemand);
                skinSel.addEventListener('change', () => {
                    if (!previewImg) return;
                    const opt = skinSel.selectedOptions?.[0];
                    const safeSkinImg = opt?.dataset?.image ? TrophiesManager.sanitizeHttpsUrl(opt.dataset.image) : '';
                    if (skinSel.value && safeSkinImg) {
                        previewImg.src = safeSkinImg;
                    } else if (weaponSel) {
                        previewImg.src = TrophiesManager.getCS2WeaponImage(weaponSel.value);
                    }
                });
            }

            if (weaponSel) {
                weaponSel.addEventListener('change', () => {
                    if (skinSel) {
                        skinSel.innerHTML = `<option value="" selected>${RenderEngine.escapeHtml(ownerT('owner.trophy.cs2SkinDefault', 'Varsayılan (Base)'))}</option>`;
                        skinSel.dataset.loadedFor = '';
                    }
                    if (previewImg) {
                        previewImg.src = TrophiesManager.getCS2WeaponImage(weaponSel.value);
                    }
                });
            }
        }

        const inp = formWrap.querySelector('.mt-user-input');
        const bindInputKeys = (el) => {
            if (!el) return;
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    kaydetAction(e);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    const cancelBtn = formWrap.querySelector('.mt-form-cancel');
                    if (cancelBtn) cancelBtn.click();
                }
            });
        };
        if (inp) {
            inp.focus();
            bindInputKeys(inp);
        }
        if (isRiotGame) {
            if (riotNameInput) riotNameInput.focus();
            bindInputKeys(riotNameInput);
            bindInputKeys(riotTagInput);
        }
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
                ? ownerT('owner.trophyPicker.searchWidget', 'Widget ara (Monkeytype, Chess, Duolingo, osu!)...')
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
                    const isWidgetItem = Boolean(TrophiesManager.widgetKatalogOgesiBul?.(trophyType));
                    if (!isWidgetItem && EditManager.BentoEditor) {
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
