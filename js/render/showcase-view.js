import { AppState } from '../state.js';

const _scT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

export const renderShowcaseViewPart = {
    companionCiz(topsData) {
        this.closeMusicPlatformPopover();
        const masterView = document.getElementById('showcaseMasterView');
        const detailView = document.getElementById('showcaseDetailView');
        const masterList = document.getElementById('showcaseMasterList');
        const detailTitle = document.getElementById('companionMetaTitle');
        const companionBody = document.getElementById('companionBody');
        const footerEl = document.getElementById('companionFooter');
        const editToggleBtn = document.getElementById('showcaseEditToggleBtn');
        const deleteListBtn = document.getElementById('showcaseDeleteListBtn');
        const backBtn = document.getElementById('showcaseBackBtn');

        if (!masterView || !masterList || !companionBody) return;

        const tops = topsData || kartVerisi.tops || { listeler: [] };
        const listeler = Array.isArray(tops.listeler) ? tops.listeler : [];
        const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);

        // Eğer sadece tek bir kürasyon listesi varsa ve manuel olarak ana listeye çıkılmadıysa doğrudan o listeyi aç
        if (listeler.length === 1 && !tops._manualMaster) {
            tops.aktifListeId = listeler[0].id;
        }

        const aktifListeId = tops.aktifListeId;
        const aktifListe = listeler.find(l => l.id === aktifListeId);

        // Kategori türü için ikon belirle
        const getTurIcon = (tur) => {
            switch(tur) {
                case 'dizi': return '📺';
                case 'oyun': return '🎮';
                case 'anime': return '⛩️';
                case 'karakter': return '🎭';
                case 'kitap': return '📚';
                case 'muzik': return '🎵';
                default: return '🎬';
            }
        };

        if (!aktifListeId || !aktifListe) {
            // ==========================================
            // MASTER GÖRÜNÜMÜ: Kürasyon Listeleri
            // ==========================================
            if (this._lastActiveShowcaseListId && typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
                AudioEngine.stopPreview({ resumeBgm: true });
            }
            this._lastActiveShowcaseListId = null;
            masterView.style.display = 'flex';
            detailView.style.display = 'none';

            // Kartın detay düzenleme durumunu temizle
            const topsCompanion = document.getElementById('topsCompanionCard');
            if (topsCompanion) topsCompanion.classList.remove('is-detail-editing');

            let masterHtml = '';
            if (listeler.length === 0) {
                if (isUserOwner) {
                    masterHtml = `
                        <div class="companion-empty-state">
                            <div class="companion-empty-title">${this.escapeHtml(_scT('showcase.emptyOwnerTitle', 'Henüz kürasyon listesi oluşturulmamış'))}</div>
                            <div class="companion-empty-desc">${this.escapeHtml(_scT('showcase.emptyOwnerDesc', 'Favori film, dizi, oyun, anime, karakter, kitap veya müziklerinizi sergilemek için hemen ilk listenizi oluşturun.'))}</div>
                            <button type="button" class="companion-add-row-btn" id="showcaseMasterAddFirstBtn">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                <span>${this.escapeHtml(_scT('showcase.createFirstList', 'İlk Listeyi Oluştur'))}</span>
                            </button>
                        </div>
                    `;
                } else {
                    masterHtml = `
                        <div class="companion-empty-state">
                            <div class="companion-empty-title">${this.escapeHtml(_scT('showcase.emptyVisitorTitle', 'Burası Şimdilik Sessiz'))}</div>
                            <div class="companion-empty-desc">${this.escapeHtml(_scT('showcase.emptyVisitorDesc', 'Kullanıcı bu vitrinde henüz bir kürasyon listesi paylaşmamış.'))}</div>
                        </div>
                    `;
                }
            } else {
                const listFallback = _scT('showcase.listFallback', 'Liste');
                const delListTitle = _scT('showcase.deleteListTitle', 'Listeyi Sil');
                masterHtml += listeler.map(l => {
                    const count = Array.isArray(l.ogeler) ? l.ogeler.length : 0;
                    const icon = getTurIcon(l.tur);
                    const countText = _scT('showcase.itemsCount', '{count}/3 içerik ekli').replace('{count}', String(count));
                    return `
                        <div class="companion-row-item" data-list-id="${this.escapeHtml(l.id)}" role="button" tabindex="0">
                            <div class="companion-row-icon-wrap">
                                <span style="font-size: 1.15rem;">${icon}</span>
                            </div>
                            <div class="companion-row-info">
                                <span class="companion-row-title">${this.escapeHtml(l.kategori || listFallback)}</span>
                                <span class="companion-row-meta">${this.escapeHtml(countText)}</span>
                            </div>
                            ${isUserOwner ? `
                                <button type="button" class="companion-row-del-btn" data-del-list="${this.escapeHtml(l.id)}" data-list-title="${this.escapeHtml(l.kategori || listFallback)}" title="${this.escapeHtml(delListTitle)}">
                                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                </button>
                            ` : ''}
                        </div>
                    `;
                }).join('');

                if (isUserOwner && listeler.length < 7) {
                    const addNewText = _scT('showcase.addNewList', 'Yeni Liste Ekle ({count}/7)').replace('{count}', String(listeler.length));
                    masterHtml += `
                        <button type="button" class="companion-add-row-btn" id="showcaseMasterAddBtn" style="margin-top: 4px;">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            <span>${this.escapeHtml(addNewText)}</span>
                        </button>
                    `;
                }
            }

            masterList.innerHTML = masterHtml;

            // Master satır tıklamaları (Detaya git)
            masterList.querySelectorAll('.companion-row-item').forEach(item => {
                item.onclick = (e) => {
                    if (e.target.closest('.companion-row-del-btn')) return;
                    const listId = item.dataset.listId;
                    if (listId) {
                        tops.aktifListeId = listId;
                        if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') {
                            Router.pushNavState('showcase-detail');
                        }
                        this.companionCiz(tops);
                    }
                };
                item.onkeydown = (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        if (e.target.closest('.companion-row-del-btn, button, a')) return;
                        e.preventDefault();
                        item.click();
                    }
                };
            });

            // Master satır silme tıklamaları
            masterList.querySelectorAll('.companion-row-del-btn').forEach(delBtn => {
                delBtn.onclick = (e) => {
                    e.stopPropagation();
                    const listId = delBtn.dataset.delList;
                    const listTitle = delBtn.dataset.listTitle || _scT('showcase.listFallback', 'Liste');

                    const prevTops = JSON.parse(JSON.stringify(kartVerisi.tops));
                    const idx = tops.listeler.findIndex(l => l.id === listId);
                    if (idx > -1) {
                        tops.listeler.splice(idx, 1);
                        if (tops.aktifListeId === listId) tops.aktifListeId = null;
                        this.companionCiz(tops);
                        if (typeof EditManager !== 'undefined') {
                            EditManager.Global.degisiklikYapildi();
                            const deletedMsg = _scT('showcase.listDeletedToast', '"{title}" listesi silindi').replace('{title}', listTitle);
                            EditManager.Global.showUndoToast(deletedMsg, () => {
                                kartVerisi.tops = prevTops;
                                this.companionCiz(kartVerisi.tops);
                                EditManager.CompanionViews?.init();
                                EditManager.Global.degisiklikYapildi();
                            });
                        }
                    }
                };
            });

            // Master Add Butonları
            const addFirstBtn = masterList.querySelector('#showcaseMasterAddFirstBtn');
            const addBtn = masterList.querySelector('#showcaseMasterAddBtn');
            const triggerAdd = () => {
                if (typeof EditManager !== 'undefined' && EditManager.TopsModal) {
                    EditManager.TopsModal.ac(null);
                }
            };
            if (addFirstBtn) addFirstBtn.onclick = triggerAdd;
            if (addBtn) addBtn.onclick = triggerAdd;

        } else {
            // ==========================================
            // DETAY GÖRÜNÜMÜ: Seçili Liste Vitrini
            // ==========================================
            if (this._lastActiveShowcaseListId && this._lastActiveShowcaseListId !== aktifListe.id && typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
                AudioEngine.stopPreview({ resumeBgm: true });
            }
            this._lastActiveShowcaseListId = aktifListe.id;
            masterView.style.display = 'none';
            detailView.style.display = 'flex';

            if (detailTitle) {
                detailTitle.textContent = aktifListe.kategori || _scT('showcase.listFallback', 'Liste');
                detailTitle.title = isUserOwner ? _scT('showcase.clickToRename', 'İsmi değiştirmek için tıklayın') : '';
            }

            if (editToggleBtn) {
                editToggleBtn.style.display = isUserOwner ? 'inline-flex' : 'none';
            }

            if (backBtn) {
                backBtn.title = _scT('wing.backToLists', 'Listelere Geri Dön');
                backBtn.onclick = () => {
                    const topsContainer = document.getElementById('tops-container-wrap');
                    if (topsContainer && topsContainer.classList.contains('has-expanded-item')) {
                        topsContainer.classList.remove('has-expanded-item');
                        topsContainer.querySelectorAll('.top-item-card.is-expanded, .top-item-unit.is-expanded').forEach(c => c.classList.remove('is-expanded'));
                        if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
                            Router.popNavState('showcase-item');
                        }
                        return;
                    }
                    if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
                        AudioEngine.stopPreview({ resumeBgm: true });
                    }
                    tops.aktifListeId = null;
                    tops._manualMaster = true;
                    const compCard = document.getElementById('topsCompanionCard');
                    if (compCard) compCard.classList.remove('is-detail-editing');
                    if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
                        Router.popNavState('showcase-detail');
                    }
                    this.companionCiz(tops);
                };
            }

            const ogeler = Array.isArray(aktifListe.ogeler) ? aktifListe.ogeler : [];
            const isMusicList = (aktifListe.tur || '').toLowerCase() === 'muzik';

            // Afiş Kartları (Maksimum 3 adet — Madde 2 ve Madde 6)
            const kartlarHtml = ogeler.slice(0, 3).map((item, idx) => {
                const rawAfis = item.afis_url || item.gorsel_url;
                const safeAfis = this.getGorselUrl(rawAfis);
                const itemId = item.id || item.kimlik || ('top_' + (idx + 1));
                const tierName = idx === 0 ? 'gold' : (idx === 1 ? 'silver' : 'bronze');
                const isHero = idx === 0;

                const crownHtml = isHero ? `
                    <span class="top-hero-crown" title="${this.escapeHtml(_scT('showcase.crownTitle', '1. Sıra - Vitrin Tacı'))}">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                            <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/>
                        </svg>
                    </span>
                ` : '';

                const fallbackThumbIcon = isMusicList
                    ? `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>`
                    : `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect><line x1="7" y1="2" x2="7" y2="22"></line><line x1="17" y1="2" x2="17" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="2" y1="7" x2="7" y2="7"></line><line x1="2" y1="17" x2="7" y2="17"></line><line x1="17" y1="17" x2="22" y2="17"></line><line x1="17" y1="7" x2="22" y2="7"></line></svg>`;

                const thumbHtml = (safeAfis && safeAfis !== '#')
                    ? `<div class="top-item-thumb skeleton-shimmer"><img class="lazy-img" src="${this.escapeHtml(safeAfis)}" alt="${this.escapeHtml(item.baslik || '')}" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer" data-img-load="self-loaded-unshimmer" data-img-fallback="hide-unshimmer"></div>`
                    : `<div class="top-item-thumb">${fallbackThumbIcon}</div>`;

                const scoreBadge = item.skor
                    ? `<span class="top-meta-badge is-score">★ ${this.escapeHtml(item.skor)}</span>`
                    : '';

                const isPreviewActive = !!(item.onizleme_url && typeof AudioEngine !== 'undefined' && typeof AudioEngine.isPreviewPlaying === 'function' && AudioEngine.isPreviewPlaying(item.onizleme_url));
                const isPreviewLoadingNow = !!(isPreviewActive && typeof AudioEngine !== 'undefined' && AudioEngine._previewLoading);
                const previewBtnLabel = isPreviewLoadingNow
                    ? _scT('showcase.previewLoading', 'Yükleniyor...')
                    : (isPreviewActive ? _scT('showcase.previewStop', 'Önizlemeyi Durdur') : _scT('showcase.previewStart', '30 sn Önizle'));
                const previewBtnHtml = item.onizleme_url
                    ? `<button type="button" class="top-music-preview-btn${isPreviewLoadingNow ? ' is-loading' : (isPreviewActive ? ' is-playing' : '')}" data-preview-url="${this.escapeHtml(item.onizleme_url)}" aria-pressed="${isPreviewActive ? 'true' : 'false'}" title="${this.escapeHtml(previewBtnLabel)}" aria-label="${this.escapeHtml(previewBtnLabel)}">
                            <svg class="icon-play" viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
                            <svg class="icon-pause" viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>
                            <svg class="icon-spinner" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"></circle><path d="M12 3a9 9 0 0 1 9 9" stroke-linecap="round"></path></svg>
                       </button>`
                    : '';

                const bottomMetaBadges = [];
                if (item.yil) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-year">${this.escapeHtml(item.yil)}</span>`);
                }
                if (item.sure) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-duration" title="${this.escapeHtml(_scT('showcase.meta.duration', 'Süre'))}">${this.escapeHtml(item.sure)}</span>`);
                }
                if (item.yonetmen) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-extra" title="${this.escapeHtml(_scT('showcase.meta.director', 'Yönetmen'))}">${this.escapeHtml(_scT('showcase.meta.directorPrefix', 'Yön:'))} ${this.escapeHtml(item.yonetmen)}</span>`);
                }
                if (item.yayinci) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-extra" title="${this.escapeHtml(_scT('showcase.meta.publisher', 'Yayıncı Firma'))}">${this.escapeHtml(item.yayinci)}</span>`);
                }
                if (item.studyo) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-extra" title="${this.escapeHtml(_scT('showcase.meta.studio', 'Stüdyo'))}">${this.escapeHtml(item.studyo)}</span>`);
                }
                if (item.yazar) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-extra" title="${this.escapeHtml(_scT('showcase.meta.author', 'Yazar'))}">${this.escapeHtml(item.yazar)}</span>`);
                }
                if (item.seri) {
                    bottomMetaBadges.push(`<span class="top-meta-badge is-series" title="${this.escapeHtml(_scT('showcase.meta.series', 'Seri / Evren'))}">${this.escapeHtml(item.seri)}</span>`);
                }
                if (isMusicList || item.parca_linki) {
                    const safeTrackUrl = item.parca_linki ? this.safeUrl(item.parca_linki) : '#';
                    bottomMetaBadges.push(`
                        <button type="button" class="top-meta-badge top-item-ext-link" data-track-title="${this.escapeHtml(item.baslik || '')}" data-track-artist="${this.escapeHtml(item.sanatci || '')}" data-track-desc="${this.escapeHtml(item.aciklama || '')}" data-apple-url="${safeTrackUrl !== '#' ? this.escapeHtml(safeTrackUrl) : ''}" aria-haspopup="menu" aria-expanded="false" title="${this.escapeHtml(_scT('showcase.listenChooseTitle', 'Platform seçerek dinle'))}">
                            <span>${this.escapeHtml(_scT('showcase.listen', 'Dinle'))}</span>
                            <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                    `);
                }

                const savedNote = (kartVerisi?.kullanici_notlari && kartVerisi.kullanici_notlari[itemId]) || item.yorum || item.kullanici_notu || item.not || '';
                const hasNote = Boolean(savedNote.trim());
                const commentBadgeHtml = hasNote
                    ? `<span class="has-comment-badge" title="${this.escapeHtml(_scT('showcase.commentBadgeTitle', 'Kullanıcı yorumunu görmek için tıkla'))}" aria-label="${this.escapeHtml(_scT('showcase.commentBadgeAria', 'Kullanıcı yorumu mevcut'))}">
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                        <svg class="comment-chevron" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                       </span>`
                    : '';

                const headerMetaHtml = (scoreBadge || previewBtnHtml) ? `<div class="top-item-meta-header">${previewBtnHtml}${scoreBadge}</div>` : '';
                const footerMetaHtml = (bottomMetaBadges.length > 0 || hasNote)
                    ? `<div class="top-item-meta-footer">${bottomMetaBadges.join('')}${commentBadgeHtml}</div>`
                    : '';

                const reviewPlaceholder = isMusicList
                    ? _scT('showcase.reviewPlaceholderMusic', 'Bu parça için kısa bir kullanıcı yorumu ekle (maks. 150 karakter)...')
                    : _scT('showcase.reviewPlaceholderDefault', 'Bu yapım için kısa bir kullanıcı yorumu ekle (maks. 150 karakter)...');
                const userReviewHtml = `
                    <div class="top-item-user-review">
                        <div class="user-review-header">
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                            <span>${this.escapeHtml(_scT('showcase.userReviewTitle', 'Kullanıcı Yorumu'))}</span>
                        </div>
                        <p class="user-review-text" id="user-review-text-${this.escapeHtml(itemId)}">${this.escapeHtml(savedNote || _scT('showcase.noReviewYet', 'Bu içerik için henüz bir kullanıcı yorumu girilmedi.'))}</p>
                        ${isUserOwner ? `
                            <div class="user-review-edit-wrap">
                                <textarea class="user-review-textarea" data-item-id="${this.escapeHtml(itemId)}" maxlength="150" placeholder="${this.escapeHtml(reviewPlaceholder)}">${this.escapeHtml(savedNote)}</textarea>
                                <div class="user-review-char-count">${savedNote.length} / 150</div>
                            </div>
                        ` : ''}
                    </div>
                `;

                const reviewDrawerHtml = (isUserOwner || hasNote)
                    ? `<div class="top-item-review-drawer" data-for-id="${this.escapeHtml(itemId)}">${userReviewHtml}</div>`
                    : '';

                return `
                    <div class="top-item-unit tier-${tierName} ${isHero ? 'is-hero' : ''}" data-index="${idx}" data-original-index="${idx}" data-id="${this.escapeHtml(itemId)}">
                        <div class="top-item-card tier-${tierName} ${isHero ? 'is-hero' : ''}" role="button" tabindex="0">
                            ${thumbHtml}
                            <div class="top-item-content">
                                <div class="top-item-header-row">
                                    ${crownHtml}
                                    <span class="top-item-rank tier-${tierName}">#${idx + 1}</span>
                                    <h4 class="top-item-title">${this.escapeHtml(item.baslik)}</h4>
                                    ${headerMetaHtml}
                                </div>
                                <p class="top-item-desc">${this.escapeHtml(item.aciklama || '')}</p>
                                ${footerMetaHtml}
                            </div>
                        </div>
                        ${reviewDrawerHtml}
                    </div>
                `;
            }).join('');

            // Kart Sahibi İçin Afiş Buton Slotu (Slot < 3 ise)
            let addPosterSlotHtml = '';
            if (isUserOwner && ogeler.length < 3) {
                const kalan = 3 - ogeler.length;
                const slotBadgeText = isMusicList ? _scT('showcase.slotBadgeMusic', '1:1 Kapak') : _scT('showcase.slotBadgeDefault', '2:3 Afiş');
                const slotSubText = isMusicList ? _scT('showcase.slotSubMusic', 'Şarkı aramak için tıkla') : _scT('showcase.slotSubDefault', 'Afiş aramak için tıkla');
                const addItemHeading = _scT('showcase.addItemHeading', 'İçerik Ekle ({count}/3)').replace('{count}', String(ogeler.length));
                const slotsLeftText = _scT('showcase.slotsLeft', '{left} slot kaldı').replace('{left}', String(kalan));
                addPosterSlotHtml = `
                    <div class="top-poster-add-card" id="top-add-poster-btn" role="button" tabindex="0" title="${this.escapeHtml(_scT('showcase.addItemTitle', 'İçerik Ara ve Ekle'))}">
                        <div class="top-poster-add-thumb">
                            <div class="top-poster-add-icon-wrap">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                                    <line x1="12" y1="5" x2="12" y2="19"></line>
                                    <line x1="5" y1="12" x2="19" y2="12"></line>
                                </svg>
                            </div>
                            <span class="top-poster-badge">${this.escapeHtml(slotBadgeText)}</span>
                        </div>
                        <div class="top-poster-add-info">
                            <div class="top-poster-add-title">${this.escapeHtml(addItemHeading)}</div>
                            <div class="top-poster-add-sub">${this.escapeHtml(slotSubText)} &bull; ${this.escapeHtml(slotsLeftText)}</div>
                        </div>
                    </div>
                `;
            }

            companionBody.innerHTML = `
                <div class="tops-container-wrap${isMusicList ? ' is-music-list' : ''}" id="tops-container-wrap">
                    ${kartlarHtml}
                    ${addPosterSlotHtml}
                </div>
            `;

            // Afiş Genişleme (Expand & Focus) — Sadece düzenleme modu KAPALIYKEN çalışır!
            const topsContainer = companionBody.querySelector('#tops-container-wrap');
            if (topsContainer) {
                topsContainer.querySelectorAll('.top-music-preview-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const url = btn.dataset.previewUrl;
                        if (!url || typeof AudioEngine === 'undefined' || typeof AudioEngine.togglePreview !== 'function') return;
                        AudioEngine.togglePreview(url);
                    });
                });

                topsContainer.querySelectorAll('.top-item-ext-link').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.toggleMusicPlatformPopover(btn);
                    });
                });

                if (typeof AudioEngine !== 'undefined' && typeof AudioEngine._syncPreviewButtons === 'function') {
                    AudioEngine._syncPreviewButtons();
                }

                topsContainer.querySelectorAll('.top-item-unit').forEach(unit => {
                    const card = unit.querySelector('.top-item-card');
                    if (!card) return;

                    card.addEventListener('click', (e) => {
                        const compCard = document.getElementById('topsCompanionCard');
                        if (compCard && compCard.classList.contains('is-detail-editing')) {
                            return; // Düzenleme modu açıkken afiş genişlemesi devre dışı
                        }
                        if (AppState.suruklemeBitti && Date.now() - AppState.suruklemeBitti < 250) {
                            return;
                        }
                        if (e.target.closest('.item-delete-btn, .top-music-preview-btn, .top-item-ext-link')) {
                            return;
                        }

                        const isAlreadyExpanded = unit.classList.contains('is-expanded');
                        topsContainer.querySelectorAll('.top-item-unit').forEach(u => {
                            u.classList.remove('is-expanded');
                            const c = u.querySelector('.top-item-card');
                            if (c) c.classList.remove('is-expanded');
                        });

                        if (isAlreadyExpanded) {
                            topsContainer.classList.remove('has-expanded-item');
                            if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
                                Router.popNavState('showcase-item');
                            }
                        } else {
                            topsContainer.classList.add('has-expanded-item');
                            unit.classList.add('is-expanded');
                            card.classList.add('is-expanded');
                            if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') {
                                Router.pushNavState('showcase-item');
                            }
                        }
                    });
                    card.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            if (e.target.closest('button, a, input, textarea')) return;
                            e.preventDefault();
                            card.click();
                        }
                    });
                });

                const addPosterBtn = companionBody.querySelector('#top-add-poster-btn');
                if (addPosterBtn) {
                    addPosterBtn.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            addPosterBtn.click();
                        }
                    });
                }

            }

            // Harici Link Çizimi
            if (footerEl) {
                const compCard = document.getElementById('topsCompanionCard');
                const isEditing = compCard && compCard.classList.contains('is-detail-editing');

                if (isEditing) {
                    // Düzenleme modunda şık inline link input alanı
                    const currentUrl = aktifListe.harici_link?.url || '';
                    footerEl.innerHTML = `
                        <div class="companion-footer-edit-wrap">
                            <input type="url" class="companion-footer-link-input" id="companionFooterLinkInput" placeholder="${this.escapeHtml(_scT('showcase.externalLinkPlaceholder', 'Harici profil / liste bağlantısı ekle (https://...)'))}" value="${this.escapeHtml(currentUrl)}">
                        </div>
                    `;
                    footerEl.style.display = 'flex';
                } else if (aktifListe.harici_link && aktifListe.harici_link.url) {
                    const linkUrl = aktifListe.harici_link.url;
                    const linkDomain = this.getCleanDomain(linkUrl);
                    const faviconHtml = this.getLinkIcon(linkUrl);
                    footerEl.innerHTML = `
                        <a href="${this.escapeHtml(this.safeUrl(linkUrl))}" target="_blank" rel="noopener noreferrer" class="companion-footer-link" title="${this.escapeHtml(linkDomain)}">
                            <span class="companion-link-favicon-wrap">${faviconHtml}</span>
                            <span class="companion-link-domain">${this.escapeHtml(linkDomain)}</span>
                        </a>
                    `;
                    footerEl.style.display = 'flex';
                } else {
                    footerEl.innerHTML = '';
                    footerEl.style.display = 'none';
                }
            }
        }

        if (isUserOwner && typeof EditManager !== 'undefined' && EditManager.CompanionViews) {
            EditManager.CompanionViews.init();
        }
    },

_musicPlatformTrigger: null,
    _musicPlatformGlobalBound: false,

    closeMusicPlatformPopover() {
        const popover = document.getElementById('music-platform-popover');
        if (popover) {
            popover.classList.remove('is-open');
        }
        if (this._musicPlatformTrigger) {
            this._musicPlatformTrigger.setAttribute('aria-expanded', 'false');
            this._musicPlatformTrigger.classList.remove('is-open');
            this._musicPlatformTrigger = null;
        }
    },

    toggleMusicPlatformPopover(triggerBtn) {
        if (!triggerBtn) return;
        if (this._musicPlatformTrigger === triggerBtn) {
            this.closeMusicPlatformPopover();
            return;
        }

        this.closeMusicPlatformPopover();

        let popover = document.getElementById('music-platform-popover');
        if (!popover) {
            popover = document.createElement('div');
            popover.id = 'music-platform-popover';
            popover.className = 'music-platform-popover';
            popover.setAttribute('role', 'menu');
            document.body.appendChild(popover);
        }

        if (!this._musicPlatformGlobalBound) {
            this._musicPlatformGlobalBound = true;
            document.addEventListener('pointerdown', (e) => {
                const pop = document.getElementById('music-platform-popover');
                if (!pop || !pop.classList.contains('is-open')) return;
                if (pop.contains(e.target) || (this._musicPlatformTrigger && this._musicPlatformTrigger.contains(e.target))) {
                    return;
                }
                this.closeMusicPlatformPopover();
            }, true);
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this._musicPlatformTrigger) {
                    this.closeMusicPlatformPopover();
                }
            });
            window.addEventListener('resize', () => {
                if (this._musicPlatformTrigger) this.closeMusicPlatformPopover();
            });
            document.addEventListener('scroll', (e) => {
                const pop = document.getElementById('music-platform-popover');
                if (!pop || !pop.classList.contains('is-open')) return;
                if (pop.contains(e.target)) return;
                this.closeMusicPlatformPopover();
            }, true);
        }

        const title = (triggerBtn.dataset.trackTitle || '').trim();
        let artist = (triggerBtn.dataset.trackArtist || '').trim();
        const desc = (triggerBtn.dataset.trackDesc || '').trim();
        if (!artist && desc) {
            artist = desc.split('—')[0].trim();
        }
        const searchQuery = [artist, title].filter(Boolean).join(' ').trim();
        const encodedQuery = encodeURIComponent(searchQuery);

        const spotifyUrl = searchQuery
            ? `https://open.spotify.com/search/${encodedQuery}`
            : 'https://open.spotify.com/';
        const youtubeUrl = searchQuery
            ? `https://www.youtube.com/results?search_query=${encodedQuery}`
            : 'https://www.youtube.com/';
        const rawApple = (triggerBtn.dataset.appleUrl || '').trim();
        const safeRawApple = rawApple ? this.safeUrl(rawApple) : '#';
        const appleUrl = safeRawApple !== '#'
            ? safeRawApple
            : `https://music.apple.com/tr/search?term=${encodedQuery}`;

        popover.innerHTML = `
            <div class="music-platform-header">${this.escapeHtml(_scT('showcase.choosePlatform', 'Platform Seç'))}</div>
            <a href="${spotifyUrl}" target="_blank" rel="noopener noreferrer" class="music-platform-option is-spotify" role="menuitem">
                <span class="music-platform-icon">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
                </span>
                <span class="music-platform-name">Spotify</span>
                <svg class="music-platform-arrow" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            </a>
            <a href="${youtubeUrl}" target="_blank" rel="noopener noreferrer" class="music-platform-option is-youtube" role="menuitem">
                <span class="music-platform-icon">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                </span>
                <span class="music-platform-name">YouTube</span>
                <svg class="music-platform-arrow" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            </a>
            <a href="${this.escapeHtml(appleUrl)}" target="_blank" rel="noopener noreferrer" class="music-platform-option is-apple" role="menuitem">
                <span class="music-platform-icon">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                </span>
                <span class="music-platform-name">Apple Music</span>
                <svg class="music-platform-arrow" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            </a>
        `;

        popover.querySelectorAll('.music-platform-option').forEach(opt => {
            opt.addEventListener('click', () => {
                setTimeout(() => this.closeMusicPlatformPopover(), 60);
            });
        });

        popover.classList.add('is-open');
        const rect = triggerBtn.getBoundingClientRect();
        const popWidth = popover.offsetWidth || 168;
        const popHeight = popover.offsetHeight || 136;

        let left = rect.right - popWidth;
        if (left < 8) left = 8;
        if (left + popWidth > window.innerWidth - 8) {
            left = window.innerWidth - popWidth - 8;
        }

        const spaceBelow = window.innerHeight - rect.bottom;
        let top = (spaceBelow >= popHeight + 10)
            ? rect.bottom + 6
            : rect.top - popHeight - 6;
        if (top < 8) top = 8;

        popover.style.left = `${Math.round(left)}px`;
        popover.style.top = `${Math.round(top)}px`;

        this._musicPlatformTrigger = triggerBtn;
        triggerBtn.setAttribute('aria-expanded', 'true');
        triggerBtn.classList.add('is-open');
    }
};
