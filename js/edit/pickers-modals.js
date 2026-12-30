import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

export const TagPicker = {
    init() {
        const closeBtn = document.getElementById('tag-picker-close');
        const backdrop = document.getElementById('tag-picker-backdrop');
        const searchInput = document.getElementById('tag-search-input');
        const addBtn = document.getElementById('tag-add-submit-btn');

        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();

        const submitCurrentInput = () => {
            if (!searchInput) return;
            const temiz = searchInput.value.replace(/\s+/g, ' ').trim();
            if (!temiz) return;
            const eklendi = this.etiketEkle(temiz);
            if (eklendi) {
                searchInput.value = '';
                this.updateSearchCount('');
                searchInput.focus();
            }
        };

        if (addBtn) {
            addBtn.onclick = (e) => {
                e.stopPropagation();
                submitCurrentInput();
            };
        }

        if (searchInput) {
            searchInput.oninput = (e) => {
                this.updateSearchCount(e.target.value);
            };
            searchInput.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submitCurrentInput();
                }
            };
        }
    },

    updateSearchCount(val = '') {
        const countEl = document.getElementById('tagSearchCount');
        const addBtn = document.getElementById('tag-add-submit-btn');
        const temiz = String(val || '').replace(/\s+/g, ' ').trim();
        const len = temiz.length;
        const mevcutTags = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];

        if (countEl) {
            countEl.textContent = `${len}/20`;
            countEl.classList.toggle('is-near-limit', len >= 18);
        }
        if (addBtn) {
            addBtn.disabled = len === 0 || len > 20 || mevcutTags.length >= 6;
        }
    },

    ac() {
        const modal = document.getElementById('tag-picker-modal');
        const searchInput = document.getElementById('tag-search-input');
        if (!modal) return;

        if (searchInput) {
            searchInput.value = '';
        }
        const mevcutTags = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];
        this.renderStage(mevcutTags);
        this.updateSearchCount('');
        modal.classList.add('is-open');

        setTimeout(() => searchInput?.focus(), 60);
    },

    kapat() {
        const modal = document.getElementById('tag-picker-modal');
        if (modal) modal.classList.remove('is-open');
    },

    renderStage(mevcutTags) {
        const stageEl = document.getElementById('tagPickerStage');
        const searchInput = document.getElementById('tag-search-input');
        if (!stageEl) return;

        if (searchInput) {
            const dolu = mevcutTags.length >= 6;
            searchInput.disabled = dolu;
            searchInput.placeholder = dolu
                ? ownerT('owner.tagPicker.placeholderFull', 'Maksimum 6 etikete ulaştın')
                : ownerT('owner.tagPicker.placeholder', 'Kendi etiketini yaz...');
        }

        if (!Array.isArray(mevcutTags) || mevcutTags.length === 0) {
            stageEl.style.display = 'none';
            stageEl.innerHTML = '';
            return;
        }

        stageEl.style.display = 'flex';

        const [r1Count, r2Count] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
            ? RenderEngine.normalizeTagRows(mevcutTags, kartVerisi.front_data?.tag_rows)
            : [mevcutTags.length, 0];
        const row1 = mevcutTags.slice(0, r1Count);
        const row2 = mevcutTags.slice(r1Count, r1Count + r2Count);

        const renderRowPills = (list, emptyText) => {
            if (list.length === 0) {
                return `<span class="tag-editor-empty-row">${emptyText}</span>`;
            }
            return list.map(t => {
                const text = String(t).trim();
                const shortCls = text.length <= 8 ? ' is-short-tag' : '';
                const esc = EditManager.escapeHtml(text);
                return `
                    <span class="tag-picker-active-pill${shortCls}" data-tag="${esc}" title="${esc}">
                        <span class="tag-picker-pill-text">${esc}</span>
                        <button type="button" class="tag-picker-remove-btn" title="${EditManager.escapeHtml(ownerT('owner.common.remove', 'Kaldır'))}">&times;</button>
                    </span>
                `;
            }).join('');
        };

        stageEl.innerHTML = `
            <div class="tag-picker-stage-head">
                <span class="tag-picker-section-title">${EditManager.escapeHtml(ownerT('owner.tagPicker.selectedTitle', { count: mevcutTags.length }, `Seçili Etiketler (${mevcutTags.length}/6)`))}</span>
                <span class="tag-picker-stage-hint">${EditManager.escapeHtml(ownerT('owner.tagPicker.dragHint', 'Satırlar arası sürükle & bırak'))}</span>
            </div>
            <div class="tag-editor-rows">
                <div class="tag-editor-row" data-row="0">
                    <span class="tag-editor-row-label">${EditManager.escapeHtml(ownerT('owner.tagPicker.row1', '1. Satır'))}</span>
                    <div class="tag-editor-row-pills${row1.length >= 4 ? ' is-dense-row' : ''}">${renderRowPills(row1, EditManager.escapeHtml(ownerT('owner.tagPicker.emptyRow1', 'Buraya etiket sürükle')))}</div>
                </div>
                <div class="tag-editor-row" data-row="1">
                    <span class="tag-editor-row-label">${EditManager.escapeHtml(ownerT('owner.tagPicker.row2', '2. Satır'))}</span>
                    <div class="tag-editor-row-pills${row2.length >= 4 ? ' is-dense-row' : ''}">${renderRowPills(row2, EditManager.escapeHtml(ownerT('owner.tagPicker.emptyRow2', 'İsteğe bağlı 2. satır')))}</div>
                </div>
            </div>
        `;

        EditManager.initTagRowSortable(stageEl, {
            rowSelector: '.tag-editor-row',
            pillsContainerSelector: '.tag-editor-row-pills',
            itemSelector: '.tag-picker-active-pill',
            excludedDragSelectors: '.tag-picker-remove-btn, input, button',
            maxPerRow: 4,
            onDrop: (rowsData) => {
                let r0 = Array.isArray(rowsData?.[0]) ? rowsData[0] : [];
                let r1 = Array.isArray(rowsData?.[1]) ? rowsData[1] : [];
                if (r0.length === 0 && r1.length > 0) {
                    r0 = r1;
                    r1 = [];
                }
                if (!kartVerisi.front_data) kartVerisi.front_data = {};
                kartVerisi.front_data.tags = [...r0, ...r1];
                kartVerisi.front_data.tag_rows = [r0.length, r1.length];

                this.renderStage(kartVerisi.front_data.tags);
                RenderEngine.vitrinCiz(kartVerisi);
                EditManager.Vitrin.init();
                EditManager.Global.scheduleReorderSave(800);
            }
        });

        stageEl.querySelectorAll('.tag-picker-remove-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const pill = btn.closest('.tag-picker-active-pill');
                if (pill && pill.dataset.tag) {
                    this.etiketKaldir(pill.dataset.tag);
                }
            };
        });
    },

    etiketEkle(tag) {
        if (!tag) return false;
        const temizTag = tag.replace(/\s+/g, ' ').trim();
        if (!temizTag) return false;

        if (temizTag.length > 20) {
            EditManager.Global.toastGoster(ownerT('owner.tagPicker.tooLong', 'Etiket en fazla 20 karakter olabilir!'), 'warning');
            return false;
        }

        if (!kartVerisi.front_data) kartVerisi.front_data = {};
        if (!Array.isArray(kartVerisi.front_data.tags)) kartVerisi.front_data.tags = [];

        const tags = kartVerisi.front_data.tags;
        if (tags.some(t => t.toLowerCase() === temizTag.toLowerCase())) {
            EditManager.Global.toastGoster(ownerT('owner.tagPicker.duplicate', 'Bu etiket zaten ekli.'), 'warning');
            return false;
        }

        if (tags.length >= 6) {
            EditManager.Global.toastGoster(ownerT('owner.tagPicker.maxTags', 'En fazla 6 etiket ekleyebilirsin!'), 'warning');
            return false;
        }

        const [r1, r2] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
            ? RenderEngine.normalizeTagRows(tags, kartVerisi.front_data.tag_rows)
            : [tags.length, 0];

        const fitsSingleRow = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.canFitTagsInSingleRow === 'function')
            ? RenderEngine.canFitTagsInSingleRow([...tags, temizTag])
            : (tags.length + 1 <= 2);

        if (r2 === 0 && r1 < 4 && fitsSingleRow) {
            tags.push(temizTag);
            kartVerisi.front_data.tag_rows = [r1 + 1, 0];
        } else if (r1 <= r2 && r1 < 4) {
            tags.splice(r1, 0, temizTag);
            kartVerisi.front_data.tag_rows = [r1 + 1, r2];
        } else {
            tags.push(temizTag);
            kartVerisi.front_data.tag_rows = [r1, r2 + 1];
        }

        this.renderStage(tags);
        this.updateSearchCount('');
        RenderEngine.vitrinCiz(kartVerisi);
        EditManager.Vitrin.init();
        EditManager.Global.degisiklikYapildi();
        return true;
    },

    etiketKaldir(tag) {
        if (!tag || !Array.isArray(kartVerisi.front_data?.tags)) return;
        const temizTag = tag.replace(/\s+/g, ' ').trim();
        const tags = kartVerisi.front_data.tags;
        const prevTags = [...tags];
        const prevTagRows = Array.isArray(kartVerisi.front_data?.tag_rows) ? [...kartVerisi.front_data.tag_rows] : null;
        const [r1, r2] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
            ? RenderEngine.normalizeTagRows(tags, kartVerisi.front_data.tag_rows)
            : [tags.length, 0];

        const mevcutIndex = tags.findIndex(t => t.toLowerCase() === temizTag.toLowerCase());
        if (mevcutIndex === -1) return;

        const removedTag = tags[mevcutIndex];
        const nextR1 = mevcutIndex < r1 ? Math.max(0, r1 - 1) : r1;
        const nextR2 = mevcutIndex >= r1 ? Math.max(0, r2 - 1) : r2;
        tags.splice(mevcutIndex, 1);
        kartVerisi.front_data.tag_rows = (nextR1 === 0 && nextR2 > 0) ? [nextR2, 0] : [nextR1, nextR2];

        const searchInput = document.getElementById('tag-search-input');
        this.renderStage(tags);
        this.updateSearchCount(searchInput?.value || '');
        RenderEngine.vitrinCiz(kartVerisi);
        EditManager.Vitrin.init();
        EditManager.Global.degisiklikYapildi();
        EditManager.Global.showUndoToast(ownerT('owner.vitrin.tagDeleted', { tag: removedTag }, `"${removedTag}" etiketi silindi`), () => {
            if (!kartVerisi.front_data) kartVerisi.front_data = {};
            kartVerisi.front_data.tags = prevTags;
            if (prevTagRows) kartVerisi.front_data.tag_rows = prevTagRows;
            else delete kartVerisi.front_data.tag_rows;
            const modal = document.getElementById('tag-picker-modal');
            if (modal && modal.classList.contains('is-open')) {
                this.renderStage(prevTags);
                this.updateSearchCount(document.getElementById('tag-search-input')?.value || '');
            }
            RenderEngine.vitrinCiz(kartVerisi);
            EditManager.Vitrin.init();
            EditManager.Global.degisiklikYapildi();
        });
    }
};

export const TopsModal = {
    seciliTur: 'film',
    targetListId: null,

    init() {
        const modal = document.getElementById('tops-setup-modal');
        const closeBtn = document.getElementById('tops-setup-close');
        const backdrop = document.getElementById('tops-setup-backdrop');
        const cancelBtn = document.getElementById('tops-setup-cancel');
        const saveBtn = document.getElementById('tops-setup-save');
        const deleteBtn = document.getElementById('tops-delete-btn');
        const typeGrid = document.getElementById('tops-type-grid');

        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();
        if (cancelBtn) cancelBtn.onclick = () => this.kapat();

        if (typeGrid) {
            typeGrid.querySelectorAll('.tops-type-btn').forEach(btn => {
                btn.onclick = () => {
                    typeGrid.querySelectorAll('.tops-type-btn').forEach(b => b.classList.remove('is-active'));
                    btn.classList.add('is-active');
                    this.seciliTur = btn.dataset.type;

                    // Eğer başlık boşsa veya varsayılansa, türe uygun dinamik isim öner
                    const nameInput = document.getElementById('tops-name-input');
                    const defaultNames = [
                        'Favori Filmlerim', 'Favori Dizilerim', 'Favori Oyunlarım', 'Favori Animelerim',
                        'Favori Karakterlerim', 'Favori Kitaplarım', 'Favori Şarkılarım', 'Favorilerim',
                        'Favorite Movies', 'Favorite Shows', 'Favorite Games', 'Favorite Anime',
                        'Favorite Characters', 'Favorite Books', 'Favorite Songs', 'Favorites'
                    ];
                    if (nameInput && (!nameInput.value.trim() || defaultNames.includes(nameInput.value.trim()))) {
                        nameInput.value = ownerT(`owner.tops.default.${this.seciliTur}`, ownerT('owner.tops.default.fallback', 'Favorilerim'));
                    }
                };
            });
        }

        if (deleteBtn) {
            deleteBtn.onclick = () => {
                const targetId = this.targetListId;
                if (!targetId || !kartVerisi.tops?.listeler) return;
                const targetList = kartVerisi.tops.listeler.find(l => l.id === targetId);
                const listName = targetList?.kategori || ownerT('owner.companion.listFallback', 'Liste');

                this.kapat();

                const prevTops = JSON.parse(JSON.stringify(kartVerisi.tops));
                const idx = kartVerisi.tops.listeler.findIndex(l => l.id === targetId);
                if (idx > -1) {
                    kartVerisi.tops.listeler.splice(idx, 1);
                    kartVerisi.tops.aktifListeId = null;
                    RenderEngine.companionCiz(kartVerisi.tops);
                    EditManager.CompanionViews?.init();
                    EditManager.Global.degisiklikYapildi();
                    EditManager.Global.showUndoToast(ownerT('owner.companion.listDeleted', { name: listName }, `"${listName}" listesi silindi`), () => {
                        kartVerisi.tops = prevTops;
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.CompanionViews?.init();
                        EditManager.Global.degisiklikYapildi();
                    });
                }
            };
        }

        if (saveBtn) {
            saveBtn.onclick = () => this.kaydet();
        }
    },

    ac(targetListId = null) {
        const modal = document.getElementById('tops-setup-modal');
        const titleEl = document.getElementById('tops-setup-title');
        const typeGroup = document.getElementById('tops-type-group');
        const nameInput = document.getElementById('tops-name-input');
        const linkUrlInput = document.getElementById('tops-link-url-input');
        const deleteBtn = document.getElementById('tops-delete-btn');
        const typeGrid = document.getElementById('tops-type-grid');
        if (!modal) return;

        if (!kartVerisi.tops || !Array.isArray(kartVerisi.tops.listeler)) {
            kartVerisi.tops = { aktifListeId: null, listeler: [] };
        }

        this.targetListId = targetListId;

        if (targetListId) {
            // DÜZENLEME MODU: Liste İsmi Değiştirme, Link Ekleme/Düzenleme ve Liste Silme (Kategori türü gizli)
            const targetList = kartVerisi.tops.listeler.find(l => l.id === targetListId);
            if (!targetList) return;

            if (titleEl) titleEl.textContent = ownerT('owner.tops.titleEdit', 'Listeyi Düzenle');
            if (typeGroup) typeGroup.style.display = 'none';
            if (deleteBtn) deleteBtn.style.display = 'inline-flex';

            this.seciliTur = targetList.tur || 'film';

            if (nameInput) {
                nameInput.value = targetList.kategori || ownerT('owner.tops.default.fallback', 'Favorilerim');
            }
            if (linkUrlInput) {
                linkUrlInput.value = targetList.harici_link?.url || '';
            }
        } else {
            // YENİ LİSTE OLUŞTURMA MODU: Kategori türü seçilebilir
            if (kartVerisi.tops.listeler.length >= 7) {
                EditManager.Global.toastGoster(ownerT('owner.tops.maxLists', 'En fazla 7 adet kürasyon listesi oluşturabilirsiniz!'), 'warning');
                return;
            }

            if (titleEl) titleEl.textContent = ownerT('owner.tops.titleNew', 'Yeni Liste Oluştur');
            if (typeGroup) typeGroup.style.display = '';
            if (deleteBtn) deleteBtn.style.display = 'none';

            this.seciliTur = 'film';

            if (nameInput) {
                nameInput.value = ownerT('owner.tops.default.film', 'Favori Filmlerim');
            }
            if (linkUrlInput) {
                linkUrlInput.value = '';
            }

            if (typeGrid) {
                typeGrid.querySelectorAll('.tops-type-btn').forEach(btn => {
                    btn.classList.toggle('is-active', btn.dataset.type === this.seciliTur);
                });
            }
        }

        modal.classList.add('is-open');
        if (nameInput) setTimeout(() => nameInput.focus(), 60);
    },

    kapat() {
        const modal = document.getElementById('tops-setup-modal');
        if (modal) modal.classList.remove('is-open');
        this.targetListId = null;
    },

    kaydet() {
        const nameInput = document.getElementById('tops-name-input');
        const linkUrlInput = document.getElementById('tops-link-url-input');

        const yeniBaslik = nameInput ? nameInput.value.trim() : '';
        if (!yeniBaslik) {
            EditManager.Global.toastGoster(ownerT('owner.tops.nameRequired', 'Lütfen bir liste ismi girin!'), 'warning');
            return;
        }

        const linkUrl = linkUrlInput ? linkUrlInput.value.trim() : '';
        let harici_link = null;
        if (linkUrl) {
            const validated = EditManager.validateExternalUrl(linkUrl);
            if (!validated) {
                EditManager.Global.toastGoster(ownerT('owner.companion.invalidHttps', 'Lütfen geçerli bir https:// bağlantısı girin.'), 'warning');
                return;
            }
            harici_link = {
                baslik: (validated.domain || ownerT('owner.common.externalProfile', 'Harici Profil')).slice(0, 50),
                url: validated.url
            };
        }

        if (!kartVerisi.tops || !Array.isArray(kartVerisi.tops.listeler)) {
            kartVerisi.tops = { aktifListeId: null, listeler: [] };
        }

        if (this.targetListId) {
            const targetList = kartVerisi.tops.listeler.find(l => l.id === this.targetListId);
            if (targetList) {
                targetList.kategori = yeniBaslik;
                targetList.harici_link = harici_link;
            }
        } else {
            if (kartVerisi.tops.listeler.length >= 7) {
                EditManager.Global.toastGoster(ownerT('owner.tops.maxLists', 'En fazla 7 adet kürasyon listesi oluşturabilirsiniz!'), 'warning');
                return;
            }
            const yeniId = 'list_' + Date.now();
            kartVerisi.tops.listeler.push({
                id: yeniId,
                kategori: yeniBaslik,
                tur: this.seciliTur || 'film',
                harici_link: harici_link,
                ogeler: []
            });
            kartVerisi.tops.aktifListeId = yeniId;
        }

        this.kapat();

        RenderEngine.companionCiz(kartVerisi.tops);
        EditManager.CompanionViews?.init();
        EditManager.Global.degisiklikYapildi();
    }
};
// #endregion


export const MediaSearchModal = {
    aramaTuru: 'film',
    debounceTimer: null,
    aktifIstekId: 0,

    init() {
        const modal = document.getElementById('tops-search-modal');
        const closeBtn = document.getElementById('tops-search-close');
        const backdrop = document.getElementById('tops-search-backdrop');
        const searchInput = document.getElementById('tops-search-input');

        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();

        if (searchInput) {
            searchInput.oninput = (e) => {
                clearTimeout(this.debounceTimer);
                const query = e.target.value.trim();
                if (!query) {
                    this.aktifIstekId++;
                    this.sonuclariCiz([], ownerT('owner.search.emptyPrompt', 'Aramak için bir isim yazın...'));
                    return;
                }
                if (query.length < 2) {
                    this.aktifIstekId++;
                    this.sonuclariCiz([], ownerT('owner.search.minChars', 'Aramak için en az 2 karakter yazın...'));
                    return;
                }
                this.debounceTimer = setTimeout(() => {
                    this.ara(query);
                }, 350);
            };
        }
    },

    ac(tur = 'film') {
        const modal = document.getElementById('tops-search-modal');
        const titleEl = document.getElementById('tops-search-title');
        const descEl = document.getElementById('tops-search-desc');
        const searchInput = document.getElementById('tops-search-input');
        if (!modal) return;

        this.aramaTuru = tur || 'film';
        this.aktifIstekId++;

        const turKey = ['film', 'dizi', 'oyun', 'anime', 'karakter', 'kitap', 'muzik'].includes(this.aramaTuru)
            ? this.aramaTuru
            : 'film';
        const config = {
            baslik: ownerT(`owner.search.${turKey}.title`, 'İçerik Ara'),
            placeholder: ownerT(`owner.search.${turKey}.placeholder`, 'Ara...'),
            etiket: ownerT(`owner.search.${turKey}.label`, turKey.toUpperCase())
        };
        const noun = this.aramaTuru === 'muzik'
            ? ownerT('owner.search.nounTrack', 'parçalardan')
            : ownerT('owner.search.nounWork', 'yapımlardan');

        if (titleEl) titleEl.textContent = config.baslik;
        if (descEl) descEl.textContent = ownerT('owner.search.descTemplate', { label: config.etiket, noun }, `Seçili kategori türü: ${config.etiket} — Listedeki ${noun} birini seçin.`);
        if (searchInput) {
            searchInput.value = '';
            searchInput.placeholder = config.placeholder;
        }

        this.sonuclariCiz([], ownerT('owner.search.emptyPrompt', 'Aramak için bir isim yazın...'));
        modal.classList.add('is-open');
        if (searchInput) setTimeout(() => searchInput.focus(), 60);
    },

    kapat() {
        this.aktifIstekId++;
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
            AudioEngine.stopPreview();
        }
        const modal = document.getElementById('tops-search-modal');
        if (modal) modal.classList.remove('is-open');
    },

    async ara(query) {
        if (!query || query.length < 2) {
            this.sonuclariCiz([], ownerT('owner.search.minChars', 'Aramak için en az 2 karakter yazın...'));
            return;
        }

        const buIstekId = ++this.aktifIstekId;
        const resultsWrap = document.getElementById('tops-search-results');
        if (resultsWrap) {
            resultsWrap.innerHTML = `
                <div class="tops-search-loading">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="spin">
                        <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
                        <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"></path>
                    </svg>
                    <span>${EditManager.escapeHtml(ownerT('owner.search.searching', 'Aranıyor...'))}</span>
                </div>
            `;
        }

        try {
            const sonuclar = await icerikAra(query, this.aramaTuru);
            if (buIstekId !== this.aktifIstekId) return; // Eski isteğin cevabını yoksay

            if (!sonuclar || sonuclar.length === 0) {
                this.sonuclariCiz([], ownerT('owner.search.noResults', { query }, `"${query}" ile ilgili sonuç bulunamadı.`));
            } else {
                this.sonuclariCiz(sonuclar);
            }
        } catch (err) {
            if (buIstekId !== this.aktifIstekId) return;
            console.error("Arama hatası:", err);
            const mesaj = (err && err.code === 'RATE_LIMIT')
                ? ownerT('owner.search.rateLimit', 'Çok hızlı arama yapıyorsunuz. Lütfen birkaç saniye bekleyin.')
                : ownerT('owner.search.error', 'Arama sırasında bir sorun oluştu.');
            this.sonuclariCiz([], mesaj);
        }
    },

    sonuclariCiz(sonuclar, mesaj = '') {
        const resultsWrap = document.getElementById('tops-search-results');
        if (!resultsWrap) return;

        const isMusic = this.aramaTuru === 'muzik';
        resultsWrap.classList.toggle('is-music-results', isMusic);

        if (!sonuclar || sonuclar.length === 0) {
            resultsWrap.innerHTML = `<div class="tops-search-empty">${EditManager.escapeHtml(mesaj)}</div>`;
            return;
        }

        const turEtiketi = ['film', 'dizi', 'oyun', 'anime', 'karakter', 'kitap', 'muzik'].includes(this.aramaTuru)
            ? ownerT(`owner.search.${this.aramaTuru}.label`, String(this.aramaTuru).toUpperCase())
            : String(this.aramaTuru || '').toUpperCase();

        resultsWrap.innerHTML = sonuclar.map((item, idx) => {
            const rawAfis = item.afis_url || item.gorsel_url;
            const safeAfis = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.getGorselUrl === 'function')
                ? RenderEngine.getGorselUrl(rawAfis)
                : null;
            const posterClass = isMusic ? 'tops-search-poster is-square' : 'tops-search-poster';
            const posterHtml = (safeAfis && safeAfis !== '#')
                ? `<img class="${posterClass}" src="${EditManager.escapeHtml(safeAfis)}" alt="${EditManager.escapeHtml(item.baslik)}" referrerpolicy="no-referrer" data-img-fallback="hide">`
                : `<div class="${posterClass}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="20" height="20" rx="2"></rect></svg></div>`;

            const skorHtml = item.skor ? `<span class="tops-search-score">★ ${EditManager.escapeHtml(item.skor)}</span>` : '';
            const sureHtml = item.sure ? `<span class="tops-search-duration">${EditManager.escapeHtml(item.sure)}</span>` : '';
            const yilHtml = item.yil ? `<span class="tops-search-year">(${EditManager.escapeHtml(item.yil)})</span>` : '';
            const altBilgi = isMusic
                ? [item.sanatci, item.album].filter(Boolean).join(' — ')
                : (item.seri || item.yazar || item.yonetmen || item.yayinci || item.studyo || (item.aciklama ? item.aciklama.slice(0, 60) : ''));
            const altBilgiHtml = altBilgi ? `<span class="tops-search-sub">${EditManager.escapeHtml(altBilgi)}</span>` : '';

            const isPlayingThis = !!(isMusic && item.onizleme_url && typeof AudioEngine !== 'undefined' && typeof AudioEngine.isPreviewPlaying === 'function' && AudioEngine.isPreviewPlaying(item.onizleme_url));
            const isLoadingThis = !!(isPlayingThis && typeof AudioEngine !== 'undefined' && AudioEngine._previewLoading);
            const previewLabel = isLoadingThis
                ? ownerT('owner.search.previewLoading', 'Yükleniyor...')
                : (isPlayingThis ? ownerT('owner.search.previewStop', 'Önizlemeyi Durdur') : ownerT('owner.search.previewPlay', '30 sn Önizle'));
            const previewBtnHtml = (isMusic && item.onizleme_url)
                ? `<button type="button" class="tops-search-preview-btn${isLoadingThis ? ' is-loading' : (isPlayingThis ? ' is-playing' : '')}" data-preview-url="${EditManager.escapeHtml(item.onizleme_url)}" title="${EditManager.escapeHtml(previewLabel)}" aria-label="${EditManager.escapeHtml(previewLabel)}">
                        <svg class="icon-play" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
                        <svg class="icon-pause" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>
                        <svg class="icon-spinner" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"></circle><path d="M12 3a9 9 0 0 1 9 9" stroke-linecap="round"></path></svg>
                   </button>`
                : '';

            return `
                <div class="tops-search-item" data-index="${idx}">
                    ${posterHtml}
                    <div class="tops-search-info">
                        <div class="tops-search-title">${EditManager.escapeHtml(item.baslik)} ${yilHtml}</div>
                        ${altBilgiHtml}
                        <div class="tops-search-meta">
                            ${skorHtml}
                            ${sureHtml}
                            <span class="tops-search-type">${EditManager.escapeHtml(turEtiketi)}</span>
                        </div>
                    </div>
                    ${previewBtnHtml}
                </div>
            `;
        }).join('');

        resultsWrap.querySelectorAll('.tops-search-preview-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const url = btn.dataset.previewUrl;
                if (!url || typeof AudioEngine === 'undefined' || typeof AudioEngine.togglePreview !== 'function') return;
                AudioEngine.togglePreview(url);
            };
        });

        resultsWrap.querySelectorAll('.tops-search-item').forEach(el => {
            el.onclick = (e) => {
                if (e.target.closest('.tops-search-preview-btn')) return;
                const idx = parseInt(el.dataset.index, 10);
                const secilen = sonuclar[idx];
                if (secilen) {
                    this.icerikEkle(secilen);
                }
            };
        });
    },

    icerikEkle(secilen) {
        if (!kartVerisi.tops || !Array.isArray(kartVerisi.tops.listeler)) {
            kartVerisi.tops = { aktifListeId: null, listeler: [] };
        }

        let aktifListe = kartVerisi.tops.listeler.find(l => l.id === kartVerisi.tops.aktifListeId);
        if (!aktifListe) {
            if (kartVerisi.tops.listeler.length > 0) {
                aktifListe = kartVerisi.tops.listeler[0];
                kartVerisi.tops.aktifListeId = aktifListe.id;
            } else {
                const yeniId = 'list_' + Date.now();
                aktifListe = {
                    id: yeniId,
                    kategori: 'Favorilerim',
                    tur: this.aramaTuru,
                    harici_link: null,
                    ogeler: []
                };
                kartVerisi.tops.listeler.push(aktifListe);
                kartVerisi.tops.aktifListeId = yeniId;
            }
        }

        if (!Array.isArray(aktifListe.ogeler)) {
            aktifListe.ogeler = [];
        }

        if (aktifListe.ogeler.length >= 3) {
            EditManager.Global.toastGoster(ownerT('owner.search.maxItems', 'Bu listeye en fazla 3 adet vitrin afişi ekleyebilirsiniz!'), 'warning');
            this.kapat();
            return;
        }

        const oge = {
            id: secilen.id || secilen.kimlik || ('top_' + Date.now()),
            baslik: secilen.baslik || ownerT('owner.search.unknownTitle', 'Bilinmeyen Yapım'),
            aciklama: secilen.aciklama || '',
            afis_url: secilen.afis_url || secilen.gorsel_url || null,
            yil: secilen.yil || null,
            skor: secilen.skor || null
        };
        if (secilen.yonetmen) oge.yonetmen = secilen.yonetmen;
        if (secilen.yayinci) oge.yayinci = secilen.yayinci;
        if (secilen.studyo) oge.studyo = secilen.studyo;
        if (secilen.seri) oge.seri = secilen.seri;
        if (secilen.yazar) oge.yazar = secilen.yazar;
        if (secilen.sanatci) oge.sanatci = secilen.sanatci;
        if (secilen.album) oge.album = secilen.album;
        if (secilen.sure) oge.sure = secilen.sure;
        if (secilen.onizleme_url) oge.onizleme_url = secilen.onizleme_url;
        if (secilen.parca_linki) oge.parca_linki = secilen.parca_linki;

        aktifListe.ogeler.push(oge);

        this.kapat();

        RenderEngine.companionCiz(kartVerisi.tops);
        EditManager.CompanionViews?.init();
        EditManager.Global.degisiklikYapildi();

        if (typeof tumGorselleriPreloadEt === 'function') {
            tumGorselleriPreloadEt(kartVerisi);
        }
    }
};
// #endregion


export const Sections = {
    _inited: false,
    _kaydediliyor: false,

    META: {
        gaming: {
            baslik: 'Oyunlar',
            alt: 'Rekabetçi oyun derecelerini ve elolarını sergile.',
            icerik: 'eklediğin tüm oyunlar',
            renk: '#ff3b56',
            ikon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line><rect x="2" y="6" width="20" height="12" rx="4"></rect></svg>'
        },
        widgets: {
            baslik: 'Widgetlar',
            alt: 'Monkeytype, Chess.com, Lichess ve Duolingo istatistikleri.',
            icerik: 'eklediğin tüm widgetlar',
            renk: '#20c997',
            ikon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>'
        },
        achievements: {
            baslik: 'Trophies',
            alt: 'Ödüller, sertifikalar ve kişisel dönüm noktaları.',
            icerik: 'eklediğin tüm başarılar',
            renk: '#fcc419',
            beta: true,
            ikon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.45 1-1 1H7v4h10v-4h-2c-.55 0-1-.45-1-1v-2.34"></path><path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-12 0V6a2 2 0 0 1 2-2z"></path></svg>'
        },
        showcase: {
            baslik: 'Vitrin',
            alt: 'Favori film, dizi, oyun, anime ve kitap listelerin.',
            icerik: 'oluşturduğun tüm listeler ve afişler',
            renk: '#228be6',
            ikon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>'
        }
    },

    init() {
        if (typeof isOwner === 'undefined' || !isOwner || typeof SectionManager === 'undefined') return;

        const closeBtn = document.getElementById('section-manager-close');
        const backdrop = document.getElementById('section-manager-backdrop');
        if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); this.kapat(); };
        if (backdrop) backdrop.onclick = (e) => { e.stopPropagation(); this.kapat(); };

        // Kullanıcı menüsündeki "Alanları Yönet" öğesi (mobil + masaüstü)
        const navItem = document.getElementById('nav-item-sections');
        if (navItem) {
            navItem.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const userDropdown = document.getElementById('profile-user-dropdown');
                if (userDropdown) {
                    userDropdown.classList.remove('is-open');
                    userDropdown.style.display = '';
                }
                this.ac();
            };
        }

        const trophiesDelBtn = document.getElementById('trophiesSectionDeleteBtn');
        if (trophiesDelBtn) {
            trophiesDelBtn.onclick = (e) => {
                e.stopPropagation();
                const mod = (AppState.activeLeftWingMode === 'widgets') ? 'widgets' : 'gaming';
                this.kaldir(mod);
            };
        }

        const showcaseDelBtn = document.getElementById('showcaseSectionDeleteBtn');
        if (showcaseDelBtn) {
            showcaseDelBtn.onclick = (e) => {
                e.stopPropagation();
                this.kaldir('showcase');
            };
        }

        SectionManager.flaglariGuncelle(kartVerisi);

        // Tek seferlik göç: aktif_alanlar hiç kaydedilmemişse içerikten çıkarılan listeyi sessizce kaydet
        if (!this._inited && !SectionManager.kayitliMi(kartVerisi)) {
            this.alanlariKaydet(SectionManager.icerikten(kartVerisi), null, true);
        }
        this._inited = true;
    },

    ac() {
        if (typeof isOwner === 'undefined' || !isOwner) return;
        const modal = document.getElementById('section-manager-modal');
        if (!modal) return;
        if (typeof Onboarding !== 'undefined' && typeof Onboarding.onAddSectionTriggered === 'function') {
            Onboarding.onAddSectionTriggered();
        }
        this.renderListe();
        modal.classList.add('is-open');
    },

    kapat() {
        const modal = document.getElementById('section-manager-modal');
        if (modal) modal.classList.remove('is-open');
    },

    acikMi() {
        return !!document.getElementById('section-manager-modal')?.classList.contains('is-open');
    },

    renderListe() {
        const list = document.getElementById('sectionManagerList');
        if (!list || typeof SectionManager === 'undefined') return;
        const aktifler = SectionManager.aktifAlanlariAl(kartVerisi);
        const esc = (v) => (typeof RenderEngine !== 'undefined' ? RenderEngine.escapeHtml(v) : String(v));

        const tr = (k, fb) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(k, fb) : fb;
        list.innerHTML = SectionManager.TUM_ALANLAR.map(id => {
            const meta = this.META[id];
            const titleText = tr(`wing.${id}`, meta.baslik);
            const descText = tr(`wing.${id}.desc`, meta.alt);
            const ekli = aktifler.includes(id);
            const rozetler = [
                meta.beta ? '<span class="picker-soon-badge">Beta</span>' : '',
                ekli ? `<span class="picker-added-badge">${esc(tr('wing.inProfile', 'Profilde'))}</span>` : ''
            ].join('');
            const aksiyon = ekli
                ? `<button type="button" class="section-manager-btn is-remove" data-section-remove="${id}" title="${esc(titleText)}">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        <span>${esc(tr('common.remove', 'Kaldır'))}</span>
                   </button>`
                : `<button type="button" class="section-manager-btn is-add" data-section-add="${id}" title="${esc(titleText)}">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        <span>${esc(tr('common.add', 'Ekle'))}</span>
                   </button>`;

            return `
                <div class="section-picker-item section-manager-item ${ekli ? 'is-already-added' : ''}" data-section-id="${id}" style="--section-color: ${meta.renk};">
                    <div class="picker-item-icon">${meta.ikon}</div>
                    <div class="picker-item-info">
                        <div class="picker-item-title-row">
                            <span class="picker-item-title">${esc(titleText)}</span>
                            ${rozetler}
                        </div>
                        <span class="picker-item-desc">${esc(descText)}</span>
                    </div>
                    ${aksiyon}
                </div>
            `;
        }).join('');

        list.querySelectorAll('[data-section-add]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this.ekle(btn.dataset.sectionAdd);
            };
        });
        list.querySelectorAll('[data-section-remove]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this.kaldir(btn.dataset.sectionRemove);
            };
        });
    },

    _butonlariKilitle(kilitli) {
        document.querySelectorAll('#sectionManagerList .section-manager-btn, .section-delete-btn').forEach(b => {
            b.disabled = kilitli;
        });
    },

    async ekle(id) {
        if (!this.META[id] || typeof SectionManager === 'undefined') return;
        const aktifler = SectionManager.aktifAlanlariAl(kartVerisi);
        if (aktifler.includes(id)) return;

        const basarili = await this.alanlariKaydet([...aktifler, id]);
        if (!basarili) return;

        if (typeof Onboarding !== 'undefined' && typeof Onboarding.refreshChecklist === 'function') {
            Onboarding.refreshChecklist();
        }

        this.kapat();
        const sectionName = ownerT(`wing.${id}`, this.META[id].baslik);
        const mesaj = aktifler.length === 0
            ? ownerT('owner.sections.addedFirst', { name: sectionName }, `${sectionName} eklendi! Daha sonra Hesabım > Alanları Yönet'ten yeni kartlar ekleyebilirsin.`)
            : ownerT('owner.sections.added', { name: sectionName }, `${sectionName} alanı profiline eklendi.`);
        EditManager.Global.toastGoster(mesaj, 'success');

        // Yeni eklenen alanı hemen aç
        if (typeof Router !== 'undefined') {
            Router.toggleCompanion(true, id);
        }
    },

    async kaldir(id) {
        if (!this.META[id] || typeof SectionManager === 'undefined') return;
        const meta = this.META[id];
        const aktifler = SectionManager.aktifAlanlariAl(kartVerisi);
        if (!aktifler.includes(id)) return;

        const sectionName = ownerT(`wing.${id}`, meta.baslik);
        const contentDesc = ownerT(`owner.sections.content.${id}`, meta.icerik);
        const icerikVar = SectionManager._icerikVarMi(kartVerisi, id);
        const onay = await EditManager.Global.confirmGoster({
            baslik: ownerT('owner.sections.removeTitle', { name: sectionName }, `"${sectionName}" Alanını Kaldır`),
            aciklama: icerikVar
                ? ownerT('owner.sections.removeDescWithData', { content: contentDesc }, `Bu alan profilinden kaldırılacak ve ${contentDesc} kalıcı olarak silinecek. Emin misiniz?`)
                : ownerT('owner.sections.removeDescEmpty', 'Bu alan profilinden kaldırılacak. Daha sonra istediğin zaman tekrar ekleyebilirsin.'),
            onayMetni: ownerT('owner.sections.removeConfirm', 'Alanı Kaldır'),
            tehlikeliMi: true
        });
        if (!onay) return;

        const dataKeyMap = {
            gaming: 'gaming',
            widgets: 'widgets',
            achievements: 'trophies',
            showcase: 'tops'
        };
        const dataKey = dataKeyMap[id] || null;
        const prevAlanlar = [...aktifler];
        const prevData = (dataKey && kartVerisi[dataKey] !== undefined)
            ? JSON.parse(JSON.stringify(kartVerisi[dataKey]))
            : undefined;
        const prevLive = ((id === 'gaming' || id === 'widgets') && kartVerisi._canli_trophies)
            ? JSON.parse(JSON.stringify(kartVerisi._canli_trophies))
            : undefined;

        const basarili = await this.alanlariKaydet(aktifler.filter(x => x !== id), id);
        if (!basarili) return;

        if (typeof Onboarding !== 'undefined' && typeof Onboarding.refreshChecklist === 'function') {
            Onboarding.refreshChecklist();
        }

        EditManager.Global.showUndoToast(ownerT('owner.sections.removedUndo', { name: sectionName }, `${sectionName} alanı kaldırıldı`), async () => {
            const restoreFields = (dataKey && prevData !== undefined) ? { [dataKey]: prevData } : null;
            const restored = await this.alanlariKaydet(prevAlanlar, null, false, restoreFields);
            if (!restored) return;

            if (prevLive !== undefined) {
                kartVerisi._canli_trophies = prevLive;
            }
            if (typeof RenderEngine !== 'undefined') {
                if (id === 'showcase') {
                    RenderEngine.companionCiz(kartVerisi.tops);
                    EditManager.CompanionViews?.init();
                } else if (typeof RenderEngine.trophiesCiz === 'function') {
                    RenderEngine.trophiesCiz(kartVerisi);
                    EditManager.TrophiesView?.init();
                }
            }
            if (typeof Router !== 'undefined' && typeof Router.toggleCompanion === 'function') {
                Router.toggleCompanion(true, id);
            }
        });
    },

    /**
     * Aktif alan listesini anında Supabase'e kaydeder.
     * Kaydedilmemiş başka düzenlemeler (bio vb.) gönderilmesin diye front_data, orijinalVeri tabanı üzerine birleştirilir.
     * @param {string[]} yeniAlanlar Aktif olacak alan ID'leri
     * @param {string|null} temizlenecekAlan İçeriği kalıcı olarak silinecek alan
     * @param {boolean} sessiz Hata durumunda kullanıcıya toast gösterme (göç için)
     * @param {Object|null} restoreFields Geri alma sırasında alan verilerini geri yüklemek için sütunlar
     */
    async alanlariKaydet(yeniAlanlar, temizlenecekAlan = null, sessiz = false, restoreFields = null) {
        if (this._kaydediliyor) return false;
        if (typeof supabaseClient === 'undefined' || !supabaseClient || !kartVerisi?.auth_id) return false;
        this._kaydediliyor = true;
        this._butonlariKilitle(true);

        const sirali = SectionManager.TUM_ALANLAR.filter(id => yeniAlanlar.includes(id));
        const orij = EditManager.state.orijinalVeri;
        const kopya = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
        const ALANLAR = ['front_data', 'gaming', 'widgets', 'trophies', 'tops'];

        // Geri alma için yedekler
        const yedekKart = {};
        ALANLAR.forEach(k => { yedekKart[k] = kopya(kartVerisi[k]); });
        const yedekOrij = {};
        if (orij) ALANLAR.forEach(k => { yedekOrij[k] = kopya(orij[k]); });

        const temizDegerler = {};
        if (temizlenecekAlan === 'gaming') temizDegerler.gaming = [];
        if (temizlenecekAlan === 'widgets') temizDegerler.widgets = [];
        if (temizlenecekAlan === 'achievements') temizDegerler.trophies = [];
        if (temizlenecekAlan === 'showcase') temizDegerler.tops = { aktifListeId: null, listeler: [] };
        if (restoreFields && typeof restoreFields === 'object') {
            Object.keys(restoreFields).forEach(k => {
                if (restoreFields[k] !== undefined) {
                    temizDegerler[k] = kopya(restoreFields[k]);
                }
            });
        }

        const tabanFront = (orij?.front_data && typeof orij.front_data === 'object')
            ? orij.front_data
            : (kartVerisi.front_data || {});
        const payload = {
            front_data: { ...tabanFront, aktif_alanlar: sirali },
            ...kopya(temizDegerler)
        };

        // Yerel state'i hem kartVerisi hem orijinalVeri üzerinde güncelle (kaydet barının diff'i bozulmasın)
        const uygula = (hedef) => {
            hedef.front_data = { ...(hedef.front_data || {}), aktif_alanlar: [...sirali] };
            Object.keys(temizDegerler).forEach(k => { hedef[k] = kopya(temizDegerler[k]); });
        };
        uygula(kartVerisi);
        if (orij) uygula(orij);

        const geriAl = () => {
            ALANLAR.forEach(k => {
                if (yedekKart[k] === undefined) delete kartVerisi[k];
                else kartVerisi[k] = yedekKart[k];
            });
            if (orij) {
                ALANLAR.forEach(k => {
                    if (yedekOrij[k] === undefined) delete orij[k];
                    else orij[k] = yedekOrij[k];
                });
            }
        };

        let basarili = false;
        try {
            if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                await ProfileStore.save(payload, { syncCache: false, silent: sessiz });
            } else {
                const { data, error } = await supabaseClient
                    .from('profiles')
                    .update(payload)
                    .eq('auth_id', kartVerisi.auth_id)
                    .select('id');
                if (error) throw error;
                if (!data || data.length === 0) throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');
            }

            if (temizlenecekAlan === 'gaming' || temizlenecekAlan === 'widgets') {
                AppState.activeTrophyDetail = null;
            }
            if (typeof yerelOnbellekKaydet === 'function') yerelOnbellekKaydet(kartVerisi);
            basarili = true;
        } catch (err) {
            console.error('[Sections] Alanlar kaydedilemedi:', err);
            geriAl();
            if (!sessiz) EditManager.Global.toastGoster(ownerT('owner.sections.saveError', 'Alanlar kaydedilemedi. Lütfen tekrar deneyin.'), 'error');
        } finally {
            this._kaydediliyor = false;
            this._butonlariKilitle(false);
        }

        // Arayüzü güncel duruma getir
        SectionManager.flaglariGuncelle(kartVerisi);
        if (basarili && temizlenecekAlan && typeof RenderEngine !== 'undefined') {
            if (temizlenecekAlan === 'showcase') RenderEngine.companionCiz(kartVerisi.tops);
            else if (typeof RenderEngine.trophiesCiz === 'function') RenderEngine.trophiesCiz(kartVerisi);
        }
        if (this.acikMi()) this.renderListe();

        return basarili;
    }
};
// #endregion
