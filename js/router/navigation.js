import { AppState } from '../state.js';
import { TouchGestureManager } from './touch-gestures.js';

// #region 1: NAVİGASYON VE DRILL-DOWN ROUTER
export const Router = {
    cardContainer: null,
    cardElement: null,
    isFlipped: false,
    isFlipping: false,
    _flipTimeout: null,
    _cancelPending: null,
    _activeDeckAnims: [],
    _historyDepth: 0,
    _navStack: [],
    _ignoringPopstateCount: 0,
    _handlingPopstate: false,

    pushNavState(kind = 'step') {
        if (this._handlingPopstate || typeof history === 'undefined' || typeof history.pushState !== 'function') return;
        if (kind === 'showcase-item' && this._navStack[this._navStack.length - 1] === 'showcase-item') return;
        try {
            this._navStack.push(kind);
            this._historyDepth = this._navStack.length;
            history.pushState({ nookNav: kind, depth: this._historyDepth }, '');
        } catch (_) {}
    },

    popNavState(targetKind = null) {
        if (this._navStack.length === 0) return;
        let popCount = 0;
        if (targetKind === 'wing') {
            const wingIdx = this._navStack.lastIndexOf('wing');
            popCount = (wingIdx !== -1) ? (this._navStack.length - wingIdx) : this._navStack.length;
        } else if (targetKind === 'trophy-detail') {
            const idx = this._navStack.lastIndexOf('trophy-detail');
            if (idx !== -1) popCount = this._navStack.length - idx;
        } else if (targetKind) {
            if (this._navStack[this._navStack.length - 1] === targetKind) {
                popCount = 1;
            }
        } else {
            popCount = 1;
        }
        if (popCount <= 0) return;

        this._navStack.splice(this._navStack.length - popCount, popCount);
        this._historyDepth = this._navStack.length;

        if (!this._handlingPopstate && typeof history !== 'undefined' && typeof history.go === 'function') {
            // history.go(-popCount) tarayıcıda popCount değil yalnızca 1 popstate olayı tetikler
            this._ignoringPopstateCount += 1;
            try {
                history.go(-popCount);
            } catch (_) {
                this._ignoringPopstateCount = Math.max(0, this._ignoringPopstateCount - 1);
            }
        }
    },

    _closeTopOpenModal() {
        const activeModals = Array.from(document.querySelectorAll(
            '.image-cropper-modal.is-open, .tops-search-modal.is-open, .tops-setup-modal.is-open, .tag-picker-modal.is-open, .trophy-picker-modal.is-open, .bento-modal.is-open, .block-delete-modal.is-open, .auth-modal.is-open'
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
        } else if (topModal.id === 'bento-editor-modal') {
            if (window.EditManager?.BentoEditor) window.EditManager.BentoEditor.closeModal(true);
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
                this.popNavState('showcase-item');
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
                this.popNavState('showcase-detail');
                return true;
            }
        }

        if (stage.classList.contains('is-trophies-active') && AppState.activeTrophyDetail) {
            if (window.EditManager?.BentoEditor?.isOpenFor?.(AppState.activeTrophyDetail)) {
                window.EditManager.BentoEditor.close(true);
                return true;
            }
            AppState.activeTrophyDetail = null;
            AppState.manualTrophyMaster = true;
            const trophiesCompanion = document.getElementById('trophiesCompanionCard');
            if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
            if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.trophiesCiz === 'function' && typeof kartVerisi !== 'undefined') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
            this.popNavState('trophy-detail');
            return true;
        }

        this.toggleCompanion(false);
        return true;
    },

    _initialized: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;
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
                AppState.frontEditJustClosed = Date.now();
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
                    '.nook-autosave-indicator',
                    '.nook-undo-toast',
                    '.nook-checklist',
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
                if (AppState.frontEditingActive || (AppState.frontEditJustClosed && Date.now() - AppState.frontEditJustClosed < 450)) {
                    AppState.frontEditingActive = false;
                    AppState.frontEditJustClosed = 0;
                    const activeEditEl = document.querySelector('.editable-hover.is-input-active');
                    if (activeEditEl) {
                        const innerField = activeEditEl.querySelector('input, textarea');
                        (innerField || activeEditEl).blur();
                    }
                    return;
                }

                // 4. Arka yüzde akordeon düzenlemesi yeni kapandıysa ilk vuruşta geri dönme
                if (AppState.linkAccordionJustClosed && Date.now() - AppState.linkAccordionJustClosed < 400) {
                    AppState.linkAccordionJustClosed = 0;
                    return;
                }

                const selection = window.getSelection();
                if (selection && selection.toString().trim().length > 0) return;
                if (AppState.suruklemeBitti && Date.now() - AppState.suruklemeBitti < 300) return;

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

                if (AppState.suruklemeBitti && Date.now() - AppState.suruklemeBitti < 300) return;
                if (AppState.frontEditingActive || (AppState.frontEditJustClosed && Date.now() - AppState.frontEditJustClosed < 450)) return;
                if (AppState.linkAccordionJustClosed && Date.now() - AppState.linkAccordionJustClosed < 400) return;

                const activeEl = document.activeElement;
                if (activeEl && activeEl.matches('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]')) return;

                if (document.querySelector('.image-cropper-modal.is-open, .tops-search-modal.is-open, .tops-setup-modal.is-open, .tag-picker-modal.is-open, .trophy-picker-modal.is-open, .bento-modal.is-open, .block-delete-modal.is-open, .auth-modal.is-open')) {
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
            if (this._ignoringPopstateCount > 0) {
                this._ignoringPopstateCount -= 1;
                return;
            }
            if (this._navStack.length > 0) this._navStack.pop();
            this._historyDepth = this._navStack.length;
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

        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        card.addEventListener('transitionend', onEnd);
        const timeoutId = setTimeout(finish, reducedMotion ? 320 : 1000); // Güvenlik ağı fallback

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
            return AppState.activeLeftWingMode || 'gaming';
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
        if (Array.isArray(this._activeDeckAnims) && this._activeDeckAnims.length > 0) {
            this._activeDeckAnims.forEach((anim) => {
                try { anim.cancel(); } catch (err) {}
            });
            this._activeDeckAnims = [];
        } else {
            this._activeDeckAnims = [];
        }
        const animProps = ['_activeCompanionAnim', '_activeCompanionCardAnim', '_activeGhostAnim', '_activeDragResetAnim', '_activeNeighborResetAnim', '_activeFlagsAnim'];
        animProps.forEach((prop) => {
            if (this[prop]) {
                try { this[prop].cancel(); } catch (err) {}
                this[prop] = null;
            }
        });
        const deckIds = ['cardContainer', 'topsCompanionCard', 'trophiesCompanionCard', 'addSectionCompanionCard'];
        deckIds.forEach((id) => {
            const el = document.getElementById(id);
            if (!el || typeof el.getAnimations !== 'function') return;
            try {
                el.getAnimations().forEach((anim) => {
                    if (anim && anim.id === 'nook-mobile-deck') {
                        try { anim.cancel(); } catch (err) {}
                    }
                });
            } catch (err) {}
        });
        if (stage) {
            stage.querySelectorAll('.deck-swipe-ghost-card').forEach(el => el.remove());
        }
        if (!preserveDeckStyles) {
            deckIds.forEach((id) => {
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

    finalizePendingMobileTransition() {
        if (window.innerWidth >= 900) return;
        const stage = document.getElementById('profileStage');
        if (this._companionTimer) {
            clearTimeout(this._companionTimer);
            this._companionTimer = null;
        }
        this._companionOpToken = (this._companionOpToken || 0) + 1;
        if (stage && stage.classList.contains('is-companion-closing')) {
            stage.classList.remove(
                'has-companion-open',
                'is-companion-closing',
                'is-add-card-active',
                'is-showcase-active',
                'is-trophies-active',
                'is-gaming-mode',
                'is-widgets-mode',
                'is-achievements-mode'
            );
            this.syncMobileDeckDots();
        }
        this._cancelMobileAnimations(false);
        this._companionTransitioning = false;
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

        if (!Array.isArray(this._activeDeckAnims)) {
            this._activeDeckAnims = [];
        }

        const animOptions = { id: 'nook-mobile-deck', duration, easing, fill: 'forwards' };

        if (outgoingEl) {
            outgoingEl.classList.add('is-deck-visible');
            outgoingEl.style.transform = '';
            outgoingEl.style.opacity = '';
            const isMainCard = outgoingEl.id === 'cardContainer';
            const outFrames = reducedMotion
                ? [{ opacity: startOpacity }, { opacity: 0 }]
                : (isMainCard
                    ? [
                        { transform: `translate3d(${startX}px, 0, 0)`, opacity: 1 },
                        { transform: `translate3d(${outEndX}px, 0, 0)`, opacity: 1 }
                    ]
                    : [
                        { transform: `translate3d(${startX}px, 0, 0)`, opacity: startOpacity },
                        { transform: `translate3d(${outEndX}px, 0, 0)`, opacity: 0 }
                    ]);
            const anim = outgoingEl.animate(outFrames, animOptions);
            this._activeDeckAnims.push(anim);
            if (outgoingEl.classList.contains('deck-swipe-ghost-card')) {
                this._activeGhostAnim = anim;
            } else if (isMainCard) {
                this._activeCompanionAnim = anim;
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
            const anim = incomingEl.animate(inFrames, animOptions);
            this._activeDeckAnims.push(anim);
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

        this._companionOpToken = (this._companionOpToken || 0) + 1;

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
        const currentLeftMode = AppState.activeLeftWingMode || 'gaming';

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
            if (typeof Onboarding !== 'undefined' && typeof Onboarding.onCompanionToggled === 'function') {
                Onboarding.onCompanionToggled(true);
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
                AppState.activeLeftWingMode = normalizedType;
                stage.classList.remove('is-add-card-active', 'is-showcase-active', 'is-gaming-mode', 'is-widgets-mode', 'is-achievements-mode');
                stage.classList.add('is-trophies-active', `is-${normalizedType}-mode`);
                AppState.manualTrophyMaster = false;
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
                AppState.activeTrophyDetail = (aktifListe.length === 1) ? aktifListe[0].tur : null;
                if (typeof RenderEngine !== 'undefined') {
                    RenderEngine.trophiesCiz(kartVerisi);
                }
            }

            // 3. ANİMASYONLARI BAŞLAT (Masaüstü FLIP + WAAPI / Mobil Birleşik Deck Swipe)
            const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            let animDuration = reducedMotion ? 0 : 420;
            if (isDesktop && cardContainer && !reducedMotion) {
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

            const opToken = this._companionOpToken;
            if (!isDesktop) {
                const mobileAnims = Array.isArray(this._activeDeckAnims) ? this._activeDeckAnims.slice() : [];
                let openFinished = false;
                const finalizeOpen = () => {
                    if (openFinished || this._companionOpToken !== opToken) return;
                    openFinished = true;
                    if (this._companionTimer) {
                        clearTimeout(this._companionTimer);
                        this._companionTimer = null;
                    }
                    this._cancelMobileAnimations();
                    this._companionTransitioning = false;
                    if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
                        SpotlightEngine.wake();
                    }
                };
                if (mobileAnims.length > 0) {
                    Promise.all(mobileAnims.map(a => a.finished.catch(() => {}))).then(finalizeOpen);
                }
                this._companionTimer = setTimeout(finalizeOpen, animDuration + 80);
            } else {
                this._companionTimer = setTimeout(() => {
                    if (this._companionOpToken !== opToken) return;
                    this._cancelMobileAnimations();
                    this._companionTransitioning = false;
                    this._companionTimer = null;
                    if (typeof SpotlightEngine !== 'undefined' && typeof SpotlightEngine.wake === 'function') {
                        SpotlightEngine.wake();
                    }
                }, reducedMotion ? 0 : 430);
            }

        } else {
            // ==========================================
            // KAPANIŞ SEKANSI
            // ==========================================
            this._companionTransitioning = true;
            this.popNavState('wing');
            if (typeof Onboarding !== 'undefined' && typeof Onboarding.onCompanionToggled === 'function') {
                Onboarding.onCompanionToggled(false);
            }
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

            const reducedMotionClose = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            let animDuration = reducedMotionClose ? 0 : 380;
            const desktopAnims = [];
            if (isDesktop && cardContainer && !reducedMotionClose) {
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
            }
            let mobileCloseAnims = [];
            if (!isDesktop) {
                // Mobilde ana profil kartına geri dönüş: eski kanat sınıflarını hemen temizle,
                // çıkan kart animasyon sırasında is-deck-visible + WAAPI ile ekranda kalır
                stage.classList.remove(
                    'has-companion-open',
                    'is-add-card-active',
                    'is-showcase-active',
                    'is-trophies-active',
                    'is-gaming-mode',
                    'is-widgets-mode',
                    'is-achievements-mode'
                );
                if (cardContainer && currentCard) {
                    const dir = swipeDir !== 0 ? swipeDir : ((isShowcaseOpen || isAddCardOpen) ? 1 : -1);
                    animDuration = this._animateMobileDeckTransition(currentCard, cardContainer, dir, dragOffsetX);
                    mobileCloseAnims = Array.isArray(this._activeDeckAnims) ? this._activeDeckAnims.slice() : [];
                }
                this.syncMobileDeckDots();
            }

            const closeToken = this._companionOpToken;
            let closeFinished = false;
            const finalizeClose = () => {
                if (closeFinished || this._companionOpToken !== closeToken) return;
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
                AppState.manualTrophyMaster = false;
                AppState.activeTrophyDetail = null;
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
            } else if (!isDesktop && mobileCloseAnims.length > 0) {
                Promise.all(mobileCloseAnims.map(a => a.finished.catch(() => {}))).then(finalizeClose);
                this._companionTimer = setTimeout(finalizeClose, animDuration + 80);
            } else {
                this._companionTimer = setTimeout(finalizeClose, isDesktop ? (reducedMotionClose ? 0 : 380) : animDuration + 80);
            }
        }
    }
};
// #endregion
