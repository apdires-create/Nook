/**
 * Nook - ThemeMarket (Tema Marketi & Satın Alım Akışı)
 * THEME_SPEC.md 4. Adım — Güvenlik ve Rol Kısıtlamaları Entegre
 */

const _mktT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

const ThemeMarket = {
    getLocalizedThemeMeta(theme) {
        if (!theme) return { name: '', description: '' };
        const id = theme.id || '';
        return {
            name: _mktT(`theme.catalog.${id}.name`, theme.name || id),
            description: _mktT(`theme.catalog.${id}.desc`, theme.description || '')
        };
    },
    modalEl: null,
    gridEl: null,
    catalogViewEl: null,
    filterBtnEl: null,
    footerEl: null,
    hideUnowned: (() => {
        try { return localStorage.getItem('nook_market_hide_unowned') === '1'; } catch { return false; }
    })(),
    userInventory: new Set(['default']), // Varsayılan temaya herkes sahiptir

    // Merkezi ThemeManager kayıt defterinden başlatılan katalog (DB verisiyle güncellenir)
    themesCatalog: (typeof ThemeManager !== 'undefined' && typeof ThemeManager.getThemeCatalog === 'function')
        ? ThemeManager.getThemeCatalog({ excludeDefault: false })
        : [
            {
                id: 'default',
                name: 'Nook Orijinal',
                description: 'Klasik, dengeli ve zarif varsayılan Nook kart deneyimi.',
                price_cents: 0,
                is_active: true,
                banner_icon: '✨'
            },
            {
                id: 'obsidian-minimal',
                name: 'Obsidian Minimal',
                description: 'Mat siyah zemin, monokrom tipografi, keskin hatlar ve lüks editoryal kart estetiği.',
                price_cents: 0,
                is_active: true,
                banner_icon: '🖤',
                font: 'Cormorant Garamond & Plus Jakarta Sans',
                font_url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'
            }
        ],

    previewBarEl: null,
    originalThemeId: null,
    ownActiveThemeId: 'default',

    _initialized: false,

    init() {
        if (this._initialized) return;
        this.modalEl = document.getElementById('theme-market-modal');
        this.gridEl = document.getElementById('theme-market-grid');
        this.catalogViewEl = document.getElementById('theme-market-catalog-view');
        this.filterBtnEl = document.getElementById('theme-market-owned-filter');
        this.footerEl = document.getElementById('theme-market-footer');
        this.previewBarEl = document.getElementById('theme-preview-bar');

        if (!this.modalEl || !this.gridEl) return;
        this._initialized = true;

        // Top Nav Market & Tema Butonları (Hem Profil hem Landing)
        document.querySelectorAll('.nav-market-trigger-btn, #nav-market-trigger, #landing-market-btn, #nav-item-appearance').forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const userDropdown = document.getElementById('profile-user-dropdown');
                if (userDropdown) {
                    userDropdown.classList.remove('is-open');
                    userDropdown.style.display = '';
                }
                this.ac();
            };
        });

        // Sahip Olunmayanları Gizle Filtresi
        if (this.filterBtnEl) {
            this.filterBtnEl.onclick = (e) => {
                e.stopPropagation();
                this.hideUnowned = !this.hideUnowned;
                try { localStorage.setItem('nook_market_hide_unowned', this.hideUnowned ? '1' : '0'); } catch {}
                this._syncFilterBtn();
                this.katalogCiz();
            };
        }

        // Özel Arka Plan Videosu (Pro · Yakında)
        const videoTeaserBtn = document.getElementById('theme-market-video-teaser');
        if (videoTeaserBtn) {
            videoTeaserBtn.onclick = async (e) => {
                e.stopPropagation();
                const msg = _mktT('market.customVideoToast', 'Özel arka plan videosu (MP4/WebM) yükleme özelliği depolama altyapısı nedeniyle yakında Nook Pro ile eklenecek.');
                if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                    EditManager.Global.toastGoster(msg, 'warning');
                } else if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(msg, 3500, 'warning');
                } else {
                    await this.onayKutusuGoster(_mktT('market.customVideoModalTitle', 'Özel Arka Plan Videosu (Pro)'), msg, _mktT('market.gotIt', 'Anladım'));
                }
            };
        }

        // Kapatma butonu & backdrop
        const closeBtn = document.getElementById('theme-market-close-btn');
        const backdrop = document.getElementById('theme-market-backdrop');
        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();

        // Önizleme Barı İptal Butonu
        const cancelPreviewBtn = document.getElementById('preview-btn-cancel');
        if (cancelPreviewBtn) {
            cancelPreviewBtn.onclick = () => this.onizlemeyiBitir(true, { returnToMarket: true });
        }

        // ESC tuşu ile kapatma
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const confirmModal = document.getElementById('nook-market-confirm-modal');
                if (confirmModal && confirmModal.classList.contains('is-open')) return;

                const popover = document.getElementById('preview-color-popover');
                if (popover && popover.classList.contains('is-open')) {
                    EditManager?.Appearance?.closePreviewColorPopover?.();
                    return;
                }

                if (this.modalEl.classList.contains('is-open')) {
                    this.kapat();
                } else if (this.previewBarEl && this.previewBarEl.style.display !== 'none') {
                    this.onizlemeyiBitir(true, { returnToMarket: true });
                }
            }
        });

        // Ödeme sonrası geri dönüş kontrolü (?payment=success&theme=...)
        this.odemeSonrasiKontrol();

        // Başka profilden "Canlı Önizle" ile kendi sayfasına dönen kullanıcı için bekleyen önizlemeyi başlat
        this.bekleyenOnizlemeyiKontrolEt();

        window.addEventListener('nook:langchange', () => {
            if (this.modalEl && this.modalEl.classList.contains('is-open')) {
                this.katalogCiz();
            }
            if (this._previewState && this.previewBarEl && this.previewBarEl.style.display !== 'none') {
                const theme = this.themesCatalog.find(t => t.id === this._previewState.themeId);
                if (theme) {
                    const isOwned = this.userInventory.has(theme.id) || (theme.id === this.getActiveThemeId());
                    this._configurePreviewActionBtn(theme, isOwned);
                }
                const cancelTextEl = document.getElementById('preview-btn-cancel-text');
                if (cancelTextEl) cancelTextEl.textContent = _mktT('market.goBack', 'Geri Dön');
            }
        });
    },

    async bekleyenOnizlemeyiKontrolEt() {
        const pendingId = sessionStorage.getItem('nook_pending_preview_theme');
        if (!pendingId) return;

        // Kendi profiline ulaştıktan sonra başlat
        const checkAndStart = async (tries = 0) => {
            if (typeof isOwner !== 'undefined' && isOwner) {
                sessionStorage.removeItem('nook_pending_preview_theme');
                await this.temalariVeritabanindanYukle();
                await this.kullaniciEnvanteriniYukle();
                const theme = this.themesCatalog.find(t => t.id === pendingId);
                if (theme) {
                    await this.onizlemeBaslat(theme);
                }
                return;
            }
            if (tries < 25) {
                setTimeout(() => checkAndStart(tries + 1), 200);
            }
        };
        checkAndStart();
    },

    /**
     * Gumroad'dan satın alım tamamlanıp siteye dönüldüğünde envanteri tazele ve bildir
     */
    async odemeSonrasiKontrol() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('payment') === 'success') {
            const themeId = params.get('theme');

            // URL'deki parametreleri temizle (tarayıcı geçmişini kirletmesin)
            const userParam = params.get('user');
            const cleanUrl = window.location.origin + window.location.pathname + (userParam ? `?user=${encodeURIComponent(userParam)}` : '');
            window.history.replaceState({}, document.title, cleanUrl);

            // Kısa bir bekleme (Webhook'un veritabanına yazması için ~1.5 sn + doğrulama tekrarı)
            setTimeout(async () => {
                await this.kullaniciEnvanteriniYukle();
                if (themeId && !this.userInventory.has(themeId)) {
                    await new Promise(res => setTimeout(res, 2500));
                    await this.kullaniciEnvanteriniYukle();
                }

                const theme = this.themesCatalog.find(t => t.id === themeId);
                const themeName = theme ? this.getLocalizedThemeMeta(theme).name : _mktT('market.newThemeFallback', 'Yeni');

                if (!themeId || !this.userInventory.has(themeId)) {
                    if (typeof window.toastBildirimiGoster === 'function') {
                        window.toastBildirimiGoster(_mktT('market.paymentPending', "Ödeme onayı henüz envantere yansımadı. Birkaç saniye sonra Tema Market'i tekrar kontrol edin."), 5000, 'warning');
                    }
                    return;
                }

                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(_mktT('market.themeAddedInventory', 'Tebrikler! "{name}" teması envanterinize eklendi.').replace('{name}', themeName), 5000, 'success');
                }

                // Kullanıcı profil sahibiyse otomatik olarak temayı uygula
                if (theme && typeof isOwner !== 'undefined' && isOwner) {
                    await this.temayiUygula(theme);
                }
            }, 1500);
        }
    },

    _syncFilterBtn() {
        if (!this.filterBtnEl) return;
        this.filterBtnEl.classList.toggle('is-active', this.hideUnowned);
        this.filterBtnEl.setAttribute('aria-checked', String(this.hideUnowned));
    },

    async ac() {
        if (!this.modalEl) return;
        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        if (this.filterBtnEl) {
            this.filterBtnEl.style.display = isUserOwner ? 'inline-flex' : 'none';
            this._syncFilterBtn();
        }
        if (this.footerEl) {
            this.footerEl.style.display = 'flex';
        }
        if (isUserOwner && typeof Onboarding !== 'undefined' && typeof Onboarding.onThemeMarketOpened === 'function') {
            Onboarding.onThemeMarketOpened();
        }
        this.modalEl.classList.add('is-open');

        // Veritabanından güncel temaları ve kullanıcının envanterini paralel yükle
        try {
            await Promise.all([
                this.temalariVeritabanindanYukle(),
                this.kullaniciEnvanteriniYukle()
            ]);
            this.katalogCiz();
        } catch (e) {
            console.warn('[ThemeMarket] Katalog/Envanter yükleme hatası:', e);
            this.katalogCiz();
        }
    },

    escapeHtml(str) {
        if (typeof NookShared !== 'undefined' && typeof NookShared.escapeHtml === 'function') {
            return NookShared.escapeHtml(str);
        }
        if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.escapeHtml === 'function') {
            return RenderEngine.escapeHtml(str);
        }
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    /**
     * Supabase public.themes tablosundan aktif temaları çeker
     */
    async temalariVeritabanindanYukle() {
        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;

        if (!client) return;

        try {
            const { data, error } = await client
                .from('themes')
                .select('*')
                .eq('is_active', true)
                .neq('id', 'default')
                .neq('id', '_template');

            if (!error && Array.isArray(data) && data.length > 0) {
                data.forEach(remoteTheme => {
                    const localIdx = this.themesCatalog.findIndex(t => t.id === remoteTheme.id);
                    let mergedTheme;
                    if (localIdx >= 0) {
                        mergedTheme = {
                            ...this.themesCatalog[localIdx],
                            ...remoteTheme,
                            checkout_url: this.themesCatalog[localIdx].checkout_url || remoteTheme.checkout_url,
                            variant_id: this.themesCatalog[localIdx].variant_id || remoteTheme.variant_id,
                            banner_icon: this.themesCatalog[localIdx].banner_icon
                        };
                        this.themesCatalog[localIdx] = mergedTheme;
                    } else {
                        mergedTheme = {
                            ...remoteTheme,
                            banner_icon: '🎨'
                        };
                        this.themesCatalog.push(mergedTheme);
                    }
                    if (typeof ThemeManager !== 'undefined' && typeof ThemeManager.registerThemeMeta === 'function') {
                        ThemeManager.registerThemeMeta(mergedTheme);
                    }
                });
            }
        } catch (err) {
            console.warn('[ThemeMarket] Veritabanından tema kataloğu çekilemedi (yerel katalog devrede):', err);
        }
    },

    kapat() {
        if (!this.modalEl) return;
        this.modalEl.classList.remove('is-open');
    },

    getActiveThemeId() {
        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        if (isUserOwner && typeof kartVerisi !== 'undefined' && kartVerisi?.theme_config?.theme_id) {
            return kartVerisi.theme_config.theme_id;
        }
        return this.ownActiveThemeId || 'default';
    },

    async kullaniciEnvanteriniYukle() {
        this.userInventory = new Set(['default']);
        this.ownActiveThemeId = (typeof isOwner !== 'undefined' && isOwner && typeof kartVerisi !== 'undefined' && kartVerisi?.theme_config?.theme_id)
            ? kartVerisi.theme_config.theme_id
            : 'default';

        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;

        if (!client || typeof aktifKullaniciOturumu === 'undefined') {
            return;
        }

        const userId = aktifKullaniciOturumu?.user?.id;
        if (!userId) return;

        try {
            const { data, error } = await client
                .from('user_inventory')
                .select('theme_id')
                .eq('user_id', userId);

            if (!error && Array.isArray(data)) {
                data.forEach(item => this.userInventory.add(item.theme_id));
            }

            if (!(typeof isOwner !== 'undefined' && isOwner)) {
                const { data: ownCard } = await client
                    .from('profiles')
                    .select('theme_config')
                    .eq('auth_id', userId)
                    .maybeSingle();
                if (ownCard?.theme_config?.theme_id) {
                    this.ownActiveThemeId = ownCard.theme_config.theme_id;
                }
            }
        } catch (e) {
            console.warn('[ThemeMarket] Envanter çekilemedi:', e);
        }
    },

    katalogCiz() {
        if (!this.gridEl) return;

        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        const activeThemeId = this.getActiveThemeId();

        // Sahip olunanları filtrele (aktif ise)
        let listToRender = [...this.themesCatalog];
        if (isUserOwner && this.hideUnowned) {
            listToRender = listToRender.filter(t => this.userInventory.has(t.id) || t.id === activeThemeId);
        }

        // Sıralama: 1. Kullanımda (her zaman sol üstte) -> 2. Sahip Olunanlar -> 3. Sahip Olunmayanlar
        const getPriority = (t) => {
            if (t.id === activeThemeId) return 0;
            if (this.userInventory.has(t.id)) return 1;
            return 2;
        };
        listToRender.sort((a, b) => getPriority(a) - getPriority(b));

        this.gridEl.innerHTML = listToRender.map(theme => {
            const isCurrentActive = (theme.id === activeThemeId);
            const isOwned = this.userInventory.has(theme.id) || isCurrentActive;
            const isFree = Number(theme.price_cents || 0) === 0;

            let priceLabel = `$${(Number(theme.price_cents || 0) / 100).toFixed(2)}`;
            let priceClass = '';

            if (isCurrentActive) {
                priceLabel = _mktT('market.inUse', 'Kullanımda');
                priceClass = 'is-active-theme';
            } else if (isOwned) {
                priceLabel = _mktT('market.owned', 'Sahipsin');
                priceClass = 'is-free';
            } else if (isFree) {
                priceLabel = _mktT('market.free', 'Ücretsiz');
                priceClass = 'is-free';
            }

            const localized = this.getLocalizedThemeMeta(theme);
            const safeId = this.escapeHtml(theme.id);
            const safeName = this.escapeHtml(localized.name);
            const safeDesc = this.escapeHtml(localized.description || '');
            const safeIcon = this.escapeHtml(theme.banner_icon || '🎨');

            return `
                <div class="theme-market-card ${isCurrentActive ? 'is-active' : ''}" data-theme-id="${safeId}" role="button" tabindex="0">
                    <div class="theme-card-banner">
                        <span class="theme-card-banner-placeholder">${safeIcon}</span>
                    </div>
                    <div class="theme-card-body">
                        <div class="theme-card-header">
                            <h3 class="theme-card-name">${safeName}</h3>
                            <span class="theme-card-price ${priceClass}">${priceLabel}</span>
                        </div>
                        <p class="theme-card-desc">${safeDesc}</p>
                    </div>
                </div>
            `;
        }).join('');

        // Kart tıklaması: sahip olunan veya olunmayan her temada doğrudan canlı önizlemeye fırlat
        this.gridEl.querySelectorAll('.theme-market-card').forEach(card => {
            card.onclick = async () => {
                const themeId = card.dataset.themeId;
                const theme = this.themesCatalog.find(t => t.id === themeId);
                if (!theme) return;

                if (!isUserOwner && typeof aktifKullaniciAdi !== 'undefined' && aktifKullaniciAdi) {
                    const localizedName = this.getLocalizedThemeMeta(theme).name;
                    const onay = await this.onayKutusuGoster(
                        _mktT('market.returnToOwnTitle', 'Kendi Sayfana Dön'),
                        _mktT('market.returnToOwnDesc', '"{name}" temasını canlı önizlemek için kendi sayfana dönmek ister misin?').replace('{name}', localizedName),
                        _mktT('market.returnToOwnConfirm', 'Sayfama Dön')
                    );
                    if (!onay) return;
                    sessionStorage.setItem('nook_pending_preview_theme', theme.id);
                    const targetUrl = (typeof buildProfileUrl === 'function')
                        ? buildProfileUrl(aktifKullaniciAdi)
                        : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                    window.location.href = targetUrl;
                    return;
                }

                this.onizlemeBaslat(theme);
            };
            card.onkeydown = (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    if (e.target.closest('button, a')) return;
                    e.preventDefault();
                    card.click();
                }
            };
        });
    },

    onayKutusuGoster(baslik, aciklama, onayMetni = _mktT('market.confirmDefault', 'Onayla')) {
        if (typeof NookShared !== 'undefined' && typeof NookShared.confirmDialog === 'function') {
            return NookShared.confirmDialog({ baslik, aciklama, onayMetni, tehlikeliMi: false, variant: 'market' });
        }
        return Promise.resolve(window.confirm(aciklama));
    },

    _configurePreviewActionBtn(theme, isOwned) {
        const actionBtn = document.getElementById('preview-btn-action');
        const actionTextEl = document.getElementById('preview-btn-action-text');
        const actionIconEl = document.getElementById('preview-btn-action-icon');
        if (!actionBtn) return;

        const isFree = Number(theme?.price_cents || 0) === 0;
        actionBtn.className = 'theme-preview-btn is-action';

        if (isOwned || isFree) {
            const label = isOwned ? _mktT('market.save', 'Kaydet') : _mktT('market.applyFree', 'Ücretsiz Uygula');
            if (actionTextEl) actionTextEl.textContent = label;
            else actionBtn.textContent = label;
            if (actionIconEl) actionIconEl.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
            actionBtn.onclick = () => this.onizlemeyiKaydet(theme);
        } else {
            const price = `$${(Number(theme.price_cents || 0) / 100).toFixed(2)}`;
            const label = _mktT('market.buyForPrice', '{price} Edin').replace('{price}', price);
            if (actionTextEl) actionTextEl.textContent = label;
            else actionBtn.textContent = label;
            if (actionIconEl) actionIconEl.innerHTML = '<path d="M7 17L17 7"></path><polyline points="7 7 17 7 17 17"></polyline>';
            actionBtn.onclick = () => this.satinAl(theme);
        }
    },

    /**
     * Canlı Önizleme & Tema Düzenleme Motoru
     * Kartın state'ini geçici olarak ezer ve yüzen önizleme/düzenleme barını açar
     */
    async onizlemeBaslat(theme, options = {}) {
        if (!theme) return;
        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        const isOwned = this.userInventory.has(theme.id) || (theme.id === this.getActiveThemeId());
        const isOwnedEdit = Boolean(options.isOwnedEdit || (isUserOwner && isOwned));

        if (!this.originalThemeId) {
            this.originalThemeId = kartVerisi?.theme_config?.theme_id || 'default';
        }
        if (!this._originalSnapshot) {
            this._originalSnapshot = {
                themeId: kartVerisi?.theme_config?.theme_id || 'default',
                primaryColor: kartVerisi?.theme_config?.primary_color || '#3b5bdb',
                colorMode: (kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark'
            };
        }

        // Modalı kapat ki kullanıcı kartı tam görebilsin
        this.kapat();

        // Kart düzenleme araçlarını dondur (inceleme modu)
        document.body.classList.add('is-theme-previewing');
        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
            EditManager.Appearance.freezeEditMode();
        }

        // Temayı geçici uygula
        const ownerMode = this._originalSnapshot.colorMode;
        const initialColor = this._originalSnapshot.primaryColor;
        this._previewState = { themeId: theme.id, mode: ownerMode, color: initialColor, isOwnedEdit };

        if (typeof ThemeManager !== 'undefined') {
            await ThemeManager.applyTheme(theme.id, {
                fontUrl: theme.font_url || theme.fontUrl,
                primaryColor: initialColor,
                colorMode: ownerMode,
                ignoreVisitorOverride: true
            });
        }

        // Yüzen Barı Göster ve Yapılandır
        if (this.previewBarEl) {
            const cancelBtn = document.getElementById('preview-btn-cancel');
            const cancelTextEl = document.getElementById('preview-btn-cancel-text');

            if (cancelTextEl) {
                cancelTextEl.textContent = _mktT('market.goBack', 'Geri Dön');
            }
            if (cancelBtn) {
                cancelBtn.onclick = () => this.onizlemeyiBitir(true, { returnToMarket: true });
            }

            this._configurePreviewActionBtn(theme, isOwned);

            if (typeof EditManager !== 'undefined' && EditManager.Appearance?.setupPreviewControls) {
                EditManager.Appearance.setupPreviewControls({
                    mode: this._previewState.mode,
                    color: this._previewState.color,
                    onModeChange: (nextMode) => {
                        this._previewState.mode = nextMode;
                        if (typeof ThemeManager !== 'undefined') ThemeManager.setPreviewMode(nextMode);
                    },
                    onColorChange: (nextColor) => {
                        this._previewState.color = nextColor;
                        if (typeof ThemeManager !== 'undefined') ThemeManager.setAccentColor(nextColor);
                    }
                });
            }

            this.previewBarEl.style.display = 'block';
        }
    },

    /**
     * Canlı Düzenleme Barından Değişiklikleri Kalıcı Kaydet ve Sayfa Sahibi Moduna Dön
     */
    async onizlemeyiKaydet(theme) {
        const chosen = this._previewState ? { ...this._previewState } : {
            themeId: theme?.id || 'default',
            mode: 'dark',
            color: kartVerisi?.theme_config?.primary_color || '#3b5bdb'
        };

        const resolvedTheme = theme || this.themesCatalog.find(t => t.id === chosen.themeId);
        if (chosen.themeId !== 'default' && (resolvedTheme?.price_cents || 0) > 0 && !this.userInventory.has(chosen.themeId)) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.paidThemeSaveWarn', 'Bu ücretli temayı kaydetmek için önce satın almalısınız.'), 3500, 'warning');
            }
            return;
        }

        const prevThemeConfig = (typeof kartVerisi !== 'undefined' && kartVerisi?.theme_config)
            ? JSON.parse(JSON.stringify(kartVerisi.theme_config))
            : {};
        const prevSnapshot = this._originalSnapshot ? { ...this._originalSnapshot } : null;

        document.body.classList.remove('is-theme-previewing');
        this._previewState = null;
        this._originalSnapshot = null;
        this.originalThemeId = null;

        if (typeof EditManager !== 'undefined' && EditManager.Appearance?.closePreviewColorPopover) {
            EditManager.Appearance.closePreviewColorPopover();
        }
        if (this.previewBarEl) {
            this.previewBarEl.style.display = 'none';
        }

        const savedMode = chosen.mode === 'light' ? 'light' : 'dark';
        const baseConfig = { ...prevThemeConfig };
        baseConfig.theme_id = chosen.themeId;
        baseConfig.primary_color = chosen.color;
        baseConfig.preset = savedMode;
        if ('palette_id' in baseConfig) delete baseConfig.palette_id;
        if ('color_mode' in baseConfig) delete baseConfig.color_mode;

        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;
        if (client && typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id) {
            try {
                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save({ theme_config: baseConfig }, {
                        client,
                        authId: aktifKullaniciOturumu.user.id,
                        requireRow: false,
                        syncCache: false,
                        syncOriginal: false
                    });
                } else {
                    const { error } = await client
                        .from('profiles')
                        .update({ theme_config: baseConfig })
                        .eq('auth_id', aktifKullaniciOturumu.user.id);
                    if (error) throw error;
                }

                if (typeof kartVerisi !== 'undefined' && kartVerisi) {
                    kartVerisi.theme_config = baseConfig;
                }

                if (typeof EditManager !== 'undefined' && EditManager.state?.orijinalVeri) {
                    EditManager.state.orijinalVeri.theme_config = JSON.parse(JSON.stringify(baseConfig));
                }

                if (typeof ThemeManager !== 'undefined' && typeof ThemeManager.clearVisitorModeOverride === 'function' && typeof kartVerisi !== 'undefined') {
                    ThemeManager.clearVisitorModeOverride(kartVerisi.kullanici_adi);
                }

                if (typeof yerelOnbellekKaydet === 'function' && typeof kartVerisi !== 'undefined') {
                    yerelOnbellekKaydet(kartVerisi);
                }

                await this._claimFreeThemeIfNeeded(client, resolvedTheme || { id: chosen.themeId, price_cents: 0 });

                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(_mktT('market.appearanceSaved', 'Görünüm ayarları kaydedildi!'), 3000, 'success');
                }
                if (typeof Onboarding !== 'undefined' && typeof Onboarding.onThemeCustomized === 'function') {
                    Onboarding.onThemeCustomized();
                } else if (typeof Onboarding !== 'undefined' && typeof Onboarding.onFirstProfileSaved === 'function') {
                    Onboarding.onFirstProfileSaved();
                }
            } catch (err) {
                console.error('[ThemeMarket] Görünüm kaydedilemedi:', err);
                if (typeof kartVerisi !== 'undefined' && kartVerisi) {
                    kartVerisi.theme_config = prevThemeConfig;
                }
                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(_mktT('market.appearanceSaveError', 'Görünüm kaydedilemedi: {msg}').replace('{msg}', err.message || _mktT('market.genericError', 'Hata')), 4000, 'error');
                }
                if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
                    EditManager.Appearance.unfreezeEditMode();
                }
                if (typeof ThemeManager !== 'undefined') {
                    const revertId = prevSnapshot?.themeId || prevThemeConfig.theme_id || 'default';
                    const revertThemeObj = this.themesCatalog.find(t => t.id === revertId);
                    const revertColor = prevSnapshot?.primaryColor || prevThemeConfig.primary_color;
                    const revertMode = prevSnapshot?.mode || ((prevThemeConfig.preset === 'light' || prevThemeConfig.color_mode === 'light') ? 'light' : 'dark');
                    await ThemeManager.applyTheme(revertId, {
                        fontUrl: revertThemeObj?.font_url,
                        primaryColor: revertColor,
                        colorMode: revertMode,
                        ignoreVisitorOverride: true
                    });
                }
                return;
            }
        } else if (typeof kartVerisi !== 'undefined' && kartVerisi) {
            kartVerisi.theme_config = baseConfig;
        }

        // Sayfa sahibi modunu eksiksiz geri aç (modalı açmadan doğrudan sayfada kal)
        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
            EditManager.Appearance.unfreezeEditMode();
        }

        if (typeof ThemeManager !== 'undefined') {
            await ThemeManager.applyTheme(chosen.themeId, {
                fontUrl: resolvedTheme?.font_url || resolvedTheme?.fontUrl,
                primaryColor: chosen.color,
                colorMode: savedMode,
                ignoreVisitorOverride: true
            });
        }
    },

    /**
     * Önizleme / Düzenleme Modundan Çıkış (İptal -> Eski Temaya Dön ve Markete Geri Dön)
     */
    async onizlemeyiBitir(revertToOriginal = true, options = {}) {
        const snapshot = this._originalSnapshot;
        document.body.classList.remove('is-theme-previewing');
        this._previewState = null;
        if (typeof EditManager !== 'undefined' && EditManager.Appearance?.closePreviewColorPopover) {
            EditManager.Appearance.closePreviewColorPopover();
        }
        if (this.previewBarEl) {
            this.previewBarEl.style.display = 'none';
        }

        // Kart düzenleme dondurmasını kaldır
        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
            EditManager.Appearance.unfreezeEditMode();
        }

        if (revertToOriginal && (snapshot || this.originalThemeId)) {
            const origThemeId = snapshot?.themeId || this.originalThemeId;
            const origColor = snapshot?.primaryColor || kartVerisi?.theme_config?.primary_color;
            const origMode = snapshot?.colorMode || ((kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark');
            if (typeof ThemeManager !== 'undefined') {
                const origTheme = this.themesCatalog.find(t => t.id === origThemeId);
                await ThemeManager.applyTheme(origThemeId, {
                    fontUrl: origTheme?.font_url || origTheme?.fontUrl,
                    primaryColor: origColor,
                    colorMode: origMode
                });
            }
        }

        this.originalThemeId = null;
        this._originalSnapshot = null;

        if (options.returnToMarket) {
            await this.ac();
        }
    },

    /**
     * Gumroad Satın Alma / $0 Sipariş Yönlendirmesi
     */
    satinAl(theme) {
        if (Number(theme?.price_cents || 0) === 0) {
            return this.onizlemeyiKaydet(theme);
        }
        if (!theme?.checkout_url) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.checkoutUnavailable', 'Bu tema için ödeme bağlantısı henüz tanımlanmamış.'), 3500, 'warning');
            }
            return;
        }
        const checkoutUrl = this.satinAlmaLinkiniUret(theme.checkout_url, theme.id);
        if (checkoutUrl && checkoutUrl.startsWith('https://')) {
            window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
            this._bekleyenOdemeTakibiBaslat(theme);
        }
    },

    _bekleyenOdemeTakibiBaslat(theme) {
        if (!theme?.id) return;
        this._bekleyenOdemeTakibiTemizle();
        this._pendingCheckoutTheme = theme;

        let retryTimer = null;
        let expiryTimer = null;
        let checking = false;

        const kontrolEt = async (allowRetry = true) => {
            if (!this._pendingCheckoutTheme || checking) return;
            if (document.visibilityState === 'hidden') return;
            checking = true;
            try {
                await this.kullaniciEnvanteriniYukle();
                if (this.userInventory.has(theme.id)) {
                    this._bekleyenOdemeTakibiTemizle();
                    this.katalogCiz();
                    if (this._previewState && this._previewState.themeId === theme.id) {
                        this._configurePreviewActionBtn(theme, true);
                    }
                    if (typeof window.toastBildirimiGoster === 'function') {
                        window.toastBildirimiGoster(_mktT('market.themeAddedShort', '"{name}" teması envanterine eklendi!').replace('{name}', this.getLocalizedThemeMeta(theme).name), 3500, 'success');
                    }
                    return;
                }
                if (allowRetry && !retryTimer) {
                    retryTimer = setTimeout(() => {
                        retryTimer = null;
                        kontrolEt(false);
                    }, 2500);
                }
            } finally {
                checking = false;
            }
        };

        const onReturn = () => kontrolEt(true);
        const onVisibility = () => {
            if (document.visibilityState === 'visible') kontrolEt(true);
        };

        window.addEventListener('focus', onReturn);
        document.addEventListener('visibilitychange', onVisibility);
        expiryTimer = setTimeout(() => {
            this._bekleyenOdemeTakibiTemizle();
        }, 15 * 60 * 1000);

        this._cleanupCheckoutListeners = () => {
            window.removeEventListener('focus', onReturn);
            document.removeEventListener('visibilitychange', onVisibility);
            if (retryTimer) {
                clearTimeout(retryTimer);
                retryTimer = null;
            }
            if (expiryTimer) {
                clearTimeout(expiryTimer);
                expiryTimer = null;
            }
        };
    },

    _bekleyenOdemeTakibiTemizle() {
        this._pendingCheckoutTheme = null;
        if (typeof this._cleanupCheckoutListeners === 'function') {
            this._cleanupCheckoutListeners();
            this._cleanupCheckoutListeners = null;
        }
    },

    satinAlmaLinkiniUret(checkoutBaseUrl, themeId) {
        if (!aktifKullaniciOturumu?.user?.id) {
            const msg = _mktT('market.loginToBuy', 'Satın alabilmek için lütfen giriş yapın.');
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(msg, 3500, 'warning');
            } else {
                alert(msg);
            }
            return null;
        }

        if (typeof checkoutBaseUrl !== 'string') {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.invalidCheckoutUrl', 'Geçersiz ödeme bağlantısı.'), 3500, 'error');
            }
            return null;
        }

        const cleanBase = checkoutBaseUrl.trim();
        if (!cleanBase || /[\u0000-\u001F\u007F\s]/.test(cleanBase)) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.invalidCheckoutUrl', 'Geçersiz ödeme bağlantısı.'), 3500, 'error');
            }
            return null;
        }

        let url;
        try {
            url = new URL(cleanBase);
        } catch {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.parseCheckoutError', 'Ödeme bağlantısı ayrıştırılamadı.'), 3500, 'error');
            }
            return null;
        }

        const host = url.hostname.toLowerCase();
        const isGumroad = host === 'gumroad.com' || host.endsWith('.gumroad.com');
        if (url.protocol !== 'https:' || url.username || url.password || !isGumroad) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.unverifiedCheckoutUrl', 'Ödeme bağlantısı doğrulanamadı (yalnızca https://*.gumroad.com desteklenir).'), 3500, 'error');
            }
            return null;
        }

        const userId = aktifKullaniciOturumu.user.id;
        url.searchParams.set('user_id', userId);
        url.searchParams.set('theme_id', themeId);

        return url.toString();
    },

    async _claimFreeThemeIfNeeded(client, theme) {
        if (!client || !theme?.id || theme.id === 'default') return;
        if (Number(theme.price_cents || 0) !== 0 || this.userInventory.has(theme.id)) return;
        this.userInventory.add(theme.id);
        try {
            const { error } = await client.rpc('claim_free_theme', { p_theme_id: theme.id });
            if (error) console.warn('[ThemeMarket] claim_free_theme:', error);
        } catch (err) {
            console.warn('[ThemeMarket] claim_free_theme:', err);
        }
    },

    async temayiUygula(theme) {
        // Güvenlik: Sadece sayfa sahibi kendi profilindeyken ve sahip olduğu temayı uygulayabilir!
        if (typeof isOwner === 'undefined' || !isOwner || !aktifKullaniciOturumu?.user?.id) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.ownerOnlyApply', 'Tema sadece profil sahibi tarafından uygulanabilir.'), 3500, 'warning');
            }
            return;
        }

        if (!theme || !theme.id) return;
        if (theme.id !== 'default' && (theme.price_cents || 0) > 0 && !this.userInventory.has(theme.id)) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.paidThemeApplyWarn', 'Bu ücretli temayı uygulamak için önce satın almalısınız.'), 3500, 'warning');
            }
            return;
        }

        const prevConfig = (typeof kartVerisi !== 'undefined' && kartVerisi?.theme_config)
            ? JSON.parse(JSON.stringify(kartVerisi.theme_config))
            : {};

        try {
            const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;

            if (client) {
                const newConfig = { ...prevConfig, theme_id: theme.id };

                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save({ theme_config: newConfig }, {
                        client,
                        authId: aktifKullaniciOturumu.user.id,
                        requireRow: false,
                        syncCache: false,
                        syncOriginal: false
                    });
                } else {
                    const { error } = await client
                        .from('profiles')
                        .update({ theme_config: newConfig })
                        .eq('auth_id', aktifKullaniciOturumu.user.id);

                    if (error) {
                        throw error;
                    }
                }

                kartVerisi.theme_config = newConfig;

                // EditManager state'ini eşitle
                if (typeof EditManager !== 'undefined' && EditManager.state && EditManager.state.orijinalVeri) {
                    EditManager.state.orijinalVeri.theme_config = JSON.parse(JSON.stringify(newConfig));
                }

                if (typeof yerelOnbellekKaydet === 'function') {
                    yerelOnbellekKaydet(kartVerisi);
                }

                await this._claimFreeThemeIfNeeded(client, theme);
            }

            // Temayı uygula
            if (typeof ThemeManager !== 'undefined') {
                await ThemeManager.applyTheme(theme.id, {
                    fontUrl: theme.font_url || theme.fontUrl,
                    primaryColor: kartVerisi?.theme_config?.primary_color,
                    colorMode: (kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark'
                });
            }

            if (typeof Onboarding !== 'undefined' && typeof Onboarding.onThemeCustomized === 'function') {
                Onboarding.onThemeCustomized();
            }

            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.themeApplied', '"{name}" teması profilinize uygulandı!').replace('{name}', this.getLocalizedThemeMeta(theme).name), 3000, 'success');
            }

            this.kapat();
        } catch (err) {
            if (typeof kartVerisi !== 'undefined' && kartVerisi) {
                kartVerisi.theme_config = prevConfig;
            }
            console.error('[ThemeMarket] Tema kaydedilemedi:', err);
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_mktT('market.themeApplyError', 'Tema uygulanamadı: {msg}').replace('{msg}', err.message || _mktT('market.genericError', 'Hata')), 4000, 'error');
            }
        }
    }
};

window.ThemeMarket = ThemeMarket;
