// #region 1: ONBOARDING & İPUCU MOTORU (TOKEN TABANLI)
const Onboarding = {
    isMobile: false,
    _initialized: false,
    _seenTokens: {},
    _activeFlow: null,
    _activeStepIndex: 0,
    _resizeHandler: null,
    _stepObserver: null,

    TOKENS: {
        OWNER_CORE: 'owner_core',
        MOBILE_DECK_TOUR: 'mobile_deck_tour',
        DESKTOP_FLAGS_TOUR: 'desktop_flags_tour',
        TAG_PICKER_ONCE: 'tag_picker_once',
        WING_SHOWCASE_ONCE: 'wing_showcase_once',
        THEME_MARKET_ONCE: 'theme_market_once',
        THEME_PREVIEW_ONCE: 'theme_preview_once'
    },

    _getStorageKey() {
        const id = (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id)
            || (typeof kartVerisi !== 'undefined' && (kartVerisi?.auth_id || kartVerisi?.kullanici_adi))
            || 'guest';
        return 'nook_onboarding_' + String(id).toLowerCase();
    },

    _readLocalTokens() {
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
        try {
            localStorage.setItem(this._getStorageKey(), JSON.stringify(this._seenTokens));
        } catch {
            // Storage dolu veya erişilemezse sessizce geç
        }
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
        this._seenTokens = merged;
        if (typeof kartVerisi !== 'undefined' && kartVerisi) {
            kartVerisi.onboarding = { ...merged };
        }
    },

    init(onboardingData) {
        const source = onboardingData || (typeof kartVerisi !== 'undefined' ? kartVerisi?.onboarding : null);
        this.syncFromProfile(source);

        if (this._initialized) return;
        this._initialized = true;

        // Cihaz modelini sayfa yüklenişinde tek seferlik sabitle
        this.isMobile = window.innerWidth < 900;
        this._ensureDom();
    },

    _isEffectiveOwner() {
        return (typeof isOwner !== 'undefined' && Boolean(isOwner))
            || (typeof EditManager !== 'undefined' && Boolean(EditManager.Appearance?._actualOwner));
    },

    hasToken(key) {
        if (!this._isEffectiveOwner()) return false;
        return !this._seenTokens[key];
    },

    consumeToken(key) {
        if (!key || this._seenTokens[key]) return;
        this._seenTokens[key] = true;
        if (typeof kartVerisi !== 'undefined' && kartVerisi) {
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

    _ensureDom() {
        if (!document.getElementById('nookOnboardingOverlay')) {
            const overlay = document.createElement('div');
            overlay.id = 'nookOnboardingOverlay';
            overlay.className = 'nook-onboarding-overlay';
            overlay.setAttribute('aria-hidden', 'true');
            overlay.innerHTML = `
                <div class="nook-onboarding-backdrop" id="nookOnboardingBackdrop"></div>
                <div class="nook-onboarding-spotlight" id="nookOnboardingSpotlight"></div>
                <div class="nook-onboarding-tooltip" id="nookOnboardingTooltip" role="dialog" aria-modal="true">
                    <div class="nook-onboarding-tooltip-head">
                        <span class="nook-onboarding-step-badge" id="nookOnboardingStepBadge"></span>
                        <button type="button" class="nook-onboarding-skip-btn" id="nookOnboardingSkipBtn">Atla</button>
                    </div>
                    <h4 class="nook-onboarding-title" id="nookOnboardingTitle"></h4>
                    <p class="nook-onboarding-desc" id="nookOnboardingDesc"></p>
                    <div class="nook-onboarding-actions" id="nookOnboardingActions">
                        <button type="button" class="nook-onboarding-next-btn" id="nookOnboardingNextBtn">İleri</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);

            document.getElementById('nookOnboardingSkipBtn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.closeOverlay(true);
            });

            document.getElementById('nookOnboardingNextBtn').addEventListener('click', (e) => {
                e.stopPropagation();
                const step = this._currentStep();
                if (step && typeof step.onNextClick === 'function') {
                    step.onNextClick();
                } else {
                    this._advanceStep();
                }
            });

            document.getElementById('nookOnboardingBackdrop').addEventListener('click', (e) => {
                e.stopPropagation();
                const step = this._currentStep();
                if (!step || step.allowClickThrough) return;
                this._advanceStep();
            });
        }
    },

    // #region 2: ANA TUR (HESAP SAHİBİ)
    _buildPlatformSteps(isMobile) {
        const platformSteps = [];

        if (isMobile) {
            platformSteps.push({
                id: 'mobile-deck-swipe',
                target: () => document.getElementById('mobileDeckDots') || document.getElementById('cardContainer'),
                spotlightTargets: () => [
                    document.getElementById('cardContainer'),
                    document.getElementById('mobileDeckDots')
                ],
                title: 'Kartlar Arası Kaydırma',
                desc: 'Ekranı sağa veya sola kaydırarak eklediğin bölüm kartlarına ve yeni kart ekleme ekranına geçebilirsin.',
                nextLabel: 'Göster',
                padding: 8
            });

            const deckOrder = (typeof Router !== 'undefined' && typeof Router.getDeckOrder === 'function')
                ? Router.getDeckOrder()
                : ['main', 'add-card'];
            const previewPos = deckOrder.includes('add-card')
                ? 'add-card'
                : (deckOrder.find(p => p !== 'main') || 'add-card');

            platformSteps.push({
                id: 'mobile-deck-preview',
                target: () => (typeof Router !== 'undefined' && typeof Router.getDeckElementForPosition === 'function')
                    ? (Router.getDeckElementForPosition(previewPos) || document.getElementById('addSectionCompanionCard'))
                    : document.getElementById('addSectionCompanionCard'),
                title: previewPos === 'add-card' ? 'Bölüm Kartları Ekle' : 'Bölüm Kartların',
                desc: previewPos === 'add-card'
                    ? 'Sağa kaydırdığında çıkan bu ekrandan Gaming, Showcase, Widgets ve Trophies kartlarını ekleyebilirsin.'
                    : 'Sağa veya sola kaydırarak eklediğin bölüm kartlarını görüntüleyip düzenleyebilirsin.',
                nextLabel: 'İleri',
                padding: 8,
                onEnter: () => {
                    if (typeof Router !== 'undefined' && typeof Router.toggleCompanion === 'function') {
                        Router.toggleCompanion(true, previewPos);
                    }
                    setTimeout(() => this._positionCurrentStep(), 380);
                },
                onExit: () => {
                    if (typeof Router !== 'undefined' && typeof Router.toggleCompanion === 'function') {
                        Router.toggleCompanion(false);
                    }
                }
            });
        } else {
            const addBtn = document.getElementById('triggerAddSectionBtn');
            const hasAddBtn = addBtn && !addBtn.hidden && addBtn.offsetParent !== null;
            platformSteps.push({
                id: 'desktop-flags',
                target: () => hasAddBtn ? document.getElementById('triggerAddSectionBtn') : document.getElementById('cardFlagsWrapper'),
                title: hasAddBtn ? 'Bölüm Kartları Ekle' : 'Bölüm Kartların',
                desc: hasAddBtn
                    ? 'Sağdaki bu butonlardan Gaming, Showcase, Widgets ve Trophies kartlarını ekleyip açabilirsin.'
                    : 'Sağdaki bu sekmelerden ekli bölüm kartlarını açıp düzenleyebilirsin.',
                nextLabel: 'İleri',
                padding: 8
            });
        }

        // Menü & Alanları Yönet / Tema (otomatik açık gösterim)
        platformSteps.push({
            id: 'menu-open',
            target: () => document.getElementById('profile-user-dropdown'),
            spotlightTargets: () => [
                document.getElementById('nav-item-appearance'),
                document.getElementById('profile-user-dropdown')
            ],
            title: isMobile ? 'Alanları Yönet & Tema' : 'Menü & Tema',
            desc: isMobile
                ? 'Menüdeki Alanları Yönet seçeneğinden eklediğin kartları düzenleyip gizleyebilir, Tema butonundan görünümünü değiştirebilirsin.'
                : 'Üstteki Tema butonundan Tema Marketi\'ne ulaşıp temalarını yönetebilir, menüden sayfa linki ve alan ayarlarını düzenleyebilirsin.',
            nextLabel: 'Anladım',
            padding: 8,
            onEnter: () => {
                const dropdown = document.getElementById('profile-user-dropdown');
                if (dropdown) dropdown.classList.add('is-open');
                setTimeout(() => this._positionCurrentStep(), 40);
            },
            onExit: () => {
                const dropdown = document.getElementById('profile-user-dropdown');
                if (dropdown) dropdown.classList.remove('is-open');
            }
        });

        return platformSteps;
    },

    startOwnerTour() {
        if (this._activeFlow) return;
        this.isMobile = window.innerWidth < 900;

        const hasCore = this.hasToken(this.TOKENS.OWNER_CORE);
        const platformToken = this.isMobile ? this.TOKENS.MOBILE_DECK_TOUR : this.TOKENS.DESKTOP_FLAGS_TOUR;
        const hasPlatform = this.hasToken(platformToken);

        if (!hasCore && !hasPlatform) return;

        // Kullanıcı diğer cihazda ana turu zaten tamamladıysa, yalnızca bu cihaza özel turu göster
        if (!hasCore && hasPlatform) {
            const platformOnlySteps = this._buildPlatformSteps(this.isMobile);
            this._startFlow(platformToken, platformOnlySteps);
            return;
        }

        const steps = [];

        // 1. İsim & Ünvan düzenleme (tıklanmış halini canlı göster)
        steps.push({
            id: 'front-name-title',
            target: () => document.getElementById('profileName'),
            spotlightTargets: () => [
                document.getElementById('profileName'),
                document.getElementById('profileTitle')
            ],
            title: 'İsim & Ünvanını Düzenle',
            desc: 'İsim, ünvan ve bio alanlarına tıklayarak metinleri doğrudan düzenleyebilirsin.',
            nextLabel: 'İleri',
            padding: 8,
            onEnter: () => {
                const nameEl = document.getElementById('profileName');
                if (nameEl && !nameEl.isContentEditable) {
                    nameEl.click();
                }
            },
            onExit: () => {
                const nameEl = document.getElementById('profileName');
                if (nameEl && nameEl.isContentEditable) {
                    nameEl.blur();
                }
                window._frontEditingActive = false;
            }
        });

        // 2. Arka yüzü açmak için karta tıkla
        steps.push({
            id: 'flip-to-back',
            target: () => document.getElementById('cardContainer'),
            title: 'Kartın Arka Yüzünü Aç',
            desc: 'Bağlantılarını görmek ve düzenlemek için kartın boş bir alanına tıkla.',
            nextLabel: 'Çevir',
            allowClickThrough: true,
            padding: 6,
            onEnter: () => {
                const card = document.getElementById('cardContainer');
                this._watchCondition(() => card && card.classList.contains('is-flipped'), card, 640);
            },
            onNextClick: () => {
                if (typeof Router !== 'undefined' && typeof Router.setFlipped === 'function') {
                    Router.setFlipped(true);
                } else {
                    this._advanceStep();
                }
            }
        });

        // 4. Arka yüz: link ekleme ve sıralama
        steps.push({
            id: 'back-links',
            target: () => document.getElementById('cardBack'),
            title: 'Bağlantı Ekle & Sırala',
            desc: 'Buradan sosyal medya ve web bağlantılarını ekleyebilir, eklediğin bağlantıları sürükleyip bırakarak sıralayabilirsin.',
            nextLabel: 'İleri',
            padding: 6
        });

        // 5. Ön yüze dönüş
        steps.push({
            id: 'flip-to-front',
            target: () => document.getElementById('cardContainer'),
            title: 'Ön Yüze Dön',
            desc: 'Tekrar kartın boş bir alanına (veya sol üst geri okuna) tıklayarak ön yüze dönebilirsin.',
            nextLabel: 'Öne Dön',
            allowClickThrough: true,
            padding: 6,
            onEnter: () => {
                const card = document.getElementById('cardContainer');
                this._watchCondition(() => card && !card.classList.contains('is-flipped'), card, 640);
            },
            onNextClick: () => {
                if (typeof Router !== 'undefined' && typeof Router.setFlipped === 'function') {
                    Router.setFlipped(false);
                } else {
                    this._advanceStep();
                }
            }
        });

        // 6 & 7. Platforma özel bölüm kartları + Navigasyon / Menü
        steps.push(...this._buildPlatformSteps(this.isMobile));

        // Ana tur tamamlandığında geçerli platform token'ını da tüket
        const lastStep = steps[steps.length - 1];
        const origOnExit = lastStep?.onExit;
        if (lastStep) {
            lastStep.onExit = () => {
                if (typeof origOnExit === 'function') origOnExit();
                this.consumeToken(platformToken);
            };
        }

        this._startFlow(this.TOKENS.OWNER_CORE, steps);
    },

    _watchCondition(predicate, observeTarget, delayMs = 240) {
        this._stopStepObserver();
        if (!observeTarget) return;

        this._stepObserver = new MutationObserver(() => {
            if (predicate()) {
                this._stopStepObserver();
                setTimeout(() => this._advanceStep(), delayMs);
            }
        });
        this._stepObserver.observe(observeTarget, { attributes: true, attributeFilter: ['class'] });
    },

    _stopStepObserver() {
        if (this._stepObserver) {
            this._stepObserver.disconnect();
            this._stepObserver = null;
        }
    },
    // #endregion

    // #region 3: ALAN İÇİ BAĞLAMSAL BOARDINGLER (TEK SEFERLİK)
    onTagPickerOpened() {
        if (typeof isOwner === 'undefined' || !isOwner) return;
        if (this._activeFlow) return;
        if (!this.hasToken(this.TOKENS.TAG_PICKER_ONCE)) return;

        setTimeout(() => {
            const panel = document.querySelector('#tag-picker-modal .tag-picker-panel');
            if (!panel || panel.offsetParent === null) return;

            this._startFlow(this.TOKENS.TAG_PICKER_ONCE, [{
                id: 'tag-picker-once-hint',
                target: () => document.querySelector('#tag-picker-modal .tag-picker-panel'),
                title: 'Etiket Oluştur & Sırala',
                desc: 'Listede olmayan bir etiketi yukarıdaki kutuya yazarak oluşturabilir, seçili etiketleri ise tutup sürükleyerek sırasını değiştirebilirsin.',
                nextLabel: 'Anladım',
                padding: 8
            }]);
        }, 230);
    },

    onWingOpened(wingType) {
        if (typeof isOwner === 'undefined' || !isOwner) return;
        if (this._activeFlow) return;
        if (wingType !== 'showcase') return;

        this._tryShowcaseItemHint(60);
    },

    onShowcaseItemAdded() {
        if (typeof isOwner === 'undefined' || !isOwner) return;
        if (this._activeFlow) return;

        this._tryShowcaseItemHint(180);
    },

    _tryShowcaseItemHint(delayMs = 120) {
        if (!this.hasToken(this.TOKENS.WING_SHOWCASE_ONCE)) return;

        setTimeout(() => {
            if (this._activeFlow || !this.hasToken(this.TOKENS.WING_SHOWCASE_ONCE)) return;
            const firstItem = document.querySelector('#topsCompanionCard .top-item-card');
            if (!firstItem || firstItem.offsetParent === null) return;

            this._startFlow(this.TOKENS.WING_SHOWCASE_ONCE, [{
                id: 'showcase-once-hint',
                target: () => document.querySelector('#topsCompanionCard .top-item-card'),
                title: 'Vitrin İçeriği',
                desc: 'Eklediğin içeriğin üzerine tıklayarak kişisel yorum veya not ekleyebilir, tutup sürükleyerek sırasını değiştirebilirsin.',
                nextLabel: 'Anladım',
                padding: 8
            }]);
        }, delayMs);
    },

    onThemeMarketOpened() {
        if (typeof isOwner === 'undefined' || !isOwner) return;
        if (this._activeFlow) return;
        if (!this.hasToken(this.TOKENS.THEME_MARKET_ONCE)) return;

        setTimeout(() => {
            if (this._activeFlow || !this.hasToken(this.TOKENS.THEME_MARKET_ONCE)) return;
            const customizeBtn = document.getElementById('theme-market-customize-btn');
            if (!customizeBtn || customizeBtn.offsetParent === null) return;

            this._startFlow(this.TOKENS.THEME_MARKET_ONCE, [{
                id: 'theme-market-once-hint',
                target: () => document.getElementById('theme-market-customize-btn'),
                title: 'Temanı Seç & Ayarla',
                desc: 'Sahip olduğun bir temayı seçip alttaki Temayı Ayarla butonuna basarak kartın üstünde canlı özelleştirebilirsin. Sol alttan sahip olmadıklarını gizleyebilirsin.',
                nextLabel: 'Anladım',
                padding: 8
            }]);
        }, 240);
    },

    onThemePreviewStarted() {
        if (!this._isEffectiveOwner()) return;
        if (this._activeFlow) return;
        if (!this.hasToken(this.TOKENS.THEME_PREVIEW_ONCE)) return;

        setTimeout(() => {
            if (this._activeFlow || !this.hasToken(this.TOKENS.THEME_PREVIEW_ONCE)) return;
            const controlsEl = document.querySelector('#theme-preview-bar .theme-preview-bar-controls');
            if (!controlsEl || controlsEl.offsetParent === null) return;

            this._startFlow(this.TOKENS.THEME_PREVIEW_ONCE, [{
                id: 'theme-preview-once-hint',
                target: () => document.querySelector('#theme-preview-bar .theme-preview-bar-controls'),
                title: 'Mod & Renk Ayarı',
                desc: 'Buradan aydınlık/karanlık modu ve vurgu rengini anlık değiştirebilir, beğendiğinde Kaydet ile doğrudan sayfana dönebilirsin.',
                nextLabel: 'Anladım',
                padding: 8
            }]);
        }, 260);
    },
    // #endregion

    // #region 4: SPOTLIGHT & TOOLTIP YERLEŞİM MOTORU
    _startFlow(tokenKey, steps) {
        if (!steps || steps.length === 0) return;
        this._ensureDom();
        this._activeFlow = { tokenKey, steps };
        this._activeStepIndex = 0;

        const overlay = document.getElementById('nookOnboardingOverlay');
        overlay.classList.add('is-active');
        overlay.setAttribute('aria-hidden', 'false');

        if (!this._resizeHandler) {
            this._resizeHandler = () => this._positionCurrentStep();
            window.addEventListener('resize', this._resizeHandler);
        }

        if (!this._scrollHandler) {
            this._scrollRaf = null;
            this._scrollHandler = () => {
                if (this._scrollRaf) return;
                this._scrollRaf = requestAnimationFrame(() => {
                    this._scrollRaf = null;
                    this._positionCurrentStep();
                });
            };
            window.addEventListener('scroll', this._scrollHandler, { passive: true, capture: true });
        }

        this._renderStep();
    },

    _currentStep() {
        if (!this._activeFlow) return null;
        return this._activeFlow.steps[this._activeStepIndex] || null;
    },

    _runCurrentExit() {
        this._stopStepObserver();
        const step = this._currentStep();
        if (step && typeof step.onExit === 'function') {
            step.onExit();
        }
    },

    _advanceStep() {
        if (!this._activeFlow) return;
        this._runCurrentExit();

        if (this._activeStepIndex + 1 < this._activeFlow.steps.length) {
            this._activeStepIndex += 1;
            this._renderStep();
        } else {
            this.closeOverlay(true);
        }
    },

    closeOverlay(consume = true) {
        this._runCurrentExit();
        if (this._activeFlow && consume) {
            this.consumeToken(this._activeFlow.tokenKey);
        }
        this._activeFlow = null;
        this._activeStepIndex = 0;

        const overlay = document.getElementById('nookOnboardingOverlay');
        if (overlay) {
            overlay.classList.remove('is-active', 'is-action-step');
            overlay.setAttribute('aria-hidden', 'true');
        }

        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }

        if (this._scrollHandler) {
            window.removeEventListener('scroll', this._scrollHandler, { capture: true });
            this._scrollHandler = null;
        }
        if (this._scrollRaf) {
            cancelAnimationFrame(this._scrollRaf);
            this._scrollRaf = null;
        }
    },

    _renderStep() {
        const step = this._currentStep();
        if (!step) return;

        const overlay = document.getElementById('nookOnboardingOverlay');
        const badgeEl = document.getElementById('nookOnboardingStepBadge');
        const titleEl = document.getElementById('nookOnboardingTitle');
        const descEl = document.getElementById('nookOnboardingDesc');
        const nextBtn = document.getElementById('nookOnboardingNextBtn');
        const skipBtn = document.getElementById('nookOnboardingSkipBtn');

        const total = this._activeFlow.steps.length;
        badgeEl.textContent = total > 1 ? `${this._activeStepIndex + 1} / ${total}` : 'İpucu';
        titleEl.textContent = step.title || '';
        descEl.textContent = step.desc || '';
        descEl.style.display = step.desc ? '' : 'none';
        nextBtn.textContent = step.nextLabel || 'İleri';
        if (skipBtn) {
            skipBtn.style.display = (this._activeStepIndex + 1 >= total) ? 'none' : '';
        }

        overlay.classList.toggle('is-action-step', !!step.allowClickThrough);

        if (typeof step.onEnter === 'function') {
            step.onEnter();
        }

        this._ensureTargetVisible(step);
        this._positionCurrentStep();
        setTimeout(() => {
            if (this._currentStep() === step) {
                this._ensureTargetVisible(step);
                this._positionCurrentStep();
            }
        }, 180);
    },

    _isTargetVisible(el, rect) {
        const vPad = 24;
        const hPad = 12;
        if (
            rect.top < vPad ||
            rect.bottom > window.innerHeight - vPad ||
            rect.left < hPad ||
            rect.right > window.innerWidth - hPad
        ) {
            return false;
        }

        let parent = el.parentElement;
        while (parent && parent !== document.body && parent !== document.documentElement) {
            const style = getComputedStyle(parent);
            const overflowY = style.overflowY;
            const overflowX = style.overflowX;
            const isScrollY = (overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight;
            const isScrollX = (overflowX === 'auto' || overflowX === 'scroll') && parent.scrollWidth > parent.clientWidth;

            if (isScrollY || isScrollX) {
                const pRect = parent.getBoundingClientRect();
                if (isScrollY && (rect.top < pRect.top + 8 || rect.bottom > pRect.bottom - 8)) {
                    return false;
                }
                if (isScrollX && (rect.left < pRect.left + 8 || rect.right > pRect.right - 8)) {
                    return false;
                }
            }
            parent = parent.parentElement;
        }
        return true;
    },

    _ensureTargetVisible(step) {
        if (!step) return;
        const targetEl = typeof step.target === 'function' ? step.target() : null;
        if (!targetEl) return;

        let scrollTarget = targetEl;
        let rect = targetEl.getBoundingClientRect();
        if (typeof step.spotlightTargets === 'function') {
            const extras = step.spotlightTargets().filter(el => el && el.offsetParent !== null);
            if (extras.length > 0) {
                scrollTarget = extras[0];
                const extraRects = extras.map(el => el.getBoundingClientRect());
                const left = Math.min(...extraRects.map(r => r.left));
                const top = Math.min(...extraRects.map(r => r.top));
                const right = Math.max(...extraRects.map(r => r.right));
                const bottom = Math.max(...extraRects.map(r => r.bottom));
                rect = { left, top, right, bottom, width: right - left, height: bottom - top };
            }
        }

        if (!this._isTargetVisible(scrollTarget, rect)) {
            scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
    },

    _positionCurrentStep() {
        const step = this._currentStep();
        if (!step) return;

        const spotlight = document.getElementById('nookOnboardingSpotlight');
        const tooltip = document.getElementById('nookOnboardingTooltip');
        const targetEl = typeof step.target === 'function' ? step.target() : null;

        if (!targetEl) {
            this.closeOverlay(true);
            return;
        }

        let rect = targetEl.getBoundingClientRect();
        if (typeof step.spotlightTargets === 'function') {
            const extraRects = step.spotlightTargets()
                .filter(el => el && el.offsetParent !== null)
                .map(el => el.getBoundingClientRect());
            if (extraRects.length > 0) {
                const left = Math.min(...extraRects.map(r => r.left));
                const top = Math.min(...extraRects.map(r => r.top));
                const right = Math.max(...extraRects.map(r => r.right));
                const bottom = Math.max(...extraRects.map(r => r.bottom));
                rect = { left, top, right, bottom, width: right - left, height: bottom - top };
            }
        }

        const pad = step.padding ?? 8;
        const sLeft = Math.max(4, rect.left - pad);
        const sTop = Math.max(4, rect.top - pad);
        const sWidth = Math.max(0, Math.min(window.innerWidth - sLeft - 4, rect.width + pad * 2));
        const sHeight = Math.max(0, Math.min(window.innerHeight - sTop - 4, rect.height + pad * 2));

        spotlight.style.left = `${sLeft}px`;
        spotlight.style.top = `${sTop}px`;
        spotlight.style.width = `${sWidth}px`;
        spotlight.style.height = `${sHeight}px`;

        tooltip.style.left = '0px';
        tooltip.style.top = '0px';
        const tRect = tooltip.getBoundingClientRect();
        const margin = 12;

        let tTop = sTop + sHeight + margin;
        if (tTop + tRect.height > window.innerHeight - margin) {
            const aboveTop = sTop - tRect.height - margin;
            tTop = aboveTop >= margin ? aboveTop : Math.max(margin, window.innerHeight - tRect.height - margin);
        }

        let tLeft = sLeft + (sWidth - tRect.width) / 2;
        tLeft = Math.max(margin, Math.min(window.innerWidth - tRect.width - margin, tLeft));

        tooltip.style.left = `${tLeft}px`;
        tooltip.style.top = `${tTop}px`;
    }
    // #endregion
};
// #endregion
