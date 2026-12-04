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
    _themeMorphTimer: null,
    _themeMorphIndex: 0,
    _addNudgeFallbackTimer: null,
    _sessionAddNudgeRetired: false,

    TOKENS: {
        FLIP_DISCOVERED: 'flip_discovered',
        ADD_SECTION_SEEN: 'add_section_seen',
        THEME_BTN_SEEN: 'theme_btn_seen',
        FIRST_PROFILE_SAVED: 'first_profile_saved',
        SHARE_BTN_SEEN: 'share_btn_seen'
    },

    _getStorageKey() {
        const id = (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id)
            || (typeof kartVerisi !== 'undefined' && (kartVerisi?.auth_id || kartVerisi?.kullanici_adi))
            || 'guest';
        return 'nook_onboarding_' + String(id).toLowerCase();
    },

    _readLocalTokens() {
        if (!this._isAuthenticated()) return {};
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
        if (!this._isAuthenticated()) return;
        try {
            localStorage.setItem(this._getStorageKey(), JSON.stringify(this._seenTokens));
        } catch {
            // Storage dolu veya erişilemezse sessizce geç
        }
    },

    _isAuthenticated() {
        return typeof aktifKullaniciOturumu !== 'undefined' && Boolean(aktifKullaniciOturumu?.user?.id);
    },

    _isEffectiveOwner() {
        return (typeof isOwner !== 'undefined' && Boolean(isOwner))
            || (typeof EditManager !== 'undefined' && Boolean(EditManager.Appearance?._actualOwner));
    },

    syncFromProfile(onboardingData) {
        const remote = (onboardingData && typeof onboardingData === 'object' && !Array.isArray(onboardingData))
            ? onboardingData
            : {};
        const local = this._readLocalTokens();
        const merged = { ...local, ...remote };

        Object.keys(this._seenTokens).forEach((k) => {
            if (this._seenTokens[k]) merged[k] = true;
        });

        // Geriye dönük uyumluluk: Eski ana turu veya tema marketini görmüş hesapları tekrar kilitleme
        if (merged.owner_core) {
            merged[this.TOKENS.FLIP_DISCOVERED] = true;
        }
        if (merged.theme_market_once) {
            merged[this.TOKENS.THEME_BTN_SEEN] = true;
        }

        this._seenTokens = merged;
        if (typeof kartVerisi !== 'undefined' && kartVerisi && this._isEffectiveOwner()) {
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
        const shouldExpand = this._isEffectiveOwner()
            ? this.hasToken(this.TOKENS.FLIP_DISCOVERED)
            : !this._isAuthenticated();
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
            } else if (this._isEffectiveOwner()) {
                this.evaluateAffordances();
            }
        });
    },

    hasToken(key) {
        if (!this._isEffectiveOwner()) return false;
        return !this._seenTokens[key];
    },

    consumeToken(key) {
        if (!key || this._seenTokens[key]) return;
        this._seenTokens[key] = true;
        if (typeof kartVerisi !== 'undefined' && kartVerisi && this._isEffectiveOwner()) {
            kartVerisi.onboarding = { ...(kartVerisi.onboarding || {}), [key]: true };
            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }
        }
        this._writeLocalTokens();
        this._persistToSupabase();
    },

    async _persistToSupabase() {
        if (!this._isEffectiveOwner()) return;
        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;
        const userId = typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id;
        if (!client || !userId) return;

        try {
            const { error } = await client
                .from('profiles')
                .update({ onboarding: { ...this._seenTokens } })
                .eq('auth_id', userId);
            if (error) {
                console.warn('Onboarding durumu kaydedilemedi:', error.message);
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
            }
            return;
        }

        // 2. GİRİŞ YAPMIŞ ZİYARETÇİ: Kendi kartından mekaniği zaten biliyor
        if (this._isAuthenticated()) {
            if (hintBtn) {
                hintBtn.classList.remove('is-expanded');
            }
            return;
        }

        // 3. GİRİŞ YAPMAMIŞ ZİYARETÇİ: Her gelişte "Çevir" rozeti açık + tek seferlik pürüzsüz 3D Flip-Peek
        if (hintBtn && !isFlipped) {
            hintBtn.classList.add('is-expanded');
        }
        this.playCardFlipPeek({ delayMs: 260 });
    },
    // #endregion

    // #region 3: PÜRÜZSÜZ 3D FLIP-PEEK KOREOGRAFİSİ (SIFIR BULANIKLIK, DOKUNUŞTA İPTAL)
    playCardFlipPeek({ delayMs = 0 } = {}) {
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        let startTimer = null;
        let finished = false;

        const cancelPeek = () => {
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
        };

        // Kullanıcı ekrana dokunduğu / tıkladığı an peek animasyonunu sıfır gecikmeyle temizle
        const onUserInteract = () => cancelPeek();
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
                cancelPeek();
                return;
            }

            cardContainer.classList.add('is-flip-peeking');
            if (hintBtn) hintBtn.classList.add('is-peeking');

            const isMob = window.innerWidth < 900;
            const peakAngle = isMob ? 19 : 16;
            const midAngle = isMob ? 11 : 9;

            const anim = nookCard.animate([
                { transform: 'rotateY(0deg)', offset: 0 },
                { transform: `rotateY(${peakAngle}deg)`, offset: 0.36 },
                { transform: `rotateY(${midAngle}deg)`, offset: 0.56 },
                { transform: `rotateY(${peakAngle - 3}deg)`, offset: 0.74 },
                { transform: 'rotateY(0deg)', offset: 1 }
            ], {
                duration: 940,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
            });

            this._activePeekAnim = anim;
            anim.onfinish = () => cancelPeek();
            anim.oncancel = () => cancelPeek();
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
    },
    // #endregion

    // #region 5: SIRALI MİKRO-HAREKET KUYRUĞU (KART EKLE -> TEMA MORPH -> PAYLAŞ)
    onCardFlipped(isFlipped) {
        if (isFlipped) {
            if (this._isFlipLockActive) {
                this._closeOwnerFlipLock(true);
            } else if (this._isEffectiveOwner() && this.hasToken(this.TOKENS.FLIP_DISCOVERED)) {
                this.consumeToken(this.TOKENS.FLIP_DISCOVERED);
            }
            return;
        }

        // Kart ön yüze döndüğünde sıralı uyaranları değerlendir
        if (this._isEffectiveOwner()) {
            setTimeout(() => this.evaluateAffordances(), 560);
        }
    },

    onAddSectionTriggered() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.ADD_SECTION_SEEN);
        this.evaluateAffordances();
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
        if (addBtn) addBtn.classList.remove('has-affordance-nudge');
        if (shareBtn) shareBtn.classList.remove('has-affordance-pulse');
        if (this._addNudgeFallbackTimer) {
            clearTimeout(this._addNudgeFallbackTimer);
            this._addNudgeFallbackTimer = null;
        }
        this._stopThemeMorph();
    },

    evaluateAffordances() {
        this._clearAllAffordanceVisuals();

        if (!this._isEffectiveOwner() || this._isFlipLockActive) return;
        if (document.body.classList.contains('is-theme-previewing')) return;
        if (this.hasToken(this.TOKENS.FLIP_DISCOVERED)) return;

        // Zaten en az bir yan kart eklenmişse kart ekleme uyaranını kalıcı olarak kapat
        const aktifAlanSayisi = (typeof SectionManager !== 'undefined' && typeof SectionManager.aktifAlanlariAl === 'function')
            ? SectionManager.aktifAlanlariAl().length
            : 0;
        if (aktifAlanSayisi > 0 && this.hasToken(this.TOKENS.ADD_SECTION_SEEN)) {
            this.consumeToken(this.TOKENS.ADD_SECTION_SEEN);
        }

        const isMob = window.innerWidth < 900;

        // Aşama A: Hiç yeni kart eklenmediyse Kart Ekle uyaranı
        if (aktifAlanSayisi === 0 && this.hasToken(this.TOKENS.ADD_SECTION_SEEN) && !this._sessionAddNudgeRetired) {
            if (isMob) {
                this.playMobileDeckPeek();
                return;
            }
            const addBtn = document.getElementById('triggerAddSectionBtn');
            if (addBtn && !addBtn.hidden && addBtn.offsetParent !== null) {
                addBtn.classList.add('has-affordance-nudge');
                // Tek kart kullananları darlamamak için 3 nazik döngü (~15 sn) sonunda sırayı Tema butonuna devret
                this._addNudgeFallbackTimer = setTimeout(() => {
                    this._sessionAddNudgeRetired = true;
                    this.evaluateAffordances();
                }, 15000);
                return;
            }
        }

        // Aşama B: Tema butonu henüz hiç tetiklenmediyse 4 tema stili arasında geçiş yap
        if (this.hasToken(this.TOKENS.THEME_BTN_SEEN)) {
            this._startThemeMorph();
            return;
        }

        // Aşama C: İlk kayıt yapıldıysa ve Paylaş henüz hiç tetiklenmediyse Paylaş butonunu canlandır
        if (this._seenTokens[this.TOKENS.FIRST_PROFILE_SAVED] && this.hasToken(this.TOKENS.SHARE_BTN_SEEN)) {
            const shareBtn = document.getElementById('nav-share-btn');
            if (shareBtn) {
                shareBtn.classList.add('has-affordance-pulse');
            }
        }
    },

    // Mobil Deste Swipe Peek: Ana kartı hafif sola kaydırıp sağdaki "İlk Kartını Ekle" kartının ucunu gösterir
    playMobileDeckPeek() {
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stage = document.getElementById('profileStage');
        const mainCard = document.getElementById('cardContainer');
        const addCard = document.getElementById('addSectionCompanionCard');
        const dots = document.getElementById('mobileDeckDots');

        if (
            reducedMotion ||
            !stage ||
            !mainCard ||
            !addCard ||
            stage.classList.contains('has-companion-open') ||
            mainCard.classList.contains('is-flipped') ||
            typeof mainCard.animate !== 'function'
        ) {
            this.consumeToken(this.TOKENS.ADD_SECTION_SEEN);
            this.evaluateAffordances();
            return;
        }

        let cleaned = false;
        const finishDeckPeek = () => {
            if (cleaned) return;
            cleaned = true;
            this._activeDeckPeekAnims.forEach((a) => { try { a.cancel(); } catch (_) {} });
            this._activeDeckPeekAnims = [];
            addCard.classList.remove('is-deck-visible');
            if (dots) dots.classList.remove('is-peeking');
            window.removeEventListener('touchstart', finishDeckPeek, { capture: true });
            window.removeEventListener('pointerdown', finishDeckPeek, { capture: true });
            this.consumeToken(this.TOKENS.ADD_SECTION_SEEN);
            setTimeout(() => this.evaluateAffordances(), 450);
        };

        window.addEventListener('touchstart', finishDeckPeek, { passive: true, capture: true, once: true });
        window.addEventListener('pointerdown', finishDeckPeek, { passive: true, capture: true, once: true });

        addCard.classList.add('is-deck-visible');
        if (dots) dots.classList.add('is-peeking');

        const stepPx = (typeof Router !== 'undefined' && typeof Router._getMobileDeckStepPx === 'function')
            ? Router._getMobileDeckStepPx(mainCard)
            : Math.min(window.innerWidth + 24, (mainCard.offsetWidth || 320) + 20);
        const peekOffset = 52;

        const a1 = mainCard.animate([
            { transform: 'translate3d(0, 0, 0)', offset: 0 },
            { transform: `translate3d(-${peekOffset}px, 0, 0)`, offset: 0.42 },
            { transform: `translate3d(-${peekOffset - 8}px, 0, 0)`, offset: 0.62 },
            { transform: 'translate3d(0, 0, 0)', offset: 1 }
        ], {
            duration: 980,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        });

        const a2 = addCard.animate([
            { transform: `translate3d(${stepPx}px, 0, 0)`, opacity: 0.92, offset: 0 },
            { transform: `translate3d(${stepPx - peekOffset}px, 0, 0)`, opacity: 1, offset: 0.42 },
            { transform: `translate3d(${stepPx - peekOffset + 8}px, 0, 0)`, opacity: 1, offset: 0.62 },
            { transform: `translate3d(${stepPx}px, 0, 0)`, opacity: 0.92, offset: 1 }
        ], {
            duration: 980,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        });

        this._activeDeckPeekAnims = [a1, a2];
        a1.onfinish = () => finishDeckPeek();
        a1.oncancel = () => finishDeckPeek();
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
        this._themeMorphTimer = setInterval(applyNext, 2300);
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
