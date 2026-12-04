// #region 1: ONBOARDING & İPUCU MOTORU (TOKEN TABANLI)
const Onboarding = {
    isMobile: false,
    _initialized: false,
    _seenTokens: {},
    _activeFlow: null,
    _activeStepIndex: 0,
    _resizeHandler: null,
    _stepObserver: null,

    _keyHandler: null,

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
                <div class="nook-onboarding-tooltip" id="nookOnboardingTooltip" role="dialog" aria-modal="true" aria-labelledby="nookOnboardingTitle">
                    <div class="nook-onboarding-tooltip-head">
                        <div class="nook-onboarding-head-left">
                            <span class="nook-onboarding-icon" id="nookOnboardingIcon" aria-hidden="true"></span>
                            <span class="nook-onboarding-step-badge" id="nookOnboardingStepBadge"></span>
                        </div>
                        <button type="button" class="nook-onboarding-skip-btn" id="nookOnboardingSkipBtn">Atla</button>
                    </div>
                    <div class="nook-onboarding-body" id="nookOnboardingBody">
                        <h4 class="nook-onboarding-title" id="nookOnboardingTitle"></h4>
                        <p class="nook-onboarding-desc" id="nookOnboardingDesc"></p>
                    </div>
                    <div class="nook-onboarding-actions" id="nookOnboardingActions">
                        <div class="nook-onboarding-dots" id="nookOnboardingDots" aria-hidden="true"></div>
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
                icon: 'cards',
                radius: 24,
                target: () => document.getElementById('mobileDeckDots') || document.getElementById('cardContainer'),
                spotlightTargets: () => [
                    document.getElementById('cardContainer'),
                    document.getElementById('mobileDeckDots')
                ],
                title: 'Kaydır, yeni kartlar ekle',
                desc: 'Nook tek bir karttan ibaret değil! Ekranı sağa veya sola kaydırarak deste gibi diğer kartlarına ve kart ekleme ekranına geçebilirsin.',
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
                icon: 'cards',
                radius: 24,
                target: () => (typeof Router !== 'undefined' && typeof Router.getDeckElementForPosition === 'function')
                    ? (Router.getDeckElementForPosition(previewPos) || document.getElementById('addSectionCompanionCard'))
                    : document.getElementById('addSectionCompanionCard'),
                title: previewPos === 'add-card' ? 'Buraya kartlarını koyabilirsin' : 'Köşendeki bölüm kartların',
                desc: previewPos === 'add-card'
                    ? 'Oyun profillerin için Gaming, favori yapımların için Showcase veya alışkanlıkların için Widgets kartlarını buradan köşene ekleyebilirsin.'
                    : 'Sağa veya sola kaydırarak eklediğin bölüm kartlarını görüntüleyip dilediğin zaman düzenleyebilirsin.',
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
                icon: 'cards',
                preferSide: true,
                target: () => hasAddBtn ? document.getElementById('triggerAddSectionBtn') : document.getElementById('cardFlagsWrapper'),
                title: hasAddBtn ? 'Buraya yeni kartlar koyabilirsin' : 'Köşendeki bölüm kartların',
                desc: hasAddBtn
                    ? 'Nook tek bir karttan ibaret değil! Sağ kenardaki bu sekmelerden Gaming, Showcase (Vitrin), Widgets ve Trophies kartlarını köşene ekleyebilirsin.'
                    : 'Sağ kenardaki bu sekmelerden ekli bölüm kartlarını açıp köşeni dilediğin gibi düzenleyebilirsin.',
                nextLabel: 'İleri',
                padding: 8
            });
        }

        // Menü & Alanları Yönet / Tema (otomatik açık gösterim)
        platformSteps.push({
            id: 'menu-open',
            icon: 'theme',
            preferSide: true,
            target: () => document.getElementById('profile-user-dropdown'),
            spotlightTargets: () => [
                document.getElementById('nav-item-appearance'),
                document.getElementById('profile-user-dropdown')
            ],
            title: isMobile ? 'Atmosferini seç ve yönet' : 'Atmosferini seç ve paylaş',
            desc: isMobile
                ? 'Tema butonundan köşenin görünümünü değiştirebilir, menüdeki Alanları Yönet seçeneğinden eklediğin kartları düzenleyebilirsin.'
                : 'Tema butonundan Tema Marketi\'ni keşfedip köşenin tüm havasını değiştirebilir, menüden Nook linkini kopyalayıp paylaşabilirsin.',
            nextLabel: 'Köşeme Geç',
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

        // 1. Nook Karşılama
        steps.push({
            id: 'welcome-nook',
            icon: 'welcome',
            radius: 24,
            preferSide: true,
            target: () => document.getElementById('cardContainer'),
            title: 'Burası Nook, senin dijital köşen!',
            desc: 'Kimliğini, bağlantılarını, favori yapımlarını ve oyun kariyerini tek bir sahnede toplayacağın kişisel alanındasın. Gel hızlıca köşeni tanıyalım.',
            nextLabel: 'Başlayalım',
            padding: 8
        });

        // 2. İsim & Ünvan düzenleme (tıklanmış halini canlı göster)
        steps.push({
            id: 'front-name-title',
            icon: 'edit',
            target: () => document.getElementById('profileName'),
            spotlightTargets: () => [
                document.getElementById('profileName'),
                document.getElementById('profileTitle')
            ],
            title: 'Dokun ve anında düzenle',
            desc: 'Ayrı ayar menüleriyle uğraşmana gerek yok. İsmin, ünvanın, bion veya kapak görselin; değiştirmek istediğin yere dokunup doğrudan yazabilirsin.',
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

        // 3. Arka yüzü açmak için karta tıkla
        steps.push({
            id: 'flip-to-back',
            icon: 'flip',
            radius: 24,
            preferSide: true,
            target: () => document.getElementById('cardContainer'),
            title: 'Kartının bir de arka yüzü var',
            desc: 'Sosyal medya hesapların ve tüm bağlantıların kartın arkasında yaşar. Kartın boş bir yerine dokunarak arka yüzü çevirebilirsin.',
            nextLabel: 'Kartı Çevir',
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
            icon: 'links',
            radius: 24,
            preferSide: true,
            target: () => document.getElementById('cardBack'),
            title: 'Bağlantılarını buraya diz',
            desc: 'İstediğin kadar sosyal ağ veya özel link ekleyebilir, basılı tutup sürükleyerek sıralamayı dilediğin gibi değiştirebilirsin.',
            nextLabel: 'İleri',
            padding: 6
        });

        // 5. Ön yüze dönüş
        steps.push({
            id: 'flip-to-front',
            icon: 'flip',
            radius: 24,
            preferSide: true,
            target: () => document.getElementById('cardContainer'),
            title: 'Tekrar vitrine dönelim',
            desc: 'Kartın boş bir alanına veya sol üstteki oka dokunarak her zaman ön yüze dönebilirsin.',
            nextLabel: 'Ön Yüze Dön',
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
                icon: 'tag',
                target: () => document.querySelector('#tag-picker-modal .tag-picker-panel'),
                title: 'Kendini anlatan etiketler seç',
                desc: 'Hazır etiketlerden seçebilir ya da üstteki kutuya yazıp kendi etiketini üretebilirsin. Seçtiklerini sürükleyerek sıralamak da elinde.',
                nextLabel: 'Tamamdır',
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
                icon: 'star',
                target: () => document.querySelector('#topsCompanionCard .top-item-card'),
                title: 'Favorilerine kendi notunu düş',
                desc: 'Vitrinine koyduğun yapımların üzerine dokunarak kişisel yorumunu yazabilir, basılı tutup sürükleyerek sıralamayı değiştirebilirsin.',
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
                icon: 'theme',
                target: () => document.getElementById('theme-market-customize-btn'),
                title: 'Köşenin atmosferini değiştir',
                desc: 'Bir tema seçip alttaki "Temayı Ayarla" butonuyla kendi kartının üzerinde canlı deneyebilirsin. Sol alttan yalnızca sahip olduklarını filtreleyebilirsin.',
                nextLabel: 'Keşfet',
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
                icon: 'palette',
                target: () => document.querySelector('#theme-preview-bar .theme-preview-bar-controls'),
                title: 'Kendi rengini bul',
                desc: 'Aydınlık/karanlık modu ve vurgu rengini buradan anlık test edebilir, içine sindiğinde Kaydet diyerek köşene uygulayabilirsin.',
                nextLabel: 'Tamamdır',
                padding: 8
            }]);
        }, 260);
    },
    // #endregion

    // #region 4: SPOTLIGHT & TOOLTIP YERLEŞİM MOTORU
    _getStepIconMarkup(iconType) {
        if (iconType === 'welcome') {
            return '<img src="assets/images/ikon.png" alt="Nook">';
        }
        const svgAttrs = 'viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
        switch (iconType) {
            case 'edit':
                return `<svg ${svgAttrs}><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>`;
            case 'flip':
                return `<svg ${svgAttrs}><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
            case 'links':
                return `<svg ${svgAttrs}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
            case 'cards':
                return `<svg ${svgAttrs}><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><line x1="17.5" y1="14" x2="17.5" y2="21"></line><line x1="14" y1="17.5" x2="21" y2="17.5"></line></svg>`;
            case 'tag':
                return `<svg ${svgAttrs}><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>`;
            case 'star':
                return `<svg ${svgAttrs}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
            case 'palette':
            case 'theme':
                return `<svg ${svgAttrs}><circle cx="12" cy="12" r="9"></circle><circle cx="9" cy="10" r="1"></circle><circle cx="15" cy="10" r="1"></circle><circle cx="12" cy="15" r="1"></circle></svg>`;
            default:
                return `<svg ${svgAttrs}><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        }
    },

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

        if (!this._keyHandler) {
            this._keyHandler = (e) => {
                if (e.key === 'Escape' && this._activeFlow) {
                    this.closeOverlay(true);
                }
            };
            window.addEventListener('keydown', this._keyHandler);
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
            if (!this._keyHandler) {
            this._keyHandler = (e) => {
                if (e.key === 'Escape' && this._activeFlow) {
                    this.closeOverlay(true);
                }
            };
            window.addEventListener('keydown', this._keyHandler);
        }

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

        if (this._keyHandler) {
            window.removeEventListener('keydown', this._keyHandler);
            this._keyHandler = null;
        }
    },

    _renderStep() {
        const step = this._currentStep();
        if (!step) return;

        const overlay = document.getElementById('nookOnboardingOverlay');
        const spotlight = document.getElementById('nookOnboardingSpotlight');
        const tooltip = document.getElementById('nookOnboardingTooltip');
        const iconEl = document.getElementById('nookOnboardingIcon');
        const badgeEl = document.getElementById('nookOnboardingStepBadge');
        const titleEl = document.getElementById('nookOnboardingTitle');
        const descEl = document.getElementById('nookOnboardingDesc');
        const dotsEl = document.getElementById('nookOnboardingDots');
        const nextBtn = document.getElementById('nookOnboardingNextBtn');
        const skipBtn = document.getElementById('nookOnboardingSkipBtn');

        const total = this._activeFlow.steps.length;
        if (iconEl) {
            iconEl.innerHTML = this._getStepIconMarkup(step.icon);
        }
        if (spotlight) {
            spotlight.style.borderRadius = `${step.radius ?? 14}px`;
        }
        badgeEl.textContent = total > 1 ? `Adım ${this._activeStepIndex + 1} / ${total}` : 'Nook İpucu';
        titleEl.textContent = step.title || '';
        descEl.textContent = step.desc || '';
        descEl.style.display = step.desc ? '' : 'none';
        nextBtn.textContent = step.nextLabel || 'İleri';
        if (skipBtn) {
            skipBtn.style.display = (this._activeStepIndex + 1 >= total) ? 'none' : '';
        }
        if (dotsEl) {
            if (total > 1) {
                dotsEl.style.display = 'flex';
                dotsEl.innerHTML = this._activeFlow.steps
                    .map((_, idx) => `<span class="nook-onboarding-dot${idx === this._activeStepIndex ? ' is-active' : ''}"></span>`)
                    .join('');
            } else {
                dotsEl.style.display = 'none';
                dotsEl.innerHTML = '';
            }
        }
        if (tooltip) {
            tooltip.classList.remove('is-step-entering');
            void tooltip.offsetWidth;
            tooltip.classList.add('is-step-entering');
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
        const margin = 14;
        const isDesktopWide = window.innerWidth >= 960;
        const shouldTrySide = isDesktopWide && (step.preferSide || sHeight > window.innerHeight * 0.52);

        let tLeft = null;
        let tTop = null;

        if (shouldTrySide) {
            const spaceRight = window.innerWidth - (sLeft + sWidth) - margin;
            const spaceLeft = sLeft - margin;
            if (spaceRight >= tRect.width + margin) {
                tLeft = sLeft + sWidth + margin;
            } else if (spaceLeft >= tRect.width + margin) {
                tLeft = sLeft - tRect.width - margin;
            }
            if (tLeft !== null) {
                tTop = sTop + (sHeight - tRect.height) / 2;
                tTop = Math.max(margin, Math.min(window.innerHeight - tRect.height - margin, tTop));
            }
        }

        if (tLeft === null) {
            tTop = sTop + sHeight + margin;
            if (tTop + tRect.height > window.innerHeight - margin) {
                const aboveTop = sTop - tRect.height - margin;
                tTop = aboveTop >= margin ? aboveTop : Math.max(margin, window.innerHeight - tRect.height - margin);
            }
            tLeft = sLeft + (sWidth - tRect.width) / 2;
            tLeft = Math.max(margin, Math.min(window.innerWidth - tRect.width - margin, tLeft));
        }

        tooltip.style.left = `${tLeft}px`;
        tooltip.style.top = `${tTop}px`;
    }
    // #endregion
};
// #endregion
