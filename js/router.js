// #region 1: NAVİGASYON VE DRILL-DOWN ROUTER
const Router = {
    cardContainer: null,
    cardElement: null,
    isFlipped: false,
    isFlipping: false,
    _flipTimeout: null,
    _cancelPending: null,
    _historyDepth: 0,
    _handlingPopstate: false,

    pushNavState(kind = 'step') {
        if (this._handlingPopstate || typeof history === 'undefined' || typeof history.pushState !== 'function') return;
        try {
            this._historyDepth += 1;
            history.pushState({ nookNav: kind, depth: this._historyDepth }, '');
        } catch (_) {}
    },

    _closeTopOpenModal() {
        const activeModals = Array.from(document.querySelectorAll(
            '.image-cropper-modal.is-open, .tops-search-modal.is-open, .tops-setup-modal.is-open, .tag-picker-modal.is-open, .trophy-picker-modal.is-open, .block-delete-modal.is-open, .auth-modal.is-open'
        ));
        if (activeModals.length === 0) return false;

        const confirmModal = activeModals.find(m => m.id === 'block-delete-modal');
        const topModal = confirmModal || activeModals[activeModals.length - 1];
        if (topModal.id === 'cropper-modal') {
            const cancelBtn = document.getElementById('cropper-cancel-btn');
            if (cancelBtn) cancelBtn.click();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'section-manager-modal') {
            if (window.EditManager?.Sections) window.EditManager.Sections.kapat();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'trophy-picker-modal') {
            if (window.EditManager?.TrophyPicker) window.EditManager.TrophyPicker.kapat();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'tops-search-modal') {
            if (window.EditManager?.MediaSearchModal) window.EditManager.MediaSearchModal.kapat();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'tops-setup-modal') {
            if (window.EditManager?.TopsSetupModal) window.EditManager.TopsSetupModal.kapat();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'tag-picker-modal') {
            if (window.EditManager?.TagPicker) window.EditManager.TagPicker.kapat();
            else topModal.classList.remove('is-open');
        } else if (topModal.id === 'block-delete-modal') {
            const cancelBtn = document.getElementById('block-delete-cancel');
            if (cancelBtn) cancelBtn.click();
            else topModal.classList.remove('is-open');
        } else {
            topModal.classList.remove('is-open');
        }
        return true;
    },

    stepBackCompanion() {
        const stage = document.getElementById('profileStage');
        if (!stage || !stage.classList.contains('has-companion-open')) return false;

        if (stage.classList.contains('is-showcase-active')) {
            const topsContainer = document.getElementById('tops-container-wrap');
            if (topsContainer && topsContainer.classList.contains('has-expanded-item')) {
                topsContainer.classList.remove('has-expanded-item');
                topsContainer.querySelectorAll('.top-item-card.is-expanded, .top-item-unit.is-expanded').forEach(c => c.classList.remove('is-expanded'));
                return true;
            }
            if (typeof kartVerisi !== 'undefined' && kartVerisi?.tops?.aktifListeId) {
                kartVerisi.tops.aktifListeId = null;
                kartVerisi.tops._manualMaster = true;
                const compCard = document.getElementById('topsCompanionCard');
                if (compCard) compCard.classList.remove('is-detail-editing');
                if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.companionCiz === 'function') {
                    RenderEngine.companionCiz(kartVerisi.tops);
                }
                return true;
            }
        }

        if (stage.classList.contains('is-trophies-active') && window._activeTrophyDetail) {
            window._activeTrophyDetail = null;
            window._manualTrophyMaster = true;
            const trophiesCompanion = document.getElementById('trophiesCompanionCard');
            if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
            if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.trophiesCiz === 'function' && typeof kartVerisi !== 'undefined') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
            return true;
        }

        this.toggleCompanion(false);
        return true;
    },

    init() {
        this.cardContainer = document.getElementById('cardContainer');
        this.cardElement = document.getElementById('nookCard') || this.cardContainer?.querySelector('.nook-card');

        // Başlangıçta arka yüzü inert yap (klavye ve ekran okuyucu erişimini kapat)
        const back = this.cardElement?.querySelector('.card-back');
        if (back) back.inert = true;

        const flipToFrontBtn = document.getElementById('flipToFrontBtn');
        const cardFlipHintBtn = document.getElementById('cardFlipHintBtn');
        const triggerShowcaseBtn = document.getElementById('triggerShowcaseBtn');
        const triggerTrophiesBtn = document.getElementById('triggerTrophiesBtn');
        const triggerWidgetsBtn = document.getElementById('triggerWidgetsBtn');
        const triggerAchievementsBtn = document.getElementById('triggerAchievementsBtn');

        // Flip butonu (Arka yüzden ön yüze)
        if (flipToFrontBtn) {
            flipToFrontBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setFlipped(false);
            });
        }

        // Ön yüz akıllı "Çevir" rozeti
        if (cardFlipHintBtn) {
            cardFlipHintBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setFlipped(true);
            });
        }

        // 4 Bayrak Dinleyicileri (Gaming, Widgets, Trophies, Showcase)
        if (triggerShowcaseBtn) {
            triggerShowcaseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleCompanion(null, 'showcase');
            });
        }

        if (triggerTrophiesBtn) {
            triggerTrophiesBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleCompanion(null, 'gaming');
            });
        }

        if (triggerWidgetsBtn) {
            triggerWidgetsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleCompanion(null, 'widgets');
            });
        }

        if (triggerAchievementsBtn) {
            triggerAchievementsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleCompanion(null, 'achievements');
            });
        }

        // Alan Ekle (+) Flag'i ve Mobil "Kart Ekle" Kartı Butonu: Sahip için alan yönetimi pop-up'ını açar
        const triggerAddSectionBtn = document.getElementById('triggerAddSectionBtn');
        const mobileAddSectionCardBtn = document.getElementById('mobileAddSectionCardBtn');
        const openSectionManager = async (e) => {
            e.stopPropagation();
            if (typeof editModunuYukle === 'function') {
                await editModunuYukle();
            }
            if (typeof EditManager !== 'undefined' && EditManager.Sections) {
                EditManager.Sections.ac();
            }
        };
        if (triggerAddSectionBtn) triggerAddSectionBtn.addEventListener('click', openSectionManager);
        if (mobileAddSectionCardBtn) mobileAddSectionCardBtn.addEventListener('click', openSectionManager);

        // Dokunmatik yatay swipe (kaydırma) motorunu başlat
        if (typeof TouchGestureManager !== 'undefined') {
            TouchGestureManager.init();
        }

        // 140ms Dokunsal Dokunma Geri Bildirimi (Tactile Tap Delay)
        if ('ontouchstart' in window) {
            let touchTarget = null;
            let touchStartTime = 0;

            document.addEventListener('touchstart', (e) => {
                const interactive = e.target.closest('.nook-link-row, .top-item-card, .trophy-card-unit, .flip-trigger-btn, .companion-back-btn, .companion-close-btn, .nook-icon-btn, .companion-row-item');
                if (interactive) {
                    const nestedControl = e.target.closest('button, a, input, textarea, select');
                    if (nestedControl && interactive.contains(nestedControl) && nestedControl !== interactive) {
                        return;
                    }
                    touchTarget = interactive;
                    touchStartTime = Date.now();
                    interactive.classList.add('is-touch-pressed');
                }
            }, { passive: true });

            const clearPressed = () => {
                if (touchTarget) {
                    touchTarget.classList.remove('is-touch-pressed');
                    touchTarget = null;
                }
            };

            document.addEventListener('touchmove', clearPressed, { passive: true });
            document.addEventListener('touchcancel', clearPressed, { passive: true });
            document.addEventListener('touchend', () => {
                if (!touchTarget) return;
                const target = touchTarget;
                const elapsed = Date.now() - touchStartTime;
                const remaining = Math.max(0, 140 - elapsed);
                if (remaining > 0) {
                    setTimeout(() => target.classList.remove('is-touch-pressed'), remaining);
                } else {
                    target.classList.remove('is-touch-pressed');
                }
                touchTarget = null;
            }, { passive: true });

            // Link tıklamalarında 140ms basılma hissi sonrasında sayfayı/sekmeyi aç
            document.addEventListener('click', (e) => {
                const link = e.target.closest('a.nook-link-row');
                if (link && !link.dataset.navigating) {
                    e.preventDefault();
                    link.classList.add('is-touch-pressed');
                    setTimeout(() => {
                        link.classList.remove('is-touch-pressed');
                        link.dataset.navigating = 'true';
                        link.click();
                    }, 140);
                } else if (link && link.dataset.navigating) {
                    delete link.dataset.navigating;
                }
            }, false);
        }

        // Ön yüzde aktif düzenleme açıkken dışarıya tıklandığını en erken fazda (capture) yakala
        document.addEventListener('pointerdown', (e) => {
            const activeEdit = document.querySelector('.editable-hover.is-input-active');
            if (activeEdit && !e.target.closest('.editable-hover.is-input-active')) {
                window._frontEditJustClosed = Date.now();
                if (!e.target.closest('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]')) {
                    activeEdit.blur();
                }
            }
        }, true);

        // Mobilde sanal klavye kapandığında (geri tuşu / klavye gizle) açık kalan input/contenteditable odağını kapat
        this._initMobileKeyboardGuard();
        this.syncMobileDeckDots();

        // Kartın boş alanlarına tıklandığında çevirme ve hiyerarşik geri dönme sistemi
        if (this.cardContainer) {
            this.cardContainer.addEventListener('click', (e) => {
                const interactiveSelector = [
                    'button',
                    'a',
                    'input',
                    'textarea',
                    'select',
                    '.tag-pill',
                    '.tag-add-pill',
                    '.tag-remove-btn',
                    '.editable-hover',
                    '.image-edit-overlay',
                    '.edit-action-bar',
                    '.image-cropper-modal',
                    '.tag-picker-modal',
                    '.nook-toast',
                    '.inline-form-card',
                    '.inline-form-input',
                    '.form-btn-sm',
                    '.item-delete-btn',
                    '.view-add-btn',
                    '.nook-link-row',
                    '.top-item-card',
                    '.card-flags-wrapper',
                    '.profile-edit-avatar-wrap',
                    '.profile-edit-banner-wrap'
                ].join(', ');

                // 1. Etkileşimli bir elemana tıklandıysa flip mantığına hiç karışma
                if (e.target.closest('button, a, input, textarea, select, label, [data-no-flip]')) return;

                // 2. Özel bileşenlere veya kart satırlarına tıklandıysa işlemi asla kesme ve gasp etme
                if (e.target.closest(interactiveSelector)) return;

                // 3. Ön yüzde düzenleme modu açıkken dışarıdaki boş alana tıklandıysa:
                // İlk vuruşta sadece düzenlemeyi kapat, kartı çevirme
                if (window._frontEditingActive || (window._frontEditJustClosed && Date.now() - window._frontEditJustClosed < 450)) {
                    window._frontEditingActive = false;
                    window._frontEditJustClosed = 0;
                    const activeInput = document.querySelector('.editable-hover.is-input-active input, .editable-hover.is-input-active textarea');
                    if (activeInput) activeInput.blur();
                    return;
                }

                // 4. Arka yüzde akordeon düzenlemesi yeni kapandıysa ilk vuruşta geri dönme
                if (window._linkAccordionJustClosed && Date.now() - window._linkAccordionJustClosed < 400) {
                    window._linkAccordionJustClosed = 0;
                    return;
                }

                const selection = window.getSelection();
                if (selection && selection.toString().trim().length > 0) return;
                if (window._suruklemeBitti && Date.now() - window._suruklemeBitti < 300) return;

                // 5. Dönüş sürerken boş alana tıklandı: flip'i iptal et, kartı geri çevir
                if (this.isFlipping) {
                    this.setFlipped(!this.isFlipped);
                    return;
                }

                // 6. Animasyon yokken doğrudan gezinme:
                // A. ÖN YÜZ: Ön yüzdeyken boş alana tıklandığında arka yüze (linklere) git
                if (!this.isFlipped) {
                    this.setFlipped(true);
                    return;
                }

                // B. ARKA YÜZ: Boş alana tıklandığında ön yüze dön
                this.setFlipped(false);
            });
        }

        // Masaüstünde sahne dış boşluğuna tıklandığında açık eşlikçi kartı kapat (24px missclick koruma tamponu ile)
        const stage = document.getElementById('profileStage');
        if (stage) {
            stage.addEventListener('click', (e) => {
                if (window.innerWidth < 900) return;
                if (e.target !== stage) return;
                if (!stage.classList.contains('has-companion-open') || this._companionTransitioning) return;

                if (window._suruklemeBitti && Date.now() - window._suruklemeBitti < 300) return;
                if (window._frontEditingActive || (window._frontEditJustClosed && Date.now() - window._frontEditJustClosed < 450)) return;
                if (window._linkAccordionJustClosed && Date.now() - window._linkAccordionJustClosed < 400) return;

                const activeEl = document.activeElement;
                if (activeEl && activeEl.matches('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]')) return;

                if (document.querySelector('.image-cropper-modal.is-open, .tops-search-modal.is-open, .tops-setup-modal.is-open, .tag-picker-modal.is-open, .trophy-picker-modal.is-open, .block-delete-modal.is-open, .auth-modal.is-open')) {
                    return;
                }

                const MISSCLICK_BUFFER_PX = 24;
                const isNearRect = (rect) => (
                    rect && rect.width > 0 && rect.height > 0 &&
                    e.clientX >= rect.left - MISSCLICK_BUFFER_PX &&
                    e.clientX <= rect.right + MISSCLICK_BUFFER_PX &&
                    e.clientY >= rect.top - MISSCLICK_BUFFER_PX &&
                    e.clientY <= rect.bottom + MISSCLICK_BUFFER_PX
                );

                const guardedEls = [
                    this.cardContainer,
                    document.getElementById('topsCompanionCard'),
                    document.getElementById('trophiesCompanionCard'),
                    document.getElementById('cardFlagsWrapper')
                ];
                if (guardedEls.some(el => el && el.offsetParent !== null && isNearRect(el.getBoundingClientRect()))) {
                    return;
                }

                this.toggleCompanion(false);
            });
        }

        // Tarayıcı Geri Tuşu (popstate): Açık modal / oyun / liste / yan karttan kademeli çıkış
        window.addEventListener('popstate', () => {
            if (this._historyDepth > 0) this._historyDepth -= 1;
            this._handlingPopstate = true;
            try {
                if (this._closeTopOpenModal()) return;
                if (this.stepBackCompanion()) return;
                if (this.isFlipped) {
                    this.setFlipped(false);
                }
            } finally {
                this._handlingPopstate = false;
            }
        });

        // Klavye Kısayolları (ESC)
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (this._closeTopOpenModal()) return;
                if (this.stepBackCompanion()) return;
                if (this.isFlipped) {
                    this.setFlipped(false);
                }
            }
        });
    },

    _initMobileKeyboardGuard() {
        if (this._keyboardGuardInit) return;
        this._keyboardGuardInit = true;

        const isEditableEl = (el) => {
            if (!el || el === document.body || el === document.documentElement) return false;
            if (el.isContentEditable) return true;
            if (el.tagName === 'TEXTAREA') return true;
            if (el.tagName === 'INPUT') {
                const ignored = new Set(['checkbox', 'radio', 'file', 'range', 'color', 'button', 'submit', 'reset']);
                return !ignored.has((el.type || 'text').toLowerCase());
            }
            return false;
        };

        const isTouchLike = () => window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches;

        let baselineHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        let keyboardOpen = false;
        let orientationCooldownUntil = 0;

        window.addEventListener('orientationchange', () => {
            orientationCooldownUntil = Date.now() + 500;
            keyboardOpen = false;
            setTimeout(() => {
                baselineHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
            }, 400);
        }, { passive: true });

        document.addEventListener('focusin', (e) => {
            if (!isTouchLike() || !isEditableEl(e.target)) return;
            if (!keyboardOpen) {
                baselineHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
            }
        }, true);

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', () => {
                if (!isTouchLike()) return;
                if (Date.now() < orientationCooldownUntil) return;

                const vvHeight = window.visualViewport.height;
                const active = document.activeElement;

                if (!isEditableEl(active)) {
                    keyboardOpen = false;
                    baselineHeight = Math.max(baselineHeight, vvHeight);
                    return;
                }

                // Adres çubuğu açılıp kapandıysa baz yüksekliği yukarı yönlü güncelle
                if (!keyboardOpen && vvHeight > baselineHeight) {
                    baselineHeight = vvHeight;
                }

                const drop = baselineHeight - vvHeight;
                if (drop >= 120) {
                    keyboardOpen = true;
                } else if (keyboardOpen && drop <= 50) {
                    keyboardOpen = false;
                    active.blur();
                }
            }, { passive: true });
        }

        document.addEventListener('visibilitychange', () => {
            if (document.hidden && isTouchLike() && isEditableEl(document.activeElement)) {
                document.activeElement.blur();
            }
        });
    },

    setFlipped(flipped) {
        if (this.isFlipped === flipped) return;

        this.isFlipped = flipped;
        const container = this.cardContainer;
        const card = this.cardElement;
        if (!container || !card) return;

        if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
            SpotlightEngine.wake();
        }

        const front = card.querySelector('.card-front');
        const back = card.querySelector('.card-back');

        // Önceki flip'in bekleyen bitiş işlemlerini iptal et
        this._cancelPending?.();

        // Hedef yüzü ANINDA aktif et, terk edilen yüzü ANINDA kapat
        // Böylece kart dönerken arkadaki içerik anında tıklanabilir olur, eski yüz tıklamaları yutmaz!
        if (front) front.inert = flipped;
        if (back) back.inert = !flipped;

        this.isFlipping = true;
        container.classList.add('is-flipping');
        container.classList.toggle('is-flipped', flipped);

        if (flipped) {
            const hintBtn = document.getElementById('cardFlipHintBtn');
            if (hintBtn) hintBtn.classList.remove('is-expanded', 'is-peeking');
        }
        if (typeof Onboarding !== 'undefined' && typeof Onboarding.onCardFlipped === 'function') {
            Onboarding.onCardFlipped(flipped);
        }
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.playFlip === 'function') {
            AudioEngine.playFlip(flipped);
        }

        const finish = () => {
            this._cancelPending?.();
            this.isFlipping = false;
            container.classList.remove('is-flipping');
        };

        const onEnd = (e) => {
            if (e.target === card && e.propertyName === 'transform') finish();
        };

        card.addEventListener('transitionend', onEnd);
        const timeoutId = setTimeout(finish, 1000); // Güvenlik ağı fallback

        this._cancelPending = () => {
            card.removeEventListener('transitionend', onEnd);
            clearTimeout(timeoutId);
            this._cancelPending = null;
        };
    },

    getDeckOrder() {
        return (typeof SectionManager !== 'undefined' && typeof SectionManager.desteSirasi === 'function')
            ? SectionManager.desteSirasi()
            : ['achievements', 'widgets', 'gaming', 'main', 'showcase'];
    },

    getCurrentDeckPosition() {
        const stage = document.getElementById('profileStage');
        if (!stage || !stage.classList.contains('has-companion-open')) return 'main';
        if (stage.classList.contains('is-add-card-active')) return 'add-card';
        if (stage.classList.contains('is-showcase-active')) return 'showcase';
        if (stage.classList.contains('is-trophies-active')) {
            return window._activeLeftWingMode || 'gaming';
        }
        return 'main';
    },

    getDeckElementForPosition(pos) {
        if (pos === 'main') return this.cardContainer || document.getElementById('cardContainer');
        if (pos === 'add-card') return document.getElementById('addSectionCompanionCard');
        if (pos === 'showcase') return document.getElementById('topsCompanionCard');
        return document.getElementById('trophiesCompanionCard');
    },

    getActiveDeckElement() {
        return this.getDeckElementForPosition(this.getCurrentDeckPosition());
    },

    _getMobileDeckStepPx(refEl) {
        const cardW = refEl?.offsetWidth || Math.min(window.innerWidth - 22, 420);
        return Math.min(window.innerWidth + 24, cardW + 20);
    },

    syncMobileDeckDots() {
        const dotsEl = document.getElementById('mobileDeckDots');
        if (!dotsEl) return;
        const order = this.getDeckOrder();
        if (order.length <= 1) {
            dotsEl.innerHTML = '';
            dotsEl.style.display = 'none';
            return;
        }
        dotsEl.style.display = '';
        const currentPos = this.getCurrentDeckPosition();
        const activeIndex = Math.max(0, order.indexOf(currentPos));

        if (dotsEl.children.length !== order.length) {
            dotsEl.innerHTML = '';
            order.forEach((_, idx) => {
                const dot = document.createElement('span');
                dot.className = 'mobile-deck-dot' + (idx === activeIndex ? ' is-active' : '');
                dotsEl.appendChild(dot);
            });
        } else {
            Array.from(dotsEl.children).forEach((dot, idx) => {
                dot.classList.toggle('is-active', idx === activeIndex);
            });
        }
    },

    _cancelMobileAnimations(preserveDeckStyles = false) {
        const stage = document.getElementById('profileStage');
        const animProps = ['_activeCompanionAnim', '_activeCompanionCardAnim', '_activeGhostAnim', '_activeDragResetAnim', '_activeNeighborResetAnim', '_activeFlagsAnim'];
        animProps.forEach((prop) => {
            if (this[prop]) {
                try { this[prop].cancel(); } catch (err) {}
                this[prop] = null;
            }
        });
        if (stage) {
            stage.querySelectorAll('.deck-swipe-ghost-card').forEach(el => el.remove());
        }
        if (!preserveDeckStyles) {
            ['cardContainer', 'topsCompanionCard', 'trophiesCompanionCard', 'addSectionCompanionCard'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) {
                    el.classList.remove('is-deck-visible');
                    if (id !== 'cardContainer' || window.innerWidth < 900) {
                        el.style.transform = '';
                    }
                    el.style.opacity = '';
                }
            });
        }
    },

    _animateMobileDeckTransition(outgoingEl, incomingEl, dir, dragOffsetX = 0) {
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const duration = reducedMotion ? 160 : 340;
        const easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
        const stepPx = this._getMobileDeckStepPx(incomingEl || outgoingEl);
        const outEndX = dir < 0 ? -stepPx : stepPx;
        const startX = dragOffsetX || 0;
        const inStartX = dragOffsetX ? (dir < 0 ? startX + stepPx : startX - stepPx) : (dir < 0 ? stepPx : -stepPx);
        const startOpacity = dragOffsetX
            ? Math.max(0.75, 1 - Math.abs(dragOffsetX) / (stepPx * 2))
            : 1;

        if (outgoingEl) {
            outgoingEl.classList.add('is-deck-visible');
            outgoingEl.style.transform = '';
            outgoingEl.style.opacity = '';
            const outFrames = reducedMotion
                ? [{ opacity: startOpacity }, { opacity: 0 }]
                : [
                    { transform: `translate3d(${startX}px, 0, 0)`, opacity: startOpacity },
                    { transform: `translate3d(${outEndX}px, 0, 0)`, opacity: 0 }
                ];
            const anim = outgoingEl.animate(outFrames, { duration, easing, fill: 'forwards' });
            if (outgoingEl.classList.contains('deck-swipe-ghost-card')) {
                this._activeGhostAnim = anim;
            } else if (outgoingEl.id === 'cardContainer') {
                this._activeCompanionAnim = anim;
            } else {
                this._activeCompanionCardAnim = anim;
            }
        }

        if (incomingEl) {
            incomingEl.classList.add('is-deck-visible');
            incomingEl.style.transform = '';
            incomingEl.style.opacity = '';
            const inFrames = reducedMotion
                ? [{ opacity: 0 }, { opacity: 1 }]
                : [
                    { transform: `translate3d(${inStartX}px, 0, 0)`, opacity: 1 },
                    { transform: 'translate3d(0, 0, 0)', opacity: 1 }
                ];
            const anim = incomingEl.animate(inFrames, { duration, easing, fill: 'forwards' });
            if (incomingEl.id === 'cardContainer') {
                this._activeCompanionAnim = anim;
            } else {
                this._activeCompanionCardAnim = anim;
            }
        }

        return duration;
    },

    toggleCompanion(forceState, type = 'showcase', swipeDir = 0, dragOffsetX = 0) {
        const stage = document.getElementById('profileStage');
        const topsCard = document.getElementById('topsCompanionCard');
        const trophiesCard = document.getElementById('trophiesCompanionCard');
        const addSectionCard = document.getElementById('addSectionCompanionCard');
        const cardContainer = this.cardContainer || document.getElementById('cardContainer');
        if (!stage) return;

        if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
            SpotlightEngine.wake();
        }

        const isDesktop = window.innerWidth >= 900;

        // Devam eden kapanış/açılış zamanlayıcılarını ve Web Animation nesnelerini anında iptal et
        if (this._companionTimer) {
            clearTimeout(this._companionTimer);
            this._companionTimer = null;
        }
        this._cancelMobileAnimations(!isDesktop && swipeDir !== 0);

        const isShowcaseOpen = stage.classList.contains('is-showcase-active');
        const isTrophiesOpen = stage.classList.contains('is-trophies-active');
        const isAddCardOpen = stage.classList.contains('is-add-card-active');
        const normalizedType = (type === 'trophies') ? 'gaming' : type;
        const currentLeftMode = window._activeLeftWingMode || 'gaming';

        let nextState;
        if (typeof forceState === 'boolean') {
            nextState = forceState;
        } else {
            if (normalizedType === 'add-card' && isAddCardOpen) {
                nextState = false;
            } else if (normalizedType === 'showcase' && isShowcaseOpen) {
                nextState = false;
            } else if (['gaming', 'widgets', 'achievements'].includes(normalizedType) && isTrophiesOpen && currentLeftMode === normalizedType) {
                nextState = false;
            } else {
                nextState = true;
            }
        }

        // Açık bir eşlikçi kart yoksa kapatma sekansını çalıştırma
        if (!nextState && !stage.classList.contains('has-companion-open')) {
            return;
        }

        // 'add-card' yalnızca mobilde, sahip için ve hiç ek alan yokken açılabilir
        if (nextState && normalizedType === 'add-card') {
            const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
            const hasNoSections = typeof SectionManager === 'undefined' || SectionManager.aktifAlanlariAl().length === 0;
            if (isDesktop || !isUserOwner || !hasNoSections || !addSectionCard) {
                return;
            }
        } else if (nextState && typeof SectionManager !== 'undefined' && !SectionManager.alanAktifMi(normalizedType)) {
            // Profilde ekli olmayan (pasif) bir alan açılamaz
            return;
        }

        const activeCompanion = (normalizedType === 'add-card')
            ? addSectionCard
            : ((normalizedType === 'showcase') ? topsCard : trophiesCard);
        const otherCompanion = isAddCardOpen
            ? addSectionCard
            : (isShowcaseOpen ? topsCard : (isTrophiesOpen ? trophiesCard : null));

        if (nextState) {
            // ==========================================
            // AÇILIŞ VE KANAT GEÇİŞ SEKANSI
            // ==========================================
            this._companionTransitioning = true;
            if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.playWing === 'function') {
                AudioEngine.playWing(true);
            }
            stage.classList.remove('is-companion-closing');

            const wasAnyOpen = stage.classList.contains('has-companion-open');
            if (!wasAnyOpen) {
                this.pushNavState('wing');
            }
            if (!isDesktop && typeof Onboarding !== 'undefined' && typeof Onboarding.onMobileDeckNavigated === 'function') {
                Onboarding.onMobileDeckNavigated();
            }
            const isLeftModeSwitch = wasAnyOpen && isTrophiesOpen && ['gaming', 'widgets', 'achievements'].includes(normalizedType) && currentLeftMode !== normalizedType;
            const deckOrder = this.getDeckOrder();
            const fullDeckOrder = ['achievements', 'widgets', 'gaming', 'main', 'showcase', 'add-card'];

            let oldDeckPos = 'main';
            if (wasAnyOpen) {
                oldDeckPos = isAddCardOpen ? 'add-card' : (isShowcaseOpen ? 'showcase' : currentLeftMode);
            }
            const oldIdx = deckOrder.includes(oldDeckPos) ? deckOrder.indexOf(oldDeckPos) : fullDeckOrder.indexOf(oldDeckPos);
            const newIdx = deckOrder.includes(normalizedType) ? deckOrder.indexOf(normalizedType) : fullDeckOrder.indexOf(normalizedType);

            // Mobilde sol kanat içi (Gaming <-> Widgets <-> Trophies) kaydırmalarda, içerik değişmeden önce
            // mevcut kartın görsel kopyasını (ghost) ve scroll konumlarını al
            let mobileOutgoingClone = null;
            let mobileScrollTops = [];
            if (!isDesktop && isLeftModeSwitch && activeCompanion) {
                mobileScrollTops = Array.from(activeCompanion.querySelectorAll('.scrollable-fade, .companion-body')).map(el => el.scrollTop);
                mobileOutgoingClone = activeCompanion.cloneNode(true);
                mobileOutgoingClone.removeAttribute('id');
                mobileOutgoingClone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
                mobileOutgoingClone.classList.remove('is-deck-visible');
                mobileOutgoingClone.style.transform = '';
                mobileOutgoingClone.style.opacity = '';
                mobileOutgoingClone.classList.add('deck-swipe-ghost-card');
                mobileOutgoingClone.setAttribute('aria-hidden', 'true');
                mobileOutgoingClone.inert = true;
            }

            if (otherCompanion && otherCompanion !== activeCompanion) {
                if (isDesktop) otherCompanion.style.display = 'none';
                otherCompanion.classList.remove('is-closing');
            }

            if (activeCompanion) {
                activeCompanion.classList.remove('is-closing');
            }

            // Kullanıcı profilin arka yüzündeyken kanatlardan birine geçerse profil kartını otomatik ön yüzüne çevir
            if (this.isFlipped) {
                this.setFlipped(false);
            }

            // 1. MASAÜSTÜ İLK AÇILIŞ İSE: İçeriği çizmeden önce FLIP ölçümünü yap ve kartı görünür kıl
            // Böylece cqw/cqh container query birimleri (0x0 yerine gerçek boyutta) tek seferde doğru hesaplanır!
            let firstRect = null;
            let flagsFirstRect = null;
            const flagsWrapper = document.getElementById('cardFlagsWrapper');
            if (isDesktop && cardContainer) {
                cardContainer.style.transform = '';
                if (!wasAnyOpen) {
                    firstRect = cardContainer.getBoundingClientRect();
                    if (flagsWrapper) flagsFirstRect = flagsWrapper.getBoundingClientRect();
                }
                if (activeCompanion) {
                    activeCompanion.style.display = 'flex';
                }
                stage.classList.add('has-companion-open');
            } else {
                if (activeCompanion) {
                    activeCompanion.style.display = 'flex';
                }
                stage.classList.add('has-companion-open');
            }

            // 2. AKTİF KANAT SINIFLARINI VE İÇERİĞİNİ ÇİZ (RenderEngine kendi içinde EditManager.init() çağırır)
            if (normalizedType === 'add-card') {
                stage.classList.remove('is-showcase-active', 'is-trophies-active', 'is-gaming-mode', 'is-widgets-mode', 'is-achievements-mode');
                stage.classList.add('is-add-card-active');
            } else if (normalizedType === 'showcase') {
                stage.classList.remove('is-add-card-active', 'is-trophies-active', 'is-gaming-mode', 'is-widgets-mode', 'is-achievements-mode');
                stage.classList.add('is-showcase-active');
                if (kartVerisi?.tops) {
                    delete kartVerisi.tops._manualMaster;
                    const listeler = Array.isArray(kartVerisi.tops.listeler) ? kartVerisi.tops.listeler : [];
                    kartVerisi.tops.aktifListeId = (listeler.length === 1) ? listeler[0].id : null;
                }
                const topsCompanion = document.getElementById('topsCompanionCard');
                if (topsCompanion) topsCompanion.classList.remove('is-detail-editing');
                if (typeof RenderEngine !== 'undefined') {
                    RenderEngine.companionCiz(kartVerisi.tops);
                }
            } else {
                if (isShowcaseOpen) {
                    if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
                        AudioEngine.stopPreview({ resumeBgm: true });
                    }
                    if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.closeMusicPlatformPopover === 'function') {
                        RenderEngine.closeMusicPlatformPopover();
                    }
                }
                window._activeLeftWingMode = normalizedType;
                stage.classList.remove('is-add-card-active', 'is-showcase-active', 'is-gaming-mode', 'is-widgets-mode', 'is-achievements-mode');
                stage.classList.add('is-trophies-active', `is-${normalizedType}-mode`);
                delete window._manualTrophyMaster;
                const trophiesCompanion = document.getElementById('trophiesCompanionCard');
                if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

                let aktifListe = [];
                if (typeof TrophiesManager !== 'undefined') {
                    if (normalizedType === 'widgets' && typeof TrophiesManager.aktifWidgetlariAl === 'function') {
                        aktifListe = TrophiesManager.aktifWidgetlariAl(kartVerisi);
                    } else if (normalizedType === 'gaming' && typeof TrophiesManager.aktifOyunlariAl === 'function') {
                        aktifListe = TrophiesManager.aktifOyunlariAl(kartVerisi);
                    }
                }
                window._activeTrophyDetail = (aktifListe.length === 1) ? aktifListe[0].tur : null;
                if (typeof RenderEngine !== 'undefined') {
                    RenderEngine.trophiesCiz(kartVerisi);
                }
            }

            // 3. ANİMASYONLARI BAŞLAT (Masaüstü FLIP + WAAPI / Mobil Birleşik Deck Swipe)
            let animDuration = 420;
            if (isDesktop && cardContainer) {
                // Tüm son konum ölçümlerini herhangi bir WAAPI animasyonu başlatmadan ÖNCE al
                const lastRect = cardContainer.getBoundingClientRect();
                const flagsLastRect = (flagsWrapper && flagsFirstRect) ? flagsWrapper.getBoundingClientRect() : null;
                const activeLastRect = activeCompanion ? activeCompanion.getBoundingClientRect() : null;
                const slideDist = Math.round(Math.max(48, lastRect.width * 0.14));

                if (!wasAnyOpen && firstRect) {
                    const deltaX = (firstRect.left + firstRect.width / 2) - (lastRect.left + lastRect.width / 2);
                    const deltaY = (firstRect.top + firstRect.height / 2) - (lastRect.top + lastRect.height / 2);

                    if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
                        this._activeCompanionAnim = cardContainer.animate([
                            { transform: `translate3d(${deltaX}px, ${deltaY}px, 0)` },
                            { transform: 'translate3d(0, 0, 0)' }
                        ], {
                            duration: 420,
                            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
                        });
                    }

                    if (flagsWrapper && flagsFirstRect && flagsLastRect) {
                        const localFlagsDeltaX = (flagsFirstRect.left - flagsLastRect.left) - deltaX;
                        if (Math.abs(localFlagsDeltaX) > 1) {
                            this._activeFlagsAnim = flagsWrapper.animate([
                                { transform: `translate3d(${localFlagsDeltaX}px, 0, 0)` },
                                { transform: 'translate3d(0, 0, 0)' }
                            ], {
                                duration: 420,
                                easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
                            });
                        }
                    }
                }

                if (activeCompanion && activeLastRect) {
                    if (!wasAnyOpen && firstRect && activeLastRect.width > 0) {
                        const companionStartX = firstRect.left - activeLastRect.left;
                        this._activeCompanionCardAnim = activeCompanion.animate([
                            {
                                opacity: 0.9,
                                transform: `translate3d(${companionStartX}px, 0, 0)`
                            },
                            {
                                opacity: 1,
                                transform: 'translate3d(0, 0, 0)'
                            }
                        ], {
                            duration: 420,
                            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
                        });
                    } else {
                        this._activeCompanionCardAnim = activeCompanion.animate([
                            {
                                opacity: 0,
                                transform: `translate3d(-${slideDist}px, 0, 0) scale(0.98)`
                            },
                            {
                                opacity: 1,
                                transform: 'translate3d(0, 0, 0) scale(1)'
                            }
                        ], {
                            duration: 340,
                            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
                        });
                    }
                }
            } else if (!isDesktop && activeCompanion) {
                const dir = swipeDir !== 0 ? swipeDir : (newIdx > oldIdx ? -1 : 1);
                let outgoingEl = null;

                if (isLeftModeSwitch && mobileOutgoingClone) {
                    stage.appendChild(mobileOutgoingClone);
                    mobileOutgoingClone.querySelectorAll('.scrollable-fade, .companion-body').forEach((el, idx) => {
                        if (mobileScrollTops[idx]) el.scrollTop = mobileScrollTops[idx];
                    });
                    outgoingEl = mobileOutgoingClone;
                } else if (wasAnyOpen && otherCompanion) {
                    outgoingEl = otherCompanion;
                } else if (cardContainer) {
                    outgoingEl = cardContainer;
                }

                animDuration = this._animateMobileDeckTransition(outgoingEl, activeCompanion, dir, dragOffsetX);
            }

            this.syncMobileDeckDots();

            this._companionTimer = setTimeout(() => {
                this._cancelMobileAnimations();
                this._companionTransitioning = false;
                this._companionTimer = null;
                if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
                    SpotlightEngine.wake();
                }
            }, isDesktop ? 430 : animDuration + 20);

        } else {
            // ==========================================
            // KAPANIŞ SEKANSI
            // ==========================================
            this._companionTransitioning = true;
            if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.playWing === 'function') {
                AudioEngine.playWing(false);
            }
            if (isShowcaseOpen) {
                if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.stopPreview === 'function') {
                    AudioEngine.stopPreview({ resumeBgm: true });
                }
                if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.closeMusicPlatformPopover === 'function') {
                    RenderEngine.closeMusicPlatformPopover();
                }
            }
            if (this.isFlipped) {
                this.setFlipped(false);
            }

            const currentCard = isAddCardOpen ? addSectionCard : (isShowcaseOpen ? topsCard : trophiesCard);
            stage.classList.add('is-companion-closing');

            let animDuration = 380;
            const desktopAnims = [];
            if (isDesktop && cardContainer) {
                cardContainer.style.transform = '';

                // Tüm başlangıç ölçümlerini herhangi bir WAAPI animasyonu başlatmadan ÖNCE al
                const stageRect = stage.getBoundingClientRect();
                const cardRect = cardContainer.getBoundingClientRect();
                const currentCardRect = currentCard ? currentCard.getBoundingClientRect() : null;
                const flagsWrapper = document.getElementById('cardFlagsWrapper');
                const flagsStartRect = flagsWrapper ? flagsWrapper.getBoundingClientRect() : null;

                const returnDeltaX = (stageRect.left + stageRect.width / 2) - (cardRect.left + cardRect.width / 2);
                const returnDeltaY = (stageRect.top + stageRect.height / 2) - (cardRect.top + cardRect.height / 2);

                this._activeCompanionAnim = cardContainer.animate([
                    { transform: 'translate3d(0, 0, 0)' },
                    { transform: `translate3d(${returnDeltaX}px, ${returnDeltaY}px, 0)` }
                ], {
                    duration: 380,
                    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                    fill: 'forwards'
                });
                desktopAnims.push(this._activeCompanionAnim);

                if (currentCard && currentCardRect) {
                    const cardCenterLeft = cardRect.left + returnDeltaX;
                    const companionEndX = cardCenterLeft - currentCardRect.left;
                    this._activeCompanionCardAnim = currentCard.animate([
                        {
                            opacity: 1,
                            transform: 'translate3d(0, 0, 0)'
                        },
                        {
                            opacity: 1,
                            offset: 0.72
                        },
                        {
                            opacity: 0,
                            transform: `translate3d(${companionEndX}px, 0, 0)`
                        }
                    ], {
                        duration: 380,
                        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                        fill: 'forwards'
                    });
                    desktopAnims.push(this._activeCompanionCardAnim);
                }

                if (flagsWrapper && flagsStartRect) {
                    const flagsEndLocalX = (cardRect.right - 2) - flagsStartRect.left;
                    if (Math.abs(flagsEndLocalX) > 1) {
                        this._activeFlagsAnim = flagsWrapper.animate([
                            { transform: 'translate3d(0, 0, 0)' },
                            { transform: `translate3d(${flagsEndLocalX}px, 0, 0)` }
                        ], {
                            duration: 380,
                            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                            fill: 'forwards'
                        });
                        desktopAnims.push(this._activeFlagsAnim);
                    }
                }
            } else {
                // Mobilde ana profil kartına geri dönüş
                stage.classList.remove('has-companion-open');
                if (cardContainer && currentCard) {
                    const dir = swipeDir !== 0 ? swipeDir : ((isShowcaseOpen || isAddCardOpen) ? 1 : -1);
                    animDuration = this._animateMobileDeckTransition(currentCard, cardContainer, dir, dragOffsetX);
                }
                this.syncMobileDeckDots();
            }

            let closeFinished = false;
            const finalizeClose = () => {
                if (closeFinished) return;
                closeFinished = true;
                if (this._companionTimer) {
                    clearTimeout(this._companionTimer);
                    this._companionTimer = null;
                }

                stage.classList.remove('has-companion-open', 'is-companion-closing', 'is-add-card-active', 'is-showcase-active', 'is-trophies-active', 'is-gaming-mode', 'is-widgets-mode', 'is-achievements-mode');
                this.syncMobileDeckDots();
                if (topsCard) {
                    topsCard.classList.remove('is-closing');
                    if (isDesktop) topsCard.style.display = 'none';
                }
                if (trophiesCard) {
                    trophiesCard.classList.remove('is-closing');
                    if (isDesktop) trophiesCard.style.display = 'none';
                }
                // Bir sonraki açılış için her iki kartın da durumunu sıfırla
                if (kartVerisi?.tops) {
                    delete kartVerisi.tops._manualMaster;
                    kartVerisi.tops.aktifListeId = null;
                }
                delete window._manualTrophyMaster;
                window._activeTrophyDetail = null;
                const topsComp = document.getElementById('topsCompanionCard');
                if (topsComp) topsComp.classList.remove('is-detail-editing');

                this._cancelMobileAnimations();
                if (cardContainer && isDesktop) cardContainer.style.transform = '';
                this._companionTransitioning = false;
                if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
                    SpotlightEngine.wake();
                }
            };

            if (isDesktop && desktopAnims.length > 0) {
                Promise.all(desktopAnims.map(a => a.finished.catch(() => {}))).then(finalizeClose);
                this._companionTimer = setTimeout(finalizeClose, 450);
            } else {
                this._companionTimer = setTimeout(finalizeClose, isDesktop ? 380 : animDuration + 20);
            }
        }
    }
};
// #endregion

// #region 2: DOKUNMATİK 3'LÜ DESTE KAYDIRMA MOTORU (TOUCH GESTURE ENGINE)
const TouchGestureManager = {
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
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

    init() {
        const stage = document.getElementById('profileStage');
        if (!stage) return;

        // Dokunma olaylarını doğrudan pencere üzerinden dinle
        window.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: true });
        window.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
        window.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: true });
        window.addEventListener('touchcancel', (e) => this.handleTouchCancel(e), { passive: true });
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
        const fromOpacity = Math.max(0.75, 1 - Math.abs(fromX) / (stepPx * 2));
        el.style.transform = '';
        el.style.opacity = '';
        if (Router._activeDragResetAnim) {
            try { Router._activeDragResetAnim.cancel(); } catch (err) {}
        }
        const anim = el.animate([
            { transform: `translate3d(${fromX}px, 0, 0)`, opacity: fromOpacity },
            { transform: 'translate3d(0, 0, 0)', opacity: 1 }
        ], {
            duration: 240,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
        });
        Router._activeDragResetAnim = anim;
        anim.onfinish = () => {
            el.classList.remove('is-deck-visible');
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
                duration: 240,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
            });
            Router._activeNeighborResetAnim = nAnim;
            nAnim.onfinish = () => {
                neighborEl.classList.remove('is-deck-visible');
                if (Router._activeNeighborResetAnim === nAnim) {
                    Router._activeNeighborResetAnim = null;
                }
            };
        }
    },

    handleTouchStart(e) {
        if (!this.isTouchDevice()) return;
        if (document.body.classList.contains('is-pointer-dragging')) return;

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
        const isEditingActive = document.querySelector('.companion-card.is-detail-editing') || document.body.classList.contains('has-unsaved-changes');
        if (activeModal || isEditingActive) {
            this.isTracking = false;
            return;
        }

        if (e.touches.length !== 1) {
            this.isTracking = false;
            return;
        }

        // 1. Dokunuş kaydırılabilir bir iç scroll alanı içinde mi başladı?
        const scroller = touchTarget.closest('.scrollable-fade, .companion-body');
        this.scrollerEl = scroller || null;
        this.isScrollableEl = !!(scroller && scroller.scrollHeight > scroller.clientHeight + 2);

        const touch = e.touches[0];
        this.startX = touch.clientX;
        this.startY = touch.clientY;
        this.lastX = touch.clientX;
        this.lastY = touch.clientY;
        this.startTime = Date.now();
        this.isTracking = true;
        this.hasSwiped = false;
        this.dragActive = false;
        this.dragEl = null;
        this.neighborEl = null;
        this.neighborDir = 0;
        this.lockedAxis = null;
    },

    handleTouchMove(e) {
        if (!this.isTracking || e.touches.length !== 1) return;

        const touch = e.touches[0];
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
                    activeEl.style.opacity = String(Math.max(0.75, 1 - absX / (stepPx * 2)));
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
                               (isTrophiesOpen && typeof window !== 'undefined' && window._activeTrophyDetail);

        if (this.lockedAxis === 'y' && !this.canScrollVertically(deltaY) && deltaY < -10 && absY > absX * 1.2) {
            if (isDetailActive || (!stage?.classList.contains('has-companion-open') && !Router.isFlipped)) {
                if (e.cancelable) {
                    e.preventDefault();
                }
            }
        }
    },

    handleTouchCancel(e) {
        if (!this.isTracking) return;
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
    },

    handleTouchEnd(e) {
        if (!this.isTracking) return;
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
    },

    evaluateSwipe(deltaX, deltaY) {
        if (this.hasSwiped) return;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);
        const elapsed = Date.now() - this.startTime;

        // 800ms üzeri uzun dokunuşlar swipe sayılmaz
        if (elapsed > 800) return;

        const stage = document.getElementById('profileStage');
        const isShowcaseOpen = stage && stage.classList.contains('is-showcase-active');
        const isTrophiesOpen = stage && stage.classList.contains('is-trophies-active');
        const isAnyOpen = stage && stage.classList.contains('has-companion-open');

        // [0. Liste İçeriğinin / Detayın İçindeyken Yukarı Kaydırma -> Master Listeye Geri Dön]
        if (isAnyOpen && !this.canScrollVertically(deltaY) && absY >= 50 && absY > absX * 1.3 && deltaY < 0) {
            if (isShowcaseOpen && typeof kartVerisi !== 'undefined' && kartVerisi.tops && kartVerisi.tops.aktifListeId) {
                this.hasSwiped = true;
                kartVerisi.tops.aktifListeId = null;
                kartVerisi.tops._manualMaster = true;
                if (typeof RenderEngine !== 'undefined') RenderEngine.companionCiz(kartVerisi.tops);
                return;
            } else if (isTrophiesOpen && window._activeTrophyDetail) {
                this.hasSwiped = true;
                window._activeTrophyDetail = null;
                window._manualTrophyMaster = true;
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

        // Eğer eksen Y olarak kilitlendiyse yatay swipe çalıştırma
        if (this.lockedAxis === 'y') return;

        // 2. Yatay swipe eşiği (mesafe veya hızlı flick ivmesi)
        const vx = deltaX / Math.max(1, elapsed);
        const passedThreshold = absX >= this.threshold || (absX >= 24 && Math.abs(vx) >= 0.35);
        if (!passedThreshold) return;
        if (absY > this.maxVerticalTolerance || absX < absY * 1.35) return;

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
