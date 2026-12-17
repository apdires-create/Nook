// #region 1: OKUTMAYAN ONBOARDING, 3D FLIP-PEEK & SIRALI AFFORDANCE MOTORU
const Onboarding = {
    isMobile: false,
    _initialized: false,
    _seenTokens: {},
    _isFlipLockActive: false,
    _resizeHandler: null,
    _keyHandler: null,
    _activePeekAnim: null,
    _activeDeckPeekAnims: [],
    _peekCancelCleanup: null,
    _mobilePeekScheduleTimer: null,
    _themeMorphTimer: null,
    _themeMorphIndex: 0,

    TOKENS: {
        FLIP_DISCOVERED: 'flip_discovered',
        DESKTOP_ADD_CARD_SEEN: 'desktop_add_card_seen',
        MOBILE_SWIPE_PEEK_SEEN: 'mobile_swipe_peek_seen',
        MOBILE_SWIPE_PEEK_COUNT: 'mobile_swipe_peek_count',
        THEME_BTN_SEEN: 'theme_btn_seen',
        FIRST_PROFILE_SAVED: 'first_profile_saved',
        SHARE_BTN_SEEN: 'share_btn_seen'
    },

    _isAuthenticated() {
        return typeof aktifKullaniciOturumu !== 'undefined' && Boolean(aktifKullaniciOturumu?.user?.id);
    },

    _isEffectiveOwner() {
        return (typeof isOwner !== 'undefined' && Boolean(isOwner))
            || (typeof EditManager !== 'undefined' && Boolean(EditManager.Appearance?._actualOwner));
    },

    _getStorageKey() {
        if (this._isAuthenticated()) {
            const id = aktifKullaniciOturumu?.user?.id
                || (typeof kartVerisi !== 'undefined' && (kartVerisi?.auth_id || kartVerisi?.kullanici_adi))
                || 'user';
            return 'nook_onboarding_' + String(id).toLowerCase();
        }
        return 'nook_onboarding_guest';
    },

    _readLocalTokens() {
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return {};
        try {
            const raw = localStorage.getItem(this._getStorageKey());
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch {
            return {};
        }
    },

    _writeLocalTokens() {
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return;
        try {
            localStorage.setItem(this._getStorageKey(), JSON.stringify(this._seenTokens));
        } catch {
            // Storage dolu veya erişilemezse sessizce geç
        }
    },

    syncFromProfile(onboardingData) {
        const isOwnerMode = this._isEffectiveOwner();
        const remote = (isOwnerMode && onboardingData && typeof onboardingData === 'object' && !Array.isArray(onboardingData))
            ? onboardingData
            : {};
        const local = this._readLocalTokens();
        const merged = { ...local, ...remote };

        Object.keys(this._seenTokens).forEach((k) => {
            if (k === this.TOKENS.MOBILE_SWIPE_PEEK_COUNT) {
                const prev = Number(merged[k]) || 0;
                const cur = Number(this._seenTokens[k]) || 0;
                if (Math.max(prev, cur) > 0) merged[k] = Math.max(prev, cur);
            } else if (this._seenTokens[k]) {
                merged[k] = this._seenTokens[k];
            }
        });

        // Geriye dönük uyumluluk: Eski ana turu veya tema marketini görmüş hesapları tekrar kilitleme
        if (isOwnerMode) {
            if (merged.owner_core) {
                merged[this.TOKENS.FLIP_DISCOVERED] = true;
            }
            if (merged.theme_market_once) {
                merged[this.TOKENS.THEME_BTN_SEEN] = true;
            }
        }

        this._seenTokens = merged;
        if (typeof kartVerisi !== 'undefined' && kartVerisi && isOwnerMode) {
            kartVerisi.onboarding = { ...merged };
        }
    },

    _syncInitialFlipHintBadge() {
        const hintBtn = document.getElementById('cardFlipHintBtn');
        if (!hintBtn) return;
        const isFlipped = typeof Router !== 'undefined' && Boolean(Router.isFlipped);
        if (isFlipped) {
            hintBtn.classList.remove('is-expanded');
            return;
        }

        // Giriş yapmış ziyaretçide metin gösterme; sahipse veya girişsiz ziyaretçiyse token'a göre göster
        if (this._isAuthenticated() && !this._isEffectiveOwner()) {
            hintBtn.classList.remove('is-expanded');
            return;
        }
        const shouldExpand = !this._seenTokens[this.TOKENS.FLIP_DISCOVERED];
        hintBtn.classList.toggle('is-expanded', shouldExpand);
    },

    init(onboardingData) {
        const source = onboardingData || (typeof kartVerisi !== 'undefined' ? kartVerisi?.onboarding : null);
        this.syncFromProfile(source);
        this._syncInitialFlipHintBadge();

        if (this._initialized) return;
        this._initialized = true;

        this.isMobile = window.innerWidth < 900;
        this._ensureDom();

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this._pauseThemeMorph();
                if (this._mobilePeekScheduleTimer) {
                    clearTimeout(this._mobilePeekScheduleTimer);
                    this._mobilePeekScheduleTimer = null;
                }
            } else {
                if (this._isEffectiveOwner()) {
                    this.evaluateAffordances();
                }
                this._scheduleMobileSwipePeek();
            }
        });

        this._bindMobileIdlePeekListeners();
    },

    _bindMobileIdlePeekListeners() {
        if (this._mobileIdleBound || this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN]) return;
        this._mobileIdleBound = true;

        const resetIdleTimer = () => {
            if (this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN]) {
                this._unbindMobileIdlePeekListeners();
                return;
            }
            if (window.innerWidth >= 900) return;
            if (this._mobileIdleDebounceTimer) {
                clearTimeout(this._mobileIdleDebounceTimer);
            }
            // Modal kapanması veya focus kaybı sonrası DOM sınıfının güncellenmesi için kısa bekle
            this._mobileIdleDebounceTimer = setTimeout(() => {
                this._mobileIdleDebounceTimer = null;
                this._scheduleMobileSwipePeek();
            }, 60);
        };

        window.addEventListener('pointerdown', resetIdleTimer, { passive: true, capture: true });
        window.addEventListener('keydown', resetIdleTimer, { passive: true, capture: true });
        document.addEventListener('focusout', resetIdleTimer, { passive: true });

        this._mobileIdleCleanup = () => {
            window.removeEventListener('pointerdown', resetIdleTimer, { capture: true });
            window.removeEventListener('keydown', resetIdleTimer, { capture: true });
            document.removeEventListener('focusout', resetIdleTimer);
        };
    },

    _unbindMobileIdlePeekListeners() {
        if (this._mobileIdleDebounceTimer) {
            clearTimeout(this._mobileIdleDebounceTimer);
            this._mobileIdleDebounceTimer = null;
        }
        if (typeof this._mobileIdleCleanup === 'function') {
            this._mobileIdleCleanup();
            this._mobileIdleCleanup = null;
        }
        this._mobileIdleBound = false;
    },

    hasToken(key) {
        if (!this._isEffectiveOwner()) return false;
        return !this._seenTokens[key];
    },

    consumeToken(key) {
        if (!key) return;
        // Giriş yapmış ziyaretçinin kendi token'larını başkasının profilinde tüketme
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return;
        if (this._seenTokens[key]) return;

        this._seenTokens[key] = true;
        if (key === this.TOKENS.MOBILE_SWIPE_PEEK_SEEN) {
            this._unbindMobileIdlePeekListeners();
        }
        if (typeof kartVerisi !== 'undefined' && kartVerisi && this._isEffectiveOwner()) {
            kartVerisi.onboarding = { ...(kartVerisi.onboarding || {}), [key]: true };
            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }
        }
        this._writeLocalTokens();
        if (this._isEffectiveOwner()) {
            this._persistToSupabase();
        }
    },

    async _persistToSupabase() {
        if (!this._isEffectiveOwner()) return;
        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;
        const userId = typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id;
        if (!client || !userId) return;

        try {
            if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                await ProfileStore.save({ onboarding: { ...this._seenTokens } }, {
                    client,
                    authId: userId,
                    requireRow: false,
                    syncCache: false
                });
            } else {
                const { error } = await client
                    .from('profiles')
                    .update({ onboarding: { ...this._seenTokens } })
                    .eq('auth_id', userId);
                if (error) {
                    console.warn('Onboarding durumu kaydedilemedi:', error.message);
                }
            }
        } catch (err) {
            console.warn('Onboarding kayıt hatası:', err);
        }
    },

    // #region 2: AÇILIŞ AKIŞI (SAHİP VS GİRİŞSİZ ZİYARETÇİ VS GİRİŞLİ ZİYARETÇİ)
    startSessionUX() {
        this.isMobile = window.innerWidth < 900;
        const hintBtn = document.getElementById('cardFlipHintBtn');
        const isFlipped = typeof Router !== 'undefined' && Boolean(Router.isFlipped);

        // 1. HESAP SAHİBİ AKIŞI
        if (this._isEffectiveOwner()) {
            if (this.hasToken(this.TOKENS.FLIP_DISCOVERED)) {
                if (hintBtn && !isFlipped) {
                    hintBtn.classList.add('is-expanded');
                }
                this._openOwnerFlipLock();
            } else {
                if (hintBtn) {
                    hintBtn.classList.remove('is-expanded');
                }
                this.evaluateAffordances();
                this._scheduleMobileSwipePeek();
            }
            return;
        }

        // 2. GİRİŞ YAPMIŞ ZİYARETÇİ: Kendi kartından mekaniği zaten biliyor, hiçbir ipucu gösterme
        if (this._isAuthenticated()) {
            if (hintBtn) {
                hintBtn.classList.remove('is-expanded');
            }
            return;
        }

        // 3. GİRİŞ YAPMAMIŞ ZİYARETÇİ: İlk kez görüyorsa "Çevir" + 3D Flip-Peek, sonra localStorage'a yaz
        if (!this._seenTokens[this.TOKENS.FLIP_DISCOVERED]) {
            if (hintBtn && !isFlipped) {
                hintBtn.classList.add('is-expanded');
            }
            this.playCardFlipPeek({
                delayMs: 320,
                onComplete: () => this.consumeToken(this.TOKENS.FLIP_DISCOVERED)
            });
        } else {
            if (hintBtn) hintBtn.classList.remove('is-expanded');
            this._scheduleMobileSwipePeek();
        }
    },
    // #endregion

    // #region 3: PÜRÜZSÜZ 3D FLIP-PEEK KOREOGRAFİSİ (SIFIR BULANIKLIK, DOKUNUŞTA İPTAL)
    playCardFlipPeek({ delayMs = 0, onComplete = null } = {}) {
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) {
            if (typeof onComplete === 'function') onComplete();
            return;
        }

        if (typeof this._peekCancelCleanup === 'function') {
            this._peekCancelCleanup();
            this._peekCancelCleanup = null;
        }
        if (this._activePeekAnim) {
            try { this._activePeekAnim.cancel(); } catch (_) {}
            this._activePeekAnim = null;
        }

        let startTimer = null;
        let finished = false;

        const cancelPeek = (completed = false) => {
            if (finished) return;
            finished = true;
            if (startTimer) {
                clearTimeout(startTimer);
                startTimer = null;
            }
            if (this._activePeekAnim) {
                try { this._activePeekAnim.cancel(); } catch (_) {}
                this._activePeekAnim = null;
            }
            const cardContainer = document.getElementById('cardContainer');
            const hintBtn = document.getElementById('cardFlipHintBtn');
            if (cardContainer) cardContainer.classList.remove('is-flip-peeking');
            if (hintBtn) hintBtn.classList.remove('is-peeking');
            if (typeof this._peekCancelCleanup === 'function') {
                this._peekCancelCleanup();
                this._peekCancelCleanup = null;
            }
            if (completed && typeof onComplete === 'function') {
                onComplete();
            }
        };

        const onUserInteract = () => cancelPeek(false);
        window.addEventListener('pointerdown', onUserInteract, { passive: true, capture: true, once: true });
        window.addEventListener('touchstart', onUserInteract, { passive: true, capture: true, once: true });
        this._peekCancelCleanup = () => {
            window.removeEventListener('pointerdown', onUserInteract, { capture: true });
            window.removeEventListener('touchstart', onUserInteract, { capture: true });
        };

        const run = () => {
            if (finished) return;
            const stage = document.getElementById('profileStage');
            const cardContainer = document.getElementById('cardContainer');
            const nookCard = document.getElementById('nookCard') || cardContainer?.querySelector('.nook-card');
            const hintBtn = document.getElementById('cardFlipHintBtn');

            if (
                !stage ||
                !cardContainer ||
                !nookCard ||
                stage.classList.contains('has-companion-open') ||
                cardContainer.classList.contains('is-flipped') ||
                cardContainer.classList.contains('is-flipping') ||
                typeof nookCard.animate !== 'function'
            ) {
                cancelPeek(false);
                return;
            }

            cardContainer.classList.add('is-flip-peeking');
            if (hintBtn) hintBtn.classList.add('is-peeking');

            const isMob = window.innerWidth < 900;
            const peakAngle = isMob ? 15 : 13;

            const anim = nookCard.animate([
                { transform: 'rotateY(0deg)', offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
                { transform: `rotateY(${peakAngle}deg)`, offset: 0.42, easing: 'ease-in-out' },
                { transform: `rotateY(${peakAngle - 1.5}deg)`, offset: 0.58, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
                { transform: 'rotateY(0deg)', offset: 1 }
            ], {
                duration: 1550,
                fill: 'none'
            });

            this._activePeekAnim = anim;
            anim.onfinish = () => cancelPeek(true);
            anim.oncancel = () => cancelPeek(false);
        };

        if (delayMs > 0) {
            startTimer = setTimeout(run, delayMs);
        } else {
            run();
        }
    },
    // #endregion

    // #region 4: TEK EYLEMLİ KART ÇEVİRME KİLİDİ (YALNIZCA SAHİP İLK SEFER)
    _ensureDom() {
        if (document.getElementById('nookOnboardingOverlay')) return;

        const overlay = document.createElement('div');
        overlay.id = 'nookOnboardingOverlay';
        overlay.className = 'nook-onboarding-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = `
            <div class="nook-onboarding-spotlight" id="nookOnboardingSpotlight"></div>
            <div class="nook-flip-lock-pill" id="nookFlipLockPill" role="status" aria-live="polite">
                <span class="nook-flip-lock-pill-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m2 9 3-3 3 3"></path>
                        <path d="M13 18H7a2 2 0 0 1-2-2V6"></path>
                        <path d="m22 15-3 3-3-3"></path>
                        <path d="M11 6h6a2 2 0 0 1 2 2v10"></path>
                    </svg>
                </span>
                <span>Kartın bir de arka yüzü var — görmek için karta dokun</span>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => {
            if (!this._isFlipLockActive) return;
            e.preventDefault();
            e.stopPropagation();

            const card = document.getElementById('cardContainer');
            if (!card) {
                this._closeOwnerFlipLock(true);
                return;
            }

            const rect = card.getBoundingClientRect();
            const pad = 12;
            const insideCard = (
                e.clientX >= rect.left - pad &&
                e.clientX <= rect.right + pad &&
                e.clientY >= rect.top - pad &&
                e.clientY <= rect.bottom + pad
            );

            if (insideCard) {
                this._closeOwnerFlipLock(true);
                if (typeof Router !== 'undefined' && typeof Router.setFlipped === 'function') {
                    Router.setFlipped(true);
                }
            } else {
                const pill = document.getElementById('nookFlipLockPill');
                if (pill) {
                    pill.classList.remove('is-nudged');
                    void pill.offsetWidth;
                    pill.classList.add('is-nudged');
                }
                this.playCardFlipPeek({ delayMs: 0 });
            }
        });
    },

    _openOwnerFlipLock() {
        if (this._isFlipLockActive) return;
        const card = document.getElementById('cardContainer');
        if (!card || card.classList.contains('is-flipped')) {
            this.consumeToken(this.TOKENS.FLIP_DISCOVERED);
            return;
        }

        this._ensureDom();
        this._isFlipLockActive = true;
        document.body.classList.add('is-flip-lock-active');
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.deferInviteForOnboarding === 'function') {
            AudioEngine.deferInviteForOnboarding();
        }

        const overlay = document.getElementById('nookOnboardingOverlay');
        if (overlay) {
            overlay.classList.add('is-active');
            overlay.setAttribute('aria-hidden', 'false');
        }

        this._positionFlipLock();

        if (!this._resizeHandler) {
            this._resizeHandler = () => this._positionFlipLock();
            window.addEventListener('resize', this._resizeHandler);
        }

        if (!this._keyHandler) {
            this._keyHandler = (e) => {
                if (e.key === 'Escape' && this._isFlipLockActive) {
                    this._closeOwnerFlipLock(true);
                }
            };
            window.addEventListener('keydown', this._keyHandler);
        }

        this.playCardFlipPeek({ delayMs: 220 });
    },

    _positionFlipLock() {
        if (!this._isFlipLockActive) return;
        const card = document.getElementById('cardContainer');
        const spotlight = document.getElementById('nookOnboardingSpotlight');
        const pill = document.getElementById('nookFlipLockPill');
        if (!card || !spotlight || !pill) return;

        const rect = card.getBoundingClientRect();
        const pad = 6;
        const sLeft = Math.max(4, rect.left - pad);
        const sTop = Math.max(4, rect.top - pad);
        const sWidth = Math.max(0, Math.min(window.innerWidth - sLeft - 4, rect.width + pad * 2));
        const sHeight = Math.max(0, Math.min(window.innerHeight - sTop - 4, rect.height + pad * 2));

        spotlight.style.left = `${sLeft}px`;
        spotlight.style.top = `${sTop}px`;
        spotlight.style.width = `${sWidth}px`;
        spotlight.style.height = `${sHeight}px`;

        pill.style.left = '0px';
        pill.style.top = '0px';
        const pRect = pill.getBoundingClientRect();
        const margin = 12;

        let pTop = sTop + sHeight + 14;
        if (pTop + pRect.height > window.innerHeight - margin) {
            const above = sTop - pRect.height - 14;
            pTop = above >= margin ? above : Math.max(margin, window.innerHeight - pRect.height - margin);
        }
        const pLeft = Math.max(margin, Math.min(window.innerWidth - pRect.width - margin, sLeft + (sWidth - pRect.width) / 2));

        pill.style.left = `${Math.round(pLeft)}px`;
        pill.style.top = `${Math.round(pTop)}px`;
    },

    _closeOwnerFlipLock(consume = true) {
        if (!this._isFlipLockActive) return;
        this._isFlipLockActive = false;
        document.body.classList.remove('is-flip-lock-active');

        if (consume) {
            this.consumeToken(this.TOKENS.FLIP_DISCOVERED);
        }

        const overlay = document.getElementById('nookOnboardingOverlay');
        if (overlay) {
            overlay.classList.remove('is-active');
            overlay.setAttribute('aria-hidden', 'true');
        }

        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }
        if (this._keyHandler) {
            window.removeEventListener('keydown', this._keyHandler);
            this._keyHandler = null;
        }
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.resumeDeferredInvite === 'function') {
            AudioEngine.resumeDeferredInvite();
        }
    },
    // #endregion

    // #region 5: KART ÇEVİRME SONRASI MOBİL PEEK & SIRALI MİKRO-HAREKETLER
    onCardFlipped(isFlipped) {
        if (this._mobilePeekScheduleTimer) {
            clearTimeout(this._mobilePeekScheduleTimer);
            this._mobilePeekScheduleTimer = null;
        }

        if (isFlipped) {
            if (this._isFlipLockActive) {
                this._closeOwnerFlipLock(true);
            } else if (!this._isAuthenticated() || this._isEffectiveOwner()) {
                this.consumeToken(this.TOKENS.FLIP_DISCOVERED);
            }
            return;
        }

        // Kart arkadan tekrar ön yüze döndüğünde:
        if (this._isEffectiveOwner()) {
            this.evaluateAffordances();
        }
        this._scheduleMobileSwipePeek();
    },

    _recordMobileSwipePeekAttempt() {
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return;
        const countKey = this.TOKENS.MOBILE_SWIPE_PEEK_COUNT;
        const nextCount = (Number(this._seenTokens[countKey]) || 0) + 1;
        this._seenTokens[countKey] = nextCount;

        if (nextCount >= 3) {
            this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN] = true;
        }

        if (typeof kartVerisi !== 'undefined' && kartVerisi && this._isEffectiveOwner()) {
            kartVerisi.onboarding = { ...(kartVerisi.onboarding || {}), ...this._seenTokens };
            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }
        }
        this._writeLocalTokens();
        if (this._isEffectiveOwner()) {
            this._persistToSupabase();
        }
    },

    _scheduleMobileSwipePeek(delayMs = null) {
        if (this._mobilePeekScheduleTimer) {
            clearTimeout(this._mobilePeekScheduleTimer);
            this._mobilePeekScheduleTimer = null;
        }
        if (window.innerWidth >= 900) return;
        if (document.hidden) return;
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return;
        if (!this._seenTokens[this.TOKENS.FLIP_DISCOVERED]) return;
        if (this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN]) return;
        if ((Number(this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_COUNT]) || 0) >= 3) {
            this.consumeToken(this.TOKENS.MOBILE_SWIPE_PEEK_SEEN);
            return;
        }

        const deckOrder = (typeof Router !== 'undefined' && typeof Router.getDeckOrder === 'function')
            ? Router.getDeckOrder()
            : ['main'];
        // Sayfanın yan kartı yoksa peek mekanizması tamamen gizli kalır ve token harcanmaz
        if (deckOrder.length <= 1) return;

        if (!this._canRunMobileSwipePeekNow()) return;

        const waitMs = typeof delayMs === 'number'
            ? delayMs
            : ((Number(this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_COUNT]) || 0) > 0 ? 7500 : 2800);

        this._mobilePeekScheduleTimer = setTimeout(() => {
            this._mobilePeekScheduleTimer = null;
            this.playMobileDeckPeek();
        }, waitMs);
    },

    _canRunMobileSwipePeekNow() {
        const stage = document.getElementById('profileStage');
        const mainCard = document.getElementById('cardContainer');
        const hasOpenModal = document.querySelector(
            '.auth-modal.is-open, .image-cropper-modal.is-open, .tag-picker-modal.is-open, ' +
            '.block-delete-modal.is-open, .tops-setup-modal.is-open, .tops-search-modal.is-open, ' +
            '.trophy-picker-modal.is-open, .share-profile-modal.is-open, .theme-market-modal.is-open, ' +
            '.nook-confirm-modal.is-open, .nook-onboarding-overlay.is-active'
        );
        const isEditingText = Boolean(AppState.frontEditingActive) || Boolean(document.querySelector('.editable-hover.is-input-active'));

        return Boolean(
            stage &&
            mainCard &&
            !hasOpenModal &&
            !isEditingText &&
            !this._isFlipLockActive &&
            !stage.classList.contains('has-companion-open') &&
            !mainCard.classList.contains('is-flipped') &&
            !mainCard.classList.contains('is-flipping') &&
            !document.body.classList.contains('is-theme-previewing')
        );
    },

    onAddSectionTriggered() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.DESKTOP_ADD_CARD_SEEN);
        this.evaluateAffordances();
    },

    onMobileDeckNavigated() {
        if (this._mobilePeekScheduleTimer) {
            clearTimeout(this._mobilePeekScheduleTimer);
            this._mobilePeekScheduleTimer = null;
        }
        if (window.innerWidth < 900 && (!this._isAuthenticated() || this._isEffectiveOwner())) {
            this.consumeToken(this.TOKENS.MOBILE_SWIPE_PEEK_SEEN);
        }
    },

    onThemeMarketOpened() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.THEME_BTN_SEEN);
        this._stopThemeMorph();
        this.evaluateAffordances();
    },

    onFirstProfileSaved() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.FIRST_PROFILE_SAVED);
        this.evaluateAffordances();
    },

    onShareOpened() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.SHARE_BTN_SEEN);
        this.evaluateAffordances();
    },

    _clearAllAffordanceVisuals() {
        const addBtn = document.getElementById('triggerAddSectionBtn');
        const shareBtn = document.getElementById('nav-share-btn');
        if (addBtn) {
            addBtn.classList.remove('has-affordance-nudge', 'has-empty-plus-spin', 'is-expanded');
        }
        if (shareBtn) {
            shareBtn.classList.remove('has-affordance-pulse');
        }
        this._stopThemeMorph();
    },

    evaluateAffordances() {
        this._clearAllAffordanceVisuals();

        if (!this._isEffectiveOwner() || this._isFlipLockActive) return;
        if (document.body.classList.contains('is-theme-previewing')) return;
        if (this.hasToken(this.TOKENS.FLIP_DISCOVERED)) return;

        const aktifAlanSayisi = (typeof SectionManager !== 'undefined' && typeof SectionManager.aktifAlanlariAl === 'function')
            ? SectionManager.aktifAlanlariAl().length
            : 0;
        const addBtn = document.getElementById('triggerAddSectionBtn');

        // Masaüstü: "+ Yeni Kart Ekle" token butonu & boş durumda + dönme hareketi
        if (addBtn && !addBtn.hidden) {
            if (this.hasToken(this.TOKENS.DESKTOP_ADD_CARD_SEEN)) {
                addBtn.classList.add('is-expanded', 'has-affordance-nudge');
            }
            if (aktifAlanSayisi === 0) {
                addBtn.classList.add('has-empty-plus-spin');
            }
        }

        // Üst Bar Tema Butonu: henüz hiç açılmadıysa 4 tema stili arasında geçiş yap
        if (this.hasToken(this.TOKENS.THEME_BTN_SEEN)) {
            this._startThemeMorph();
            return;
        }

        // İlk kayıt sonrası Paylaş butonu henüz tıklanmadıysa zarif parıltı
        if (this._seenTokens[this.TOKENS.FIRST_PROFILE_SAVED] && this.hasToken(this.TOKENS.SHARE_BTN_SEEN)) {
            const shareBtn = document.getElementById('nav-share-btn');
            if (shareBtn) {
                shareBtn.classList.add('has-affordance-pulse');
            }
        }

        this._scheduleMobileSwipePeek();
    },

    // Mobil Deste Swipe Peek: Kartın arkadan öne dönüşünden sonra gerçek komşu kartı sağdan/soldan gösterir
    playMobileDeckPeek() {
        if (this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN]) return;
        if (this._isAuthenticated() && !this._isEffectiveOwner()) return;

        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stage = document.getElementById('profileStage');
        const mainCard = document.getElementById('cardContainer');
        const dots = document.getElementById('mobileDeckDots');
        const deckOrder = (typeof Router !== 'undefined' && typeof Router.getDeckOrder === 'function')
            ? Router.getDeckOrder()
            : ['main'];

        if (deckOrder.length <= 1) return;

        const mainIdx = deckOrder.indexOf('main');
        const hasRight = mainIdx !== -1 && mainIdx < deckOrder.length - 1;
        const neighborPos = hasRight ? deckOrder[mainIdx + 1] : deckOrder[Math.max(0, mainIdx - 1)];
        const dir = hasRight ? -1 : 1; // -1: main sola kayar (sağdaki kart görünür), 1: main sağa kayar (soldaki kart görünür)
        const neighborEl = (typeof Router !== 'undefined' && typeof Router.getDeckElementForPosition === 'function')
            ? Router.getDeckElementForPosition(neighborPos)
            : null;

        if (
            reducedMotion ||
            !this._canRunMobileSwipePeekNow() ||
            !neighborEl ||
            typeof mainCard.animate !== 'function'
        ) {
            return;
        }

        // Eğer komşu sol kanat kartıysa (gaming/widgets/achievements), peek anında boş görünmemesi için içeriğini hazırla
        if (['gaming', 'widgets', 'achievements'].includes(neighborPos)) {
            AppState.activeLeftWingMode = neighborPos;
            if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.trophiesCiz === 'function' && typeof kartVerisi !== 'undefined') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        } else if (neighborPos === 'showcase') {
            if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.companionCiz === 'function' && typeof kartVerisi !== 'undefined') {
                RenderEngine.companionCiz(kartVerisi.tops);
            }
        }

        let cleaned = false;
        const finishDeckPeek = (completedNormally = false) => {
            if (cleaned) return;
            cleaned = true;
            this._activeDeckPeekAnims.forEach((a) => { try { a.cancel(); } catch (_) {} });
            this._activeDeckPeekAnims = [];
            neighborEl.classList.remove('is-deck-visible');
            if (dots) dots.classList.remove('is-peeking');
            window.removeEventListener('touchstart', onUserTouch, { capture: true });
            window.removeEventListener('pointerdown', onUserTouch, { capture: true });
            if (completedNormally) {
                this._recordMobileSwipePeekAttempt();
                if (!this._seenTokens[this.TOKENS.MOBILE_SWIPE_PEEK_SEEN]) {
                    this._scheduleMobileSwipePeek(7500);
                }
            }
        };

        const onUserTouch = () => finishDeckPeek(false);
        window.addEventListener('touchstart', onUserTouch, { passive: true, capture: true, once: true });
        window.addEventListener('pointerdown', onUserTouch, { passive: true, capture: true, once: true });

        neighborEl.classList.add('is-deck-visible');
        if (dots) dots.classList.add('is-peeking');

        const stepPx = (typeof Router !== 'undefined' && typeof Router._getMobileDeckStepPx === 'function')
            ? Router._getMobileDeckStepPx(mainCard)
            : Math.min(window.innerWidth + 24, (mainCard.offsetWidth || 320) + 20);
        const peekOffset = 82;
        const mainPeakX = dir * peekOffset;
        const mainHoldX = dir * (peekOffset - 4);
        const neighborRestX = dir < 0 ? stepPx : -stepPx;
        const neighborPeakX = neighborRestX + mainPeakX;
        const neighborHoldX = neighborRestX + mainHoldX;

        const a1 = mainCard.animate([
            { transform: 'translate3d(0, 0, 0)', offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: `translate3d(${mainPeakX}px, 0, 0)`, offset: 0.4, easing: 'ease-in-out' },
            { transform: `translate3d(${mainHoldX}px, 0, 0)`, offset: 0.58, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: 'translate3d(0, 0, 0)', offset: 1 }
        ], {
            duration: 1560,
            fill: 'none'
        });

        const a2 = neighborEl.animate([
            { transform: `translate3d(${neighborRestX}px, 0, 0)`, opacity: 0.94, offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: `translate3d(${neighborPeakX}px, 0, 0)`, opacity: 1, offset: 0.4, easing: 'ease-in-out' },
            { transform: `translate3d(${neighborHoldX}px, 0, 0)`, opacity: 1, offset: 0.58, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: `translate3d(${neighborRestX}px, 0, 0)`, opacity: 0.94, offset: 1 }
        ], {
            duration: 1560,
            fill: 'none'
        });

        this._activeDeckPeekAnims = [a1, a2];
        a1.onfinish = () => finishDeckPeek(true);
        a1.oncancel = () => finishDeckPeek(false);
    },

    // Tema Butonu 4 Tasarım Arasında Geçiş Döngüsü
    _startThemeMorph() {
        const btn = document.getElementById('nav-item-appearance');
        if (!btn || document.hidden) return;

        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const styles = ['obsidian', 'paper', 'grid', 'default'];

        btn.classList.add('has-theme-morph');
        if (reducedMotion) {
            btn.setAttribute('data-theme-morph', 'default');
            return;
        }

        const applyNext = () => {
            if (!btn.classList.contains('has-theme-morph')) return;
            const styleName = styles[this._themeMorphIndex % styles.length];
            this._themeMorphIndex = (this._themeMorphIndex + 1) % styles.length;
            btn.setAttribute('data-theme-morph', styleName);
        };

        applyNext();
        if (this._themeMorphTimer) clearInterval(this._themeMorphTimer);
        this._themeMorphTimer = setInterval(applyNext, 7200);
    },

    _pauseThemeMorph() {
        if (this._themeMorphTimer) {
            clearInterval(this._themeMorphTimer);
            this._themeMorphTimer = null;
        }
    },

    _stopThemeMorph() {
        this._pauseThemeMorph();
        const btn = document.getElementById('nav-item-appearance');
        if (btn) {
            btn.classList.remove('has-theme-morph');
            btn.removeAttribute('data-theme-morph');
        }
    }
    // #endregion
};

window.Onboarding = Onboarding;
// #endregion
