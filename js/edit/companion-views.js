import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

export const CompanionViews = {
    init() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        const topsCompanion = document.getElementById('topsCompanionCard');
        const companionBody = document.getElementById('companionBody');
        const editToggleBtn = document.getElementById('showcaseEditToggleBtn');
        const deleteListBtn = document.getElementById('showcaseDeleteListBtn');
        const detailTitle = document.getElementById('companionMetaTitle');
        const footerEl = document.getElementById('companionFooter');
        if (!topsCompanion || !companionBody) return;

        const tops = kartVerisi.tops || { listeler: [] };
        const listeler = Array.isArray(tops.listeler) ? tops.listeler : [];
        const aktifListe = listeler.find(l => l.id === tops.aktifListeId);

        // 1. DÜZENLEME MODU TOGGLE BUTONU (PLAN.md Madde 3)
        if (editToggleBtn) {
            editToggleBtn.onclick = (e) => {
                e.stopPropagation();

                // Eğer açık/genişletilmiş bir kart varsa flicker olmadan yumuşakça (ease-out) orijinal boyuta daralsın
                const topsContainer = document.getElementById('tops-container-wrap');
                const expandedCard = topsContainer ? topsContainer.querySelector('.top-item-card.is-expanded') : null;
                if (expandedCard) {
                    expandedCard.classList.remove('is-expanded');
                    topsContainer.classList.remove('has-expanded-item');
                }

                const isNowEditing = topsCompanion.classList.toggle('is-detail-editing');
                editToggleBtn.classList.toggle('is-active', isNowEditing);
                editToggleBtn.title = isNowEditing
                    ? ownerT('owner.companion.finishEdit', 'Düzenlemeyi Bitir')
                    : ownerT('owner.companion.editList', 'Listeyi Düzenle');

                // Footer link / input'u güncelle
                RenderEngine.companionCiz(kartVerisi.tops);
                this.init();
            };
        }

        // Master Liste ve Trophies Sıralama Motorunu Başlat (Madde 5)
        this.initMasterListReorder();

        if (!aktifListe) return;

        // 2. TÜM LİSTEYİ SİL BUTONU (Yalnızca düzenleme modu açıkken görünür)
        if (deleteListBtn) {
            deleteListBtn.onclick = (e) => {
                e.stopPropagation();
                const listName = aktifListe.kategori || ownerT('owner.companion.listFallback', 'Liste');
                const prevTops = JSON.parse(JSON.stringify(kartVerisi.tops));
                const idx = tops.listeler.findIndex(l => l.id === aktifListe.id);
                if (idx > -1) {
                    tops.listeler.splice(idx, 1);
                    tops.aktifListeId = null;
                    topsCompanion.classList.remove('is-detail-editing');
                    RenderEngine.companionCiz(kartVerisi.tops);
                    EditManager.CompanionViews.init();
                    EditManager.Global.degisiklikYapildi();
                    EditManager.Global.showUndoToast(ownerT('owner.companion.listDeleted', { name: listName }, `"${listName}" listesi silindi`), () => {
                        kartVerisi.tops = prevTops;
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.CompanionViews.init();
                        EditManager.Global.degisiklikYapildi();
                    });
                }
            };
        }

        // 3. İNLİNE LİSTE BAŞLIĞI DÜZENLEME (Düzenleme modu açıkken başlığa tıklayınca)
        if (detailTitle) {
            detailTitle.onclick = (e) => {
                if (!topsCompanion.classList.contains('is-detail-editing')) return;
                e.stopPropagation();

                // Zaten input varsa tekrar açma
                if (detailTitle.querySelector('input')) return;

                const currentTitle = aktifListe.kategori || '';
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'companion-title-inline-input';
                input.value = currentTitle;
                input.maxLength = 35;
                input.style.cssText = `
                    background: rgba(0,0,0,0.5);
                    border: 1px solid var(--accent-color);
                    color: var(--text-primary);
                    font-size: var(--cq-fs-item-title, 1.1rem);
                    font-weight: 700;
                    border-radius: 6px;
                    padding: 2px 8px;
                    width: 100%;
                    max-width: 180px;
                    outline: none;
                `;

                detailTitle.innerHTML = '';
                detailTitle.appendChild(input);
                input.focus();
                input.select();

                const kaydetBaslik = () => {
                    const val = input.value.trim();
                    if (val && val !== aktifListe.kategori) {
                        aktifListe.kategori = val;
                        EditManager.Global.degisiklikYapildi();
                    }
                    detailTitle.textContent = aktifListe.kategori || ownerT('owner.companion.listFallback', 'Liste');
                };

                input.onblur = kaydetBaslik;
                input.onkeydown = (ke) => {
                    if (ke.key === 'Enter') {
                        ke.preventDefault();
                        input.blur();
                    } else if (ke.key === 'Escape') {
                        detailTitle.textContent = aktifListe.kategori || ownerT('owner.companion.listFallback', 'Liste');
                    }
                };
            };
        }

        // 4. İNLİNE HARİCİ LİNK INPUT'U
        const linkInput = document.getElementById('companionFooterLinkInput');
        if (linkInput) {
            const kaydetLink = () => {
                const linkVal = linkInput.value.trim();
                let harici_link = null;
                if (linkVal) {
                    const validated = EditManager.validateExternalUrl(linkVal);
                    if (!validated) {
                        EditManager.Global.toastGoster(ownerT('owner.companion.invalidHttps', 'Lütfen geçerli bir https:// bağlantısı girin.'), 'warning');
                        linkInput.value = aktifListe.harici_link?.url || '';
                        return;
                    }
                    linkInput.value = validated.url;
                    harici_link = {
                        baslik: (validated.domain || ownerT('owner.common.externalProfile', 'Harici Profil')).slice(0, 50),
                        url: validated.url
                    };
                }

                if (JSON.stringify(aktifListe.harici_link) !== JSON.stringify(harici_link)) {
                    aktifListe.harici_link = harici_link;
                    EditManager.Global.degisiklikYapildi();
                }
            };

            linkInput.onblur = kaydetLink;
            linkInput.onkeydown = (ke) => {
                if (ke.key === 'Enter') {
                    ke.preventDefault();
                    linkInput.blur();
                }
            };
        }

        // 5. AFİŞ EKLE BUTONU
        const addPosterCard = companionBody.querySelector('#top-add-poster-btn');
        if (addPosterCard) {
            addPosterCard.onclick = () => {
                const tur = aktifListe.tur || 'film';
                EditManager.MediaSearchModal.ac(tur);
            };
        }

        // 6. AFİŞ KARTLARINA SİLME BUTONLARININ YERLEŞTİRİLMESİ
        const container = companionBody.querySelector('#tops-container-wrap');
        if (!container) return;

        container.querySelectorAll('.top-item-card').forEach((card, idx) => {
            const cardId = card.dataset.id;
            card.dataset.index = idx;

            if (!card.querySelector('.item-delete-btn')) {
                const delBtn = document.createElement('button');
                delBtn.className = 'item-delete-btn';
                delBtn.type = 'button';
                delBtn.title = ownerT('owner.companion.removePoster', 'Afişi Kaldır');
                delBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                `;
                delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
                delBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (aktifListe && Array.isArray(aktifListe.ogeler)) {
                        const prevTops = JSON.parse(JSON.stringify(kartVerisi.tops));
                        const targetItem = cardId
                            ? aktifListe.ogeler.find(x => (x.id || x.kimlik) === cardId)
                            : aktifListe.ogeler[idx];
                        const removedTitle = targetItem?.baslik || ownerT('owner.companion.posterFallback', 'Afiş');
                        if (cardId) {
                            aktifListe.ogeler = aktifListe.ogeler.filter(x => (x.id || x.kimlik) !== cardId);
                        } else {
                            aktifListe.ogeler.splice(idx, 1);
                        }
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.CompanionViews.init();
                        EditManager.Global.degisiklikYapildi();
                        EditManager.Global.showUndoToast(ownerT('owner.companion.itemRemoved', { title: removedTitle }, `"${removedTitle}" kaldırıldı`), () => {
                            kartVerisi.tops = prevTops;
                            RenderEngine.companionCiz(kartVerisi.tops);
                            EditManager.CompanionViews.init();
                            EditManager.Global.degisiklikYapildi();
                        });
                    }
                });
                card.appendChild(delBtn);
            }
        });

        // 7. AFİŞ KARTLARI SÜRÜKLE-BIRAK (Pointer Sortable)
        // Sıralama her zaman aktif (düzenleme modunda da afiş genişlemeden serbestçe sıralanabilir)
        EditManager.initPointerSortable(container, {
            itemSelector: '.top-item-unit',
            axis: 'y',
            canDrag: (unit) => {
                const isEditing = topsCompanion.classList.contains('is-detail-editing');
                if (isEditing) return true; // Düzenleme modunda sıralama her zaman serbest
                return !unit.classList.contains('is-expanded') && !container.classList.contains('has-expanded-item');
            },
            excludedDragSelectors: '.item-delete-btn, .top-poster-add-card, .top-item-review-drawer, textarea, input, button, a',
            onMove: () => {
                const currentAddCard = container.querySelector('#top-add-poster-btn');
                if (currentAddCard) container.appendChild(currentAddCard);
            },
            onDrop: () => {
                const currentAddCard = container.querySelector('#top-add-poster-btn');
                if (currentAddCard) container.appendChild(currentAddCard);

                if (aktifListe && Array.isArray(aktifListe.ogeler)) {
                    const units = [...container.querySelectorAll('.top-item-unit')];
                    const yeniOgeler = units.map(u => {
                        const origIdx = parseInt(u.dataset.originalIndex, 10);
                        if (!isNaN(origIdx) && aktifListe.ogeler[origIdx]) {
                            return aktifListe.ogeler[origIdx];
                        }
                        const cid = u.dataset.id;
                        if (cid) {
                            return aktifListe.ogeler.find(x => (x.id || x.kimlik) === cid);
                        }
                        return null;
                    }).filter(Boolean);

                    if (yeniOgeler.length === aktifListe.ogeler.length && JSON.stringify(yeniOgeler) !== JSON.stringify(aktifListe.ogeler)) {
                        aktifListe.ogeler = yeniOgeler;
                        EditManager.Global.scheduleReorderSave(800);

                        const wasEditing = topsCompanion.classList.contains('is-detail-editing');
                        topsCompanion.classList.add('is-reordered');

                        RenderEngine.companionCiz(kartVerisi.tops);
                        if (wasEditing) topsCompanion.classList.add('is-detail-editing');
                        EditManager.CompanionViews.init();

                        topsCompanion.classList.add('is-reordered');
                    }
                }
            }
        });

        // 8. Sola Kaydırarak Silme Jestini Başlat (PLAN.md Madde 4)
        if (topsCompanion.classList.contains('is-detail-editing')) {
            this.initSwipeToDelete(container, aktifListe);
        }

        // 9. Kullanıcı Yorumu (Textarea) Dinleyicilerini Bağla (Revizyon Madde 1)
        container.querySelectorAll('.user-review-textarea').forEach(textarea => {
            if (textarea._reviewBound) return;
            textarea._reviewBound = true;

            const itemId = textarea.dataset.itemId;
            const unitEl = textarea.closest('.top-item-unit');
            const cardEl = unitEl ? unitEl.querySelector('.top-item-card') : null;
            const countEl = unitEl ? unitEl.querySelector('.user-review-char-count') : null;
            const textDisplay = unitEl ? unitEl.querySelector('.user-review-text') : null;

            textarea.addEventListener('input', () => {
                const val = textarea.value.slice(0, 150);
                if (textarea.value.length > 150) textarea.value = val;
                if (countEl) countEl.textContent = `${val.length} / 150`;

                if (!kartVerisi.kullanici_notlari) kartVerisi.kullanici_notlari = {};
                if (val.trim()) {
                    kartVerisi.kullanici_notlari[itemId] = val.trim();
                } else {
                    delete kartVerisi.kullanici_notlari[itemId];
                }

                if (textDisplay) {
                    textDisplay.textContent = val.trim() || ownerT('owner.companion.noReview', 'Bu içerik için henüz bir kullanıcı yorumu girilmedi.');
                }

                // Sağ alt satırdaki yorum rozetini anlık senkronize et
                const contentEl = cardEl ? cardEl.querySelector('.top-item-content') : null;
                let footerEl = contentEl ? contentEl.querySelector('.top-item-meta-footer') : null;
                let badge = cardEl ? cardEl.querySelector('.has-comment-badge') : null;
                if (val.trim()) {
                    if (!badge && contentEl) {
                        if (!footerEl) {
                            footerEl = document.createElement('div');
                            footerEl.className = 'top-item-meta-footer';
                            contentEl.appendChild(footerEl);
                        }
                        badge = document.createElement('span');
                        badge.className = 'has-comment-badge';
                        badge.title = ownerT('owner.companion.commentBadgeTitle', 'Kullanıcı yorumunu görmek için tıkla');
                        badge.setAttribute('aria-label', ownerT('owner.companion.commentBadgeAria', 'Kullanıcı yorumu mevcut'));
                        badge.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg><svg class="comment-chevron" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
                        footerEl.appendChild(badge);
                    }
                } else if (badge) {
                    badge.remove();
                    if (footerEl && footerEl.children.length === 0) {
                        footerEl.remove();
                    }
                }
            });

            textarea.addEventListener('blur', () => {
                EditManager.Global.degisiklikYapildi();
            });

            textarea.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    textarea.blur();
                }
            });

            textarea.addEventListener('pointerdown', (e) => e.stopPropagation());
            textarea.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
            textarea.addEventListener('click', (e) => e.stopPropagation());
        });
    },

    /**
     * Sola Kaydırarak Silme (Swipe to Delete - PLAN.md Madde 4)
     * Mobilde düzenleme modundayken kartı sola çekerek silme aksiyonunu tetikler.
     */
    initSwipeToDelete(container, aktifListe) {
        if (!container) return;
        const topsCompanion = document.getElementById('topsCompanionCard');

        container.querySelectorAll('.top-item-card').forEach(card => {
            if (card._swipeInit) return;
            card._swipeInit = true;

            let startX = 0;
            let startY = 0;
            let isSwiping = false;

            card.addEventListener('touchstart', (e) => {
                if (e.touches.length !== 1) return;
                if (!topsCompanion || !topsCompanion.classList.contains('is-detail-editing')) return;

                startX = e.touches[0].clientX;
                startY = e.touches[0].clientY;
                isSwiping = false;
                card.classList.remove('is-swipe-pending');
            }, { passive: true });

            card.addEventListener('touchmove', (e) => {
                if (!topsCompanion || !topsCompanion.classList.contains('is-detail-editing')) return;

                const currentX = e.touches[0].clientX;
                const currentY = e.touches[0].clientY;
                const diffX = currentX - startX;
                const diffY = currentY - startY;

                // Sola doğru yatay çekiş baskın olduğunda tetikle
                if (diffX < -15 && Math.abs(diffX) > Math.abs(diffY)) {
                    isSwiping = true;
                    card.classList.add('is-swiping-delete');
                    const clampedX = Math.max(-120, diffX);
                    card.style.transform = `translateX(${clampedX}px)`;
                    if (e.cancelable) e.preventDefault();
                }
            }, { passive: false });

            card.addEventListener('touchend', (e) => {
                if (!isSwiping) return;
                isSwiping = false;
                card.classList.remove('is-swiping-delete');
                card.classList.add('is-swipe-pending');

                const currentX = e.changedTouches[0].clientX;
                const diffX = currentX - startX;

                if (diffX < -85) {
                    // Yeterince sola çekildi -> sil
                    card.style.transform = 'translateX(-105%)';
                    const cardId = card.dataset.id;
                    const idx = parseInt(card.dataset.index, 10);
                    setTimeout(() => {
                        if (aktifListe && Array.isArray(aktifListe.ogeler)) {
                            const prevTops = JSON.parse(JSON.stringify(kartVerisi.tops));
                            const targetItem = cardId
                                ? aktifListe.ogeler.find(x => (x.id || x.kimlik) === cardId)
                                : aktifListe.ogeler[idx];
                            const removedTitle = targetItem?.baslik || ownerT('owner.companion.posterFallback', 'Afiş');
                            if (cardId) {
                                aktifListe.ogeler = aktifListe.ogeler.filter(x => (x.id || x.kimlik) !== cardId);
                            } else {
                                aktifListe.ogeler.splice(idx, 1);
                            }
                            RenderEngine.companionCiz(kartVerisi.tops);
                            EditManager.CompanionViews.init();
                            EditManager.Global.degisiklikYapildi();
                            EditManager.Global.showUndoToast(ownerT('owner.companion.itemRemoved', { title: removedTitle }, `"${removedTitle}" kaldırıldı`), () => {
                                kartVerisi.tops = prevTops;
                                RenderEngine.companionCiz(kartVerisi.tops);
                                EditManager.CompanionViews.init();
                                EditManager.Global.degisiklikYapildi();
                            });
                        }
                    }, 240);
                } else {
                    // Geri bırakıldı -> yerine yaylan
                    card.style.transform = '';
                }
            }, { passive: true });
        });
    },

    /**
     * Master Liste & Trophies Sıralama Motoru (PLAN.md Madde 5)
     * Yalnızca düzenleme modu açıkken listelerin ve başarımların reorder edilmesini sağlar.
     */
    initMasterListReorder() {
        if (typeof isOwner === 'undefined' || !isOwner) return;

        // 1. Showcase Master Listeleri Reorder
        const showcaseMasterList = document.getElementById('showcaseMasterList');
        if (showcaseMasterList && !showcaseMasterList._reorderInit) {
            showcaseMasterList._reorderInit = true;
            EditManager.initPointerSortable(showcaseMasterList, {
                itemSelector: '.companion-row-item',
                axis: 'y',
                canDrag: () => typeof isOwner !== 'undefined' && isOwner,
                excludedDragSelectors: '.companion-row-del-btn, button, input, a',
                onDrop: () => {
                    if (kartVerisi.tops && Array.isArray(kartVerisi.tops.listeler)) {
                        const rows = Array.from(showcaseMasterList.querySelectorAll('.companion-row-item'));
                        const newOrder = [];
                        rows.forEach(r => {
                            const lId = r.dataset.listId;
                            const found = kartVerisi.tops.listeler.find(l => l.id === lId);
                            if (found) newOrder.push(found);
                        });
                        if (newOrder.length === kartVerisi.tops.listeler.length && JSON.stringify(newOrder) !== JSON.stringify(kartVerisi.tops.listeler)) {
                            kartVerisi.tops.listeler = newOrder;
                            EditManager.Global.scheduleReorderSave(800);
                        }
                    }
                }
            });
        }

        // 2. Gaming & Widgets Master Listesi Reorder
        const trophiesMasterList = document.getElementById('trophiesMasterList');
        if (trophiesMasterList && !trophiesMasterList._reorderInit) {
            trophiesMasterList._reorderInit = true;
            EditManager.initPointerSortable(trophiesMasterList, {
                itemSelector: '.companion-row-item',
                axis: 'y',
                canDrag: () => typeof isOwner !== 'undefined' && isOwner,
                excludedDragSelectors: '.companion-row-del-btn, button, input, a',
                onDrop: () => {
                    const isWidgetsMode = (AppState.activeLeftWingMode === 'widgets');
                    const mevcutListe = typeof TrophiesManager !== 'undefined'
                        ? (isWidgetsMode ? TrophiesManager.aktifWidgetlariAl(kartVerisi) : TrophiesManager.aktifOyunlariAl(kartVerisi))
                        : (isWidgetsMode ? (Array.isArray(kartVerisi.widgets) ? kartVerisi.widgets : []) : (Array.isArray(kartVerisi.gaming) ? kartVerisi.gaming : []));
                    if (mevcutListe.length > 0) {
                        const rows = Array.from(trophiesMasterList.querySelectorAll('.companion-row-item'));
                        const newList = [];
                        rows.forEach(r => {
                            const tId = r.dataset.trophyId;
                            const found = mevcutListe.find(t => t && (t.id === tId || t.tur === tId));
                            if (found) {
                                newList.push(found);
                            }
                        });
                        const currentList = isWidgetsMode ? (Array.isArray(kartVerisi.widgets) ? kartVerisi.widgets : []) : (Array.isArray(kartVerisi.gaming) ? kartVerisi.gaming : []);
                        if (newList.length === mevcutListe.length && JSON.stringify(newList) !== JSON.stringify(currentList)) {
                            if (isWidgetsMode) {
                                kartVerisi.widgets = newList;
                            } else {
                                kartVerisi.gaming = newList;
                            }
                            EditManager.Global.scheduleReorderSave(800);
                        }
                    }
                }
            });
        }
    }
};
