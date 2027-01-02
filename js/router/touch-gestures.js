import { AppState } from '../state.js';

// #region 2: DOKUNMATİK 3'LÜ DESTE KAYDIRMA MOTORU (TOUCH GESTURE ENGINE)
export const TouchGestureManager = {
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
    _lastMoveX: 0,
    _lastMoveTime: 0,
    _velocityX: 0,
    isTracking: false,
    hasSwiped: false,
    dragActive: false,
    dragEl: null,
    neighborEl: null,
    neighborDir: 0,
    scrollerEl: null,
    isScrollableEl: false,
    lockedAxis: null, // 'x' | 'y' | null (İlk ~10px harekette kilitlenir)
    threshold: 50, // Yanlışlıkla tetiklenmeyen sağlam yatay kaydırma eşiği (px)
    maxVerticalTolerance: 90, // Doğal başparmak açısı üst toleransı (px)

    _initialized: false,

    init() {
        if (this._initialized) return;
        const stage = document.getElementById('profileStage');
        if (!stage) return;
        this._initialized = true;

        this._boundTouchStart = (e) => this.handleTouchStart(e);
        this._boundTouchMove = (e) => this.handleTouchMove(e);
        this._boundTouchEnd = (e) => this.handleTouchEnd(e);
        this._boundTouchCancel = (e) => this.handleTouchCancel(e);

        window.addEventListener('touchstart', this._boundTouchStart, { passive: true });
    },

    _attachActiveTouchListeners() {
        if (this._activeTouchListenersBound) return;
        this._activeTouchListenersBound = true;
        window.addEventListener('touchmove', this._boundTouchMove, { passive: false });
        window.addEventListener('touchend', this._boundTouchEnd, { passive: true });
        window.addEventListener('touchcancel', this._boundTouchCancel, { passive: true });
    },

    _detachActiveTouchListeners() {
        if (!this._activeTouchListenersBound) return;
        this._activeTouchListenersBound = false;
        window.removeEventListener('touchmove', this._boundTouchMove);
        window.removeEventListener('touchend', this._boundTouchEnd);
        window.removeEventListener('touchcancel', this._boundTouchCancel);
    },

    isTouchDevice() {
        // matchMedia pointer: coarse ile yatay telefonlar ve tabletleri de kapsar
        return window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches;
    },

    canScrollVertically(deltaY) {
        if (!this.isScrollableEl || !this.scrollerEl) return false;
        const el = this.scrollerEl;
        if (deltaY < 0) {
            // Parmak yukarı gidiyor -> liste aşağı kaydırılmak isteniyor
            return (el.scrollTop + el.clientHeight) < (el.scrollHeight - 2);
        }
        if (deltaY > 0) {
            // Parmak aşağı gidiyor -> liste yukarı kaydırılmak isteniyor
            return el.scrollTop > 2;
        }
        return false;
    },

    cancelActiveGesture({ snapBack = false } = {}) {
        this._detachActiveTouchListeners();
        const wasDragActive = this.dragActive;
        const dragEl = this.dragEl;
        const neighborEl = this.neighborEl;
        const neighborDir = this.neighborDir;
        const deltaX = this.lastX - this.startX;

        this.isTracking = false;
        this.hasSwiped = false;
        this.dragActive = false;
        this.dragEl = null;
        this.neighborEl = null;
        this.neighborDir = 0;
        this.lockedAxis = null;
        this._velocityX = 0;

        if (wasDragActive && dragEl) {
            if (snapBack) {
                this._snapBackDrag(dragEl, deltaX, neighborEl, neighborDir);
            } else {
                dragEl.classList.remove('is-deck-visible');
                dragEl.style.transform = '';
                dragEl.style.opacity = '';
                if (neighborEl && neighborEl !== dragEl) {
                    neighborEl.classList.remove('is-deck-visible');
                    neighborEl.style.transform = '';
                    neighborEl.style.opacity = '';
                }
            }
        }
    },

    _snapBackDrag(el, fromX, neighborEl = null, dir = 0) {
        if (!el) return;
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stepPx = Router._getMobileDeckStepPx(el);
        if (reducedMotion) {
            el.classList.remove('is-deck-visible');
            el.style.transform = '';
            el.style.opacity = '';
            if (neighborEl) {
                neighborEl.classList.remove('is-deck-visible');
                neighborEl.style.transform = '';
                neighborEl.style.opacity = '';
            }
            return;
        }
        if (!Array.isArray(Router._activeDeckAnims)) {
            Router._activeDeckAnims = [];
        }
        const isMainCard = el.id === 'cardContainer';
        const fromOpacity = isMainCard ? 1 : Math.max(0.75, 1 - Math.abs(fromX) / (stepPx * 2));
        el.style.transform = '';
        el.style.opacity = '';
        if (Router._activeDragResetAnim) {
            try { Router._activeDragResetAnim.cancel(); } catch (err) {}
        }
        const anim = el.animate([
            { transform: `translate3d(${fromX}px, 0, 0)`, opacity: fromOpacity },
            { transform: 'translate3d(0, 0, 0)', opacity: 1 }
        ], {
            id: 'nook-mobile-deck',
            duration: 240,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
        });
        Router._activeDragResetAnim = anim;
        Router._activeDeckAnims.push(anim);
        anim.onfinish = () => {
            if (this.dragEl !== el && Router.getActiveDeckElement() !== el) {
                el.classList.remove('is-deck-visible');
            }
            if (Router._activeDragResetAnim === anim) {
                Router._activeDragResetAnim = null;
            }
        };

        if (neighborEl && neighborEl !== el && dir !== 0) {
            const neighborFromX = fromX + (dir < 0 ? stepPx : -stepPx);
            const neighborToX = dir < 0 ? stepPx : -stepPx;
            neighborEl.style.transform = '';
            neighborEl.style.opacity = '';
            if (Router._activeNeighborResetAnim) {
                try { Router._activeNeighborResetAnim.cancel(); } catch (err) {}
            }
            const nAnim = neighborEl.animate([
                { transform: `translate3d(${neighborFromX}px, 0, 0)`, opacity: 1 },
                { transform: `translate3d(${neighborToX}px, 0, 0)`, opacity: 0 }
            ], {
                id: 'nook-mobile-deck',
                duration: 240,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
            });
            Router._activeNeighborResetAnim = nAnim;
            Router._activeDeckAnims.push(nAnim);
            nAnim.onfinish = () => {
                if (this.dragEl !== neighborEl && this.neighborEl !== neighborEl && Router.getActiveDeckElement() !== neighborEl) {
                    neighborEl.classList.remove('is-deck-visible');
                }
                if (Router._activeNeighborResetAnim === nAnim) {
                    Router._activeNeighborResetAnim = null;
                }
            };
        }
    },

    handleTouchStart(e) {
        if (!this.isTouchDevice()) return;
        if (document.body.classList.contains('is-pointer-dragging')) return;
        if (AppState.suruklemeBitti && (Date.now() - AppState.suruklemeBitti < 350)) return;

        // Yalnızca sahne veya kartlar içerisindeki dokunuşları takip et
        const stage = document.getElementById('profileStage');
        if (!stage) return;
        const touchTarget = e.target;
        if (!stage.contains(touchTarget) && touchTarget !== stage) {
            this.isTracking = false;
            return;
        }

        // Açık aktif modal veya düzenleme modu kontrolü
        // (Sadece açık .is-open / .is-active sınıflarını kontrol et; DOM'da gizli duran panelleri yanlışlıkla yakalama)
        const activeModal = document.querySelector(
            '.nook-modal.is-active, .auth-modal.is-open, .image-cropper-modal.is-open, ' +
            '.tag-picker-modal.is-open, .block-delete-modal.is-open, .tops-setup-modal.is-open, ' +
            '.tops-search-modal.is-open, .trophy-picker-modal.is-open, .share-profile-modal.is-open, .modal.is-open'
        );
        const isEditingActive = Boolean(document.querySelector('.companion-card.is-detail-editing'))
            || Boolean(typeof AppState !== 'undefined' && AppState.frontEditingActive)
            || Boolean(document.querySelector('.nook-link-row.is-expanded'));
        if (activeModal || isEditingActive) {
            this.isTracking = false;
            return;
        }

        if (e.touches.length !== 1) {
            if (this.isTracking || this.dragActive) {
                this.cancelActiveGesture({ snapBack: true });
            }
            return;
        }

        // 1. Dokunuş kaydırılabilir bir iç scroll alanı içinde mi başladı?
        const scroller = touchTarget.closest('.scrollable-fade, .companion-body');
        this.scrollerEl = scroller || null;
        this.isScrollableEl = !!(scroller && scroller.scrollHeight > scroller.clientHeight + 2);

        const touch = e.touches[0];
        const now = Date.now();
        this.startX = touch.clientX;
        this.startY = touch.clientY;
        this.lastX = touch.clientX;
        this.lastY = touch.clientY;
        this._lastMoveX = touch.clientX;
        this._lastMoveTime = now;
        this._velocityX = 0;
        this.startTime = now;
        this.isTracking = true;
        this.hasSwiped = false;
        this.dragActive = false;
        this.dragEl = null;
        this.neighborEl = null;
        this.neighborDir = 0;
        this.lockedAxis = null;
        this._attachActiveTouchListeners();
    },

    handleTouchMove(e) {
        if (!this.isTracking) return;
        if (document.body.classList.contains('is-pointer-dragging')) {
            this.cancelActiveGesture({ snapBack: false });
            return;
        }
        if (e.touches.length !== 1) {
            this.cancelActiveGesture({ snapBack: true });
            return;
        }

        const touch = e.touches[0];
        const now = Date.now();
        const dt = now - this._lastMoveTime;
        if (dt > 0) {
            this._velocityX = (touch.clientX - this._lastMoveX) / dt;
            this._lastMoveX = touch.clientX;
            this._lastMoveTime = now;
        }
        this.lastX = touch.clientX;
        this.lastY = touch.clientY;
        const deltaX = touch.clientX - this.startX;
        const deltaY = touch.clientY - this.startY;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        // 3. İlk ~10px harekette ekseni kilitle (axis lock: 'x' | 'y')
        if (!this.lockedAxis && (absX > 10 || absY > 10)) {
            if (absX >= absY) {
                this.lockedAxis = 'x';
            } else {
                this.lockedAxis = 'y';
            }
        }

        // X ekseni kilitlendiyse: deste >= 2 kart içeriyorsa parmağı canlı takip et ve tarayıcı geçmiş kaydırmasını engelle
        if (this.lockedAxis === 'x') {
            const deckOrder = Router.getDeckOrder();
            if (deckOrder.length > 1 && absX > 8) {
                if (e.cancelable) {
                    e.preventDefault();
                }
                if (!this.dragActive && typeof Router.finalizePendingMobileTransition === 'function') {
                    Router.finalizePendingMobileTransition();
                }
                const activeEl = Router.getActiveDeckElement();
                if (activeEl) {
                    if (Router._activeDragResetAnim) {
                        try { Router._activeDragResetAnim.cancel(); } catch (err) {}
                        Router._activeDragResetAnim = null;
                    }
                    if (Router._activeNeighborResetAnim) {
                        try { Router._activeNeighborResetAnim.cancel(); } catch (err) {}
                        Router._activeNeighborResetAnim = null;
                    }
                    this.dragActive = true;
                    this.dragEl = activeEl;

                    const stepPx = Router._getMobileDeckStepPx(activeEl);
                    const dir = deltaX < 0 ? -1 : 1;
                    const currentPos = Router.getCurrentDeckPosition();
                    const currentIdx = Math.max(0, deckOrder.indexOf(currentPos));
                    const targetIdx = dir < 0
                        ? (currentIdx + 1) % deckOrder.length
                        : (currentIdx - 1 + deckOrder.length) % deckOrder.length;
                    const candidateEl = Router.getDeckElementForPosition(deckOrder[targetIdx]);

                    if (this.neighborEl && this.neighborEl !== candidateEl) {
                        this.neighborEl.classList.remove('is-deck-visible');
                        this.neighborEl.style.transform = '';
                        this.neighborEl.style.opacity = '';
                    }
                    if (candidateEl && candidateEl !== activeEl) {
                        this.neighborEl = candidateEl;
                        this.neighborDir = dir;
                        const neighborX = deltaX + (dir < 0 ? stepPx : -stepPx);
                        candidateEl.classList.add('is-deck-visible');
                        candidateEl.style.transform = `translate3d(${neighborX}px, 0, 0)`;
                        candidateEl.style.opacity = '1';
                    } else {
                        this.neighborEl = null;
                        this.neighborDir = 0;
                    }

                    activeEl.classList.add('is-deck-visible');
                    activeEl.style.transform = `translate3d(${deltaX}px, 0, 0)`;
                    activeEl.style.opacity = activeEl.id === 'cardContainer'
                        ? '1'
                        : String(Math.max(0.75, 1 - absX / (stepPx * 2)));
                }
            }
            return;
        }

        // Dikey eksen kilitlendiyse ve iç liste gerçekten kaydırılamıyorsa (veya sınırda ise),
        // geri dönüş / flip jesti için yerel kaydırma momentumunu engelle
        const stage = document.getElementById('profileStage');
        const isShowcaseOpen = stage && stage.classList.contains('is-showcase-active');
        const isTrophiesOpen = stage && stage.classList.contains('is-trophies-active');
        const isDetailActive = (isShowcaseOpen && typeof kartVerisi !== 'undefined' && kartVerisi?.tops?.aktifListeId) ||
                               (isTrophiesOpen && typeof window !== 'undefined' && AppState.activeTrophyDetail);

        if (this.lockedAxis === 'y' && !this.canScrollVertically(deltaY) && deltaY < -10 && absY > absX * 1.2) {
            if (isDetailActive || (!stage?.classList.contains('has-companion-open') && !Router.isFlipped)) {
                if (e.cancelable) {
                    e.preventDefault();
                }
            }
        }
    },

    handleTouchCancel(e) {
        this._detachActiveTouchListeners();
        if (!this.isTracking) return;
        if (document.body.classList.contains('is-pointer-dragging') || (AppState.suruklemeBitti && (Date.now() - AppState.suruklemeBitti < 350))) {
            this.cancelActiveGesture({ snapBack: false });
            return;
        }
        const deltaX = this.lastX - this.startX;
        const deltaY = this.lastY - this.startY;
        this.evaluateSwipe(deltaX, deltaY);
        if (this.dragActive && !this.hasSwiped) {
            this._snapBackDrag(this.dragEl, deltaX, this.neighborEl, this.neighborDir);
        }
        this.isTracking = false;
        this.dragActive = false;
        this.dragEl = null;
        this.neighborEl = null;
        this.neighborDir = 0;
        this.lockedAxis = null;
        this._velocityX = 0;
    },

    handleTouchEnd(e) {
        this._detachActiveTouchListeners();
        if (!this.isTracking) return;
        if (document.body.classList.contains('is-pointer-dragging') || (AppState.suruklemeBitti && (Date.now() - AppState.suruklemeBitti < 350))) {
            this.cancelActiveGesture({ snapBack: false });
            return;
        }
        this.isTracking = false;

        let endX = this.lastX;
        let endY = this.lastY;
        if (e.changedTouches && e.changedTouches.length === 1) {
            endX = e.changedTouches[0].clientX;
            endY = e.changedTouches[0].clientY;
        }

        const deltaX = endX - this.startX;
        const deltaY = endY - this.startY;
        this.evaluateSwipe(deltaX, deltaY);
        if (this.dragActive && !this.hasSwiped) {
            this._snapBackDrag(this.dragEl, deltaX, this.neighborEl, this.neighborDir);
        }
        this.dragActive = false;
        this.dragEl = null;
        this.neighborEl = null;
        this.neighborDir = 0;
        this.lockedAxis = null;
        this._velocityX = 0;
    },

    evaluateSwipe(deltaX, deltaY) {
        if (this.hasSwiped) return;
        if (document.body.classList.contains('is-pointer-dragging')) return;
        if (AppState.suruklemeBitti && (Date.now() - AppState.suruklemeBitti < 350)) return;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);
        const elapsed = Date.now() - this.startTime;

        const stage = document.getElementById('profileStage');
        const isShowcaseOpen = stage && stage.classList.contains('is-showcase-active');
        const isTrophiesOpen = stage && stage.classList.contains('is-trophies-active');
        const isAnyOpen = stage && stage.classList.contains('has-companion-open');

        // 800ms üzeri uzun dokunuşlar dikey/sürüklemesiz jest sayılmaz (aktif yatay sürükleme hariç)
        if (!this.dragActive && elapsed <= 800) {
            // [0. Liste İçeriğinin / Detayın İçindeyken Yukarı Kaydırma -> Master Listeye Geri Dön]
            if (isAnyOpen && !this.canScrollVertically(deltaY) && absY >= 50 && absY > absX * 1.3 && deltaY < 0) {
                if (isShowcaseOpen && typeof kartVerisi !== 'undefined' && kartVerisi.tops && kartVerisi.tops.aktifListeId) {
                    this.hasSwiped = true;
                    kartVerisi.tops.aktifListeId = null;
                    kartVerisi.tops._manualMaster = true;
                    if (typeof RenderEngine !== 'undefined') RenderEngine.companionCiz(kartVerisi.tops);
                    return;
                } else if (isTrophiesOpen && AppState.activeTrophyDetail) {
                    this.hasSwiped = true;
                    AppState.activeTrophyDetail = null;
                    AppState.manualTrophyMaster = true;
                    if (typeof RenderEngine !== 'undefined') RenderEngine.trophiesCiz(kartVerisi);
                    return;
                }
            }

            // [1. Profil Bloğunun Üstündeyken Dikey Kaydırma (Yukarı -> Arkaya / Aşağı -> Ön Yüze)]
            if (!isAnyOpen && this.lockedAxis !== 'x') {
                if (!Router.isFlipped) {
                    // Ön yüzdeyken Yukarı Kaydırma (Swipe-Up, deltaY < -50) -> Kartı arkaya çevir
                    if (!this.canScrollVertically(deltaY) && absY > 50 && absY > absX * 1.5 && deltaY < 0) {
                        this.hasSwiped = true;
                        Router.setFlipped(true);
                        return;
                    }
                } else {
                    // Arka yüzdeyken: kaydırılabilir liste varsa sadece en üstteyken aşağı çekince ön yüze dön
                    const canFlipBack = this.isScrollableEl
                        ? (deltaY > 50 && absY > absX * 1.5 && !this.canScrollVertically(deltaY))
                        : (absY > 50 && absY > absX * 1.5);
                    if (canFlipBack) {
                        this.hasSwiped = true;
                        Router.setFlipped(false);
                        return;
                    }
                }
            }
        }

        // Eğer eksen Y olarak kilitlendiyse yatay swipe çalıştırma
        if (this.lockedAxis === 'y') return;

        // 2. Yatay swipe eşiği (mesafe veya hızlı flick ivmesi)
        const stepPx = Router._getMobileDeckStepPx(this.dragEl || Router.getActiveDeckElement());
        const avgVx = deltaX / Math.max(1, elapsed);
        const instVx = this._velocityX;
        const vx = (instVx * deltaX > 0 && Math.abs(instVx) > Math.abs(avgVx)) ? instVx : avgVx;

        if (this.dragActive) {
            const commitDist = Math.min(72, Math.round(stepPx * 0.22));
            const passedDragCommit = absX >= commitDist || (absX >= 24 && Math.abs(vx) >= 0.32 && (vx * deltaX) > 0);
            if (!passedDragCommit) return;
        } else {
            if (elapsed > 800) return;
            const passedThreshold = absX >= this.threshold || (absX >= 24 && Math.abs(vx) >= 0.35);
            if (!passedThreshold) return;
            if (absY > this.maxVerticalTolerance || absX < absY * 1.35) return;
        }

        const deckOrder = Router.getDeckOrder();
        // Profilde hiç ek alan yoksa yatay kaydırma yapılacak bir deste yok
        if (deckOrder.length <= 1) return;

        this.hasSwiped = true;

        const currentPos = Router.getCurrentDeckPosition();
        const currentIdx = Math.max(0, deckOrder.indexOf(currentPos));
        const dir = deltaX < 0 ? -1 : 1;
        const targetIdx = dir < 0
            ? (currentIdx + 1) % deckOrder.length
            : (currentIdx - 1 + deckOrder.length) % deckOrder.length;
        const target = deckOrder[targetIdx];

        if (target === 'main') {
            Router.toggleCompanion(false, 'showcase', dir, deltaX);
        } else {
            Router.toggleCompanion(true, target, dir, deltaX);
        }
    }
};
// #endregion
