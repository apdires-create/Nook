// #region 1: EDITMANAGER DEVLETİ VE BAŞLATICI (STATE & INIT)
const EditManager = {
    state: {
        hasUnsavedChanges: false,
        orijinalVeri: null,
        cropperInstance: null,
        guncelHedefTur: null
    },

    init() {
        if (typeof isOwner === 'undefined' || !isOwner) return;

        // Kart verisindeki boş kategorileri sessizce temizle ki orijinalVeri ile birebir aynı tabandan başlansın
        this.temizleBosKategorileri(true);

        // Orijinal verinin yedeğini al (İptal edilebilmesi için)
        this.state.orijinalVeri = JSON.parse(JSON.stringify(kartVerisi));

        this.domElemanlariniOlustur();
        this.Global.init();
        this.Media.init();
        this.Vitrin.init();
        this.BackViews.init();
        this.TagPicker.init();
        this.TopsModal.init();
        this.MediaSearchModal.init();
        this.CompanionViews.init();
        if (this.TrophyPicker) this.TrophyPicker.init();
        if (this.TrophiesView) this.TrophiesView.init();
        if (this.Sections) this.Sections.init();
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.syncOwnerState === 'function') {
            AudioEngine.syncOwnerState(typeof isOwner !== 'undefined' && !!isOwner);
        }

        document.body.classList.add('global-edit-mode');
    },

    temizleBosKategorileri(sessiz = false) {
        if (!kartVerisi) return;
        let degisiklik = false;

        // 1. Links
        if (kartVerisi.links && (!Array.isArray(kartVerisi.links) || kartVerisi.links.length === 0)) {
            delete kartVerisi.links;
            degisiklik = true;
        }

        // 2. Widgets
        if (kartVerisi.widgets && (!Array.isArray(kartVerisi.widgets) || kartVerisi.widgets.length === 0)) {
            delete kartVerisi.widgets;
            degisiklik = true;
        }

        // 3. Working on
        if (kartVerisi.working_on && (!kartVerisi.working_on.metin || kartVerisi.working_on.metin.trim() === '')) {
            kartVerisi.working_on = {};
            degisiklik = true;
        }

        if (degisiklik) {
            if (typeof RenderEngine !== 'undefined') {
                RenderEngine.linklerCiz(kartVerisi);
            }
            if (!sessiz && this.Global) this.Global.degisiklikYapildi();
        }
    },

    // #region EVRENSEL POINTER REORDER MOTORU (SORTABLE)
    initPointerSortable(container, options) {
        if (!container) return;
        if (container._pointerSortableCleanup) {
            container._pointerSortableCleanup();
            container._pointerSortableCleanup = null;
        }

        const {
            itemSelector,
            axis = 'y',
            canDrag = null,
            onDragStart = null,
            onMove = null,
            onDrop = null,
            onDragEnd = null,
            excludedDragSelectors = 'input, textarea, select, button, a, .item-delete-btn, .tag-remove-btn, .nook-action-btn, .nook-link-toggle, .nook-link-test-btn, .tops-add-btn, .top-add-form'
        } = options;

        let startX = 0;
        let startY = 0;
        let isDragging = false;
        let draggedItem = null;
        let dragClone = null;
        let dragPortal = null;
        let dragOffsetX = 0;
        let dragOffsetY = 0;
        let portalLeft = 0;
        let portalTop = 0;
        let hasMoved = false;
        let longPressTimer = null;
        let pointerType = 'mouse';

        let activePointerId = null;
        let lastSwapTime = 0;

        const startDraggingEngine = (clientX, clientY) => {
            if (!draggedItem || isDragging) return;
            isDragging = true;

            if (pointerType === 'touch' && activePointerId && draggedItem.setPointerCapture) {
                try { draggedItem.setPointerCapture(activePointerId); } catch(err) {}
            }

            // Container Query uyumluluğu için kart veya eşlikçi kart konteynerini baz alan portal oluştur
            const scopeContainer = draggedItem.closest('.companion-card') || draggedItem.closest('.tops-companion-card') || draggedItem.closest('.trophies-companion-card') || draggedItem.closest('.card-container');
            const cRect = scopeContainer ? scopeContainer.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
            portalLeft = cRect.left;
            portalTop = cRect.top;

            dragPortal = document.createElement('div');
            dragPortal.className = 'drag-clone-portal';
            dragPortal.style.cssText = `
                position: fixed;
                left: ${cRect.left}px;
                top: ${cRect.top}px;
                width: ${cRect.width}px;
                height: ${cRect.height}px;
                container-type: size;
                pointer-events: none;
                z-index: 100000;
                overflow: visible;
            `;

            const itemRect = draggedItem.getBoundingClientRect();
            dragOffsetX = clientX - itemRect.left;
            dragOffsetY = clientY - itemRect.top;

            // Havada süzülen görsel klon oluştur
            dragClone = draggedItem.cloneNode(true);
            dragClone.classList.add('is-drag-clone');
            dragClone.classList.remove('is-dragging', 'is-drag-placeholder', 'is-longpressed');
            dragClone.style.cssText = `
                position: absolute;
                left: ${clientX - dragOffsetX - portalLeft}px;
                top: ${clientY - dragOffsetY - portalTop}px;
                width: ${itemRect.width}px;
                height: ${itemRect.height}px;
                margin: 0;
                box-sizing: border-box;
            `;

            dragPortal.appendChild(dragClone);
            document.body.appendChild(dragPortal);

            // Listedeki asıl öğeyi yer tutucu (placeholder) yap
            draggedItem.classList.add('is-dragging', 'is-drag-placeholder');
            draggedItem.style.pointerEvents = 'none';
            document.body.classList.add('is-pointer-dragging');
            if (typeof onDragStart === 'function') onDragStart(draggedItem);
        };

        const onPointerDown = (e) => {
            if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            if (e.target.closest(excludedDragSelectors)) return;

            const item = e.target.closest(itemSelector);
            if (!item || !container.contains(item)) return;

            if (typeof canDrag === 'function' && !canDrag(item, e.target)) return;

            startX = e.clientX;
            startY = e.clientY;
            isDragging = false;
            hasMoved = false;
            draggedItem = item;
            pointerType = e.pointerType || 'mouse';

            activePointerId = e.pointerId;

            if (pointerType === 'touch') {
                // Mobilde basılı tutma (320ms long-press) ile başlat (erken pointer capture yapma, tıklamayı kesmesin)
                longPressTimer = setTimeout(() => {
                    longPressTimer = null;
                    if (!draggedItem) return;
                    draggedItem.classList.add('is-longpressed');
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                        try { navigator.vibrate(40); } catch(err) {}
                    }
                    startDraggingEngine(startX, startY);
                }, 320);
            }

            const onTouchMove = (ev) => {
                if (isDragging && ev.cancelable) {
                    ev.preventDefault();
                }
            };

            const onPointerCancel = (ev) => {
                if (isDragging) return; // Sürükleme başladıysa tarayıcı cancel'ına takılma
                onPointerUp(ev);
            };

            const cleanupWindowListeners = () => {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
                window.removeEventListener('pointercancel', onPointerCancel);
                window.removeEventListener('touchmove', onTouchMove);
            };
            container._activeDragCleanup = cleanupWindowListeners;

            window.addEventListener('pointermove', onPointerMove, { passive: false });
            window.addEventListener('pointerup', onPointerUp);
            window.addEventListener('pointercancel', onPointerCancel);
            if (pointerType === 'touch') {
                window.addEventListener('touchmove', onTouchMove, { passive: false });
            }
        };

        const onPointerMove = (e) => {
            if (!draggedItem) return;

            if (!isDragging) {
                const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
                if (pointerType === 'touch') {
                    // Mobilde parmak 10px'den fazla oynarsa basılı tutmayı iptal et (normal sayfa kaydırma devam eder)
                    if (dist > 10 && longPressTimer) {
                        clearTimeout(longPressTimer);
                        longPressTimer = null;
                    }
                    return;
                }
                if (dist > 4) {
                    startDraggingEngine(e.clientX, e.clientY);
                } else {
                    return;
                }
            }

            if (e.cancelable) e.preventDefault();

            // Havada süzülen klonun konumunu güncelle
            if (dragClone) {
                dragClone.style.left = (e.clientX - dragOffsetX - portalLeft) + 'px';
                dragClone.style.top = (e.clientY - dragOffsetY - portalTop) + 'px';
            }

            // Kenara yaklaşıldığında kaydırılabilir kapsayıcıyı otomatik yukarı/aşağı kaydır
            let scrollHost = container;
            while (scrollHost && scrollHost !== document.body && scrollHost !== document.documentElement) {
                const st = getComputedStyle(scrollHost);
                if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && scrollHost.scrollHeight > scrollHost.clientHeight + 2) {
                    break;
                }
                scrollHost = scrollHost.parentElement;
            }
            if (scrollHost && scrollHost !== document.body && scrollHost !== document.documentElement) {
                const sRect = scrollHost.getBoundingClientRect();
                const edge = 44;
                if (e.clientY < sRect.top + edge) {
                    scrollHost.scrollTop -= Math.max(4, Math.round((sRect.top + edge - e.clientY) * 0.35));
                } else if (e.clientY > sRect.bottom - edge) {
                    scrollHost.scrollTop += Math.max(4, Math.round((e.clientY - (sRect.bottom - edge)) * 0.35));
                }
            }

            const hit = document.elementFromPoint(e.clientX, e.clientY);
            if (!hit) return;

            const targetItem = hit.closest(itemSelector);
            if (targetItem && targetItem !== draggedItem && container.contains(targetItem)) {
                if (targetItem.closest('.tag-add-pill, .tops-add-btn, .top-add-form')) return;

                const now = Date.now();
                if (axis !== 'y' && now - lastSwapTime < 110) return;

                const box = targetItem.getBoundingClientRect();
                let insertAfter = false;
                if (axis === 'x') {
                    insertAfter = (e.clientX - box.left) > (box.width / 2);
                } else if (axis === 'y') {
                    insertAfter = (e.clientY - box.top) > (box.height / 2);
                } else {
                    const midX = box.left + box.width / 2;
                    const midY = box.top + box.height / 2;
                    insertAfter = e.clientY > midY || (Math.abs(e.clientY - midY) < box.height / 3 && e.clientX > midX);
                }

                if (insertAfter) {
                    if (targetItem.nextElementSibling === draggedItem) return;
                    targetItem.after(draggedItem);
                } else {
                    if (targetItem.previousElementSibling === draggedItem) return;
                    targetItem.before(draggedItem);
                }
                lastSwapTime = now;
                hasMoved = true;
                if (typeof onMove === 'function') onMove(draggedItem, targetItem);
            }
        };

        const onPointerUp = () => {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }

            if (typeof container._activeDragCleanup === 'function') {
                container._activeDragCleanup();
                container._activeDragCleanup = null;
            } else {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
            }

            if (dragPortal) {
                dragPortal.remove();
                dragPortal = null;
                dragClone = null;
            }

            if (draggedItem) {
                if (activePointerId && draggedItem.releasePointerCapture) {
                    try { draggedItem.releasePointerCapture(activePointerId); } catch(err) {}
                }
                draggedItem.style.pointerEvents = '';
                draggedItem.classList.remove('is-dragging', 'is-drag-placeholder', 'is-longpressed');
            }
            activePointerId = null;
            document.body.classList.remove('is-pointer-dragging');

            if (isDragging) {
                window._suruklemeBitti = Date.now();
                if (hasMoved && typeof onDrop === 'function') {
                    onDrop();
                }
                if (typeof onDragEnd === 'function') {
                    onDragEnd(hasMoved);
                }
            }

            draggedItem = null;
            isDragging = false;
        };

        container.addEventListener('pointerdown', onPointerDown);

        container._pointerSortableCleanup = () => {
            container.removeEventListener('pointerdown', onPointerDown);
            if (typeof container._activeDragCleanup === 'function') {
                container._activeDragCleanup();
                container._activeDragCleanup = null;
            } else {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
            }
            if (dragPortal) {
                dragPortal.remove();
                dragPortal = null;
                dragClone = null;
            }
        };
    },

    initTagRowSortable(stageEl, options) {
        if (!stageEl) return;
        if (stageEl._tagRowSortableCleanup) {
            stageEl._tagRowSortableCleanup();
            stageEl._tagRowSortableCleanup = null;
        }

        const {
            rowSelector,
            pillsContainerSelector = null,
            itemSelector,
            excludedDragSelectors = '.tag-remove-btn, .tag-picker-remove-btn, .tag-add-pill, input, button',
            maxPerRow = 4,
            canDrag = null,
            onDragStart = null,
            onDrop = null,
            onDragEnd = null
        } = options;

        let startX = 0, startY = 0;
        let isDragging = false, hasMoved = false;
        let draggedItem = null, dragClone = null, dragPortal = null;
        let dragOffsetX = 0, dragOffsetY = 0, portalLeft = 0, portalTop = 0;
        let longPressTimer = null, pointerType = 'mouse', activePointerId = null;
        let lastSwapTime = 0;

        const getPillsContainer = (rowEl) => {
            if (!rowEl) return null;
            return pillsContainerSelector ? (rowEl.querySelector(pillsContainerSelector) || rowEl) : rowEl;
        };

        const getRealPills = (containerEl) => {
            if (!containerEl) return [];
            return [...containerEl.querySelectorAll(itemSelector)].filter(el => !el.classList.contains('is-drag-clone'));
        };

        const syncDenseClasses = () => {
            stageEl.querySelectorAll(rowSelector).forEach(r => {
                const pc = getPillsContainer(r);
                const count = getRealPills(pc).length;
                if (pc) pc.classList.toggle('is-dense-row', count >= 4);
            });
        };

        const startDraggingEngine = (clientX, clientY) => {
            if (!draggedItem || isDragging) return;
            isDragging = true;

            if (pointerType === 'touch' && activePointerId && draggedItem.setPointerCapture) {
                try { draggedItem.setPointerCapture(activePointerId); } catch (err) {}
            }

            const scopeContainer = draggedItem.closest('.card-container') || draggedItem.closest('.tag-picker-panel');
            const cRect = scopeContainer ? scopeContainer.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
            portalLeft = cRect.left;
            portalTop = cRect.top;

            dragPortal = document.createElement('div');
            dragPortal.className = 'drag-clone-portal';
            dragPortal.style.cssText = `
                position: fixed;
                left: ${cRect.left}px;
                top: ${cRect.top}px;
                width: ${cRect.width}px;
                height: ${cRect.height}px;
                container-type: size;
                pointer-events: none;
                z-index: 100000;
                overflow: visible;
            `;

            const itemRect = draggedItem.getBoundingClientRect();
            dragOffsetX = clientX - itemRect.left;
            dragOffsetY = clientY - itemRect.top;

            dragClone = draggedItem.cloneNode(true);
            dragClone.classList.add('is-drag-clone');
            dragClone.classList.remove('is-dragging', 'is-drag-placeholder', 'is-longpressed');
            dragClone.style.cssText = `
                position: absolute;
                left: ${clientX - dragOffsetX - portalLeft}px;
                top: ${clientY - dragOffsetY - portalTop}px;
                width: ${itemRect.width}px;
                height: ${itemRect.height}px;
                margin: 0;
                box-sizing: border-box;
            `;

            dragPortal.appendChild(dragClone);
            document.body.appendChild(dragPortal);

            draggedItem.classList.add('is-dragging', 'is-drag-placeholder');
            draggedItem.style.pointerEvents = 'none';
            document.body.classList.add('is-pointer-dragging');
            if (typeof onDragStart === 'function') onDragStart(draggedItem);
        };

        const findTargetRow = (clientY) => {
            const rows = [...stageEl.querySelectorAll(rowSelector)];
            if (rows.length === 0) return null;
            if (rows.length === 1) return rows[0];

            let bestRow = rows[0];
            let bestDist = Infinity;
            rows.forEach(r => {
                const rect = r.getBoundingClientRect();
                if (clientY >= rect.top - 6 && clientY <= rect.bottom + 6) {
                    const mid = rect.top + rect.height / 2;
                    const dist = Math.abs(clientY - mid);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestRow = r;
                    }
                }
            });
            if (bestDist < Infinity) return bestRow;

            rows.forEach(r => {
                const rect = r.getBoundingClientRect();
                const dist = Math.abs(clientY - (rect.top + rect.height / 2));
                if (dist < bestDist) {
                    bestDist = dist;
                    bestRow = r;
                }
            });
            return bestRow;
        };

        const onPointerDown = (e) => {
            if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            if (e.target.closest(excludedDragSelectors)) return;

            const item = e.target.closest(itemSelector);
            if (!item || !stageEl.contains(item)) return;
            if (typeof canDrag === 'function' && !canDrag(item, e.target)) return;

            startX = e.clientX;
            startY = e.clientY;
            isDragging = false;
            hasMoved = false;
            draggedItem = item;
            pointerType = e.pointerType || 'mouse';
            activePointerId = e.pointerId;

            if (pointerType === 'touch') {
                longPressTimer = setTimeout(() => {
                    longPressTimer = null;
                    if (!draggedItem) return;
                    draggedItem.classList.add('is-longpressed');
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                        try { navigator.vibrate(40); } catch (err) {}
                    }
                    startDraggingEngine(startX, startY);
                }, 320);
            }

            const onTouchMove = (ev) => {
                if (isDragging && ev.cancelable) ev.preventDefault();
            };
            const onPointerCancel = (ev) => {
                if (isDragging) return;
                onPointerUp(ev);
            };

            const cleanupWindowListeners = () => {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
                window.removeEventListener('pointercancel', onPointerCancel);
                window.removeEventListener('touchmove', onTouchMove);
            };
            stageEl._activeTagDragCleanup = cleanupWindowListeners;

            window.addEventListener('pointermove', onPointerMove, { passive: false });
            window.addEventListener('pointerup', onPointerUp);
            window.addEventListener('pointercancel', onPointerCancel);
            if (pointerType === 'touch') {
                window.addEventListener('touchmove', onTouchMove, { passive: false });
            }
        };

        const onPointerMove = (e) => {
            if (!draggedItem) return;

            if (!isDragging) {
                const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
                if (pointerType === 'touch') {
                    if (dist > 10 && longPressTimer) {
                        clearTimeout(longPressTimer);
                        longPressTimer = null;
                    }
                    return;
                }
                if (dist > 4) {
                    startDraggingEngine(e.clientX, e.clientY);
                } else {
                    return;
                }
            }

            if (e.cancelable) e.preventDefault();

            if (dragClone) {
                dragClone.style.left = (e.clientX - dragOffsetX - portalLeft) + 'px';
                dragClone.style.top = (e.clientY - dragOffsetY - portalTop) + 'px';
            }

            const targetRow = findTargetRow(e.clientY);
            if (!targetRow) return;

            stageEl.querySelectorAll(rowSelector).forEach(r => {
                r.classList.toggle('is-drop-target', r === targetRow);
            });

            const targetContainer = getPillsContainer(targetRow);
            if (!targetContainer) return;

            const now = Date.now();
            const currentContainer = draggedItem.parentElement;
            const changingRow = currentContainer !== targetContainer;
            if (!changingRow && now - lastSwapTime < 90) return;

            const siblings = getRealPills(targetContainer).filter(el => el !== draggedItem);
            let insertBeforeEl = null;

            for (const sib of siblings) {
                const box = sib.getBoundingClientRect();
                const midX = box.left + box.width / 2;
                if (e.clientX < midX - 6) {
                    insertBeforeEl = sib;
                    break;
                }
            }

            const addPill = targetContainer.querySelector('.tag-add-pill');
            if (!insertBeforeEl && addPill) {
                insertBeforeEl = addPill;
            }

            const alreadyInPlace = changingRow
                ? false
                : (insertBeforeEl ? draggedItem.nextElementSibling === insertBeforeEl : (siblings.length === 0 || siblings[siblings.length - 1].nextElementSibling === draggedItem));

            if (!alreadyInPlace || changingRow) {
                if (insertBeforeEl) {
                    targetContainer.insertBefore(draggedItem, insertBeforeEl);
                } else {
                    targetContainer.appendChild(draggedItem);
                }

                // Satır başı maxPerRow (4) sınırı aşılırsa kenardaki etiketi diğer satıra kaydır
                const allRows = [...stageEl.querySelectorAll(rowSelector)];
                const updatedPills = getRealPills(targetContainer);
                if (updatedPills.length > maxPerRow && allRows.length > 1) {
                    const otherRow = allRows.find(r => r !== targetRow);
                    const otherContainer = getPillsContainer(otherRow);
                    if (otherContainer) {
                        const draggedIdx = updatedPills.indexOf(draggedItem);
                        const overflowEl = draggedIdx <= 1
                            ? updatedPills[updatedPills.length - 1]
                            : updatedPills[0];
                        if (overflowEl && overflowEl !== draggedItem) {
                            const otherAdd = otherContainer.querySelector('.tag-add-pill');
                            if (otherAdd) {
                                otherContainer.insertBefore(overflowEl, otherAdd);
                            } else {
                                otherContainer.appendChild(overflowEl);
                            }
                        }
                    }
                }

                syncDenseClasses();
                lastSwapTime = now;
                hasMoved = true;
            }
        };

        const onPointerUp = () => {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }

            if (typeof stageEl._activeTagDragCleanup === 'function') {
                stageEl._activeTagDragCleanup();
                stageEl._activeTagDragCleanup = null;
            } else {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
            }

            stageEl.querySelectorAll(rowSelector).forEach(r => r.classList.remove('is-drop-target'));

            if (dragPortal) {
                dragPortal.remove();
                dragPortal = null;
                dragClone = null;
            }

            if (draggedItem) {
                if (activePointerId && draggedItem.releasePointerCapture) {
                    try { draggedItem.releasePointerCapture(activePointerId); } catch (err) {}
                }
                draggedItem.style.pointerEvents = '';
                draggedItem.classList.remove('is-dragging', 'is-drag-placeholder', 'is-longpressed');
            }
            activePointerId = null;
            document.body.classList.remove('is-pointer-dragging');

            if (isDragging) {
                window._suruklemeBitti = Date.now();
                const rowsData = [...stageEl.querySelectorAll(rowSelector)].map(r => {
                    const pc = getPillsContainer(r);
                    return getRealPills(pc).map(p => p.dataset.tag).filter(Boolean);
                });
                if (hasMoved && typeof onDrop === 'function') {
                    onDrop(rowsData);
                }
                if (typeof onDragEnd === 'function') {
                    onDragEnd(hasMoved, rowsData);
                }
            }

            draggedItem = null;
            isDragging = false;
        };

        stageEl.addEventListener('pointerdown', onPointerDown);

        stageEl._tagRowSortableCleanup = () => {
            stageEl.removeEventListener('pointerdown', onPointerDown);
            if (typeof stageEl._activeTagDragCleanup === 'function') {
                stageEl._activeTagDragCleanup();
                stageEl._activeTagDragCleanup = null;
            } else {
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
            }
            if (dragPortal) {
                dragPortal.remove();
                dragPortal = null;
                dragClone = null;
            }
        };
    },
    // #endregion

    domElemanlariniOlustur() {
        // 1. Action Bar Enjeksiyonu
        if (!document.getElementById('edit-action-bar')) {
            const bar = document.createElement('div');
            bar.id = 'edit-action-bar';
            bar.className = 'edit-action-bar';
            bar.innerHTML = `
                <div class="edit-action-btns">
                    <button type="button" id="edit-cancel-btn" class="edit-bar-btn cancel-btn">Sıfırla</button>
                    <button type="button" id="edit-save-btn" class="edit-bar-btn save-btn">Kaydet</button>
                </div>
            `;
            document.body.appendChild(bar);
        }

        if (this.Appearance) {
            this.Appearance.init();
        }

        // 2. Cropper Modal Enjeksiyonu
        if (!document.getElementById('cropper-modal')) {
            const modal = document.createElement('div');
            modal.id = 'cropper-modal';
            modal.className = 'image-cropper-modal';
            modal.innerHTML = `
                <div class="cropper-backdrop" id="cropper-modal-backdrop"></div>
                <div class="cropper-box">
                    <div class="cropper-header">
                        <h3 class="cropper-title" id="cropper-title">Görsel Düzenle</h3>
                    </div>
                    <div class="cropper-image-wrapper">
                        <img id="cropper-image" src="" alt="Kırpılacak Görsel">
                    </div>
                    <div class="cropper-footer">
                        <div class="cropper-footer-tools">
                            <button type="button" class="cropper-tool-btn" id="cropper-rotate-btn" title="90° Saat Yönünde Döndür" aria-label="90 Derece Döndür">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21.5 2v6h-6"></path>
                                    <path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19"></path>
                                </svg>
                            </button>
                            <button type="button" class="cropper-tool-btn" id="cropper-flip-x" title="Yatay Çevir (Aynala)" aria-label="Yatay Aynala">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3"></path>
                                    <path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"></path>
                                    <line x1="12" y1="2" x2="12" y2="22" stroke-dasharray="3 3"></line>
                                </svg>
                            </button>
                            <button type="button" class="cropper-tool-btn" id="cropper-reset-btn" title="Orijinal Haline Sıfırla" aria-label="Sıfırla">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path>
                                    <path d="M21 3v5h-5"></path>
                                    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path>
                                    <path d="M3 21v-5h5"></path>
                                </svg>
                            </button>
                        </div>
                        <div class="cropper-footer-actions">
                            <button type="button" class="form-btn-sm form-btn-cancel" id="cropper-cancel-btn">Vazgeç</button>
                            <button type="button" class="form-btn-sm form-btn-submit" id="cropper-save-btn">Yükle</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // 3. Gizli Dosya Girişleri
        if (!document.getElementById('banner-file-input')) {
            const bannerInput = document.createElement('input');
            bannerInput.type = 'file';
            bannerInput.id = 'banner-file-input';
            bannerInput.accept = 'image/*';
            bannerInput.style.display = 'none';
            document.body.appendChild(bannerInput);
        }

        if (!document.getElementById('pfp-file-input')) {
            const pfpInput = document.createElement('input');
            pfpInput.type = 'file';
            pfpInput.id = 'pfp-file-input';
            pfpInput.accept = 'image/*';
            pfpInput.style.display = 'none';
            document.body.appendChild(pfpInput);
        }

        // 4. Toast Bildirim Kutusu
        if (!document.getElementById('nook-toast')) {
            const toast = document.createElement('div');
            toast.id = 'nook-toast';
            toast.className = 'nook-toast';
            document.body.appendChild(toast);
        }

        // 6. Etiket Seçici Modalı (Tag Picker Modal)
        if (!document.getElementById('tag-picker-modal')) {
            const tagModal = document.createElement('div');
            tagModal.id = 'tag-picker-modal';
            tagModal.className = 'tag-picker-modal';
            tagModal.innerHTML = `
                <div class="tag-picker-backdrop" id="tag-picker-backdrop"></div>
                <div class="tag-picker-panel">
                    <div class="tag-picker-header">
                        <div>
                            <h3 class="tag-picker-title">Etiket Ekle &amp; Düzenle</h3>
                            <p class="tag-picker-desc">Seni anlatan kelimeleri doğrudan yazıp ekle (En fazla 6 etiket).</p>
                        </div>
                        <button type="button" class="tag-picker-close" id="tag-picker-close">&times;</button>
                    </div>
                    <div class="tag-custom-compose">
                        <div class="tag-custom-input-row">
                            <div class="tag-custom-input-wrap">
                                <input type="text" id="tag-search-input" class="tag-custom-input" placeholder="Kendi etiketini yaz..." maxlength="20" autocomplete="off">
                                <span class="tag-search-count" id="tagSearchCount">0/20</span>
                            </div>
                            <button type="button" class="tag-custom-add-btn" id="tag-add-submit-btn" disabled>Ekle</button>
                        </div>
                        <p class="tag-custom-hint">Örn: Tasarımcı, Indie Dev, Gece Kuşu, FPS, Fotoğraf...</p>
                    </div>
                    <div class="tag-picker-stage" id="tagPickerStage" style="display: none;"></div>
                </div>
            `;
            document.body.appendChild(tagModal);
        }

        // 7. Blok Silme Onay Modalı (Delete Block Modal)
        if (!document.getElementById('block-delete-modal')) {
            const blockModal = document.createElement('div');
            blockModal.id = 'block-delete-modal';
            blockModal.className = 'block-delete-modal';
            blockModal.innerHTML = `
                <div class="block-delete-backdrop" id="block-delete-backdrop"></div>
                <div class="block-delete-panel">
                    <div class="block-delete-icon-box">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </div>
                    <div class="block-delete-content">
                        <h3 class="block-delete-title" id="block-delete-title">Bloğu Sil</h3>
                        <p class="block-delete-desc" id="block-delete-desc">Bu bloğu ve içindeki tüm içerikleri kaldırmak istediğinizden emin misiniz?</p>
                    </div>
                    <div class="block-delete-actions">
                        <button type="button" class="block-delete-btn cancel" id="block-delete-cancel">İptal</button>
                        <button type="button" class="block-delete-btn confirm" id="block-delete-confirm">Bloğu Sil</button>
                    </div>
                </div>
            `;
            document.body.appendChild(blockModal);
        }

        // 8. Tops Kategori Ayarları Modalı (Tops Setup Modal)
        if (!document.getElementById('tops-setup-modal')) {
            const topsModal = document.createElement('div');
            topsModal.id = 'tops-setup-modal';
            topsModal.className = 'tops-setup-modal';
            topsModal.innerHTML = `
                <div class="tops-modal-backdrop" id="tops-setup-backdrop"></div>
                <div class="tops-modal-panel">
                    <div class="tops-modal-header">
                        <h3 class="tops-modal-title" id="tops-setup-title">Listeyi Düzenle</h3>
                        <button type="button" class="tops-modal-close" id="tops-setup-close">&times;</button>
                    </div>

                    <div class="tops-form-group" id="tops-type-group">
                        <label class="tops-form-label">Kategori Türü</label>
                        <div class="tops-type-grid" id="tops-type-grid">
                            <button type="button" class="tops-type-btn is-active" data-type="film">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect><line x1="7" y1="2" x2="7" y2="22"></line><line x1="17" y1="2" x2="17" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="2" y1="7" x2="7" y2="7"></line><line x1="2" y1="17" x2="7" y2="17"></line><line x1="17" y1="17" x2="22" y2="17"></line><line x1="17" y1="7" x2="22" y2="7"></line></svg>
                                <span>Film</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="dizi">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>
                                <span>Dizi</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="oyun">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line><rect x="2" y="6" width="20" height="12" rx="2"></rect></svg>
                                <span>Oyun</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="anime">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
                                <span>Anime</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="karakter">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                                <span>Karakter</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="kitap">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                                <span>Kitap</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="muzik">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                                <span>Müzik</span>
                            </button>
                        </div>
                    </div>

                    <div class="tops-form-group">
                        <label class="tops-form-label" for="tops-name-input">Liste İsmi</label>
                        <input type="text" id="tops-name-input" class="tops-form-input" placeholder="Örn: Favori Filmlerim, Favori Şarkılarım" maxlength="32">
                    </div>

                    <div class="tops-form-group">
                        <label class="tops-form-label" for="tops-link-url-input">Harici Bağlantı (URL)</label>
                        <input type="url" id="tops-link-url-input" class="tops-form-input" placeholder="https://letterboxd.com/kullanici, open.spotify.com vb.">
                    </div>

                    <div class="tops-form-footer">
                        <button type="button" class="tops-modal-delete-btn" id="tops-delete-btn" title="Bu listeyi kaldır">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                            <span>Listeyi Sil</span>
                        </button>
                        <div class="tops-form-footer-right">
                            <button type="button" class="form-btn-sm form-btn-cancel" id="tops-setup-cancel">İptal</button>
                            <button type="button" class="form-btn-sm form-btn-submit" id="tops-setup-save">Kaydet</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(topsModal);
        }

        // 9. İçerik Arama Modalı (Media Search Modal)
        if (!document.getElementById('tops-search-modal')) {
            const searchModal = document.createElement('div');
            searchModal.id = 'tops-search-modal';
            searchModal.className = 'tops-search-modal';
            searchModal.innerHTML = `
                <div class="tops-modal-backdrop" id="tops-search-backdrop"></div>
                <div class="tops-modal-panel">
                    <div class="tops-modal-header">
                        <div>
                            <h3 class="tops-modal-title" id="tops-search-title">İçerik Ara</h3>
                            <p class="tops-modal-desc" id="tops-search-desc">Eklemek istediğiniz yapımı aratın ve listeden seçin.</p>
                        </div>
                        <button type="button" class="tops-modal-close" id="tops-search-close">&times;</button>
                    </div>

                    <div class="tag-search-box">
                        <span class="tag-search-icon">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </span>
                        <input type="text" id="tops-search-input" class="tag-search-input" placeholder="Film adı yazın..." autocomplete="off">
                    </div>

                    <div class="tops-search-results" id="tops-search-results">
                        <div class="tops-search-empty">Aramak için bir isim yazın...</div>
                    </div>
                </div>
            `;
            document.body.appendChild(searchModal);
        }

        // 9.5. Alan Yönetimi Modalı (Gaming / Widgets / Trophies / Showcase)
        // trophy-picker-modal sınıfını paylaşır: backdrop, panel animasyonu, ESC ve swipe kilidi ortak çalışır
        if (!document.getElementById('section-manager-modal')) {
            const sectionModal = document.createElement('div');
            sectionModal.id = 'section-manager-modal';
            sectionModal.className = 'trophy-picker-modal section-manager-modal';
            sectionModal.setAttribute('role', 'dialog');
            sectionModal.setAttribute('aria-modal', 'true');
            sectionModal.setAttribute('aria-labelledby', 'section-manager-title');
            sectionModal.innerHTML = `
                <div class="trophy-picker-backdrop" id="section-manager-backdrop"></div>
                <div class="trophy-picker-panel section-picker-panel">
                    <div class="section-picker-header">
                        <div>
                            <h3 class="section-picker-title" id="section-manager-title">Alanları Yönet</h3>
                            <p class="section-picker-desc">Profilinde göstermek istediğin alanları ekle veya kaldır.</p>
                        </div>
                        <button type="button" class="section-picker-close" id="section-manager-close" aria-label="Kapat">&times;</button>
                    </div>
                    <div class="section-picker-list" id="sectionManagerList"></div>
                </div>
            `;
            document.body.appendChild(sectionModal);
        }

        // 10. Oyun Seçici Modalı (Gaming Picker Modal)
        if (!document.getElementById('trophy-picker-modal')) {
            const trophyModal = document.createElement('div');
            trophyModal.id = 'trophy-picker-modal';
            trophyModal.className = 'trophy-picker-modal';
            trophyModal.innerHTML = `
                <div class="trophy-picker-backdrop" id="trophy-picker-backdrop"></div>
                <div class="trophy-picker-panel section-picker-panel">
                    <div class="section-picker-header">
                        <div>
                            <h3 class="section-picker-title">Oyun Ekle</h3>
                            <p class="section-picker-desc">Profilinde sergilemek istediğin rekabetçi oyunu seç.</p>
                        </div>
                        <button type="button" class="section-picker-close" id="trophy-picker-close">&times;</button>
                    </div>
                    <div class="trophy-picker-search-bar">
                        <div class="trophy-search-input-wrap">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                            <input type="text" id="trophyPickerSearchInput" class="trophy-search-input" placeholder="Oyun ara (Valorant, LoL, CS2, FACEIT, TFT, Brawlhalla)..." autocomplete="off" spellcheck="false">
                            <button type="button" id="trophyPickerSearchClear" class="trophy-search-clear-btn" title="Aramayı Temizle">&times;</button>
                        </div>
                    </div>
                    <div class="section-picker-list" id="trophyPickerList"></div>
                </div>
            `;
            document.body.appendChild(trophyModal);
        }
    }
};

// #region 1.5: GÖRÜNÜM & TEMA DÜZENLEME KONTROLCÜSÜ (APPEARANCE & THEME MANAGER)
EditManager.Appearance = {
    previewPicker: null,
    previewBarEl: null,
    previewCallbacks: null,
    isPreviewActive: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;

        this.previewBarEl = document.getElementById('theme-preview-bar');
        this._bindPreviewControls();
    },

    ac() {
        if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.ac === 'function') {
            ThemeMarket.ac();
        }
    },

    kapat() {
        if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.kapat === 'function') {
            ThemeMarket.kapat({ force: true });
        }
    },

    // 7 İmza Renk ve Küratör İsim Lookup Haritası
    CURATED_COLORS: {
        '#a855f7': 'Void Violet',
        '#e03131': 'Blood Obsidian',
        '#2f9e44': 'Cyber Emerald',
        '#f59f00': 'Amber Gold',
        '#3b5bdb': 'Sapphire Abyss',
        '#1098ad': 'Electric Cyan',
        '#f4f4f5': 'Titanium Monocle'
    },

    _createColorPicker({ svPad, svThumb, hueBar, hueThumb, hexInput, previewDot, onColorChange }) {
        if (!svPad || !hueBar) return null;

        let hsv = { h: 270, s: 0.65, v: 0.97 };

        const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

        const hsvToHex = (h, s, v) => {
            const c = v * s;
            const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            const m = v - c;
            let r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; }
            else if (h < 120) { r = x; g = c; }
            else if (h < 180) { g = c; b = x; }
            else if (h < 240) { g = x; b = c; }
            else if (h < 300) { r = x; b = c; }
            else { r = c; b = x; }
            const toHex = n => Math.round((n + m) * 255).toString(16).padStart(2, '0');
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        };

        const hexToHsv = (hex) => {
            if (!hex || typeof hex !== 'string') return null;
            const clean = hex.trim().replace(/^#/, '');
            if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
            const r = parseInt(clean.slice(0, 2), 16) / 255;
            const g = parseInt(clean.slice(2, 4), 16) / 255;
            const b = parseInt(clean.slice(4, 6), 16) / 255;
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const d = max - min;
            let h = 0;
            if (d !== 0) {
                if (max === r) h = ((g - b) / d) % 6;
                else if (max === g) h = (b - r) / d + 2;
                else h = (r - g) / d + 4;
                h *= 60;
                if (h < 0) h += 360;
            }
            const s = max === 0 ? 0 : d / max;
            return { h, s, v: max };
        };

        const renderUI = (hexOverride = null) => {
            const hex = hexOverride || hsvToHex(hsv.h, hsv.s, hsv.v);
            svPad.style.backgroundColor = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;
            if (svThumb) {
                svThumb.style.left = `${(hsv.s * 100).toFixed(2)}%`;
                svThumb.style.top = `${((1 - hsv.v) * 100).toFixed(2)}%`;
            }
            if (hueThumb) {
                hueThumb.style.left = `${((hsv.h / 360) * 100).toFixed(2)}%`;
            }
            if (previewDot) {
                previewDot.style.background = hex;
            }
            if (hexInput && document.activeElement !== hexInput) {
                hexInput.value = hex.toUpperCase();
            }
            return hex;
        };

        // Adaptive Throttle: hızlı sürüklemede ~36ms, yavaş ince ayarda anlık rAF tepkisi
        let rafId = null;
        let throttleTimer = null;
        let lastEmitTime = 0;
        let lastPointer = { x: 0, y: 0, t: 0 };
        let pendingHex = null;

        const flushEmit = () => {
            if (pendingHex && typeof onColorChange === 'function') {
                const hex = pendingHex;
                pendingHex = null;
                lastEmitTime = performance.now();
                onColorChange(hex);
            }
        };

        const scheduleEmit = (hex, clientX, clientY, immediate = false) => {
            pendingHex = hex;
            if (immediate) {
                if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
                if (throttleTimer) { clearTimeout(throttleTimer); throttleTimer = null; }
                flushEmit();
                return;
            }

            const now = performance.now();
            const dt = Math.max(1, now - lastPointer.t);
            const dist = Math.hypot(clientX - lastPointer.x, clientY - lastPointer.y);
            const speed = dist / dt;
            lastPointer = { x: clientX, y: clientY, t: now };

            const elapsed = now - lastEmitTime;
            if (speed > 0.35 && elapsed < 36) {
                if (!throttleTimer) {
                    throttleTimer = setTimeout(() => {
                        throttleTimer = null;
                        flushEmit();
                    }, 36 - elapsed);
                }
                return;
            }

            if (throttleTimer) { clearTimeout(throttleTimer); throttleTimer = null; }
            if (!rafId) {
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    flushEmit();
                });
            }
        };

        const bindDrag = (el, onMove) => {
            let activePointerId = null;

            el.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.preventDefault();
                e.stopPropagation();
                activePointerId = e.pointerId;
                try { el.setPointerCapture(e.pointerId); } catch (_) {}
                lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
                onMove(e, true);
            });
            el.addEventListener('pointermove', (e) => {
                if (activePointerId === null || e.pointerId !== activePointerId) return;
                e.preventDefault();
                onMove(e, false);
            });
            const endDrag = (e) => {
                if (activePointerId === null || e.pointerId !== activePointerId) return;
                activePointerId = null;
                try {
                    if (el.hasPointerCapture(e.pointerId)) {
                        el.releasePointerCapture(e.pointerId);
                    }
                } catch (_) {}
                onMove(e, true);
            };
            el.addEventListener('pointerup', endDrag);
            el.addEventListener('pointercancel', endDrag);
        };

        bindDrag(svPad, (e, immediate) => {
            const rect = svPad.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            hsv.s = clamp((e.clientX - rect.left) / rect.width, 0, 1);
            hsv.v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
            const hex = renderUI();
            scheduleEmit(hex, e.clientX, e.clientY, immediate);
        });

        bindDrag(hueBar, (e, immediate) => {
            const rect = hueBar.getBoundingClientRect();
            if (!rect.width) return;
            hsv.h = clamp((e.clientX - rect.left) / rect.width, 0, 1) * 360;
            const hex = renderUI();
            scheduleEmit(hex, e.clientX, e.clientY, immediate);
        });

        if (hexInput) {
            hexInput.addEventListener('input', () => {
                const raw = hexInput.value.trim();
                const normalized = raw.startsWith('#') ? raw : `#${raw}`;
                const parsed = hexToHsv(normalized);
                if (parsed) {
                    hsv = parsed;
                    const hex = renderUI(normalized.toLowerCase());
                    if (typeof onColorChange === 'function') onColorChange(hex);
                }
            });
            hexInput.addEventListener('blur', () => {
                hexInput.value = hsvToHex(hsv.h, hsv.s, hsv.v).toUpperCase();
            });
        }

        renderUI();

        return {
            setHex(hex) {
                const parsed = hexToHsv(hex);
                if (!parsed) return;
                hsv = parsed;
                renderUI(hex.trim().toLowerCase());
            }
        };
    },

    _bindPreviewControls() {
        const modeBtn = document.getElementById('preview-mode-toggle');
        const colorBtn = document.getElementById('preview-color-btn');
        const popover = document.getElementById('preview-color-popover');
        const swatchesEl = document.getElementById('preview-popover-swatches');

        if (modeBtn) {
            modeBtn.onclick = (e) => {
                e.stopPropagation();
                if (!this.previewCallbacks) return;
                const nextMode = this.previewCallbacks.mode === 'light' ? 'dark' : 'light';
                this.previewCallbacks.mode = nextMode;
                this._syncPreviewControlsUI();
                this.previewCallbacks.onModeChange?.(nextMode);
            };
        }

        if (colorBtn && popover) {
            colorBtn.onclick = (e) => {
                e.stopPropagation();
                const isOpen = popover.classList.toggle('is-open');
                colorBtn.setAttribute('aria-expanded', String(isOpen));
                popover.setAttribute('aria-hidden', String(!isOpen));
            };

            document.addEventListener('pointerdown', (e) => {
                if (!popover.classList.contains('is-open')) return;
                if (e.button === 2 || (!popover.contains(e.target) && !colorBtn.contains(e.target))) {
                    this.closePreviewColorPopover();
                }
            });

            document.addEventListener('contextmenu', () => {
                if (popover.classList.contains('is-open')) {
                    this.closePreviewColorPopover();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && popover.classList.contains('is-open')) {
                    this.closePreviewColorPopover();
                }
            });
        }

        if (swatchesEl) {
            swatchesEl.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    if (!this.previewCallbacks) return;
                    const c = btn.dataset.color;
                    this.previewCallbacks.color = c;
                    this._syncPreviewControlsUI();
                    this.previewCallbacks.onColorChange?.(c, btn.dataset.name);
                };
            });
        }

        this.previewPicker = this._createColorPicker({
            svPad: document.getElementById('preview-sv-pad'),
            svThumb: document.getElementById('preview-sv-thumb'),
            hueBar: document.getElementById('preview-hue-bar'),
            hueThumb: document.getElementById('preview-hue-thumb'),
            hexInput: document.getElementById('preview-hex-input'),
            previewDot: document.getElementById('preview-picker-dot'),
            onColorChange: (hex) => {
                if (!this.previewCallbacks) return;
                this.previewCallbacks.color = hex;
                this._syncPreviewControlsUI(false);
                this.previewCallbacks.onColorChange?.(hex, null);
            }
        });

        const eyedropperBtn = document.getElementById('preview-eyedropper-btn');
        const nativeColorInput = document.getElementById('preview-native-color-input');
        const applyPickedColor = (hex) => {
            if (!hex || !this.previewCallbacks) return;
            this.previewCallbacks.color = hex;
            this.previewPicker?.setHex(hex);
            this._syncPreviewControlsUI(false);
            this.previewCallbacks.onColorChange?.(hex, null);
        };

        if (nativeColorInput) {
            const syncNativeValue = (e) => {
                e.stopPropagation();
                this.closePreviewColorPopover();
                nativeColorInput.value = (this.previewCallbacks?.color || '#a855f7').slice(0, 7);
            };
            nativeColorInput.addEventListener('pointerdown', syncNativeValue);
            nativeColorInput.addEventListener('click', syncNativeValue);
        }

        if (eyedropperBtn) {
            eyedropperBtn.onclick = async (e) => {
                e.stopPropagation();
                if (typeof window.EyeDropper === 'function') {
                    let showedEscHint = false;
                    const escHintKey = 'nook_eyedropper_esc_hint_shown';
                    try {
                        if (!sessionStorage.getItem(escHintKey) && typeof window.toastBildirimiGoster === 'function') {
                            sessionStorage.setItem(escHintKey, '1');
                            window.toastBildirimiGoster('Çıkmak için ESC tuşuna basabilirsin.', 2600, 'info');
                            showedEscHint = true;
                        }
                    } catch (_) {
                        if (typeof window.toastBildirimiGoster === 'function') {
                            window.toastBildirimiGoster('Çıkmak için ESC tuşuna basabilirsin.', 2600, 'info');
                            showedEscHint = true;
                        }
                    }
                    try {
                        const result = await new window.EyeDropper().open();
                        if (result?.sRGBHex) applyPickedColor(result.sRGBHex);
                    } catch (_) {
                        // Kullanıcı ESC ile iptal ettiğinde sessizce çık
                    } finally {
                        if (showedEscHint) {
                            const toast = document.getElementById('nook-toast');
                            if (toast) {
                                clearTimeout(toast._timeout);
                                toast.classList.remove('is-visible');
                            }
                        }
                    }
                    return;
                }
                if (nativeColorInput) {
                    nativeColorInput.value = (this.previewCallbacks?.color || '#a855f7').slice(0, 7);
                    nativeColorInput.click();
                }
            };
        }

        if (nativeColorInput) {
            const onNativeColorPicked = (e) => {
                applyPickedColor(e.target.value);
            };
            nativeColorInput.addEventListener('input', onNativeColorPicked);
            nativeColorInput.addEventListener('change', onNativeColorPicked);
        }
    },

    _syncPreviewControlsUI(syncPicker = true) {
        if (!this.previewCallbacks) return;
        const { mode, color } = this.previewCallbacks;
        const modeIcon = document.getElementById('preview-mode-icon');
        if (modeIcon) modeIcon.textContent = mode === 'light' ? '☀️' : '🌙';

        const colorDot = document.getElementById('preview-color-dot');
        if (colorDot && color) colorDot.style.background = color;

        const normalized = (color || '').trim().toLowerCase();
        const swatchesEl = document.getElementById('preview-popover-swatches');
        if (swatchesEl) {
            swatchesEl.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.color.toLowerCase() === normalized);
            });
        }

        if (syncPicker && this.previewPicker && color) {
            this.previewPicker.setHex(color);
        }
    },

    setupPreviewControls({ mode = 'dark', color = '#a855f7', onModeChange, onColorChange }) {
        this.previewCallbacks = { mode, color, onModeChange, onColorChange };
        this.closePreviewColorPopover();
        this._syncPreviewControlsUI(true);
    },

    closePreviewColorPopover() {
        const popover = document.getElementById('preview-color-popover');
        const colorBtn = document.getElementById('preview-color-btn');
        if (popover) {
            popover.classList.remove('is-open');
            popover.setAttribute('aria-hidden', 'true');
        }
        if (colorBtn) {
            colorBtn.setAttribute('aria-expanded', 'false');
        }
    },

    freezeEditMode() {
        this.isPreviewActive = true;
        this._actualOwner = (typeof isOwner !== 'undefined' && isOwner);

        // Global isOwner'ı false yap (ziyaretçi moduna geç)
        if (typeof isOwner !== 'undefined') {
            isOwner = false;
        }

        // Body'den owner ve düzenleme sınıflarını temizle
        document.body.classList.remove('is-owner', 'global-edit-mode', 'has-unsaved-changes');

        // Küresel işlem çubuğunu (Kaydet / Sıfırla) gizle
        const actionBar = document.getElementById('edit-action-bar');
        if (actionBar) actionBar.style.display = 'none';

        // Vitrindeki hover sınıflarını ve başlıkları temizle
        const nameEl = document.getElementById('profileName');
        const titleEl = document.getElementById('profileTitle');
        const bioEl = document.getElementById('profileBio');
        if (nameEl) {
            nameEl.classList.remove('editable-hover', 'is-input-active');
            nameEl.removeAttribute('title');
        }
        if (titleEl) {
            titleEl.classList.remove('editable-hover', 'is-input-active');
            titleEl.removeAttribute('title');
        }
        if (bioEl) {
            bioEl.classList.remove('editable-hover', 'is-input-active');
            bioEl.removeAttribute('title');
        }

        // Sahnedeki kamera butonlarını ve tüm ekleme butonlarını kaldır
        document.querySelectorAll('.image-edit-overlay, .view-add-btn, .tag-add-pill, .tag-remove-btn').forEach(ov => ov.remove());

        // RenderEngine'i saf ziyaretçi modunda çiz (isOwner=false olduğu için tüm düzenleme UI'ı temizlenir)
        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            if (kartVerisi?.tops) RenderEngine.companionCiz(kartVerisi.tops);
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }
    },

    unfreezeEditMode() {
        this.isPreviewActive = false;

        // Önizleme bitince sahibe özel "+" alan flag'ini yeniden değerlendir
        setTimeout(() => { if (typeof SectionManager !== 'undefined') SectionManager.flaglariGuncelle(kartVerisi); }, 0);

        // Global isOwner'ı eski durumuna getir
        if (this._actualOwner) {
            isOwner = true;
        }

        if (typeof isOwner !== 'undefined' && isOwner) {
            document.body.classList.add('is-owner', 'global-edit-mode');

            // #edit-action-bar inline display'ini kesinlikle temizle (CSS akışına döndür)
            const actionBar = document.getElementById('edit-action-bar');
            if (actionBar) {
                actionBar.style.display = '';
            }

            const userDropdown = document.getElementById('profile-user-dropdown');
            if (userDropdown) {
                userDropdown.style.display = '';
            }

            if (EditManager.state && EditManager.state.hasUnsavedChanges) {
                document.body.classList.add('has-unsaved-changes');
            } else {
                document.body.classList.remove('has-unsaved-changes');
            }

            // Sahip modunda RenderEngine ve EditManager'ı yeniden bağla
            if (typeof RenderEngine !== 'undefined') {
                RenderEngine.vitrinCiz(kartVerisi);
                RenderEngine.linklerCiz(kartVerisi);
                if (kartVerisi?.tops) RenderEngine.companionCiz(kartVerisi.tops);
                if (typeof RenderEngine.trophiesCiz === 'function') {
                    RenderEngine.trophiesCiz(kartVerisi);
                }
            }

            if (typeof EditManager !== 'undefined') {
                EditManager.Vitrin?.init();
                EditManager.Media?.overlayleriYerlestir();
            }
        }
    }
};
// #endregion

// #region 2: KÜRESEL İŞLEM ÇUBUĞU VE VERİ KAYIT (GLOBAL ACTIONS & SUPABASE SAVE)
EditManager.Global = {
    init() {
        const cancelBtn = document.getElementById('edit-cancel-btn');
        const saveBtn = document.getElementById('edit-save-btn');

        if (cancelBtn) cancelBtn.addEventListener('click', () => this.sifirla());
        if (saveBtn) saveBtn.addEventListener('click', () => this.kaydet());

        window.addEventListener('beforeunload', (e) => {
            if (EditManager.state.hasUnsavedChanges) {
                e.preventDefault();
                e.returnValue = '';
            }
        });
    },

    getTemizVeri(veri) {
        if (!veri) return null;
        const front = veri.front_data || {};
        const links = (Array.isArray(veri.links) && veri.links.length > 0)
            ? veri.links
                .filter(l => l && typeof l === 'object' && l.url && typeof l.url === 'string' && l.url.trim() !== '')
                .map(l => {
                    const fallbackName = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.extractDomainName === 'function')
                        ? RenderEngine.extractDomainName(l.url)
                        : 'Bağlantı';
                    const temizIsim = (l.baslik || l.isim || fallbackName).trim().slice(0, 15);
                    return {
                        baslik: temizIsim,
                        isim: temizIsim,
                        url: l.url.trim()
                    };
                })
            : null;
        let tops = null;
        if (veri.tops && Array.isArray(veri.tops.listeler) && veri.tops.listeler.length > 0) {
            const temizListeler = veri.tops.listeler.map((l, lIdx) => {
                const ogeler = Array.isArray(l.ogeler) ? l.ogeler : [];
                return {
                    id: l.id || ('list_' + (lIdx + 1)),
                    kategori: l.kategori || 'Favorilerim',
                    tur: l.tur || 'film',
                    harici_link: (l.harici_link && l.harici_link.url) ? {
                        baslik: l.harici_link.baslik || 'Harici Profil →',
                        url: l.harici_link.url
                    } : null,
                    ogeler: ogeler.slice(0, 3).map((item, idx) => ({
                        id: item.id || item.kimlik || ('top_' + (idx + 1)),
                        baslik: item.baslik || '',
                        aciklama: item.aciklama || '',
                        afis_url: item.afis_url || item.gorsel_url || null,
                        yil: item.yil || null,
                        skor: item.skor || null,
                        yonetmen: item.yonetmen || null,
                        yayinci: item.yayinci || null,
                        studyo: item.studyo || null,
                        seri: item.seri || null,
                        yazar: item.yazar || null
                    }))
                };
            });

            tops = {
                aktifListeId: veri.tops.aktifListeId || temizListeler[0]?.id || null,
                listeler: temizListeler
            };
        }
        const gaming = (Array.isArray(veri.gaming) && veri.gaming.length > 0) ? veri.gaming : null;
        let trophies = null;
        if (Array.isArray(veri.trophies) && veri.trophies.length > 0) {
            trophies = veri.trophies;
        } else if (veri.trophies && typeof veri.trophies === 'object' && Object.keys(veri.trophies).length > 0) {
            trophies = veri.trophies;
        }
        const widgets = (Array.isArray(veri.widgets) && veri.widgets.length > 0) ? veri.widgets : null;
        const theme_config = veri.theme_config || {};
        const kullanici_notlari = (veri.kullanici_notlari && typeof veri.kullanici_notlari === 'object') ? veri.kullanici_notlari : {};
        return {
            front_data: front,
            links,
            tops,
            gaming,
            trophies,
            widgets,
            theme_config,
            kullanici_notlari
        };
    },

    _degisiklikTimer: null,

    degisiklikYapildiDebounced(delay = 200) {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = setTimeout(() => {
            this._degisiklikTimer = null;
            this.degisiklikYapildi();
        }, delay);
    },

    degisiklikYapildi() {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = null;

        if (EditManager.state.orijinalVeri) {
            const guncelVeri = this.getTemizVeri(kartVerisi);
            const orijVeri = this.getTemizVeri(EditManager.state.orijinalVeri);

            // aktifListeId sadece görüntülenen sekmedir; içerik karşılaştırmasında fark yaratmasın
            if (guncelVeri?.tops && orijVeri?.tops) {
                orijVeri.tops.aktifListeId = guncelVeri.tops.aktifListeId;
            }

            const guncelStr = JSON.stringify(guncelVeri);
            const orijStr = JSON.stringify(orijVeri);
            EditManager.state.hasUnsavedChanges = (guncelStr !== orijStr);
        } else {
            EditManager.state.hasUnsavedChanges = false;
        }

        document.body.classList.toggle('has-unsaved-changes', EditManager.state.hasUnsavedChanges);
        if (!EditManager.state.hasUnsavedChanges) {
            document.querySelectorAll('.is-reordered').forEach(el => el.classList.remove('is-reordered'));
        }

        // Herhangi bir değişiklik olduğunda inline display: none kalmışsa temizle
        const actionBar = document.getElementById('edit-action-bar');
        if (actionBar && actionBar.style.display === 'none' && !EditManager.Appearance?.isPreviewActive) {
            actionBar.style.display = '';
        }
    },

    sifirla() {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = null;

        if (!EditManager.state.orijinalVeri) return;

        // O an kullanıcının görüntülediği aktif showcase sekmesini koru
        const suAnkiAktifListeId = kartVerisi.tops?.aktifListeId;

        kartVerisi = JSON.parse(JSON.stringify(EditManager.state.orijinalVeri));

        // Vurgu rengini ve temayı orijinal haline döndür
        const originalColor = kartVerisi.theme_config?.primary_color || '#3b5bdb';
        const originalThemeId = kartVerisi.theme_config?.theme_id || 'default';
        const originalMode = (kartVerisi.theme_config?.preset === 'light' || kartVerisi.theme_config?.color_mode === 'light') ? 'light' : 'dark';
        document.documentElement.style.setProperty('--accent-color', originalColor);

        if (typeof ThemeManager !== 'undefined') {
            ThemeManager.applyTheme(originalThemeId, {
                primaryColor: originalColor,
                colorMode: originalMode
            });
        }

        // Eğer o an görüntülenen liste orijinal veride de mevcutsa, kullanıcının bulunduğu sekmede kal
        if (suAnkiAktifListeId && kartVerisi.tops?.listeler?.some(l => l.id === suAnkiAktifListeId)) {
            kartVerisi.tops.aktifListeId = suAnkiAktifListeId;
        }

        EditManager.state.hasUnsavedChanges = false;
        document.body.classList.remove('has-unsaved-changes');

        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            RenderEngine.companionCiz(kartVerisi.tops);
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }

        EditManager.Vitrin.init();
        if (EditManager.TrophiesView) EditManager.TrophiesView.init();
    },

    async kaydet() {
        if (this._degisiklikTimer) {
            this.degisiklikYapildi();
        }
        if (!EditManager.state.hasUnsavedChanges || !supabaseClient) return;

        // Açık olan tüm link akordeonlarını kaydet ve kapat (küçült)
        if (typeof EditManager.BackViews?.kapatTumLinkAkordeonlari === 'function') {
            EditManager.BackViews.kapatTumLinkAkordeonlari();
        }

        const saveBtn = document.getElementById('edit-save-btn');
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Kaydediliyor...';
        }

        try {
            const guvenliObje = (v) => {
                if (!v) return {};
                if (typeof v === 'string') {
                    try {
                        const parsed = JSON.parse(v);
                        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
                    } catch {
                        return {};
                    }
                }
                return (typeof v === 'object' && !Array.isArray(v)) ? v : {};
            };

            const temizLinkler = (Array.isArray(kartVerisi.links) ? kartVerisi.links : [])
                .filter(l => l && typeof l === 'object' && l.url && typeof l.url === 'string' && l.url.trim() !== '')
                .map(l => {
                    const fallbackName = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.extractDomainName === 'function')
                        ? RenderEngine.extractDomainName(l.url)
                        : 'Bağlantı';
                    const temizIsim = (l.baslik || l.isim || fallbackName).trim().slice(0, 15);
                    return {
                        baslik: temizIsim,
                        isim: temizIsim,
                        url: l.url.trim()
                    };
                });

            // Yerel state'teki links dizisini de temizlenmiş versiyonla güncelle
            kartVerisi.links = temizLinkler;

            let gamingPayload = [];
            if (Array.isArray(kartVerisi.gaming)) {
                gamingPayload = kartVerisi.gaming.flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.gaming = gamingPayload;

            let trophiesPayload = [];
            if (Array.isArray(kartVerisi.trophies)) {
                const duzlesmis = kartVerisi.trophies.flat(Infinity);
                trophiesPayload = duzlesmis.filter(item => item && typeof item === 'object' && !Array.isArray(item));
            } else if (kartVerisi.trophies && typeof kartVerisi.trophies === 'object') {
                const vals = Object.values(kartVerisi.trophies).flat(Infinity);
                trophiesPayload = vals.filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.trophies = trophiesPayload;

            let widgetsPayload = [];
            if (Array.isArray(kartVerisi.widgets)) {
                widgetsPayload = kartVerisi.widgets.flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.widgets = widgetsPayload;

            const { data: guncellenen, error } = await supabaseClient
                .from('profiles')
                .update({
                    front_data: guvenliObje(kartVerisi.front_data),
                    links: temizLinkler,
                    tops: guvenliObje(kartVerisi.tops),
                    gaming: gamingPayload,
                    trophies: trophiesPayload,
                    widgets: widgetsPayload,
                    theme_config: guvenliObje(kartVerisi.theme_config),
                    kullanici_notlari: guvenliObje(kartVerisi.kullanici_notlari)
                })
                .eq('auth_id', kartVerisi.auth_id)
                .select('id');

            if (error) {
                throw error;
            }

            if (!guncellenen || guncellenen.length === 0) {
                throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');
            }

            EditManager.state.orijinalVeri = JSON.parse(JSON.stringify(kartVerisi));
            EditManager.state.hasUnsavedChanges = false;
            document.body.classList.remove('has-unsaved-changes');

            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }
            if (typeof tumGorselleriPreloadEt === 'function') {
                tumGorselleriPreloadEt(kartVerisi);
            }

            this.toastGoster("Değişiklikler başarıyla kaydedildi!");
            if (typeof Onboarding !== 'undefined' && typeof Onboarding.onFirstProfileSaved === 'function') {
                Onboarding.onFirstProfileSaved();
            }
        } catch (err) {
            console.error("Kaydetme hatası:", err);
            const errStr = (err.message || '').toLowerCase();
            if (errStr.includes('jwt') || errStr.includes('expired') || errStr.includes('unauthorized') || err.status === 401 || err.statusCode === 401) {
                if (typeof oturumSuresiDolduUyarisi === 'function') {
                    oturumSuresiDolduUyarisi("Oturum süreniz dolduğu için değişiklikler kaydedilemedi. Lütfen tekrar giriş yapın; formdaki değişiklikleriniz korunuyor.");
                } else {
                    this.toastGoster("Oturum süreniz doldu. Lütfen sayfayı yenilemeden tekrar giriş yapın.", 'warning');
                }
            } else {
                this.toastGoster("Kaydedilirken bir hata oluştu: " + err.message, 'error');
            }
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Kaydet';
            }
        }
    },

    toastGoster(mesaj, tip = 'success') {
        if (typeof window.toastBildirimiGoster === 'function') {
            window.toastBildirimiGoster(mesaj, 3500, tip);
            return;
        }
        const toast = document.getElementById('nook-toast');
        if (!toast) return;

        toast.textContent = mesaj;
        toast.className = `nook-toast nook-toast-${tip}`;
        toast.classList.add('is-visible');
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(() => {
            toast.classList.remove('is-visible');
        }, 3500);
    },

    confirmGoster(secenekler = {}) {
        return new Promise((resolve) => {
            const {
                baslik = 'Onay Gerekli',
                aciklama = 'Bu işlemi gerçekleştirmek istediğinizden emin misiniz?',
                onayMetni = 'Sil',
                iptalMetni = 'İptal',
                tehlikeliMi = true
            } = secenekler;

            const modal = document.getElementById('block-delete-modal');
            const titleEl = document.getElementById('block-delete-title');
            const descEl = document.getElementById('block-delete-desc');
            const confirmBtn = document.getElementById('block-delete-confirm');
            const cancelBtn = document.getElementById('block-delete-cancel');
            const backdrop = document.getElementById('block-delete-backdrop');

            if (!modal) {
                // Fallback (eğer DOM henüz hazır değilse)
                const sonuc = window.confirm(aciklama);
                return resolve(sonuc);
            }

            if (titleEl) titleEl.textContent = baslik;
            if (descEl) descEl.textContent = aciklama;
            if (confirmBtn) {
                confirmBtn.textContent = onayMetni;
                confirmBtn.className = `block-delete-btn confirm ${tehlikeliMi ? 'is-danger' : ''}`;
            }
            if (cancelBtn) cancelBtn.textContent = iptalMetni;

            const temizle = () => {
                modal.classList.remove('is-open');
                modal._targetCat = null;
                if (confirmBtn) confirmBtn.onclick = null;
                if (cancelBtn) cancelBtn.onclick = null;
                if (backdrop) backdrop.onclick = null;
            };

            if (confirmBtn) {
                confirmBtn.onclick = (e) => {
                    e.stopPropagation();
                    temizle();
                    resolve(true);
                };
            }

            if (cancelBtn) {
                cancelBtn.onclick = (e) => {
                    e.stopPropagation();
                    temizle();
                    resolve(false);
                };
            }

            if (backdrop) {
                backdrop.onclick = (e) => {
                    e.stopPropagation();
                    temizle();
                    resolve(false);
                };
            }

            modal.classList.add('is-open');
        });
    }
};
window.onayPopupiGoster = (secenekler) => EditManager.Global.confirmGoster(secenekler);
// #endregion

// #region 3: MEDYA YÖNETİMİ VE GÖRSEL KIRPMA (AVATAR & BANNER CROPPER)
EditManager.Media = {
    init() {
        this.overlayleriYerlestir();

        const bannerInput = document.getElementById('banner-file-input');
        const pfpInput = document.getElementById('pfp-file-input');
        const modalCancelBtn = document.getElementById('cropper-cancel-btn');
        const modalSaveBtn = document.getElementById('cropper-save-btn');
        const backdrop = document.getElementById('cropper-modal-backdrop');

        const rotateBtn = document.getElementById('cropper-rotate-btn');
        const flipXBtn = document.getElementById('cropper-flip-x');
        const resetBtn = document.getElementById('cropper-reset-btn');

        let isFlippedX = false;

        const modaliKapat = () => {
            const modal = document.getElementById('cropper-modal');
            if (modal) {
                modal.classList.remove('is-open');
                modal.classList.remove('is-pfp-crop');
            }
            if (EditManager.state.cropperInstance) {
                EditManager.state.cropperInstance.destroy();
                EditManager.state.cropperInstance = null;
            }
            isFlippedX = false;
            if (bannerInput) bannerInput.value = '';
            if (pfpInput) pfpInput.value = '';
        };

        if (rotateBtn) {
            rotateBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    EditManager.state.cropperInstance.rotate(90);
                }
            });
        }

        if (flipXBtn) {
            flipXBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    isFlippedX = !isFlippedX;
                    EditManager.state.cropperInstance.scaleX(isFlippedX ? -1 : 1);
                }
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    EditManager.state.cropperInstance.reset();
                    isFlippedX = false;
                }
            });
        }

        if (modalCancelBtn) modalCancelBtn.addEventListener('click', modaliKapat);
        if (backdrop) backdrop.addEventListener('click', modaliKapat);

        if (bannerInput) {
            bannerInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.cropModaliniAc(file, 'banner');
            });
        }

        if (pfpInput) {
            pfpInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.cropModaliniAc(file, 'pfp');
            });
        }

        if (modalSaveBtn) {
            modalSaveBtn.addEventListener('click', () => {
                if (!EditManager.state.cropperInstance) return;

                modalSaveBtn.disabled = true;
                modalSaveBtn.textContent = 'Yükleniyor...';

                const isPfp = (EditManager.state.guncelHedefTur === 'pfp');
                const canvas = EditManager.state.cropperInstance.getCroppedCanvas({
                    width: isPfp ? 400 : 1200,
                    imageSmoothingEnabled: true,
                    imageSmoothingQuality: 'high'
                });

                if (!canvas) {
                    EditManager.Global.toastGoster("Görsel işlenemedi, lütfen tekrar deneyin.", "error");
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = 'Yükle';
                    return;
                }

                // Kademeli sıkıştırma: önce 0.85 kalite, eğer 1 MB üzerindeyse 0.65'e indir
                canvas.toBlob(async (blob) => {
                    let sonBlob = blob;

                    if (sonBlob && sonBlob.size > 1024 * 1024) {
                        // 1 MB'tan büyükse kaliteyi düşürerek optimize et
                        sonBlob = await new Promise((res) => {
                            canvas.toBlob((b2) => res(b2 || sonBlob), 'image/webp', 0.65);
                        });
                    }

                    // En uç senaryoda optimize görsel hala 2 MB üzerindeyse veya WebP değilse yüklemeyi durdur
                    if (!sonBlob || sonBlob.type !== 'image/webp' || sonBlob.size > 2 * 1024 * 1024) {
                        EditManager.Global.toastGoster("Görsel WebP formatında optimize edilemedi, lütfen farklı bir görsel seçin.", "error");
                        modalSaveBtn.disabled = false;
                        modalSaveBtn.textContent = 'Yükle';
                        return;
                    }

                    await this.yukleVeGuncelle(sonBlob, EditManager.state.guncelHedefTur);
                    modaliKapat();
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = 'Yükle';
                }, 'image/webp', 0.85);
            });
        }
    },

    overlayleriYerlestir() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        const bannerBox = document.querySelector('.banner-box');
        const avatarBox = document.querySelector('.avatar-box');

        const cameraIconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
            </svg>
        `;

        if (bannerBox) {
            let overlay = bannerBox.querySelector('.image-edit-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'image-edit-overlay';
                overlay.innerHTML = `${cameraIconSvg}<span>Kapağı Değiştir</span>`;
                bannerBox.appendChild(overlay);
            }
            if (!bannerBox._bannerClickBound) {
                bannerBox._bannerClickBound = true;
                bannerBox.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    if (e.target.closest('a, button')) return;
                    e.stopPropagation();
                    const input = document.getElementById('banner-file-input');
                    if (input) input.click();
                });
            }
        }

        if (avatarBox) {
            let overlay = avatarBox.querySelector('.image-edit-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'image-edit-overlay';
                overlay.innerHTML = `${cameraIconSvg}`;
                avatarBox.appendChild(overlay);
            }
            if (!avatarBox._avatarClickBound) {
                avatarBox._avatarClickBound = true;
                avatarBox.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    if (e.target.closest('a, button')) return;
                    e.stopPropagation();
                    const input = document.getElementById('pfp-file-input');
                    if (input) input.click();
                });
            }
        }
    },

    cropModaliniAc(file, tur) {
        const inputEl = document.getElementById(tur === 'pfp' ? 'pfp-file-input' : 'banner-file-input');
        if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
            EditManager.Global.toastGoster("Lütfen yalnızca geçerli bir görsel dosyası seçin.", "error");
            if (inputEl) inputEl.value = '';
            return;
        }
        // Tarayıcı çökmesini önlemek için yalnızca aşırı büyük (25 MB+) dosyalar için üst sınır
        if (file.size > 25 * 1024 * 1024) {
            EditManager.Global.toastGoster("Görsel çok büyük! Lütfen 25 MB'tan küçük bir dosya seçin.", "error");
            if (inputEl) inputEl.value = '';
            return;
        }

        EditManager.state.guncelHedefTur = tur;
        const reader = new FileReader();

        reader.onload = (e) => {
            const modal = document.getElementById('cropper-modal');
            const image = document.getElementById('cropper-image');
            const title = document.getElementById('cropper-title');

            if (!modal || !image) return;

            image.src = e.target.result;
            if (title) title.textContent = (tur === 'pfp' ? 'Profil Fotoğrafı' : 'Kapak Görseli');

            modal.classList.toggle('is-pfp-crop', tur === 'pfp');
            modal.classList.add('is-open');

            if (EditManager.state.cropperInstance) {
                EditManager.state.cropperInstance.destroy();
            }

            const oran = (tur === 'pfp' ? 1 : 2.5);

            if (typeof Cropper !== 'undefined') {
                EditManager.state.cropperInstance = new Cropper(image, {
                    aspectRatio: oran,
                    viewMode: 1,
                    background: false,
                    autoCropArea: 1,
                    highlight: false,
                    guides: false,
                    center: false,
                    responsive: true,
                    restore: false
                });
            }
        };

        reader.readAsDataURL(file);
    },

    async yukleVeGuncelle(blob, tur) {
        if (!supabaseClient || !kartVerisi.auth_id) return;
        if (!blob || blob.type !== 'image/webp' || blob.size > 2 * 1024 * 1024) {
            EditManager.Global.toastGoster("Geçersiz görsel formatı veya boyutu (yalnızca 2 MB altı WebP desteklenir).", "error");
            return;
        }

        const dosyaYolu = `${kartVerisi.auth_id}/${tur}.webp`;

        try {
            const { error: uploadErr } = await supabaseClient.storage
                .from('avatars-and-banners')
                .upload(dosyaYolu, blob, { contentType: 'image/webp', upsert: true });

            if (uploadErr) {
                EditManager.Global.toastGoster("Görsel yüklenemedi, lütfen tekrar deneyin.", 'error');
                return;
            }

            const { data: publicUrlData } = supabaseClient.storage
                .from('avatars-and-banners')
                .getPublicUrl(dosyaYolu);

            const publicUrl = publicUrlData.publicUrl;
            const yeniUrl = `${publicUrl}?v=${Date.now()}`;

            if (!kartVerisi.front_data) kartVerisi.front_data = {};

            if (tur === 'pfp') {
                kartVerisi.front_data.pfp_url = yeniUrl;
                const avatarImg = document.getElementById('avatarImg');
                if (avatarImg) avatarImg.src = yeniUrl;
            } else {
                kartVerisi.front_data.banner_url = yeniUrl;
                const bannerImg = document.getElementById('bannerImg');
                if (bannerImg) bannerImg.src = yeniUrl;
            }

            EditManager.state.hasUnsavedChanges = true;
            document.body.classList.add('has-unsaved-changes');
            EditManager.Global.toastGoster("Görsel hazırlandı. Kaydetmek için 'Kaydet' butonuna basın.", 'success');
        } catch (err) {
            console.error("Görsel yükleme hatası:", err);
            const errStr = (err.message || '').toLowerCase();
            if (errStr.includes('jwt') || errStr.includes('expired') || errStr.includes('unauthorized') || err.status === 401 || err.statusCode === 401) {
                if (typeof oturumSuresiDolduUyarisi === 'function') {
                    oturumSuresiDolduUyarisi("Oturum süreniz dolduğu için görsel yüklenemedi. Lütfen tekrar giriş yapın.");
                } else {
                    EditManager.Global.toastGoster("Oturum süreniz doldu. Lütfen tekrar giriş yapın.", 'warning');
                }
            } else {
                EditManager.Global.toastGoster("Görsel yüklenemedi: " + err.message, 'error');
            }
        }
    }
};
// #endregion

// #region 4: ÖN YÜZ İNLINE METİN VE TAG DÜZENLEME (VITRIN EDIT)
EditManager.Vitrin = {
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
        el.title = "Düzenlemek için tıkla";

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
            window._frontEditingActive = true;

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

                window._frontEditingActive = false;
                window._frontEditJustClosed = Date.now();

                if (!kartVerisi.front_data) kartVerisi.front_data = {};

                let yeniDeger = el.textContent ? el.textContent.trim() : '';
                // Max length denetimi
                if (yeniDeger.length > maxLen) {
                    yeniDeger = yeniDeger.substring(0, maxLen);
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
                // Karakter limiti kontrolü
                if (el.textContent && el.textContent.length > maxLen) {
                    el.textContent = el.textContent.substring(0, maxLen);
                    // İmleci sona al
                    const range = document.createRange();
                    const sel = window.getSelection();
                    range.selectNodeContents(el);
                    range.collapse(false);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }

                // Çok satırlı bio için max 5 satır kontrolü
                if (isTextarea) {
                    const lines = (el.innerText || el.textContent).split('\n');
                    if (lines.length > 5) {
                        el.innerText = lines.slice(0, 5).join('\n');
                    }
                }
            };

            const onKeydown = (evt) => {
                if (evt.key === 'Enter') {
                    if (!isTextarea) {
                        evt.preventDefault();
                        el.blur(); // blur tetiklenerek kaydeder
                    } else {
                        const lines = (el.innerText || el.textContent).split('\n');
                        if (lines.length >= 5) {
                            evt.preventDefault();
                            return;
                        }
                        evt.stopPropagation();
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
                removeBtn.title = 'Etiketi Sil';
                removeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
                removeBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
                removeBtn.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    e.stopPropagation();
                    e.preventDefault();
                    const tags = Array.isArray(kartVerisi.front_data?.tags) ? kartVerisi.front_data.tags : [];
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
            addPill.textContent = currentTags.length === 0 ? '+ Etiket Ekle' : '+';
            addPill.title = 'Etiket Ekle';
            addPill.setAttribute('aria-label', 'Etiket Ekle');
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
            emptyRow.setAttribute('data-empty-label', '2. Satır');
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
                if (Date.now() - (window._suruklemeBitti || 0) < 260) return;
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
                if (window.innerWidth < 900 && !document.body.classList.contains('has-unsaved-changes')) {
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
                    EditManager.Global.degisiklikYapildi();
                    RenderEngine.vitrinCiz(kartVerisi);
                    EditManager.Vitrin.init();
                }
            }
        });
    }
};
// #endregion

// #region 5: ARKA YÜZ PANEL DÜZENLEMELERİ (BACK VIEWS EDIT)
EditManager.BackViews = {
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
                        EditManager.Global.degisiklikYapildi();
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
                        EditManager.Global.degisiklikYapildi();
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
                toggleBtn.title = 'Düzenle';
                toggleBtn.classList.remove('is-delete-mode', 'is-active');
            }

            const nameInput = openRow.querySelector('.edit-isim-input');
            const nameDisplay = openRow.querySelector('.nook-link-name');
            if (nameDisplay && nameInput) {
                nameDisplay.textContent = nameInput.value.trim() || 'Yeni bağlantı';
            }
            const domainDisplay = openRow.querySelector('.nook-link-domain');
            const testBtn = openRow.querySelector('.nook-link-test-btn');
            if (urlInput) {
                let p = urlInput.value.trim();
                if (p && !p.startsWith('http')) p = 'https://' + p;
                const d = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                    ? RenderEngine.formatLinkDisplayUrl(p)
                    : 'Bağlantı';
                if (domainDisplay) domainDisplay.textContent = d;
                if (testBtn && p) testBtn.href = RenderEngine.safeUrl(p);
            }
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
                    toggleBtn.title = 'Düzenle';
                    toggleBtn.classList.remove('is-delete-mode');
                }

                const nameInput = rowEl.querySelector('.edit-isim-input');
                const nameDisplay = rowEl.querySelector('.nook-link-name');
                if (nameDisplay && nameInput) {
                    nameDisplay.textContent = nameInput.value.trim() || currentUrl || 'Bağlantı';
                }

                const domainDisplay = rowEl.querySelector('.nook-link-domain');
                const testBtn = rowEl.querySelector('.nook-link-test-btn');
                if (currentUrl) {
                    let p = currentUrl;
                    if (p && !p.startsWith('http')) p = 'https://' + p;
                    const d = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                        ? RenderEngine.formatLinkDisplayUrl(p)
                        : 'Bağlantı';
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
                    toggleBtn.title = 'Sil';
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

            const deleteRowWithAnim = (rowEl, index) => {
                rowEl.classList.add('is-deleting');
                const saveBtn = document.getElementById('edit-save-btn');
                if (saveBtn) saveBtn.classList.remove('is-locked');

                setTimeout(() => {
                    kartVerisi.links.splice(index, 1);
                    EditManager.Global.degisiklikYapildi();
                    renderLinks();
                }, 250);
            };

            kartVerisi.links.forEach((link, index) => {
                const domain = (typeof RenderEngine !== 'undefined' && RenderEngine.formatLinkDisplayUrl)
                    ? RenderEngine.formatLinkDisplayUrl(link.url)
                    : 'Bağlantı';

                const row = document.createElement('div');
                row.className = 'nook-link-row';
                row.dataset.index = index;

                const baslik = link.baslik || link.isim || '';

                row.innerHTML = `
                    <div class="nook-link-actions" draggable="false">
                        <button type="button" class="nook-action-btn nook-link-toggle" title="Düzenle" draggable="false">
                            ${KALEM_IKONU}
                        </button>
                    </div>
                    <div class="nook-link-main">
                        <a href="${RenderEngine.escapeHtml(RenderEngine.safeUrl(link.url))}" target="_blank" rel="noopener noreferrer" class="nook-link-anchor" draggable="false">
                            <div class="nook-link-icon">${RenderEngine.getLinkIcon(link.url)}</div>
                            <div class="nook-link-texts">
                                <span class="nook-link-name">${RenderEngine.escapeHtml(baslik) || 'Yeni bağlantı'}</span>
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
                                <input type="text" class="nook-link-input edit-isim-input" placeholder="Görünen İsim (Otomatik doldurulur)" value="${RenderEngine.escapeHtml(baslik)}" maxlength="15" autocomplete="off" spellcheck="false" draggable="false">
                                <a href="${RenderEngine.escapeHtml(RenderEngine.safeUrl(link.url))}" target="_blank" rel="noopener noreferrer" class="nook-action-btn nook-link-test-btn" title="Bağlantıyı Aç" draggable="false">
                                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                        <polyline points="15 3 21 3 21 9"></polyline>
                                        <line x1="10" y1="14" x2="21" y2="3"></line>
                                    </svg>
                                </a>
                            </div>
                            <span class="inline-url-error" style="display: none; color: #ef4444; font-size: var(--cq-fs-mono); margin-top: 0.5cqw;">Lütfen geçerli bir internet adresi girin.</span>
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
                        if (window._suruklemeBitti && Date.now() - window._suruklemeBitti < 350) {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    });
                }

                const autoSave = (immediate = false) => {
                    let val = urlInput.value.trim();
                    const saveBtn = document.getElementById('edit-save-btn');

                    if (val && !this.urlGecerliMi(val)) {
                        urlInput.style.borderColor = "#ef4444";
                        if (errorEl) errorEl.style.display = "block";
                        if (saveBtn) saveBtn.classList.add('is-locked');
                        return;
                    }

                    urlInput.style.borderColor = "";
                    if (errorEl) errorEl.style.display = "none";
                    if (saveBtn) {
                        const anyError = wrapper.querySelector('.inline-url-error[style*="display: block"]');
                        if (!anyError) saveBtn.classList.remove('is-locked');
                    }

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

                    kartVerisi.links[index] = {
                        baslik: nameInput.value.trim(),
                        isim: nameInput.value.trim(),
                        url: val
                    };
                    const anchorEl = row.querySelector('.nook-link-anchor');
                    if (anchorEl && val) anchorEl.href = RenderEngine.safeUrl(val);
                    const nameDisplay = row.querySelector('.nook-link-name');
                    if (nameDisplay) nameDisplay.textContent = nameInput.value.trim() || 'Yeni bağlantı';
                    if (immediate) {
                        EditManager.Global.degisiklikYapildi();
                    } else {
                        EditManager.Global.degisiklikYapildiDebounced();
                    }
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
                                : 'Bağlantı';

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
                    autoSave(false);
                });
                urlInput.addEventListener('input', () => {
                    autoSave(false);
                    updateLinkIconAndDomain(false);
                });
                urlInput.addEventListener('blur', () => {
                    updateLinkIconAndDomain(true);
                });

                // Enter tuşuna basıldığında akordeonu kapat (küçült)
                const handleEnter = (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        autoSave(true);
                        closeAccordion(row, collapseEl, urlInput);
                    }
                };
                nameInput.addEventListener('keydown', handleEnter);
                urlInput.addEventListener('keydown', handleEnter);

                // Düzenle / Sil butonu (Açıkken tıklandığında siler, kapalıyken akordeonu açar)
                if (toggleBtn) {
                    toggleBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (window._suruklemeBitti && Date.now() - window._suruklemeBitti < 250) return;

                        if (row.classList.contains('is-expanded')) {
                            deleteRowWithAnim(row, index);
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
                <span>Yeni Bağlantı Ekle</span>
            `;
            scrollWrap.appendChild(addBtn);
        } else {
            scrollWrap.appendChild(addBtn);
        }

        addBtn.onclick = (e) => {
            if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
            e.stopPropagation();
            if (!Array.isArray(kartVerisi.links)) kartVerisi.links = [];
            if (kartVerisi.links.length >= 15) {
                EditManager.Global.toastGoster("Maksimum bağlantı sayısına ulaşıldı (en fazla 15).", 'warning');
                return;
            }

            const hasEmpty = kartVerisi.links.some(l => !(l.baslik || l.isim || '').trim() && !(l.url || '').trim());
            if (hasEmpty) {
                const expandedInput = wrapper.querySelector('.nook-link-row.is-expanded .edit-url-input');
                if (expandedInput) expandedInput.focus();
                return;
            }

            kartVerisi.links.push({ baslik: '', isim: '', url: '' });
            EditManager.Global.degisiklikYapildi();
            renderLinks();

            const lastItem = wrapper.lastElementChild;
            if (lastItem) {
                const toggleBtn = lastItem.querySelector('.nook-link-toggle');
                if (toggleBtn) toggleBtn.click();
            }
        };

        // Tıklama dışı akordeon kapatma (Click outside & ESC - Revizyon Madde 3)
        if (!window._linksClickOutsideBound) {
            window._linksClickOutsideBound = true;
            document.addEventListener('pointerdown', (e) => {
                if (!e.target.closest('.nook-link-row.is-expanded') && !e.target.closest('.links-add-btn') && !e.target.closest('#edit-action-bar')) {
                    const expanded = wrapper.querySelectorAll('.nook-link-row.is-expanded');
                    if (expanded.length > 0) {
                        window._linkAccordionJustClosed = Date.now();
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
                        EditManager.Global.degisiklikYapildi();
                    }
                }
            }
        });
    }
};

EditManager.TrophiesView = {
    _isWidgetTur(tur) {
        if (tur && typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.widgetKatalogOgesiBul === 'function') {
            if (TrophiesManager.widgetKatalogOgesiBul(tur)) return true;
        }
        return window._activeLeftWingMode === 'widgets';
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
                const isNowEditing = trophiesCompanion.classList.toggle('is-detail-editing');
                editToggleBtn.classList.toggle('is-active', isNowEditing);
                const tekil = (window._activeLeftWingMode === 'widgets') ? 'Widget' : 'Oyun';
                editToggleBtn.title = isNowEditing ? "Düzenlemeyi Bitir" : `${tekil} Düzenle`;
                RenderEngine.trophiesCiz(kartVerisi);
                this.init();
                if (isNowEditing && window._activeTrophyDetail) {
                    const aktifler = this._aktifModListesiniAl(window._activeTrophyDetail);
                    const mevcut = aktifler.find(x => x.tur === window._activeTrophyDetail);
                    this.acTrophyFormu(window._activeTrophyDetail, mevcut ? mevcut.kullanici : '');
                }
            };
        }

        // 2. AKTİF OYUNU / WIDGET'I SİLME BUTONU
        if (deleteActiveBtn) {
            deleteActiveBtn.onclick = async (e) => {
                e.stopPropagation();
                const activeTur = window._activeTrophyDetail;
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
                const activeTur = linkInput.dataset.trophyTur || window._activeTrophyDetail;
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

        const mevcutListe = this._aktifModListesiniAl(tur);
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
        if (Array.isArray(kartVerisi.trophies)) {
            kartVerisi.trophies = kartVerisi.trophies.filter(x => x && x.tur !== tur);
        }

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

        window._activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        // Otomatik arka plan kalıcı kaydı (sayfa yenilendiğinde veri kaybını önler)
        if (typeof supabaseClient !== 'undefined' && supabaseClient && kartVerisi?.auth_id) {
            if (EditManager.state?.orijinalVeri) {
                if (isWidget) {
                    EditManager.state.orijinalVeri.widgets = JSON.parse(JSON.stringify(kartVerisi.widgets || []));
                } else {
                    EditManager.state.orijinalVeri.gaming = JSON.parse(JSON.stringify(kartVerisi.gaming || []));
                }
                if (Array.isArray(EditManager.state.orijinalVeri.trophies)) {
                    EditManager.state.orijinalVeri.trophies = EditManager.state.orijinalVeri.trophies.filter(x => x && x.tur !== tur);
                }
            }
            EditManager.Global.degisiklikYapildi();

            const updateField = isWidget ? { widgets: kartVerisi.widgets } : { gaming: kartVerisi.gaming };
            supabaseClient
                .from('profiles')
                .update(updateField)
                .eq('auth_id', kartVerisi.auth_id)
                .then(({ error }) => {
                    if (error) console.warn('[trophyKaydet] Arka plan otomatik kayıt uyarısı:', error);
                    else {
                        if (typeof yerelOnbellekKaydet === 'function') yerelOnbellekKaydet(kartVerisi);
                    }
                })
                .catch(() => {});
        } else {
            EditManager.Global.degisiklikYapildi();
        }

        EditManager.Global.toastGoster(meta.baslik + ' profili güncellendi.', 'success');
    },

    async trophySil(tur, baslik = 'Oyun') {
        if (!tur) return;
        const isWidget = this._isWidgetTur(tur);
        const tekilIsim = isWidget ? 'Widget' : 'Oyun';
        let onay = false;
        if (typeof window.onayPopupiGoster === 'function') {
            onay = await window.onayPopupiGoster({
                baslik: `${baslik} ${tekilIsim} Kaldır`,
                aciklama: `${baslik} profilini vitrinden kaldırmak istediğinize emin misiniz?`,
                onayMetni: `${tekilIsim} Kaldır`,
                tehlikeliMi: true
            });
        } else {
            onay = confirm(`${baslik} profilini kaldırmak istediğinize emin misiniz?`);
        }

        if (!onay) return;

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

        window._activeTrophyDetail = null;
        window._manualTrophyMaster = true;
        RenderEngine.trophiesCiz(kartVerisi);
        EditManager.Global.degisiklikYapildi();

        if (typeof window.toastBildirimiGoster === 'function') {
            window.toastBildirimiGoster(`${baslik} vitrinden kaldırıldı.`, 3000, 'success');
        }
    },

    acTrophyFormu(tur, mevcutKullanici = '') {
        if (!tur || typeof TrophiesManager === 'undefined') return;
        const meta = TrophiesManager.katalogOgesiBul(tur);
        if (!meta) return;

        window._activeTrophyDetail = tur;
        RenderEngine.trophiesCiz(kartVerisi);

        const trophiesCompanion = document.getElementById('trophiesCompanionCard');
        if (trophiesCompanion) trophiesCompanion.classList.add('is-detail-editing');

        const editToggleBtn = document.getElementById('trophiesEditToggleBtn');
        if (editToggleBtn) {
            editToggleBtn.classList.add('is-active');
            editToggleBtn.title = 'Düzenlemeyi Bitir';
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
        formWrap.innerHTML = `
            <div class="mt-form-header">
                <div class="mt-form-icon-wrap">
                    <img src="${RenderEngine.escapeHtml(faviconUrl)}" alt="${RenderEngine.escapeHtml(meta.baslik)}" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';">
                    <span style="display:none; font-weight:800; font-size:0.75rem;">${RenderEngine.escapeHtml(fallbackHarf)}</span>
                </div>
                <div class="mt-form-title-group">
                    <div class="mt-form-title">${RenderEngine.escapeHtml(meta.baslik)}</div>
                    <div class="mt-form-subtitle">${RenderEngine.escapeHtml(meta.domain || 'Profil Entegrasyonu')}</div>
                </div>
            </div>

            <div class="mt-form-field">
                <label class="mt-field-label">${RenderEngine.escapeHtml(meta.girdiEtiket || 'Oyuncu Kimliği')}</label>
                <div class="mt-form-row">
                    ${isRiotGame ? `
                        <div class="mt-riot-id-group">
                            <input type="text" class="mt-form-input mt-riot-name-input" placeholder="Oyuncu Adı" value="${RenderEngine.escapeHtml(riotNameVal)}" maxlength="32" autocomplete="off" spellcheck="false" aria-label="Riot Oyuncu Adı">
                            <span class="mt-riot-hash" aria-hidden="true">#</span>
                            <input type="text" class="mt-form-input mt-riot-tag-input" placeholder="${RenderEngine.escapeHtml(RIOT_DEFAULT_TAGS[aktifBolge] || 'TR1')}" value="${RenderEngine.escapeHtml(riotTagVal)}" maxlength="8" autocomplete="off" spellcheck="false" aria-label="Riot Etiketi">
                        </div>
                    ` : `
                        <input type="text" class="mt-form-input mt-user-input" style="flex: 1; min-width: 0;" placeholder="${RenderEngine.escapeHtml(meta.placeholder || 'kullanıcı_adı')} (Örn: ${RenderEngine.escapeHtml(meta.ornek || '')})" value="${RenderEngine.escapeHtml(mevcutKullanici)}" maxlength="42" autocomplete="off" spellcheck="false">
                    `}
                    ${isRiotGame ? `
                        <select class="mt-form-input is-select mt-region-select" style="width: 78px; flex-shrink: 0; text-align: center; font-weight: 700;" title="Sunucu / Bölge Seçin">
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
                    <button type="button" class="mt-lookup-btn mt-form-lookup" title="Canlı Bilgileri Sorgula">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                        <span>Sorgula</span>
                    </button>
                </div>
            </div>

            <div class="mt-status-box mt-lookup-status" style="display: none;"></div>

            ${tur === 'lol' ? `
                <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">Vitrin Şampiyonu</label>
                        <select class="mt-form-input is-select mt-lol-champ-select">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.sampiyon || 'Morgana')}" selected>${RenderEngine.escapeHtml(TrophiesManager.formatChampionName(mevcutSnap.sampiyon || 'Morgana'))}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Ana Rol / Pozisyon</label>
                        <select class="mt-form-input is-select mt-lol-role-select">
                            <option value="support" ${(mevcutSnap.rol || 'support') === 'support' ? 'selected' : ''}>Destek (Support)</option>
                            <option value="mid" ${(mevcutSnap.rol || '') === 'mid' ? 'selected' : ''}>Orta Koridor (Mid)</option>
                            <option value="adc" ${(mevcutSnap.rol || '') === 'adc' ? 'selected' : ''}>Alt Koridor (ADC)</option>
                            <option value="top" ${(mevcutSnap.rol || '') === 'top' ? 'selected' : ''}>Üst Koridor (Top)</option>
                            <option value="jungle" ${(mevcutSnap.rol || '') === 'jungle' ? 'selected' : ''}>Orman (Jungle)</option>
                        </select>
                    </div>
                </div>
                <div class="mt-form-field" style="margin-top: 4px;">
                    <label class="mt-field-label">Vitrin Kostümü</label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <select class="mt-form-input is-select mt-lol-skin-select" style="flex: 1; min-width: 0;">
                            <option value="${Number(mevcutSnap.kostumNo || 0)}">Kostümler yükleniyor...</option>
                        </select>
                        <div class="mt-lol-skin-preview-thumb" style="width: 32px; height: 38px; border-radius: 6px; overflow: hidden; border: 1px solid rgba(212, 175, 55, 0.4); flex-shrink: 0; background: #0a0d14; display: flex; align-items: center; justify-content: center;" title="Kostüm Önizleme">
                            <img class="mt-lol-skin-preview-img" src="https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(mevcutSnap.sampiyon || 'Morgana')}_${Number(mevcutSnap.kostumNo || 0)}.jpg" alt="Kostüm Önizleme" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.style.opacity='0.2';">
                        </div>
                    </div>
                </div>
            ` : ''}

            ${tur === 'valorant' ? `
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">1. Vitrin Ajanı</label>
                        <select class="mt-form-input is-select mt-val-agent-1">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan1 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan1 || '— Ajan Seç —')}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">2. Vitrin Ajanı</label>
                        <select class="mt-form-input is-select mt-val-agent-2">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan2 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan2 || '— Ajan Seç —')}</option>
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">3. Vitrin Ajanı</label>
                        <select class="mt-form-input is-select mt-val-agent-3">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.ajan3 || '')}" selected>${RenderEngine.escapeHtml(mevcutSnap.ajan3 || '— Ajan Seç —')}</option>
                        </select>
                    </div>
                </div>
            ` : ''}

            ${(tur === 'cs2' || tur === 'faceit') ? `
                <div style="display: grid; grid-template-columns: 1fr 1.25fr; gap: 8px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">Oyun Tarzı (Tag)</label>
                        <select class="mt-form-input is-select mt-cs2-playstyle-select">
                            ${(TrophiesManager.CS2_PLAYSTYLES || ['Agresif', 'Taktisyen', 'AWP Player', 'Clutch', 'MVP']).map(r => `
                                <option value="${RenderEngine.escapeHtml(r)}" ${(mevcutSnap.playstyle || mevcutSnap.rol || 'Agresif') === r ? 'selected' : ''}>${RenderEngine.escapeHtml(r)}</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Favori Silah</label>
                        <select class="mt-form-input is-select mt-cs2-weapon-select">
                            <option value="${RenderEngine.escapeHtml(mevcutSnap.silah || 'AK-47')}" selected>${RenderEngine.escapeHtml(mevcutSnap.silah || 'AK-47')}</option>
                        </select>
                    </div>
                </div>
                <div class="mt-form-field" style="margin-top: 4px;">
                    <label class="mt-field-label">Silah Skini <span style="opacity:0.6;font-weight:500;">(Seçmek için tıkla)</span></label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <select class="mt-form-input is-select mt-cs2-skin-select" style="flex: 1; min-width: 0;">
                            <option value="" ${!mevcutSnap.skin ? 'selected' : ''}>Varsayılan (Base)</option>
                            ${mevcutSnap.skin ? `<option value="${RenderEngine.escapeHtml(mevcutSnap.skin)}" data-image="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHttpsUrl(mevcutSnap.silahGorsel || ''))}" data-color="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHexColor(mevcutSnap.skinRarityColor || ''))}" selected>${RenderEngine.escapeHtml(mevcutSnap.skin)}</option>` : ''}
                        </select>
                        <div style="width: 48px; height: 34px; border-radius: 6px; overflow: hidden; border: 1px solid rgba(222, 155, 53, 0.4); flex-shrink: 0; background: #0a0d14; display: flex; align-items: center; justify-content: center; padding: 2px;" title="Silah / Skin Önizleme">
                            <img class="mt-cs2-weapon-preview-img" src="${RenderEngine.escapeHtml(TrophiesManager.sanitizeHttpsUrl(mevcutSnap.silahGorsel) || TrophiesManager.getCS2WeaponImage(mevcutSnap.silah || 'AK-47'))}" alt="Silah" style="width: 100%; height: 100%; object-fit: contain;">
                        </div>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px;">
                    <div class="mt-form-field">
                        <label class="mt-field-label">FACEIT Peak ELO <span style="opacity:0.6;font-weight:500;">(Opsiyonel)</span></label>
                        <input type="text" class="mt-form-input mt-cs2-faceit-peak-input" placeholder="Örn: 2650" maxlength="6" value="${RenderEngine.escapeHtml(mevcutSnap.faceitPeak || '')}">
                    </div>
                    <div class="mt-form-field">
                        <label class="mt-field-label">Premier Peak <span style="opacity:0.6;font-weight:500;">(Opsiyonel)</span></label>
                        <input type="text" class="mt-form-input mt-cs2-premier-input" placeholder="Örn: 21450" maxlength="10" value="${RenderEngine.escapeHtml(mevcutSnap.premierPeak || mevcutSnap.premierRating || '')}">
                    </div>
                </div>
            ` : ''}

            ${isManualAllowed ? `
                <div class="mt-form-field">
                    <label class="mt-field-label" style="color: #f59f00;">Kariyer Zirvesi (Peak ELO / Kademe)</label>
                    <input type="text" class="mt-form-input mt-peak-input" placeholder="Örn: 2150 veya Diamond" maxlength="24" value="${RenderEngine.escapeHtml(mevcutSnap.manualPeak ? (mevcutSnap.peak || '') : '')}">
                </div>
            ` : ''}

            <div class="mt-form-actions-bar">
                <button type="button" class="mt-action-btn mt-btn-cancel mt-form-cancel">İptal</button>
                <button type="button" class="mt-action-btn mt-btn-submit mt-form-save">Kaydet</button>
            </div>
        `;

        let sonSorgulananCanliVeri = null;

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
                statusEl.textContent = `${meta.baslik}${bolgeStr} sunucusundan sorgulanıyor...`;
            }

            const live = await TrophiesManager.canliVeriCek(tur, check.clean, true, secilenBolge);
            if (lookupBtn) {
                lookupBtn.disabled = false;
                lookupBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <span>Sorgula</span>
                `;
            }

            if (live) {
                sonSorgulananCanliVeri = live;
                const norm = TrophiesManager.getNormalizedTrophyData(tur, check.clean, live, null);
                if (statusEl) {
                    statusEl.style.display = 'flex';
                    statusEl.className = 'mt-status-box mt-lookup-status is-success';
                    if (tur === 'lol') {
                        const s = live.solo?.tier ? `Solo: ${live.solo.tier}` : 'Solo: Derecesiz';
                        const f = live.flex?.tier ? `Flex: ${live.flex.tier}` : 'Flex: Derecesiz';
                        statusEl.textContent = `✓ Doğrulandı: ${s} • ${f}`;
                    } else if (tur === 'tft') {
                        const st = live.standard?.tier ? `Standart: ${live.standard.tier}` : 'Standart: Derecesiz';
                        const d = live.doubleUp?.tier ? `İkili: ${live.doubleUp.tier}` : 'İkili: Derecesiz';
                        statusEl.textContent = `✓ Doğrulandı: ${st} • ${d}`;
                    } else if (tur === 'cs2' || tur === 'faceit') {
                        const elo = live.elo ? `${live.elo} ELO` : '';
                        const lvl = live.level ? `Level ${live.level}` : '';
                        const info = [lvl, elo].filter(Boolean).join(' • ') || 'FACEIT Aktif';
                        statusEl.textContent = `✓ Doğrulandı: ${live.nickname || check.clean} (${info})`;
                    } else if (tur === 'chess') {
                        const rapid = live.chess_rapid?.last?.rating || live.rapid || '';
                        const blitz = live.chess_blitz?.last?.rating || live.blitz || '';
                        const cInfo = [rapid ? `Rapid: ${rapid}` : '', blitz ? `Blitz: ${blitz}` : ''].filter(Boolean).join(' • ') || 'Satranç Profili';
                        statusEl.textContent = `✓ Doğrulandı: ${live.username || check.clean} (${cInfo})`;
                    } else if (tur === 'duolingo') {
                        statusEl.textContent = `✓ Doğrulandı: ${live.username || check.clean} (${live.streak ?? 0} Gün Seri 🔥 • ${live.topLang || 'Dil'})`;
                    } else {
                        statusEl.textContent = `✓ Doğrulandı: Aktif ${norm.heroValue} • Zirve ${norm.peakValue}`;
                    }
                }
                return live;
            } else {
                if (statusEl) {
                    statusEl.style.display = 'flex';
                    if (isManualAllowed) {
                        statusEl.className = 'mt-status-box mt-lookup-status is-warn';
                        statusEl.textContent = `Canlı API yanıt vermedi; aşağıdan Aktif ve Peak kademeni seçip kaydedebilirsin.`;
                    } else {
                        statusEl.className = 'mt-status-box mt-lookup-status is-error';
                        if (isRiotGame) {
                            const bUpper = (secilenBolge || 'TR').toUpperCase();
                            statusEl.textContent = `✕ Oyuncu ${bUpper} sunucusunda bulunamadı. Lütfen Riot ID ve bölgeyi kontrol edin.`;
                        } else if (tur === 'cs2' || tur === 'faceit') {
                            statusEl.textContent = `✕ FACEIT oyuncusu bulunamadı. Lütfen oyuncu adını kontrol edin.`;
                        } else {
                            statusEl.textContent = `✕ ${meta.baslik} hesabı bulunamadı. Lütfen kullanıcı adını kontrol edin.`;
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
                window._activeTrophyDetail = null;
                window._manualTrophyMaster = true;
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
                saveBtn.textContent = (!isManualAllowed && !canli) ? 'Doğrulanıyor...' : 'Kaydediliyor...';
            }

            // Yalnızca yeni hesap eklenirken veya kullanıcı adı/bölge değiştiğinde API doğrula
            if (!isManualAllowed && !canli) {
                canli = await runLookup();
                if (!canli) {
                    if (saveBtn) {
                        saveBtn.disabled = false;
                        saveBtn.textContent = 'Kaydet';
                    }
                    if (isRiotGame) {
                        const bUpper = (secilenBolge || 'TR').toUpperCase();
                        EditManager.Global.toastGoster(`Oyuncu ${bUpper} sunucusunda doğrulanamadı. Lütfen geçerli bir Riot ID girin.`, 'warning');
                    } else if (tur === 'cs2' || tur === 'faceit') {
                        EditManager.Global.toastGoster('FACEIT oyuncusu bulunamadı. Vitrine eklemek için geçerli bir FACEIT nicki girmelisiniz.', 'warning');
                    } else {
                        EditManager.Global.toastGoster(`${meta.baslik} hesabı doğrulanamadı. Vitrine eklemek için geçerli bir hesap belirtmelisiniz.`, 'warning');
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
                skinSelect.innerHTML = `<option value="${safeTargetNum}">Kostümler yükleniyor...</option>`;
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
                        skinSelect.innerHTML = `<option value="0">Klasik Kostüm</option>`;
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
                    const emptyOpt = `<option value="" ${!def ? 'selected' : ''}>— Ajan Seç —</option>`;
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
                skinSel.innerHTML = `<option value="${RenderEngine.escapeHtml(prevSkin)}" selected>Skinler yükleniyor...</option>`;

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
                        skinSel.innerHTML = `<option value="" selected>Varsayılan (Base)</option>`;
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
                        skinSel.innerHTML = `<option value="" selected>Varsayılan (Base)</option>`;
                        skinSel.dataset.loadedFor = '';
                    }
                    if (previewImg) {
                        previewImg.src = TrophiesManager.getCS2WeaponImage(weaponSel.value);
                    }
                });
            }
        }

        const inp = formWrap.querySelector('.mt-user-input');
        if (inp) {
            inp.focus();
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    kaydetAction(e);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    const cancelBtn = formWrap.querySelector('.mt-form-cancel');
                    if (cancelBtn) cancelBtn.click();
                }
            });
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

// #region 5.5: BAŞARIM VE KUPA SEÇİCİ (TROPHY PICKER)
EditManager.TrophyPicker = {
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
        const isWidgetsMode = (window._activeLeftWingMode === 'widgets');
        if (titleEl) {
            titleEl.textContent = isWidgetsMode ? 'Widget Ekle' : 'Oyun Ekle';
        }
        if (searchInput) {
            searchInput.value = '';
            searchInput.placeholder = isWidgetsMode
                ? 'Widget ara (Monkeytype, Chess, Duolingo, osu!)...'
                : 'Oyun ara (Valorant, LoL, CS2, Faceit...)...';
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
            list.innerHTML = `<div class="trophy-picker-empty">Katalog yüklenemedi.</div>`;
            return;
        }

        const mode = window._activeLeftWingMode || 'gaming';
        const isWidgetsMode = (mode === 'widgets');
        const items = TrophiesManager.katalogFiltrele(this._aramaMetni, mode);

        if (items.length === 0) {
            const aramaGoster = this._aramaMetni ? `"${RenderEngine.escapeHtml(this._aramaMetni)}"` : '';
            list.innerHTML = `
                <div class="trophy-picker-empty">
                    <span style="font-size: 1.6rem; opacity: 0.6; margin-bottom: 4px;">🔍</span>
                    <span>${aramaGoster ? aramaGoster + ' ile eşleşen' : 'Eşleşen'} ${isWidgetsMode ? 'widget' : 'oyun'} bulunamadı.</span>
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
                badgeHtml = '<span class="picker-added-badge">Vitrinde</span>';
            } else if (item.comingSoon) {
                badgeHtml = '<span class="picker-soon-badge">Beta Sürecinde</span>';
            }

            const faviconUrl = TrophiesManager.getFaviconUrl(item.domain, 128);
            const fallbackHarfler = (item.baslik || 'NK').substring(0, 2).toUpperCase();

            return `
                <div class="${itemClasses.join(' ')}" data-trophy-type="${EditManager.escapeHtml(item.id)}" ${item.comingSoon ? 'data-coming-soon="true"' : ''}>
                    <div class="picker-item-icon" style="background: rgba(255, 255, 255, 0.05); display: flex; align-items: center; justify-content: center;">
                        <img src="${EditManager.escapeHtml(faviconUrl)}" class="picker-item-favicon" loading="lazy" alt="${EditManager.escapeHtml(item.baslik)}"
                             onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';">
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
                    if (typeof window.toastBildirimiGoster === 'function') {
                        window.toastBildirimiGoster("Bu oyun desteği beta sürecinde çok yakında eklenecektir!", 3000, 'warning');
                    } else if (typeof EditManager.Global?.toastGoster === 'function') {
                        EditManager.Global.toastGoster("Bu oyun desteği beta sürecinde çok yakında eklenecektir!", 'warning');
                    }
                    this.kapat();
                    return;
                }

                const trophyType = el.dataset.trophyType;
                this.kapat();

                if (trophyType && EditManager.TrophiesView) {
                    const mevcutOge = aktifler.find(t => t.tur === trophyType);
                    const existingUser = mevcutOge ? mevcutOge.kullanici : '';
                    EditManager.TrophiesView.acTrophyFormu(trophyType, existingUser);
                }
            };
        });
    }
};
// #endregion

// #region 7: ETİKET SEÇİCİ YÖNETİMİ (TAG PICKER)
EditManager.TagPicker = {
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
            searchInput.placeholder = dolu ? 'Maksimum 6 etikete ulaştın' : 'Kendi etiketini yaz...';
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
                        <button type="button" class="tag-picker-remove-btn" title="Kaldır">&times;</button>
                    </span>
                `;
            }).join('');
        };

        stageEl.innerHTML = `
            <div class="tag-picker-stage-head">
                <span class="tag-picker-section-title">Seçili Etiketler (${mevcutTags.length}/6)</span>
                <span class="tag-picker-stage-hint">Satırlar arası sürükle &amp; bırak</span>
            </div>
            <div class="tag-editor-rows">
                <div class="tag-editor-row" data-row="0">
                    <span class="tag-editor-row-label">1. Satır</span>
                    <div class="tag-editor-row-pills${row1.length >= 4 ? ' is-dense-row' : ''}">${renderRowPills(row1, 'Buraya etiket sürükle')}</div>
                </div>
                <div class="tag-editor-row" data-row="1">
                    <span class="tag-editor-row-label">2. Satır</span>
                    <div class="tag-editor-row-pills${row2.length >= 4 ? ' is-dense-row' : ''}">${renderRowPills(row2, 'İsteğe bağlı 2. satır')}</div>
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
                EditManager.Global.degisiklikYapildi();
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
            EditManager.Global.toastGoster("Etiket en fazla 20 karakter olabilir!", 'warning');
            return false;
        }

        if (!kartVerisi.front_data) kartVerisi.front_data = {};
        if (!Array.isArray(kartVerisi.front_data.tags)) kartVerisi.front_data.tags = [];

        const tags = kartVerisi.front_data.tags;
        if (tags.some(t => t.toLowerCase() === temizTag.toLowerCase())) {
            EditManager.Global.toastGoster("Bu etiket zaten ekli.", 'warning');
            return false;
        }

        if (tags.length >= 6) {
            EditManager.Global.toastGoster("En fazla 6 etiket ekleyebilirsin!", 'warning');
            return false;
        }

        const [r1, r2] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
            ? RenderEngine.normalizeTagRows(tags, kartVerisi.front_data.tag_rows)
            : [tags.length, 0];

        if (r1 < 3 && r2 === 0 && temizTag.length <= 12) {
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
        const [r1, r2] = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.normalizeTagRows === 'function')
            ? RenderEngine.normalizeTagRows(tags, kartVerisi.front_data.tag_rows)
            : [tags.length, 0];

        const mevcutIndex = tags.findIndex(t => t.toLowerCase() === temizTag.toLowerCase());
        if (mevcutIndex === -1) return;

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
    }
};

EditManager.escapeHtml = function(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

EditManager.validateExternalUrl = function(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    let temiz = rawUrl.trim();
    if (!temiz || /[\u0000-\u001F\u007F\s]/.test(temiz) || temiz.length > 500) return null;
    if (!/^https:\/\//i.test(temiz)) {
        if (temiz.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(temiz)) {
            return null;
        }
        temiz = 'https://' + temiz;
    }
    try {
        const parsed = new URL(temiz);
        if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) return null;
        return {
            url: parsed.href,
            domain: parsed.hostname.replace(/^www\./i, '')
        };
    } catch {
        return null;
    }
};
// #endregion

// #region 8: TOPS KATEGORİ AYARLARI MODALI (TOPS MODAL)
EditManager.TopsModal = {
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
                    if (nameInput && (!nameInput.value.trim() || ['Favori Filmlerim', 'Favori Dizilerim', 'Favori Oyunlarım', 'Favori Animelerim', 'Favori Karakterlerim', 'Favori Kitaplarım', 'Favori Şarkılarım', 'Favorilerim'].includes(nameInput.value.trim()))) {
                        const ornekler = {
                            film: 'Favori Filmlerim',
                            dizi: 'Favori Dizilerim',
                            oyun: 'Favori Oyunlarım',
                            anime: 'Favori Animelerim',
                            karakter: 'Favori Karakterlerim',
                            kitap: 'Favori Kitaplarım',
                            muzik: 'Favori Şarkılarım'
                        };
                        nameInput.value = ornekler[this.seciliTur] || 'Favorilerim';
                    }
                };
            });
        }

        if (deleteBtn) {
            deleteBtn.onclick = async () => {
                const targetId = this.targetListId;
                if (!targetId || !kartVerisi.tops?.listeler) return;
                const targetList = kartVerisi.tops.listeler.find(l => l.id === targetId);
                const listName = targetList?.kategori || 'Liste';

                this.kapat();

                const onay = await EditManager.Global.confirmGoster({
                    baslik: `"${listName}" Listesini Sil`,
                    aciklama: "Bu kürasyon listesini ve içindeki tüm afişleri kaldırmak istediğinizden emin misiniz?",
                    onayMetni: "Listeyi Sil",
                    tehlikeliMi: true
                });

                if (onay) {
                    const idx = kartVerisi.tops.listeler.findIndex(l => l.id === targetId);
                    if (idx > -1) {
                        kartVerisi.tops.listeler.splice(idx, 1);
                        kartVerisi.tops.aktifListeId = null;
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.CompanionViews?.init();
                        EditManager.Global.degisiklikYapildi();
                        EditManager.Global.toastGoster(`"${listName}" listesi başarıyla kaldırıldı.`, 'success');
                    }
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

            if (titleEl) titleEl.textContent = 'Listeyi Düzenle';
            if (typeGroup) typeGroup.style.display = 'none';
            if (deleteBtn) deleteBtn.style.display = 'inline-flex';

            this.seciliTur = targetList.tur || 'film';

            if (nameInput) {
                nameInput.value = targetList.kategori || 'Favorilerim';
            }
            if (linkUrlInput) {
                linkUrlInput.value = targetList.harici_link?.url || '';
            }
        } else {
            // YENİ LİSTE OLUŞTURMA MODU: Kategori türü seçilebilir
            if (kartVerisi.tops.listeler.length >= 6) {
                EditManager.Global.toastGoster("En fazla 6 adet kürasyon listesi oluşturabilirsiniz!", 'warning');
                return;
            }

            if (titleEl) titleEl.textContent = 'Yeni Liste Oluştur';
            if (typeGroup) typeGroup.style.display = '';
            if (deleteBtn) deleteBtn.style.display = 'none';

            this.seciliTur = 'film';

            if (nameInput) {
                nameInput.value = 'Favori Filmlerim';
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
            EditManager.Global.toastGoster("Lütfen bir liste ismi girin!", 'warning');
            return;
        }

        const linkUrl = linkUrlInput ? linkUrlInput.value.trim() : '';
        let harici_link = null;
        if (linkUrl) {
            const validated = EditManager.validateExternalUrl(linkUrl);
            if (!validated) {
                EditManager.Global.toastGoster("Lütfen geçerli bir https:// bağlantısı girin.", 'warning');
                return;
            }
            harici_link = {
                baslik: (validated.domain || 'Harici Profil').slice(0, 50),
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
            if (kartVerisi.tops.listeler.length >= 6) {
                EditManager.Global.toastGoster("En fazla 6 adet kürasyon listesi oluşturabilirsiniz!", 'warning');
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

// #region 9: İÇERİK ARAMA VE AFİŞ SEÇME MODALI (MEDIA SEARCH MODAL)
EditManager.MediaSearchModal = {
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
                    this.sonuclariCiz([], 'Aramak için bir isim yazın...');
                    return;
                }
                if (query.length < 2) {
                    this.aktifIstekId++;
                    this.sonuclariCiz([], 'Aramak için en az 2 karakter yazın...');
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

        const turBasliklari = {
            film: { baslik: 'Film Ara', placeholder: 'Film adı yazın (Örn: Inception, Interstellar)...', etiket: 'FİLM' },
            dizi: { baslik: 'Dizi Ara', placeholder: 'Dizi adı yazın (Örn: Breaking Bad, Dark)...', etiket: 'DİZİ' },
            oyun: { baslik: 'Oyun Ara', placeholder: 'Oyun adı yazın (Örn: Cyberpunk 2077, Elden Ring)...', etiket: 'OYUN' },
            anime: { baslik: 'Anime Ara', placeholder: 'Anime adı yazın (Örn: Death Note, Attack on Titan)...', etiket: 'ANİME' },
            karakter: { baslik: 'Karakter Ara', placeholder: 'Karakter adı yazın (Örn: Tyler Durden, Levi, Walter White)...', etiket: 'KARAKTER' },
            kitap: { baslik: 'Kitap Ara', placeholder: 'Kitap adı yazın (Örn: Dune, 1984, Yüzüklerin Efendisi)...', etiket: 'KİTAP' },
            muzik: { baslik: 'Müzik Ara', placeholder: 'Şarkı veya sanatçı adı yazın (Örn: Daft Punk, Sezen Aksu)...', etiket: 'MÜZİK' }
        };

        const config = turBasliklari[this.aramaTuru] || turBasliklari.film;

        if (titleEl) titleEl.textContent = config.baslik;
        if (descEl) descEl.textContent = `Seçili kategori türü: ${config.etiket} — Listedeki ${this.aramaTuru === 'muzik' ? 'parçalardan' : 'yapımlardan'} birini seçin.`;
        if (searchInput) {
            searchInput.value = '';
            searchInput.placeholder = config.placeholder;
        }

        this.sonuclariCiz([], 'Aramak için bir isim yazın...');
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
            this.sonuclariCiz([], 'Aramak için en az 2 karakter yazın...');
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
                    <span>Aranıyor...</span>
                </div>
            `;
        }

        try {
            const sonuclar = await icerikAra(query, this.aramaTuru);
            if (buIstekId !== this.aktifIstekId) return; // Eski isteğin cevabını yoksay

            if (!sonuclar || sonuclar.length === 0) {
                this.sonuclariCiz([], `"${query}" ile ilgili sonuç bulunamadı.`);
            } else {
                this.sonuclariCiz(sonuclar);
            }
        } catch (err) {
            if (buIstekId !== this.aktifIstekId) return;
            console.error("Arama hatası:", err);
            const mesaj = (err && err.code === 'RATE_LIMIT')
                ? "Çok hızlı arama yapıyorsunuz. Lütfen birkaç saniye bekleyin."
                : 'Arama sırasında bir sorun oluştu.';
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

        const turEtiketleri = {
            film: 'FİLM',
            dizi: 'DİZİ',
            oyun: 'OYUN',
            anime: 'ANİME',
            karakter: 'KARAKTER',
            kitap: 'KİTAP',
            muzik: 'MÜZİK'
        };
        const turEtiketi = turEtiketleri[this.aramaTuru] || String(this.aramaTuru || '').toUpperCase();

        resultsWrap.innerHTML = sonuclar.map((item, idx) => {
            const rawAfis = item.afis_url || item.gorsel_url;
            const safeAfis = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.getGorselUrl === 'function')
                ? RenderEngine.getGorselUrl(rawAfis)
                : null;
            const posterClass = isMusic ? 'tops-search-poster is-square' : 'tops-search-poster';
            const posterHtml = (safeAfis && safeAfis !== '#')
                ? `<img class="${posterClass}" src="${EditManager.escapeHtml(safeAfis)}" alt="${EditManager.escapeHtml(item.baslik)}" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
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
            const previewBtnHtml = (isMusic && item.onizleme_url)
                ? `<button type="button" class="tops-search-preview-btn${isLoadingThis ? ' is-loading' : (isPlayingThis ? ' is-playing' : '')}" data-preview-url="${EditManager.escapeHtml(item.onizleme_url)}" title="${isLoadingThis ? 'Yükleniyor...' : (isPlayingThis ? 'Önizlemeyi Durdur' : '30 sn Önizle')}" aria-label="${isLoadingThis ? 'Yükleniyor...' : (isPlayingThis ? 'Önizlemeyi Durdur' : '30 sn Önizle')}">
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
            EditManager.Global.toastGoster("Bu listeye en fazla 3 adet vitrin afişi ekleyebilirsiniz!", 'warning');
            this.kapat();
            return;
        }

        const oge = {
            id: secilen.id || secilen.kimlik || ('top_' + Date.now()),
            baslik: secilen.baslik || 'Bilinmeyen Yapım',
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

// #region 9.9: İSTEĞE BAĞLI ALAN YÖNETİMİ (GAMING / WIDGETS / TROPHIES / SHOWCASE)
EditManager.Sections = {
    _inited: false,
    _kaydediliyor: false,

    META: {
        gaming: {
            baslik: 'Gaming',
            alt: 'Rekabetçi oyun derecelerini ve elolarını sergile.',
            icerik: 'eklediğin tüm oyunlar',
            renk: '#ff3b56',
            ikon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line><rect x="2" y="6" width="20" height="12" rx="4"></rect></svg>'
        },
        widgets: {
            baslik: 'Widgets',
            alt: 'Monkeytype, Chess.com, Duolingo ve osu! istatistikleri.',
            icerik: 'eklediğin tüm widget\'lar',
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
            baslik: 'Showcase',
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

        list.innerHTML = SectionManager.TUM_ALANLAR.map(id => {
            const meta = this.META[id];
            const ekli = aktifler.includes(id);
            const rozetler = [
                meta.beta ? '<span class="picker-soon-badge">Beta</span>' : '',
                ekli ? '<span class="picker-added-badge">Profilde</span>' : ''
            ].join('');
            const aksiyon = ekli
                ? `<button type="button" class="section-manager-btn is-remove" data-section-remove="${id}" title="${esc(meta.baslik)} alanını kaldır">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        <span>Kaldır</span>
                   </button>`
                : `<button type="button" class="section-manager-btn is-add" data-section-add="${id}" title="${esc(meta.baslik)} alanını ekle">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        <span>Ekle</span>
                   </button>`;

            return `
                <div class="section-picker-item section-manager-item ${ekli ? 'is-already-added' : ''}" data-section-id="${id}" style="--section-color: ${meta.renk};">
                    <div class="picker-item-icon">${meta.ikon}</div>
                    <div class="picker-item-info">
                        <div class="picker-item-title-row">
                            <span class="picker-item-title">${esc(meta.baslik)}</span>
                            ${rozetler}
                        </div>
                        <span class="picker-item-desc">${esc(meta.alt)}</span>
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

        this.kapat();
        const mesaj = aktifler.length === 0
            ? `${this.META[id].baslik} eklendi! Daha sonra Hesabım > Alanları Yönet'ten yeni kartlar ekleyebilirsin.`
            : `${this.META[id].baslik} alanı profiline eklendi.`;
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

        const icerikVar = SectionManager._icerikVarMi(kartVerisi, id);
        const onay = await EditManager.Global.confirmGoster({
            baslik: `"${meta.baslik}" Alanını Kaldır`,
            aciklama: icerikVar
                ? `Bu alan profilinden kaldırılacak ve ${meta.icerik} kalıcı olarak silinecek. Emin misiniz?`
                : 'Bu alan profilinden kaldırılacak. Daha sonra istediğin zaman tekrar ekleyebilirsin.',
            onayMetni: 'Alanı Kaldır',
            tehlikeliMi: true
        });
        if (!onay) return;

        const basarili = await this.alanlariKaydet(aktifler.filter(x => x !== id), id);
        if (!basarili) return;

        EditManager.Global.toastGoster(`${meta.baslik} alanı profilinden kaldırıldı.`, 'success');
    },

    /**
     * Aktif alan listesini anında Supabase'e kaydeder.
     * Kaydedilmemiş başka düzenlemeler (bio vb.) gönderilmesin diye front_data, orijinalVeri tabanı üzerine birleştirilir.
     * @param {string[]} yeniAlanlar Aktif olacak alan ID'leri
     * @param {string|null} temizlenecekAlan İçeriği kalıcı olarak silinecek alan
     * @param {boolean} sessiz Hata durumunda kullanıcıya toast gösterme (göç için)
     */
    async alanlariKaydet(yeniAlanlar, temizlenecekAlan = null, sessiz = false) {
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
            const { data, error } = await supabaseClient
                .from('profiles')
                .update(payload)
                .eq('auth_id', kartVerisi.auth_id)
                .select('id');
            if (error) throw error;
            if (!data || data.length === 0) throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');

            if (temizlenecekAlan === 'gaming' || temizlenecekAlan === 'widgets') {
                window._activeTrophyDetail = null;
            }
            if (typeof yerelOnbellekKaydet === 'function') yerelOnbellekKaydet(kartVerisi);
            basarili = true;
        } catch (err) {
            console.error('[Sections] Alanlar kaydedilemedi:', err);
            geriAl();
            if (!sessiz) EditManager.Global.toastGoster('Alanlar kaydedilemedi. Lütfen tekrar deneyin.', 'error');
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
        if (typeof EditManager.Global?.degisiklikYapildi === 'function') EditManager.Global.degisiklikYapildi();
        if (this.acikMi()) this.renderListe();

        return basarili;
    }
};
// #endregion

// #region 10: TOPS EŞLİKÇİ KART (SHOWCASE WING) DÜZENLEME MOTORU
EditManager.CompanionViews = {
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
                editToggleBtn.title = isNowEditing ? "Düzenlemeyi Bitir" : "Listeyi Düzenle";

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
            deleteListBtn.onclick = async (e) => {
                e.stopPropagation();
                const listName = aktifListe.kategori || 'Liste';
                const onay = await EditManager.Global.confirmGoster({
                    baslik: `"${listName}" Listesini Sil`,
                    aciklama: `"${listName}" listesini ve içindeki tüm afişleri silmek istediğinizden emin misiniz?`,
                    onayMetni: "Listeyi Sil",
                    tehlikeliMi: true
                });

                if (onay) {
                    const idx = tops.listeler.findIndex(l => l.id === aktifListe.id);
                    if (idx > -1) {
                        tops.listeler.splice(idx, 1);
                        tops.aktifListeId = null;
                        topsCompanion.classList.remove('is-detail-editing');
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.Global.degisiklikYapildi();
                        EditManager.Global.toastGoster(`"${listName}" listesi başarıyla silindi.`, 'success');
                    }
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
                    detailTitle.textContent = aktifListe.kategori || 'Liste';
                };

                input.onblur = kaydetBaslik;
                input.onkeydown = (ke) => {
                    if (ke.key === 'Enter') {
                        ke.preventDefault();
                        input.blur();
                    } else if (ke.key === 'Escape') {
                        detailTitle.textContent = aktifListe.kategori || 'Liste';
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
                        EditManager.Global.toastGoster("Lütfen geçerli bir https:// bağlantısı girin.", 'warning');
                        linkInput.value = aktifListe.harici_link?.url || '';
                        return;
                    }
                    linkInput.value = validated.url;
                    harici_link = {
                        baslik: (validated.domain || 'Harici Profil').slice(0, 50),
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
                delBtn.title = "Afişi Kaldır";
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
                        if (cardId) {
                            aktifListe.ogeler = aktifListe.ogeler.filter(x => (x.id || x.kimlik) !== cardId);
                        } else {
                            aktifListe.ogeler.splice(idx, 1);
                        }
                        RenderEngine.companionCiz(kartVerisi.tops);
                        EditManager.CompanionViews.init();
                        EditManager.Global.degisiklikYapildi();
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
                        EditManager.Global.degisiklikYapildi();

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
                    textDisplay.textContent = val.trim() || 'Bu içerik için henüz bir kullanıcı yorumu girilmedi.';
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
                        badge.title = 'Kullanıcı yorumunu görmek için tıkla';
                        badge.setAttribute('aria-label', 'Kullanıcı yorumu mevcut');
                        badge.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg><svg class="comment-chevron" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
                        footerEl.appendChild(badge);
                    }
                } else if (badge) {
                    badge.remove();
                    if (footerEl && footerEl.children.length === 0) {
                        footerEl.remove();
                    }
                }

                EditManager.Global.degisiklikYapildiDebounced();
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
                            if (cardId) {
                                aktifListe.ogeler = aktifListe.ogeler.filter(x => (x.id || x.kimlik) !== cardId);
                            } else {
                                aktifListe.ogeler.splice(idx, 1);
                            }
                            RenderEngine.companionCiz(kartVerisi.tops);
                            EditManager.CompanionViews.init();
                            EditManager.Global.degisiklikYapildi();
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
                            EditManager.Global.degisiklikYapildi();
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
                    const isWidgetsMode = (window._activeLeftWingMode === 'widgets');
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
                            EditManager.Global.degisiklikYapildi();
                        }
                    }
                }
            });
        }
    }
};
window.EditManager = EditManager;
// #endregion
