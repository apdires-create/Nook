import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

export const Vitrin = {
    init() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        this.metinDuzenlemeKur('profileName', 'gorunen_isim', 30, false);
        this.metinDuzenlemeKur('profileTitle', 'unvan', 50, false);
        this.metinDuzenlemeKur('profileBio', 'aciklama', 160, true);
        this.tagYonetimiKur();
    },

    metinDuzenlemeKur(elementId, fieldName, maxLen, isTextarea = false) {
        const el = document.getElementById(elementId);
        if (!el) return;

        el.classList.add('editable-hover');
        el.title = ownerT('owner.vitrin.clickToEdit', 'Düzenlemek için tıkla');

        if (el._duzenlemeBagli) return;
        el._duzenlemeBagli = true;

        el.addEventListener('click', (e) => {
            if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
            if (el.isContentEditable || e.target.closest('a') || e.target.closest('button')) return;
            e.stopPropagation();

            const front = kartVerisi.front_data || {};
            const rawFieldVal = front[fieldName] || '';
            const guncelDeger = (fieldName === 'gorunen_isim')
                ? (front.gorunen_isim || kartVerisi.kullanici_adi || '')
                : (fieldName === 'unvan' && String(rawFieldVal).trim() === 'Nook Üyesi' ? '' : rawFieldVal);

            // Düzenleme bayraklarını ve görsel sınıfları aktif et
            el.classList.add('is-input-active');
            AppState.frontEditingActive = true;

            // Elementin orijinal metnini temiz şekilde yükle ve düzenlenebilir yap
            el.contentEditable = "plaintext-only";
            // Bazı tarayıcılarda plaintext-only desteklenmezse fallback
            if (el.contentEditable !== "plaintext-only") {
                el.contentEditable = "true";
            }
            el.setAttribute('spellcheck', 'false');
            el.textContent = guncelDeger;

            // Odağı ver ve imleci metnin sonuna taşı
            el.focus();
            try {
                const range = document.createRange();
                const sel = window.getSelection();
                range.selectNodeContents(el);
                range.collapse(false);
                sel.removeAllRanges();
                sel.addRange(range);
            } catch (err) {}

            let kapandi = false;
            const maxLines = isTextarea ? 5 : 2;
            const readPlainText = () => (el.innerText ?? el.textContent ?? '').replace(/\r\n/g, '\n');

            const kaydetVeKapat = (kaydet = true) => {
                if (kapandi) return;
                kapandi = true;

                // Event listener'ları temizle
                el.removeEventListener('blur', onBlur);
                el.removeEventListener('keydown', onKeydown);
                el.removeEventListener('input', onInput);

                el.contentEditable = "false";
                el.removeAttribute('contenteditable');
                el.classList.remove('is-input-active');

                AppState.frontEditingActive = false;
                AppState.frontEditJustClosed = Date.now();

                if (!kartVerisi.front_data) kartVerisi.front_data = {};

                let yeniDeger = readPlainText()
                    .split('\n')
                    .slice(0, maxLines)
                    .join('\n')
                    .trim();
                // Max length denetimi
                if (yeniDeger.length > maxLen) {
                    yeniDeger = yeniDeger.substring(0, maxLen).trim();
                }

                const rawEskiDeger = (front[fieldName] || '').trim();
                const eskiDeger = (fieldName === 'gorunen_isim')
                    ? (front.gorunen_isim || kartVerisi.kullanici_adi || '').trim()
                    : (fieldName === 'unvan' && rawEskiDeger === 'Nook Üyesi' ? '' : rawEskiDeger);

                if (kaydet) {
                    if (fieldName === 'gorunen_isim') {
                        kartVerisi.front_data.gorunen_isim = yeniDeger;
                    } else {
                        kartVerisi.front_data[fieldName] = yeniDeger;
                    }
                }

                // Arayüzü yeniden tazeleyip düzenleme dinleyicilerini yenile
                if (typeof RenderEngine !== 'undefined') {
                    RenderEngine.vitrinCiz(kartVerisi);
                }
                EditManager.Vitrin.init();

                if (kaydet && yeniDeger !== eskiDeger) {
                    EditManager.Global.degisiklikYapildi();
                }
            };

            const onBlur = () => {
                kaydetVeKapat(true);
            };

            const onInput = () => {
                const raw = readPlainText();
                const lines = raw.split('\n');
                let nextVal = raw;
                let changed = false;

                if (lines.length > maxLines) {
                    nextVal = lines.slice(0, maxLines).join('\n');
                    changed = true;
                }
                if (nextVal.length > maxLen) {
                    nextVal = nextVal.substring(0, maxLen);
                    changed = true;
                }

                if (changed) {
                    el.textContent = nextVal;
                    try {
                        const range = document.createRange();
                        const sel = window.getSelection();
                        range.selectNodeContents(el);
                        range.collapse(false);
                        sel.removeAllRanges();
                        sel.addRange(range);
                    } catch (_) {}
                }
            };

            const onKeydown = (evt) => {
                if (evt.key === 'Enter') {
                    if (evt.shiftKey) {
                        const lines = readPlainText().split('\n');
                        if (lines.length >= maxLines) {
                            evt.preventDefault();
                            return;
                        }
                        evt.stopPropagation();
                        if (el.contentEditable !== 'plaintext-only') {
                            evt.preventDefault();
                            try {
                                document.execCommand('insertText', false, '\n');
                            } catch (_) {
                                const sel = window.getSelection();
                                if (sel && sel.rangeCount > 0) {
                                    const range = sel.getRangeAt(0);
                                    range.deleteContents();
                                    const textNode = document.createTextNode('\n');
                                    range.insertNode(textNode);
                                    range.setStartAfter(textNode);
                                    range.collapse(true);
                                    sel.removeAllRanges();
                                    sel.addRange(range);
                                }
                            }
                        }
                    } else {
                        evt.preventDefault();
                        el.blur(); // Enter doğrudan blur ve anlık auto-save tetikler
                    }
                } else if (evt.key === 'Escape') {
                    evt.preventDefault();
                    kaydetVeKapat(false); // Kaydetmeden kapat
                }
            };

            el.addEventListener('blur', onBlur);
            el.addEventListener('keydown', onKeydown);
            el.addEventListener('input', onInput);
        });
    },

    tagYonetimiKur() {
        const tagsGrid = document.getElementById('tagsGrid');
        if (!tagsGrid) return;

        // Tag silme butonlarını bağla
        tagsGrid.querySelectorAll('.tag-pill:not(.tag-add-pill)').forEach((pill, idx) => {
            if (!pill.querySelector('.tag-remove-btn')) {
                const removeBtn = document.createElement('button');
                removeBtn.className = 'tag-remove-btn';
                removeBtn.type = 'button';
                removeBtn.innerHTML = '&times;';
                removeBtn.title = ownerT('owner.vitrin.deleteTag', 'Etiketi Sil');
                removeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
                removeBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
                removeBtn.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    e.stopPropagation();
                    e.preventDefault();
                    const tags = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];
                    const prevTags = [...tags];
                    const prevTagRows = Array.isArray(kartVerisi.front_data?.tag_rows) ? [...kartVerisi.front_data.tag_rows] : null;
                    const removedTag = tags[idx] || '';
                    const [r1, r2] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
                        ? RenderEngine.normalizeTagRows(tags, kartVerisi.front_data?.tag_rows)
                        : [tags.length, 0];
                    const nextR1 = idx < r1 ? Math.max(0, r1 - 1) : r1;
                    const nextR2 = idx >= r1 ? Math.max(0, r2 - 1) : r2;
                    tags.splice(idx, 1);
                    if (!kartVerisi.front_data) kartVerisi.front_data = {};
                    kartVerisi.front_data.tags = tags;
                    kartVerisi.front_data.tag_rows = (nextR1 === 0 && nextR2 > 0) ? [nextR2, 0] : [nextR1, nextR2];
                    RenderEngine.vitrinCiz(kartVerisi);
                    EditManager.Vitrin.init();
                    EditManager.Global.degisiklikYapildi();
                    if (removedTag) {
                        EditManager.Global.showUndoToast(ownerT('owner.vitrin.tagDeleted', { tag: removedTag }, `"${removedTag}" etiketi silindi`), () => {
                            if (!kartVerisi.front_data) kartVerisi.front_data = {};
                            kartVerisi.front_data.tags = prevTags;
                            if (prevTagRows) kartVerisi.front_data.tag_rows = prevTagRows;
                            else delete kartVerisi.front_data.tag_rows;
                            RenderEngine.vitrinCiz(kartVerisi);
                            EditManager.Vitrin.init();
                            EditManager.Global.degisiklikYapildi();
                        });
                    }
                });
                pill.appendChild(removeBtn);
            }
        });

        // 6'dan az tag varsa "+" hapı ekle (0 tag varken tam buton, tag varken kompakt +)
        tagsGrid.querySelectorAll('.tag-add-pill').forEach(el => el.remove());
        const currentTags = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];
        if (currentTags.length < 6) {
            let targetRow = [...tagsGrid.querySelectorAll('.tags-row:not(.is-empty-dropzone)')].pop();
            if (!targetRow) {
                targetRow = document.createElement('div');
                targetRow.className = 'tags-row';
                targetRow.dataset.row = '0';
                tagsGrid.appendChild(targetRow);
            }
            const addPill = document.createElement('button');
            addPill.className = currentTags.length === 0 ? 'tag-add-pill' : 'tag-add-pill is-compact';
            addPill.type = 'button';
            addPill.textContent = currentTags.length === 0 ? ownerT('owner.vitrin.addTagPlus', '+ Etiket Ekle') : '+';
            addPill.title = ownerT('owner.vitrin.addTag', 'Etiket Ekle');
            addPill.setAttribute('aria-label', ownerT('owner.vitrin.addTag', 'Etiket Ekle'));
            addPill.addEventListener('click', (e) => {
                if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                e.stopPropagation();
                if (EditManager.TagPicker) {
                    EditManager.TagPicker.ac();
                }
            });
            targetRow.appendChild(addPill);
        }

        // Sürükleme sırasında boş 2. satıra bırakabilmek için görünmez dropzone satırı hazırla
        if (currentTags.length > 0 && tagsGrid.querySelectorAll('.tags-row').length < 2) {
            const emptyRow = document.createElement('div');
            emptyRow.className = 'tags-row is-empty-dropzone';
            emptyRow.dataset.row = '1';
            emptyRow.setAttribute('data-empty-label', ownerT('owner.vitrin.row2', '2. Satır'));
            tagsGrid.appendChild(emptyRow);
        }

        if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.tagSatirDuzenle === 'function') {
            RenderEngine.tagSatirDuzenle(tagsGrid);
        }

        // Hem masaüstü hem mobilde etikete normal tıklamayla Etiket Düzenle modalını aç
        if (!tagsGrid._hasPickerClickListener) {
            tagsGrid._hasPickerClickListener = true;
            tagsGrid.addEventListener('click', (e) => {
                if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                if (Date.now() - (AppState.suruklemeBitti || 0) < 260) return;
                if (e.target.closest('.tag-remove-btn') || e.target.closest('.tag-add-pill')) return;
                const pill = e.target.closest('.tag-pill');
                if (pill && EditManager.TagPicker) {
                    e.stopPropagation();
                    EditManager.TagPicker.ac();
                }
            });
        }

        // Mobilde etiket bölgesinin boş yerine tıklandığında pop-up aç
        const tagsZone = document.getElementById('tagsZone');
        if (tagsZone && !tagsZone._hasMobileListener) {
            tagsZone._hasMobileListener = true;
            tagsZone.addEventListener('click', (e) => {
                if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                if (window.innerWidth < 900 && !e.target.closest('.tag-remove-btn') && !e.target.closest('.tag-add-pill')) {
                    e.stopPropagation();
                    if (EditManager.TagPicker) {
                        EditManager.TagPicker.ac();
                    }
                }
            });
        }

        // 2 Satırlı Sürükle-Bırak Sistemi
        EditManager.initTagRowSortable(tagsGrid, {
            rowSelector: '.tags-row',
            itemSelector: '.tag-pill:not(.tag-add-pill)',
            excludedDragSelectors: '.tag-remove-btn, .tag-add-pill, input, button',
            maxPerRow: 4,
            canDrag: () => {
                if (window.innerWidth < 900) {
                    return false;
                }
                return true;
            },
            onDragStart: () => {
                tagsGrid.classList.add('is-dragging-tags');
            },
            onDragEnd: () => {
                tagsGrid.classList.remove('is-dragging-tags');
            },
            onDrop: (rowsData) => {
                let r0 = Array.isArray(rowsData?.[0]) ? rowsData[0] : [];
                let r1 = Array.isArray(rowsData?.[1]) ? rowsData[1] : [];
                if (r0.length === 0 && r1.length > 0) {
                    r0 = r1;
                    r1 = [];
                }
                const yeniTagler = [...r0, ...r1];
                const yeniRows = [r0.length, r1.length];

                const eskiTagler = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];
                const eskiRows = Array.isArray(kartVerisi.front_data?.tag_rows) ? kartVerisi.front_data.tag_rows : [];
                if (JSON.stringify(yeniTagler) !== JSON.stringify(eskiTagler) || JSON.stringify(yeniRows) !== JSON.stringify(eskiRows)) {
                    if (!kartVerisi.front_data) kartVerisi.front_data = {};
                    kartVerisi.front_data.tags = yeniTagler;
                    kartVerisi.front_data.tag_rows = yeniRows;
                    EditManager.Global.scheduleReorderSave(800);
                    RenderEngine.vitrinCiz(kartVerisi);
                    EditManager.Vitrin.init();
                }
            }
        });
    }
};
// #endregion

export const BackViews = {
    init() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        this.linksDuzenlemeKur();
    },

    // --- Links ---
    urlGecerliMi(string) {
        if (!string || typeof string !== 'string') return false;
        return /^https?:\/\/[^"'\s<>]+$/.test(string.trim());
    },

    kapatTumLinkAkordeonlari(forceDiscardInvalid = false) {
        const wrapper = document.getElementById('linksListWrapper') || document.getElementById('links-wrapper');
        if (!wrapper) return;

        const KALEM_IKONU = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;

        wrapper.querySelectorAll('.nook-link-row.is-expanded').forEach(openRow => {
            const idx = parseInt(openRow.dataset.index, 10);
            const linkData = (typeof kartVerisi !== 'undefined' && Array.isArray(kartVerisi.links)) ? kartVerisi.links[idx] : null;
            const urlInput = openRow.querySelector('.edit-url-input');

            // Eğer dışarı tıklanmışsa (forceDiscardInvalid) ve URL geçersizse:
            if (forceDiscardInvalid && (!urlInput || !this.urlGecerliMi(urlInput.value.trim()))) {
                // Eğer daha önce kaydedilmiş bir URL yoksa bu yeni boş satırı doğrudan kaldır
                if (!linkData || !linkData.url) {
                    if (Array.isArray(kartVerisi.links)) {
                        kartVerisi.links.splice(idx, 1);
                        EditManager.BackViews.linksDuzenlemeKur();
                    }
                    return;
                } else {
                    // Önceden var olan geçerli linkse eski URL'sine geri al
                    urlInput.value = linkData.url;
                }
            } else if (!urlInput || !this.urlGecerliMi(urlInput.value.trim())) {
                // Normal manuel butona basarak kapatmaya çalıştıysa uyarı göster
                if (urlInput) {
                    urlInput.style.borderColor = "#ef4444";
                    const errorEl = openRow.querySelector('.inline-url-error');
                    if (errorEl) errorEl.style.display = "block";
                }
                return;
            }

            // Eğer hem isim hem url boş ise sessizce temizle
            if (linkData && !(linkData.baslik || linkData.isim || '').trim() && !(linkData.url || '').trim()) {
                openRow.classList.add('is-deleting');
                setTimeout(() => {
                    if (Array.isArray(kartVerisi.links)) {
                        kartVerisi.links.splice(idx, 1);
                        EditManager.BackViews.linksDuzenlemeKur();
                    }
                }, 200);
                return;
            }

            const collapseEl = openRow.querySelector('.nook-link-collapse');
            if (collapseEl) {
                collapseEl.style.height = collapseEl.scrollHeight + 'px';
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => { collapseEl.style.height = '0px'; });
                });
            }
            openRow.classList.remove('is-expanded');
            const toggleBtn = openRow.querySelector('.nook-link-toggle') || openRow.querySelector('.nook-edit-btn');
            if (toggleBtn) {
                toggleBtn.innerHTML = KALEM_IKONU;
                toggleBtn.title = ownerT('owner.common.edit', 'Düzenle');
                toggleBtn.classList.remove('is-delete-mode', 'is-active');
            }

            const nameInput = openRow.querySelector('.edit-isim-input');
            const nameDisplay = openRow.querySelector('.nook-link-name');
            if (nameDisplay && nameInput) {
                nameDisplay.textContent = nameInput.value.trim() || ownerT('owner.links.newLink', 'Yeni bağlantı');
            }
            const domainDisplay = openRow.querySelector('.nook-link-domain');
            const testBtn = openRow.querySelector('.nook-link-test-btn');
            if (urlInput) {
                let p = urlInput.value.trim();
                if (p && !p.startsWith('http')) p = 'https://' + p;
                const d = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                    ? RenderEngine.formatLinkDisplayUrl(p)
                    : ownerT('owner.common.linkFallback', 'Bağlantı');
                if (domainDisplay) domainDisplay.textContent = d;
                if (testBtn && p) testBtn.href = RenderEngine.safeUrl(p);
            }
            EditManager.Global.degisiklikYapildi();
        });
    },

    linksDuzenlemeKur() {
        const scrollWrap = document.getElementById('linksScrollWrap') || document.getElementById('view-links')?.querySelector('.scrollable-fade');
        if (!scrollWrap) return;

        // Sahip modunda boş bildirim metnini kaldır
        const placeholder = scrollWrap.querySelector('.placeholder-text');
        if (placeholder) placeholder.remove();

        let wrapper = scrollWrap.querySelector('#links-wrapper');
        if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.id = 'links-wrapper';
            wrapper.className = 'links-wrapper';
            scrollWrap.prepend(wrapper);
        }

        const KALEM_IKONU = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
        const COP_IKONU = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;

        const renderLinks = () => {
            wrapper.innerHTML = '';
            if (!Array.isArray(kartVerisi.links)) kartVerisi.links = [];

            const closeAccordion = (rowEl, collapseEl, urlInput) => {
                const currentUrl = urlInput.value.trim();
                const errorEl = rowEl.querySelector('.inline-url-error');

                // Geçerli bir link girilmeden kapatılmasına izin verme
                if (!currentUrl || !this.urlGecerliMi(currentUrl)) {
                    urlInput.style.borderColor = "#ef4444";
                    if (errorEl) errorEl.style.display = "block";
                    return false;
                }

                if (!rowEl.classList.contains('is-expanded')) return true;

                collapseEl.style.height = collapseEl.scrollHeight + 'px';
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => { collapseEl.style.height = '0px'; });
                });

                rowEl.classList.remove('is-expanded');

                const toggleBtn = rowEl.querySelector('.nook-link-toggle');
                if (toggleBtn) {
                    toggleBtn.innerHTML = KALEM_IKONU;
                    toggleBtn.title = ownerT('owner.common.edit', 'Düzenle');
                    toggleBtn.classList.remove('is-delete-mode');
                }

                const nameInput = rowEl.querySelector('.edit-isim-input');
                const nameDisplay = rowEl.querySelector('.nook-link-name');
                if (nameDisplay && nameInput) {
                    nameDisplay.textContent = nameInput.value.trim() || currentUrl || ownerT('owner.common.linkFallback', 'Bağlantı');
                }

                const domainDisplay = rowEl.querySelector('.nook-link-domain');
                const testBtn = rowEl.querySelector('.nook-link-test-btn');
                if (currentUrl) {
                    let p = currentUrl;
                    if (p && !p.startsWith('http')) p = 'https://' + p;
                    const d = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                        ? RenderEngine.formatLinkDisplayUrl(p)
                        : ownerT('owner.common.linkFallback', 'Bağlantı');
                    if (domainDisplay) domainDisplay.textContent = d;
                    if (testBtn && p) testBtn.href = RenderEngine.safeUrl(p);
                    const anchor = rowEl.querySelector('.nook-link-anchor');
                    if (anchor && p) anchor.href = RenderEngine.safeUrl(p);
                }

                return true;
            };

            const openAccordion = (rowEl, collapseEl) => {
                if (rowEl.classList.contains('is-expanded')) return;

                let canOpen = true;
                wrapper.querySelectorAll('.nook-link-row.is-expanded').forEach(openRow => {
                    const otherUrlInput = openRow.querySelector('.edit-url-input');
                    const isClosed = closeAccordion(openRow, openRow.querySelector('.nook-link-collapse'), otherUrlInput);
                    if (!isClosed) canOpen = false;
                });

                if (!canOpen) return;

                rowEl.classList.add('is-expanded');

                const toggleBtn = rowEl.querySelector('.nook-link-toggle');
                if (toggleBtn) {
                    toggleBtn.innerHTML = COP_IKONU;
                    toggleBtn.title = ownerT('owner.common.delete', 'Sil');
                    toggleBtn.classList.add('is-delete-mode');
                }

                collapseEl.style.height = collapseEl.scrollHeight + 'px';
                setTimeout(() => {
                    if (rowEl.classList.contains('is-expanded')) collapseEl.style.height = 'auto';
                }, 220);

                const focusUrlInput = rowEl.querySelector('.edit-url-input');
                if (focusUrlInput) {
                    requestAnimationFrame(() => focusUrlInput.focus());
                }
            };

            const deleteRowWithAnim = (rowEl) => {
                if (!rowEl || rowEl.classList.contains('is-deleting')) return;
                rowEl.classList.add('is-deleting');

                setTimeout(() => {
                    const currentIdx = Number(rowEl.dataset.index);
                    const prevLinks = JSON.parse(JSON.stringify(kartVerisi.links || []));
                    const removedLink = (Number.isInteger(currentIdx) && currentIdx >= 0 && currentIdx < kartVerisi.links.length)
                        ? kartVerisi.links[currentIdx]
                        : null;
                    if (removedLink) {
                        kartVerisi.links.splice(currentIdx, 1);
                    }
                    renderLinks();
                    if (removedLink && removedLink.url && this.urlGecerliMi(removedLink.url)) {
                        const label = (removedLink.baslik || removedLink.isim || '').trim()
                            || (typeof RenderEngine !== 'undefined' && RenderEngine.extractDomainName ? RenderEngine.extractDomainName(removedLink.url) : ownerT('owner.common.linkFallback', 'Bağlantı'));
                        EditManager.Global.degisiklikYapildi();
                        EditManager.Global.showUndoToast(ownerT('owner.links.deleted', { label }, `"${label}" bağlantısı silindi`), () => {
                            kartVerisi.links = prevLinks;
                            EditManager.BackViews.linksDuzenlemeKur();
                            EditManager.Global.degisiklikYapildi();
                        });
                    }
                }, 250);
            };

            kartVerisi.links.forEach((link, index) => {
                const domain = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                    ? RenderEngine.formatLinkDisplayUrl(link.url)
                    : ownerT('owner.common.linkFallback', 'Bağlantı');

                const row = document.createElement('div');
                row.className = 'nook-link-row';
                row.dataset.index = index;

                const baslik = link.baslik || link.isim || '';

                row.innerHTML = `
                    <div class="nook-link-actions" draggable="false">
                        <button type="button" class="nook-action-btn nook-link-toggle" title="${RenderEngine.escapeHtml(ownerT('owner.common.edit', 'Düzenle'))}" draggable="false">
                            ${KALEM_IKONU}
                        </button>
                    </div>
                    <div class="nook-link-main">
                        <a href="${RenderEngine.escapeHtml(RenderEngine.safeUrl(link.url))}" target="_blank" rel="noopener noreferrer" class="nook-link-anchor" draggable="false">
                            <div class="nook-link-icon">${RenderEngine.getLinkIcon(link.url)}</div>
                            <div class="nook-link-texts">
                                <span class="nook-link-name">${RenderEngine.escapeHtml(baslik) || RenderEngine.escapeHtml(ownerT('owner.links.newLink', 'Yeni bağlantı'))}</span>
                                <span class="nook-link-domain">${RenderEngine.escapeHtml(domain)}</span>
                            </div>
                        </a>
                        <div class="nook-link-edit-fields">
                            <div class="nook-link-icon">${RenderEngine.getLinkIcon(link.url)}</div>
                            <input type="url" class="nook-link-input edit-url-input" placeholder="https://..." value="${RenderEngine.escapeHtml(link.url || '')}" autocomplete="off" spellcheck="false" draggable="false">
                        </div>
                    </div>
                    <div class="nook-link-collapse" style="height: 0px;">
                        <div class="nook-link-form">
                            <div class="nook-url-input-wrap">
                                <input type="text" class="nook-link-input edit-isim-input" placeholder="${RenderEngine.escapeHtml(ownerT('owner.links.displayNamePlaceholder', 'Görünen İsim (Otomatik doldurulur)'))}" value="${RenderEngine.escapeHtml(baslik)}" maxlength="15" autocomplete="off" spellcheck="false" draggable="false">
                                <a href="${RenderEngine.escapeHtml(RenderEngine.safeUrl(link.url))}" target="_blank" rel="noopener noreferrer" class="nook-action-btn nook-link-test-btn" title="${RenderEngine.escapeHtml(ownerT('owner.links.openLink', 'Bağlantıyı Aç'))}" draggable="false">
                                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                        <polyline points="15 3 21 3 21 9"></polyline>
                                        <line x1="10" y1="14" x2="21" y2="3"></line>
                                    </svg>
                                </a>
                            </div>
                            <span class="inline-url-error" style="display: none; color: #ef4444; font-size: var(--cq-fs-mono); margin-top: 0.5cqw;">${RenderEngine.escapeHtml(ownerT('owner.links.invalidUrl', 'Lütfen geçerli bir internet adresi girin.'))}</span>
                        </div>
                    </div>
                `;

                const toggleBtn = row.querySelector('.nook-link-toggle');
                const collapseEl = row.querySelector('.nook-link-collapse');
                const nameInput = row.querySelector('.edit-isim-input');
                const urlInput = row.querySelector('.edit-url-input');
                const testBtn = row.querySelector('.nook-link-test-btn');
                const errorEl = row.querySelector('.inline-url-error');
                const anchor = row.querySelector('.nook-link-anchor');

                if (nameInput) {
                    const detectedInit = (typeof RenderEngine !== 'undefined' && RenderEngine.extractDomainName)
                        ? RenderEngine.extractDomainName(link.url)
                        : '';
                    nameInput.dataset.autoFilled = (!baslik || (link.url && baslik === detectedInit)) ? 'true' : 'false';
                }

                // Form kontrolleri ve aksiyon butonlarında sürüklemeyi engelle
                [toggleBtn, testBtn, nameInput, urlInput].forEach(el => {
                    if (!el) return;
                    el.addEventListener('mousedown', (e) => e.stopPropagation());
                    el.addEventListener('pointerdown', (e) => e.stopPropagation());
                    el.addEventListener('dragstart', (e) => { e.preventDefault(); e.stopPropagation(); });
                });

                if (anchor) {
                    anchor.setAttribute('draggable', 'false');
                    anchor.addEventListener('dragstart', (e) => { e.preventDefault(); e.stopPropagation(); });
                    anchor.addEventListener('click', (e) => {
                        if (AppState.suruklemeBitti && Date.now() - AppState.suruklemeBitti < 350) {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    });
                }

                const syncLocalLink = () => {
                    let val = urlInput.value.trim();

                    if (val && !this.urlGecerliMi(val)) {
                        urlInput.style.borderColor = "#ef4444";
                        if (errorEl) errorEl.style.display = "block";
                        return false;
                    }

                    urlInput.style.borderColor = "";
                    if (errorEl) errorEl.style.display = "none";

                    if (val && !val.startsWith('http://') && !val.startsWith('https://')) val = 'https://' + val;

                    if (val && this.urlGecerliMi(val) && nameInput && (!nameInput.value.trim() || nameInput.dataset.autoFilled === 'true')) {
                        const detectedName = (typeof RenderEngine !== 'undefined' && RenderEngine.extractDomainName)
                            ? RenderEngine.extractDomainName(val)
                            : '';
                        if (detectedName && detectedName !== 'Bağlantı') {
                            nameInput.value = detectedName;
                            nameInput.dataset.autoFilled = 'true';
                        }
                    }

                    const currentIdx = Number(row.dataset.index);
                    if (!Number.isInteger(currentIdx) || currentIdx < 0 || currentIdx >= kartVerisi.links.length) return false;
                    kartVerisi.links[currentIdx] = {
                        baslik: nameInput.value.trim(),
                        isim: nameInput.value.trim(),
                        url: val
                    };
                    const anchorEl = row.querySelector('.nook-link-anchor');
                    if (anchorEl && val) anchorEl.href = RenderEngine.safeUrl(val);
                    const nameDisplay = row.querySelector('.nook-link-name');
                    if (nameDisplay) nameDisplay.textContent = nameInput.value.trim() || ownerT('owner.links.newLink', 'Yeni bağlantı');
                    return Boolean(val && this.urlGecerliMi(val));
                };

                let iconDebounceTimer = null;
                const updateLinkIconAndDomain = (forceImmediate = false) => {
                    let val = urlInput.value.trim();
                    if (!val) return;
                    if (!val.startsWith('http://') && !val.startsWith('https://')) val = 'https://' + val;

                    const doUpdate = () => {
                        const iconEls = row.querySelectorAll('.nook-link-icon');
                        const domainEl = row.querySelector('.nook-link-domain');
                        const testBtn = row.querySelector('.nook-link-test-btn');
                        const anchorEl = row.querySelector('.nook-link-anchor');

                        if (this.urlGecerliMi(val)) {
                            const d = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                                ? RenderEngine.formatLinkDisplayUrl(val)
                                : ownerT('owner.common.linkFallback', 'Bağlantı');

                            if (domainEl) domainEl.textContent = d;
                            const newIconSvg = RenderEngine.getLinkIcon(val);
                            iconEls.forEach(iconEl => iconEl.innerHTML = newIconSvg);
                            if (testBtn) testBtn.href = RenderEngine.safeUrl(val);
                            if (anchorEl) anchorEl.href = RenderEngine.safeUrl(val);
                        }
                    };

                    clearTimeout(iconDebounceTimer);
                    if (forceImmediate) {
                        doUpdate();
                    } else {
                        iconDebounceTimer = setTimeout(doUpdate, 300);
                    }
                };

                nameInput.addEventListener('input', () => {
                    nameInput.dataset.autoFilled = nameInput.value.trim() === '' ? 'true' : 'false';
                    syncLocalLink();
                });
                nameInput.addEventListener('blur', (e) => {
                    if (e.relatedTarget && row.contains(e.relatedTarget)) return;
                    if (syncLocalLink()) {
                        EditManager.Global.degisiklikYapildi();
                    }
                });
                urlInput.addEventListener('input', () => {
                    syncLocalLink();
                    updateLinkIconAndDomain(false);
                });
                urlInput.addEventListener('blur', (e) => {
                    updateLinkIconAndDomain(true);
                    if (e.relatedTarget && row.contains(e.relatedTarget)) return;
                    if (syncLocalLink()) {
                        EditManager.Global.degisiklikYapildi();
                    }
                });

                // Enter tuşuna basıldığında akordeonu kapat (küçült) ve kaydet
                const handleEnter = (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        const valid = syncLocalLink();
                        if (closeAccordion(row, collapseEl, urlInput) && valid) {
                            EditManager.Global.degisiklikYapildi();
                        }
                    }
                };
                nameInput.addEventListener('keydown', handleEnter);
                urlInput.addEventListener('keydown', handleEnter);

                // Düzenle / Sil butonu (Açıkken tıklandığında siler, kapalıyken akordeonu açar)
                if (toggleBtn) {
                    toggleBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (AppState.suruklemeBitti && Date.now() - AppState.suruklemeBitti < 250) return;

                        if (row.classList.contains('is-expanded')) {
                            deleteRowWithAnim(row);
                        } else {
                            openAccordion(row, collapseEl);
                            setTimeout(() => urlInput.focus(), 60);
                        }
                    });
                }

                wrapper.appendChild(row);
            });
        };

        // Mevcut linkleri çiz
        renderLinks();

        // En alta "+ Yeni Bağlantı Ekle" butonu koy
        let addBtn = scrollWrap.querySelector('.links-add-btn');
        if (!addBtn) {
            addBtn = document.createElement('button');
            addBtn.className = 'view-add-btn links-add-btn';
            addBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span data-i18n="owner.links.addNew">${ownerT('owner.links.addNew', 'Yeni Bağlantı Ekle')}</span>
            `;
            scrollWrap.appendChild(addBtn);
        } else {
            const spanEl = addBtn.querySelector('span');
            if (spanEl) spanEl.textContent = ownerT('owner.links.addNew', 'Yeni Bağlantı Ekle');
            scrollWrap.appendChild(addBtn);
        }

        addBtn.onclick = (e) => {
            if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
            e.stopPropagation();
            if (!Array.isArray(kartVerisi.links)) kartVerisi.links = [];
            if (kartVerisi.links.length >= 15) {
                EditManager.Global.toastGoster(ownerT('owner.links.maxReached', 'Maksimum bağlantı sayısına ulaşıldı (en fazla 15).'), 'warning');
                return;
            }

            const hasEmpty = kartVerisi.links.some(l => !(l.baslik || l.isim || '').trim() && !(l.url || '').trim());
            if (hasEmpty) {
                const expandedInput = wrapper.querySelector('.nook-link-row.is-expanded .edit-url-input');
                if (expandedInput) expandedInput.focus();
                return;
            }

            kartVerisi.links.push({ baslik: '', isim: '', url: '' });
            renderLinks();

            const lastItem = wrapper.lastElementChild;
            if (lastItem) {
                const toggleBtn = lastItem.querySelector('.nook-link-toggle');
                if (toggleBtn) toggleBtn.click();
            }
        };

        // Tıklama dışı akordeon kapatma (Click outside & ESC - Revizyon Madde 3)
        if (!AppState.linksClickOutsideBound) {
            AppState.linksClickOutsideBound = true;
            document.addEventListener('pointerdown', (e) => {
                if (!e.target.closest('.nook-link-row.is-expanded') && !e.target.closest('.links-add-btn') && !e.target.closest('#nook-autosave-indicator') && !e.target.closest('#nook-undo-toast')) {
                    const expanded = wrapper.querySelectorAll('.nook-link-row.is-expanded');
                    if (expanded.length > 0) {
                        AppState.linkAccordionJustClosed = Date.now();
                        EditManager.BackViews.kapatTumLinkAkordeonlari(true);
                    }
                }
            }, true);

            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    EditManager.BackViews.kapatTumLinkAkordeonlari(true);
                }
            });
        }

        // Link Satırları Sürükle-Bırak Sistemi (Pointer Reorder)
        EditManager.initPointerSortable(wrapper, {
            itemSelector: '.nook-link-row',
            axis: 'y',
            canDrag: (row) => !row.classList.contains('is-expanded'),
            excludedDragSelectors: '.nook-action-btn, input, textarea, button, .nook-link-collapse',
            onDrop: () => {
                if (Array.isArray(kartVerisi.links)) {
                    const rows = [...wrapper.querySelectorAll('.nook-link-row')];
                    const yeniLinks = [];
                    rows.forEach((r, newIdx) => {
                        const oldIdx = parseInt(r.dataset.index, 10);
                        if (!isNaN(oldIdx) && kartVerisi.links[oldIdx]) {
                            yeniLinks.push(kartVerisi.links[oldIdx]);
                        }
                        r.dataset.index = newIdx;
                    });

                    if (yeniLinks.length === kartVerisi.links.length && JSON.stringify(yeniLinks) !== JSON.stringify(kartVerisi.links)) {
                        kartVerisi.links = yeniLinks;
                        EditManager.Global.scheduleReorderSave(800);
                        renderLinks();
                    }
                }
            }
        });
    }
};
