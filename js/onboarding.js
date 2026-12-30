// #region 1: OKUTMAYAN ONBOARDING, 3D FLIP-PEEK & SIRALI AFFORDANCE MOTORU
const Onboarding = {
    isMobile: false,
    _initialized: false,
    _seenTokens: {},
    _activePeekAnim: null,
    _activeDeckPeekAnims: [],
    _peekCancelCleanup: null,
    _mobilePeekScheduleTimer: null,
    _themeMorphTimer: null,
    _themeMorphIndex: 0,
    _checklistCollapsed: null,
    _checklistWasVisible: false,
    _checklistCompleteTimer: null,
    _checklistResizeBound: false,
    _checklistOutsideBound: false,

    TOKENS: {
        FLIP_DISCOVERED: 'flip_discovered',
        DESKTOP_ADD_CARD_SEEN: 'desktop_add_card_seen',
        MOBILE_SWIPE_PEEK_SEEN: 'mobile_swipe_peek_seen',
        MOBILE_SWIPE_PEEK_COUNT: 'mobile_swipe_peek_count',
        THEME_BTN_SEEN: 'theme_btn_seen',
        FIRST_PROFILE_SAVED: 'first_profile_saved',
        SHARE_BTN_SEEN: 'share_btn_seen',
        CHECKLIST_DISMISSED: 'checklist_dismissed',
        THEME_CUSTOMIZED: 'theme_customized'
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
        window.addEventListener('nook:langchange', () => {
            if (this._isEffectiveOwner() && typeof this.refreshChecklist === 'function') {
                this.refreshChecklist();
                const checklistEl = document.getElementById('nookOnboardingChecklist');
                if (checklistEl && typeof I18n !== 'undefined' && typeof I18n.applyDom === 'function') {
                    I18n.applyDom(checklistEl);
                }
            }
        });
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
                    syncCache: false,
                    silent: true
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
            if (hintBtn) {
                hintBtn.classList.toggle('is-expanded', !isFlipped && this.hasToken(this.TOKENS.FLIP_DISCOVERED));
            }
            this.evaluateAffordances();
            this.refreshChecklist();
            this._scheduleMobileSwipePeek();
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

    // #region 4: KART ÇEVİRME SONRASI MOBİL PEEK & SIRALI MİKRO-HAREKETLER
    onCardFlipped(isFlipped) {
        if (this._mobilePeekScheduleTimer) {
            clearTimeout(this._mobilePeekScheduleTimer);
            this._mobilePeekScheduleTimer = null;
        }

        if (isFlipped) {
            if (!this._isAuthenticated() || this._isEffectiveOwner()) {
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
        if (!this._isEffectiveOwner() && !this._seenTokens[this.TOKENS.FLIP_DISCOVERED]) return;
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
            '.nook-confirm-modal.is-open'
        );
        const isEditingText = Boolean(AppState.frontEditingActive) || Boolean(document.querySelector('.editable-hover.is-input-active'));

        return Boolean(
            stage &&
            mainCard &&
            !hasOpenModal &&
            !isEditingText &&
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

    onThemeCustomized() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.THEME_CUSTOMIZED);
        this.refreshChecklist();
    },

    onCompanionToggled(isOpen) {
        if (!this._isEffectiveOwner()) return;
        if (isOpen && window.innerWidth < 1380) {
            this._checklistCollapsed = true;
            this._syncChecklistCollapsedState();
        }
        this.refreshChecklist();
    },

    onFirstProfileSaved() {
        if (!this._isEffectiveOwner()) return;
        this.consumeToken(this.TOKENS.FIRST_PROFILE_SAVED);
        this.evaluateAffordances();
        this.refreshChecklist();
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

    evaluateAffordances({ deferMotions = false } = {}) {
        if (!this._initialized) return;
        this._clearAllAffordanceVisuals();

        if (!this._isEffectiveOwner()) return;
        if (document.body.classList.contains('is-theme-previewing')) return;

        const aktifAlanSayisi = (typeof SectionManager !== 'undefined' && typeof SectionManager.aktifAlanlariAl === 'function')
            ? SectionManager.aktifAlanlariAl().length
            : 0;
        const addBtn = document.getElementById('triggerAddSectionBtn');

        // Masaüstü: "+ Yeni Kart Ekle" token butonu & boş durumda + dönme hareketi
        if (addBtn && !addBtn.hidden) {
            if (this.hasToken(this.TOKENS.DESKTOP_ADD_CARD_SEEN)) {
                addBtn.classList.add('is-expanded');
                if (!deferMotions) {
                    addBtn.classList.add('has-affordance-nudge');
                }
            }
            if (aktifAlanSayisi === 0 && !deferMotions) {
                addBtn.classList.add('has-empty-plus-spin');
            }
        }

        if (deferMotions) {
            this.refreshChecklist();
            return;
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

        this.refreshChecklist();
        this._scheduleMobileSwipePeek();
    },

    // #region 6: HAFİF "PROFİLİNİ TAMAMLA" BAŞLANGIÇ LİSTESİ
    _getChecklistItems() {
        const kart = (typeof kartVerisi !== 'undefined' && kartVerisi) ? kartVerisi : {};
        const front = (kart.front_data && typeof kart.front_data === 'object') ? kart.front_data : {};
        const pfp = String(front.pfp_url || front.avatar_url || '').trim();
        const banner = String(front.banner_url || '').trim();
        const hasAvatar = Boolean(pfp && !pfp.includes('pfp-placeholder.png'));
        const hasBanner = Boolean(banner && !banner.includes('banner-placeholder.png'));

        const hasLink = Array.isArray(kart.links)
            && kart.links.some(l => l && typeof l.url === 'string' && l.url.trim() !== '');

        const tc = (kart.theme_config && typeof kart.theme_config === 'object') ? kart.theme_config : {};
        const primary = String(tc.primary_color || '').trim().toLowerCase();
        const hasTheme = Boolean(this._seenTokens[this.TOKENS.THEME_CUSTOMIZED])
            || Boolean(tc.theme_id && tc.theme_id !== 'default')
            || Boolean(primary && primary !== '#3b5bdb' && primary !== '#3b82f6')
            || tc.preset === 'light'
            || tc.color_mode === 'light';

        const hasWing = (typeof SectionManager !== 'undefined' && typeof SectionManager.aktifAlanlariAl === 'function')
            ? SectionManager.aktifAlanlariAl(kart).length > 0
            : false;

        const _ot = (k, fb = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(k, fb) : fb;
        return [
            { id: 'avatar', label: _ot('onboarding.step.avatar', 'Profil fotoğrafı ekle'), done: hasAvatar },
            { id: 'banner', label: _ot('onboarding.step.banner', 'Kapak görseli ekle'), done: hasBanner },
            { id: 'link', label: _ot('onboarding.step.link', 'İlk bağlantını ekle'), done: hasLink },
            { id: 'theme', label: _ot('onboarding.step.theme', 'Bir tema veya renk seç'), done: hasTheme },
            { id: 'wing', label: _ot('onboarding.step.wing', 'İlk kanadını ekle'), done: hasWing }
        ];
    },

    _runChecklistAction(actionId) {
        const collapseIfNarrow = () => {
            if (window.innerWidth < 1180) {
                this._checklistCollapsed = true;
                this._syncChecklistCollapsedState();
            }
        };

        if (actionId === 'avatar' || actionId === 'banner') {
            collapseIfNarrow();
            const stage = document.getElementById('profileStage');
            if (stage?.classList.contains('has-companion-open') && typeof Router !== 'undefined') {
                Router.toggleCompanion(false);
            }
            if (typeof Router !== 'undefined' && Router.isFlipped && typeof Router.setFlipped === 'function') {
                Router.setFlipped(false);
            }
            const inputId = actionId === 'avatar' ? 'pfp-file-input' : 'banner-file-input';
            const fileInput = document.getElementById(inputId);
            if (fileInput) {
                fileInput.click();
            }
            return;
        }

        if (actionId === 'link') {
            collapseIfNarrow();
            const stage = document.getElementById('profileStage');
            if (stage?.classList.contains('has-companion-open') && typeof Router !== 'undefined') {
                Router.toggleCompanion(false);
            }
            const needsFlip = typeof Router !== 'undefined' && !Router.isFlipped && typeof Router.setFlipped === 'function';
            if (needsFlip) {
                Router.setFlipped(true);
            }
            setTimeout(() => {
                const openUrlInput = document.querySelector('.nook-link-row.is-expanded .edit-url-input');
                if (openUrlInput) {
                    openUrlInput.focus();
                    return;
                }
                const addBtn = document.querySelector('.links-add-btn');
                if (addBtn) addBtn.click();
            }, needsFlip ? 380 : 60);
            return;
        }

        if (actionId === 'theme') {
            collapseIfNarrow();
            if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.ac === 'function') {
                ThemeMarket.ac();
            }
            return;
        }

        if (actionId === 'wing') {
            collapseIfNarrow();
            if (window.innerWidth < 900 && typeof Router !== 'undefined' && typeof Router.toggleCompanion === 'function') {
                Router.toggleCompanion(true, 'add-card');
                setTimeout(() => {
                    if (typeof EditManager !== 'undefined' && EditManager.Sections && typeof EditManager.Sections.ac === 'function') {
                        EditManager.Sections.ac();
                    }
                }, 430);
                return;
            }
            if (typeof EditManager !== 'undefined' && EditManager.Sections && typeof EditManager.Sections.ac === 'function') {
                EditManager.Sections.ac();
            }
        }
    },

    _ensureChecklistDom() {
        let root = document.getElementById('nookOnboardingChecklist');
        if (!root) {
            const _ot = (k, fb = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(k, fb) : fb;
            const discordUrl = (typeof NookShared !== 'undefined' && NookShared.DISCORD_INVITE_URL) ? NookShared.DISCORD_INVITE_URL : 'https://discord.gg/sQajEU4yZt';
            root = document.createElement('aside');
            root.id = 'nookOnboardingChecklist';
            root.className = 'nook-checklist';
            root.setAttribute('aria-label', _ot('onboarding.title', 'Profilini Tamamla'));
            root.setAttribute('data-i18n-aria', 'onboarding.title');
            root.hidden = true;
            root.innerHTML = `
                <button type="button" class="nook-checklist-pill" id="nookChecklistPill" aria-expanded="false">
                    <span class="nook-checklist-pill-dot" aria-hidden="true"></span>
                    <span class="nook-checklist-pill-title" data-i18n="onboarding.title">${_ot('onboarding.title', 'Profilini Tamamla')}</span>
                    <span class="nook-checklist-count" id="nookChecklistPillCount">0/5</span>
                </button>
                <div class="nook-checklist-card" id="nookChecklistCard">
                    <div class="nook-checklist-head">
                        <div class="nook-checklist-head-title">
                            <span class="nook-checklist-title" data-i18n="onboarding.title">${_ot('onboarding.title', 'Profilini Tamamla')}</span>
                            <span class="nook-checklist-count" id="nookChecklistCardCount">0/5</span>
                        </div>
                        <div class="nook-checklist-head-actions">
                            <button type="button" class="nook-checklist-icon-btn" id="nookChecklistCollapseBtn" title="${_ot('onboarding.collapseTitle', 'Küçült')}" aria-label="${_ot('onboarding.collapseAria', 'Başlangıç listesini küçült')}" data-i18n-title="onboarding.collapseTitle" data-i18n-aria="onboarding.collapseAria">
                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            </button>
                            <button type="button" class="nook-checklist-icon-btn" id="nookChecklistCloseBtn" title="${_ot('common.close', 'Kapat')}" aria-label="${_ot('onboarding.closeAria', 'Başlangıç listesini kapat')}" data-i18n-title="common.close" data-i18n-aria="onboarding.closeAria">&times;</button>
                        </div>
                    </div>
                    <div class="nook-checklist-bar" aria-hidden="true">
                        <div class="nook-checklist-bar-fill" id="nookChecklistBarFill"></div>
                    </div>
                    <ul class="nook-checklist-list" id="nookChecklistList"></ul>
                    <div class="nook-checklist-done-banner" id="nookChecklistDoneBanner" hidden>
                        <div class="nook-checklist-done-head">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
                            <span data-i18n="onboarding.done">${_ot('onboarding.done', 'Profilin hazır!')}</span>
                        </div>
                        <div class="nook-checklist-community">
                            <span data-i18n="onboarding.communityPrompt">${_ot('onboarding.communityPrompt', 'Ufak bir topluluğumuz var, katılmak istersen:')}</span>
                            <a class="nook-checklist-discord-link" id="nookChecklistDiscordLink" href="${discordUrl}" target="_blank" rel="noopener noreferrer">
                                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.3 18.3 0 0 0-5.48 0 12.6 12.6 0 0 0-.62-1.25.07.07 0 0 0-.08-.04A19.7 19.7 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z"/></svg>
                                <span data-i18n="onboarding.communityJoin">${_ot('onboarding.communityJoin', 'Discord')}</span>
                            </a>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(root);

            root.addEventListener('click', (e) => e.stopPropagation());
            root.addEventListener('mouseenter', () => {
                this._checklistHovered = true;
                if (this._checklistCompleteTimer) {
                    clearTimeout(this._checklistCompleteTimer);
                    this._checklistCompleteTimer = null;
                }
            });
            root.addEventListener('mouseleave', () => {
                this._checklistHovered = false;
                if (root.classList.contains('is-completed') && !root.hidden && !this._checklistCompleteTimer) {
                    this._checklistCompleteTimer = setTimeout(() => {
                        this._checklistCompleteTimer = null;
                        this.dismissChecklist();
                    }, 4000);
                }
            });

            const pill = root.querySelector('#nookChecklistPill');
            const collapseBtn = root.querySelector('#nookChecklistCollapseBtn');
            const closeBtn = root.querySelector('#nookChecklistCloseBtn');
            const discordLink = root.querySelector('#nookChecklistDiscordLink');

            if (pill) {
                pill.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this._checklistCollapsed = false;
                    this._syncChecklistCollapsedState();
                });
            }
            if (collapseBtn) {
                collapseBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this._checklistCollapsed = true;
                    this._syncChecklistCollapsedState();
                });
            }
            if (closeBtn) {
                closeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.dismissChecklist();
                });
            }
            if (discordLink) {
                discordLink.addEventListener('click', () => {
                    this.dismissChecklist();
                });
            }
        }

        if (!this._checklistOutsideBound) {
            this._checklistOutsideBound = true;
            document.addEventListener('pointerdown', (e) => {
                const el = document.getElementById('nookOnboardingChecklist');
                if (!el || el.hidden || this._checklistCollapsed !== false) return;
                if (window.innerWidth >= 1180) return;
                if (e.target && e.target.closest && e.target.closest('#nookOnboardingChecklist')) return;
                this._checklistCollapsed = true;
                this._syncChecklistCollapsedState();
            }, true);
        }

        if (!this._checklistResizeBound) {
            this._checklistResizeBound = true;
            window.addEventListener('resize', () => {
                const el = document.getElementById('nookOnboardingChecklist');
                if (!el || el.hidden) return;
                if (window.innerWidth < 900 && this._checklistCollapsed === null) {
                    this._checklistCollapsed = true;
                    this._syncChecklistCollapsedState();
                }
            }, { passive: true });
        }

        return root;
    },

    _syncChecklistCollapsedState() {
        const root = document.getElementById('nookOnboardingChecklist');
        const pill = document.getElementById('nookChecklistPill');
        if (!root) return;
        const collapsed = Boolean(this._checklistCollapsed);
        root.classList.toggle('is-collapsed', collapsed);
        if (pill) {
            pill.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        }
    },

    refreshChecklist() {
        const existing = document.getElementById('nookOnboardingChecklist');
        const canShow = Boolean(
            this._isEffectiveOwner()
            && !this._seenTokens[this.TOKENS.CHECKLIST_DISMISSED]
            && !document.body.classList.contains('is-theme-previewing')
        );

        if (!canShow) {
            if (existing) existing.hidden = true;
            return;
        }

        const items = this._getChecklistItems();
        const completedCount = items.filter(it => it.done).length;
        const total = items.length;
        const allDone = completedCount === total;

        if (allDone && !this._checklistWasVisible) {
            if (existing) existing.hidden = true;
            return;
        }

        const root = this._ensureChecklistDom();
        this._checklistWasVisible = true;
        root.hidden = false;

        if (this._checklistCollapsed === null) {
            const hasCompanion = document.getElementById('profileStage')?.classList.contains('has-companion-open');
            this._checklistCollapsed = window.innerWidth < 1180 || (Boolean(hasCompanion) && window.innerWidth < 1380);
        }
        this._syncChecklistCollapsedState();

        const pillCount = document.getElementById('nookChecklistPillCount');
        const cardCount = document.getElementById('nookChecklistCardCount');
        const barFill = document.getElementById('nookChecklistBarFill');
        const listEl = document.getElementById('nookChecklistList');
        const doneBanner = document.getElementById('nookChecklistDoneBanner');

        if (pillCount) pillCount.textContent = `${completedCount}/${total}`;
        if (cardCount) cardCount.textContent = `${completedCount}/${total}`;
        if (barFill) barFill.style.width = `${Math.round((completedCount / total) * 100)}%`;

        if (listEl) {
            listEl.innerHTML = '';
            items.forEach((item) => {
                const li = document.createElement('li');
                li.className = 'nook-checklist-item';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `nook-checklist-step${item.done ? ' is-done' : ''}`;
                btn.disabled = item.done;
                btn.innerHTML = `
                    <span class="nook-checklist-check" aria-hidden="true">
                        ${item.done ? '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                    </span>
                    <span class="nook-checklist-step-label"></span>
                    ${item.done ? '' : '<svg class="nook-checklist-arrow" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>'}
                `;
                const labelEl = btn.querySelector('.nook-checklist-step-label');
                if (labelEl) labelEl.textContent = item.label;
                if (!item.done) {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this._runChecklistAction(item.id);
                    });
                }
                li.appendChild(btn);
                listEl.appendChild(li);
            });
        }

        root.classList.toggle('is-completed', allDone);
        if (doneBanner) doneBanner.hidden = !allDone;

        if (allDone) {
            if (!this._checklistCompleteTimer && !this._checklistHovered) {
                this._checklistCompleteTimer = setTimeout(() => {
                    this._checklistCompleteTimer = null;
                    this.dismissChecklist();
                }, 7500);
            }
        } else if (this._checklistCompleteTimer) {
            clearTimeout(this._checklistCompleteTimer);
            this._checklistCompleteTimer = null;
        }
    },

    dismissChecklist() {
        if (this._checklistCompleteTimer) {
            clearTimeout(this._checklistCompleteTimer);
            this._checklistCompleteTimer = null;
        }
        const root = document.getElementById('nookOnboardingChecklist');
        if (root) root.hidden = true;
        this.consumeToken(this.TOKENS.CHECKLIST_DISMISSED);
    },
    // #endregion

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
        const styles = ['default', 'obsidian', 'paper', 'grid'];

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
