import { AppState } from '../state.js';

/**
 * Tekil pointer + touch (320ms long-press) sürükleme/sıralama çekirdeği.
 * Hem tek listeli (`initPointerSortable`) hem çok satırlı (`initTagRowSortable`) motorlar bu çekirdeği paylaşır.
 */
function createPointerSortableCore(rootEl, config) {
    if (!rootEl) return;

    const {
        itemSelector,
        excludedDragSelectors,
        canDrag = null,
        cleanupProp,
        activeCleanupProp,
        getScopeContainer,
        onDragStart = null,
        onMoveStep,
        onCleanupAfterDrop = null,
        onDrop = null,
        onDragEnd = null,
        getDropPayload = null
    } = config;

    if (typeof rootEl[cleanupProp] === 'function') {
        rootEl[cleanupProp]();
        rootEl[cleanupProp] = null;
    }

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

    const startDraggingEngine = (clientX, clientY) => {
        if (!draggedItem || isDragging) return;
        isDragging = true;

        if (pointerType === 'touch' && activePointerId && draggedItem.setPointerCapture) {
            try { draggedItem.setPointerCapture(activePointerId); } catch (_) {}
        }

        const scopeContainer = getScopeContainer(draggedItem);
        const cRect = scopeContainer
            ? scopeContainer.getBoundingClientRect()
            : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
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
        if (typeof window !== 'undefined' && window.TouchGestureManager?.cancelActiveGesture) {
            window.TouchGestureManager.cancelActiveGesture({ snapBack: false });
        }
        if (typeof onDragStart === 'function') onDragStart(draggedItem);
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

        if (onMoveStep(e, draggedItem)) {
            hasMoved = true;
        }
    };

    const onPointerUp = () => {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }

        if (typeof rootEl[activeCleanupProp] === 'function') {
            rootEl[activeCleanupProp]();
            rootEl[activeCleanupProp] = null;
        } else {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        }

        if (typeof onCleanupAfterDrop === 'function') {
            onCleanupAfterDrop();
        }

        if (dragPortal) {
            dragPortal.remove();
            dragPortal = null;
            dragClone = null;
        }

        if (draggedItem) {
            if (activePointerId && draggedItem.releasePointerCapture) {
                try { draggedItem.releasePointerCapture(activePointerId); } catch (_) {}
            }
            draggedItem.style.pointerEvents = '';
            draggedItem.classList.remove('is-dragging', 'is-drag-placeholder', 'is-longpressed');
        }
        activePointerId = null;
        document.body.classList.remove('is-pointer-dragging');

        if (isDragging) {
            AppState.suruklemeBitti = Date.now();
            const payload = typeof getDropPayload === 'function' ? getDropPayload() : undefined;
            if (hasMoved && typeof onDrop === 'function') {
                if (payload !== undefined) onDrop(payload);
                else onDrop();
            }
            if (typeof onDragEnd === 'function') {
                if (payload !== undefined) onDragEnd(hasMoved, payload);
                else onDragEnd(hasMoved);
            }
        }

        draggedItem = null;
        isDragging = false;
    };

    const onPointerDown = (e) => {
        const isPreview = typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive;
        if (typeof isOwner === 'undefined' || !isOwner || isPreview) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target.closest(excludedDragSelectors)) return;

        const item = e.target.closest(itemSelector);
        if (!item || !rootEl.contains(item)) return;
        if (typeof canDrag === 'function' && !canDrag(item, e.target)) return;

        if (typeof rootEl[activeCleanupProp] === 'function') {
            rootEl[activeCleanupProp]();
            rootEl[activeCleanupProp] = null;
        }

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
                    try { navigator.vibrate(40); } catch (_) {}
                }
                startDraggingEngine(startX, startY);
            }, 320);
        }

        const onTouchMove = (ev) => {
            if (isDragging && ev.cancelable) ev.preventDefault();
        };
        const onPointerCancel = (ev) => onPointerUp(ev);

        rootEl[activeCleanupProp] = () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);
            window.removeEventListener('touchmove', onTouchMove);
        };

        window.addEventListener('pointermove', onPointerMove, { passive: false });
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);
        if (pointerType === 'touch') {
            window.addEventListener('touchmove', onTouchMove, { passive: false });
        }
    };

    rootEl.addEventListener('pointerdown', onPointerDown);

    rootEl[cleanupProp] = () => {
        rootEl.removeEventListener('pointerdown', onPointerDown);
        if (typeof rootEl[activeCleanupProp] === 'function') {
            rootEl[activeCleanupProp]();
            rootEl[activeCleanupProp] = null;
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
}

export function initPointerSortable(container, options) {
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

    let lastSwapTime = 0;

    createPointerSortableCore(container, {
        itemSelector,
        excludedDragSelectors,
        canDrag,
        cleanupProp: '_pointerSortableCleanup',
        activeCleanupProp: '_activeDragCleanup',
        getScopeContainer: (draggedItem) => (
            draggedItem.closest('.companion-card') ||
            draggedItem.closest('.tops-companion-card') ||
            draggedItem.closest('.trophies-companion-card') ||
            draggedItem.closest('.card-container')
        ),
        onDragStart,
        onDrop,
        onDragEnd,
        onMoveStep: (e, draggedItem) => {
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
            if (!hit) return false;

            const targetItem = hit.closest(itemSelector);
            if (!targetItem || targetItem === draggedItem || !container.contains(targetItem)) return false;
            if (targetItem.closest('.tag-add-pill, .tops-add-btn, .top-add-form')) return false;

            const now = Date.now();
            if (axis !== 'y' && now - lastSwapTime < 150) return false;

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
                if (targetItem.nextElementSibling === draggedItem) return false;
                targetItem.after(draggedItem);
            } else {
                if (targetItem.previousElementSibling === draggedItem) return false;
                targetItem.before(draggedItem);
            }

            lastSwapTime = now;
            if (typeof onMove === 'function') onMove(draggedItem, targetItem);
            return true;
        }
    });
}

export function initTagRowSortable(stageEl, options) {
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

    const findTargetRow = (clientY) => {
        const rows = [...stageEl.querySelectorAll(rowSelector)];
        if (rows.length === 0) return null;
        if (rows.length === 1) return rows[0];

        let bestRow = rows[0];
        let bestDist = Infinity;
        rows.forEach(r => {
            const rect = r.getBoundingClientRect();
            if (clientY >= rect.top - 6 && clientY <= rect.bottom + 6) {
                const dist = Math.abs(clientY - (rect.top + rect.height / 2));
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

    createPointerSortableCore(stageEl, {
        itemSelector,
        excludedDragSelectors,
        canDrag,
        cleanupProp: '_tagRowSortableCleanup',
        activeCleanupProp: '_activeTagDragCleanup',
        getScopeContainer: (draggedItem) => (
            draggedItem.closest('.card-container') ||
            draggedItem.closest('.tag-picker-panel')
        ),
        onDragStart,
        onDrop,
        onDragEnd,
        onCleanupAfterDrop: () => {
            stageEl.querySelectorAll(rowSelector).forEach(r => r.classList.remove('is-drop-target'));
        },
        getDropPayload: () => [...stageEl.querySelectorAll(rowSelector)].map(r => {
            const pc = getPillsContainer(r);
            return getRealPills(pc).map(p => p.dataset.tag).filter(Boolean);
        }),
        onMoveStep: (e, draggedItem) => {
            const targetRow = findTargetRow(e.clientY);
            if (!targetRow) return false;

            stageEl.querySelectorAll(rowSelector).forEach(r => {
                r.classList.toggle('is-drop-target', r === targetRow);
            });

            const targetContainer = getPillsContainer(targetRow);
            if (!targetContainer) return false;

            const now = Date.now();
            const currentContainer = draggedItem.parentElement;
            const changingRow = currentContainer !== targetContainer;
            if (!changingRow && now - lastSwapTime < 90) return false;

            const siblings = getRealPills(targetContainer).filter(el => el !== draggedItem);
            let insertBeforeEl = null;

            for (const sib of siblings) {
                const box = sib.getBoundingClientRect();
                if (e.clientX < (box.left + box.width / 2) - 6) {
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

            if (alreadyInPlace && !changingRow) return false;

            if (insertBeforeEl) {
                targetContainer.insertBefore(draggedItem, insertBeforeEl);
            } else {
                targetContainer.appendChild(draggedItem);
            }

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
                        if (otherAdd) otherContainer.insertBefore(overflowEl, otherAdd);
                        else otherContainer.appendChild(overflowEl);
                    }
                }
            }

            syncDenseClasses();
            lastSwapTime = now;
            return true;
        }
    });
}
