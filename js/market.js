/**
 * Nook - ThemeMarket (Tema Marketi & Satın Alım Akışı)
 * THEME_SPEC.md 4. Adım — Güvenlik ve Rol Kısıtlamaları Entegre
 */

const ThemeMarket = {
    modalEl: null,
    gridEl: null,
    catalogViewEl: null,
    detailViewEl: null,
    detailBodyEl: null,
    filterBtnEl: null,
    footerEl: null,
    customizeBtnEl: null,
    selectedTheme: null,
    selectedOwnedThemeId: null,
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
                checkout_url: 'https://nooknotify.gumroad.com/l/rqteqh',
                banner_icon: '🖤',
                font: 'Cormorant Garamond & Plus Jakarta Sans',
                font_url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'
            }
        ],

    previewBarEl: null,
    originalThemeId: null,
    ownActiveThemeId: 'default',

    init() {
        this.modalEl = document.getElementById('theme-market-modal');
        this.gridEl = document.getElementById('theme-market-grid');
        this.catalogViewEl = document.getElementById('theme-market-catalog-view');
        this.detailViewEl = document.getElementById('theme-market-detail-view');
        this.detailBodyEl = document.getElementById('theme-detail-body');
        this.filterBtnEl = document.getElementById('theme-market-owned-filter');
        this.footerEl = document.getElementById('theme-market-footer');
        this.customizeBtnEl = document.getElementById('theme-market-customize-btn');
        this.previewBarEl = document.getElementById('theme-preview-bar');

        if (!this.modalEl || !this.gridEl) return;

        // Top Nav Market & Tema Butonları (Hem Profil hem Landing)
        document.querySelectorAll('.nav-market-trigger-btn, #nav-market-trigger, #landing-market-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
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

        // Alt "Temayı Ayarla" Butonu
        if (this.customizeBtnEl) {
            this.customizeBtnEl.onclick = (e) => {
                e.stopPropagation();
                const targetId = this.selectedOwnedThemeId || this.getActiveThemeId();
                const theme = this.themesCatalog.find(t => t.id === targetId) || this.themesCatalog.find(t => t.id === 'default');
                if (theme) {
                    this.onizlemeBaslat(theme, { isOwnedEdit: true });
                }
            };
        }

        // Kapatma butonu & backdrop
        const closeBtn = document.getElementById('theme-market-close-btn');
        const backdrop = document.getElementById('theme-market-backdrop');
        if (closeBtn) closeBtn.onclick = () => this.kapat();
        if (backdrop) backdrop.onclick = () => this.kapat();

        // Geri Butonu
        const backBtn = document.getElementById('theme-detail-back-btn');
        if (backBtn) {
            backBtn.onclick = () => this.katalogGoster();
        }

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
            const cleanUrl = window.location.origin + window.location.pathname + (params.get('user') ? `?user=${params.get('user')}` : '');
            window.history.replaceState({}, document.title, cleanUrl);

            // Kısa bir bekleme (Webhook'un veritabanına yazması için ~1.5 sn)
            setTimeout(async () => {
                await this.kullaniciEnvanteriniYukle();
                const theme = this.themesCatalog.find(t => t.id === themeId);
                const themeName = theme ? theme.name : 'Yeni';
                
                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(`Tebrikler! "${themeName}" teması envanterinize eklendi.`, 5000, 'success');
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

    async ac(options = {}) {
        if (!this.modalEl) return;
        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        this.selectedOwnedThemeId = options.selectedThemeId || this.getActiveThemeId();
        if (this.filterBtnEl) {
            this.filterBtnEl.style.display = isUserOwner ? 'inline-flex' : 'none';
            this._syncFilterBtn();
        }
        if (this.footerEl) {
            this.footerEl.style.display = isUserOwner ? 'flex' : 'none';
        }
        this.katalogGoster();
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

        if (isUserOwner && typeof Onboarding !== 'undefined' && typeof Onboarding.onThemeMarketOpened === 'function') {
            Onboarding.onThemeMarketOpened();
        }
    },

    escapeHtml(str) {
        if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.escapeHtml === 'function') {
            return RenderEngine.escapeHtml(str);
        }
        if (!str) return '';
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

    async kapat(options = {}) {
        if (!this.modalEl) return;
        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        const activeThemeId = this.getActiveThemeId();
        const isCatalogVisible = !this.catalogViewEl || this.catalogViewEl.style.display !== 'none';

        if (!options.force && isUserOwner && isCatalogVisible && this.selectedOwnedThemeId && this.selectedOwnedThemeId !== activeThemeId) {
            const cikisOnayi = await this.onayKutusuGoster(
                'Tema Aktifleştirilmedi',
                'Seçtiğiniz temayı aktifleştirmediniz. Çıkmak istediğinize emin misiniz?',
                'Yine de Çık'
            );
            if (!cikisOnayi) return;
        }

        this.modalEl.classList.remove('is-open');
        this.selectedOwnedThemeId = null;
    },

    katalogGoster() {
        if (this.catalogViewEl) this.catalogViewEl.style.display = 'block';
        if (this.detailViewEl) this.detailViewEl.style.display = 'none';
        this.selectedTheme = null;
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
                    .from('kullanici_kartlari')
                    .select('theme_config')
                    .eq('user_id', userId)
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

        if (isUserOwner && !this.selectedOwnedThemeId) {
            this.selectedOwnedThemeId = activeThemeId;
        }

        // Sahip olunanları filtrele (aktif ise)
        let listToRender = [...this.themesCatalog];
        if (isUserOwner && this.hideUnowned) {
            listToRender = listToRender.filter(t => this.userInventory.has(t.id) || t.id === activeThemeId);
        }

        // Sıralama: 1. Kullanımda -> 2. Sahip Olunanlar -> 3. Sahip Olunmayanlar
        const getPriority = (t) => {
            if (t.id === activeThemeId) return 0;
            if (this.userInventory.has(t.id)) return 1;
            return 2;
        };
        listToRender.sort((a, b) => getPriority(a) - getPriority(b));

        this.gridEl.innerHTML = listToRender.map(theme => {
            const isCurrentActive = (theme.id === activeThemeId);
            const isOwned = this.userInventory.has(theme.id) || isCurrentActive;
            const isFree = theme.price_cents === 0;
            const isSelected = isUserOwner && isOwned && (theme.id === this.selectedOwnedThemeId);

            let priceLabel = `$${(Number(theme.price_cents || 0) / 100).toFixed(2)}`;
            let priceClass = '';

            if (isCurrentActive) {
                priceLabel = 'Kullanımda';
                priceClass = 'is-active-theme';
            } else if (isOwned) {
                priceLabel = 'Sahipsin';
                priceClass = 'is-free';
            } else if (isFree) {
                priceLabel = 'Ücretsiz';
                priceClass = 'is-free';
            }

            const safeId = this.escapeHtml(theme.id);
            const safeName = this.escapeHtml(theme.name);
            const safeDesc = this.escapeHtml(theme.description || '');
            const safeIcon = this.escapeHtml(theme.banner_icon || '🎨');

            return `
                <div class="theme-market-card ${isCurrentActive ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}" data-theme-id="${safeId}" role="button" tabindex="0">
                    <div class="theme-card-banner">
                        <span class="theme-card-banner-placeholder">${safeIcon}</span>
                        ${isCurrentActive ? '<span class="theme-active-badge">Kullanımda</span>' : ''}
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

        // Kart tıklamaları: sahip olunanda taslak seçimi, sahip olunmayanda detay ekranı
        this.gridEl.querySelectorAll('.theme-market-card').forEach(card => {
            card.onclick = () => {
                const themeId = card.dataset.themeId;
                const theme = this.themesCatalog.find(t => t.id === themeId);
                if (!theme) return;

                const isOwned = this.userInventory.has(theme.id) || theme.id === activeThemeId;
                if (isUserOwner && isOwned) {
                    this.selectedOwnedThemeId = theme.id;
                    this.gridEl.querySelectorAll('.theme-market-card').forEach(c => {
                        c.classList.toggle('is-selected', c.dataset.themeId === theme.id);
                    });
                    if (typeof Onboarding !== 'undefined' && typeof Onboarding.onThemeSelectedInMarket === 'function') {
                        Onboarding.onThemeSelectedInMarket();
                    }
                    return;
                }

                this.detayGoster(theme);
            };
        });
    },

    detayGoster(theme) {
        if (!this.catalogViewEl || !this.detailViewEl || !this.detailBodyEl) return;

        const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
        const isLanding = typeof KULLANICI_ADI === 'undefined' || !KULLANICI_ADI;
        const isOwned = this.userInventory.has(theme.id);
        const isFree = Number(theme.price_cents || 0) === 0;

        // Kullanıcı sahip olduğu bir temada detay açmak isterse Görünüm modalına yönlendir
        if (isUserOwner && isOwned) {
            this.kapat({ skipReturn: true });
            if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
                EditManager.Appearance.ac();
                EditManager.Appearance.temaSec(theme.id);
            }
            return;
        }

        this.selectedTheme = theme;
        this.catalogViewEl.style.display = 'none';
        this.detailViewEl.style.display = 'flex';

        const currentActiveTheme = this.getActiveThemeId();
        const isCurrentActive = currentActiveTheme === theme.id;

        let actionBtnHtml = '';

        if (isCurrentActive) {
            actionBtnHtml = `<button type="button" class="theme-detail-btn" style="background: rgba(255,255,255,0.08); color: var(--text-tertiary); cursor: default;" disabled>Kullanımda</button>`;
        } else if (isOwned) {
            actionBtnHtml = `<button type="button" class="theme-detail-btn" style="background: rgba(255,255,255,0.08); color: var(--text-tertiary); cursor: default;" disabled>Sahipsin</button>`;
        } else if (isFree) {
            actionBtnHtml = `<button type="button" class="theme-detail-btn is-buy" id="theme-btn-claim">Ücretsiz Al</button>`;
        } else {
            actionBtnHtml = `<button type="button" class="theme-detail-btn is-buy" id="theme-btn-buy">Satın Al — $${(theme.price_cents / 100).toFixed(2)}</button>`;
        }

        // Önizleme butonu giriş yapmış kullanıcılar için görünür (başka profildeyse kendi sayfasına dönme onayı ister)
        const isAuthenticated = (typeof aktifKullaniciOturumu !== 'undefined' && Boolean(aktifKullaniciOturumu)) && (typeof aktifKullaniciAdi !== 'undefined' && Boolean(aktifKullaniciAdi));
        const canPreview = isUserOwner ? !isLanding : isAuthenticated;
        const previewBtnHtml = canPreview ? `<button type="button" class="theme-detail-btn is-preview" id="theme-btn-preview">Canlı Önizle</button>` : '';

        const safeName = this.escapeHtml(theme.name);
        const safeDesc = this.escapeHtml(theme.description || '');
        const safeIcon = this.escapeHtml(theme.banner_icon || '🎨');

        this.detailBodyEl.innerHTML = `
            <div class="theme-detail-hero">
                <span style="font-size: 3.5rem;">${safeIcon}</span>
            </div>
            <div class="theme-detail-meta">
                <h3 class="theme-detail-title">${safeName}</h3>
                <span class="theme-card-price ${isOwned || isFree ? 'is-free' : ''}">
                    ${isCurrentActive ? 'Kullanımda' : (isOwned ? 'Sahipsin' : (isFree ? 'Ücretsiz' : `$${(Number(theme.price_cents || 0) / 100).toFixed(2)}`))}
                </span>
            </div>
            <p class="theme-detail-desc">${safeDesc}</p>
            <div class="theme-detail-actions">
                ${previewBtnHtml}
                ${actionBtnHtml}
            </div>
        `;

        // Aksiyon Butonları Bağlantıları
        const previewBtn = document.getElementById('theme-btn-preview');
        const claimBtn = document.getElementById('theme-btn-claim');
        const buyBtn = document.getElementById('theme-btn-buy');

        if (previewBtn) {
            previewBtn.onclick = async () => {
                if (!(typeof isOwner !== 'undefined' && isOwner) && typeof aktifKullaniciAdi !== 'undefined' && aktifKullaniciAdi) {
                    const onay = await this.onayKutusuGoster(
                        'Kendi Sayfana Dön',
                        `"${theme.name}" temasını canlı önizlemek için kendi sayfana dönmek ister misin?`,
                        'Sayfama Dön'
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
        }

        if (claimBtn) {
            claimBtn.onclick = () => this.satinAl(theme);
        }

        if (buyBtn) {
            buyBtn.onclick = () => this.satinAl(theme);
        }
    },

    onayKutusuGoster(baslik, aciklama, onayMetni = 'Onayla') {
        return new Promise((resolve) => {
            let modal = document.getElementById('nook-market-confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'nook-market-confirm-modal';
                modal.className = 'nook-confirm-modal';
                modal.innerHTML = `
                    <div class="nook-confirm-backdrop"></div>
                    <div class="nook-confirm-panel" role="dialog" aria-modal="true">
                        <div class="nook-confirm-icon">
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </div>
                        <div>
                            <h3 class="nook-confirm-title"></h3>
                            <p class="nook-confirm-desc"></p>
                        </div>
                        <div class="nook-confirm-actions">
                            <button type="button" class="nook-confirm-btn is-cancel">İptal</button>
                            <button type="button" class="nook-confirm-btn is-confirm"></button>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);
            }

            const titleEl = modal.querySelector('.nook-confirm-title');
            const descEl = modal.querySelector('.nook-confirm-desc');
            const confirmBtn = modal.querySelector('.nook-confirm-btn.is-confirm');
            const cancelBtn = modal.querySelector('.nook-confirm-btn.is-cancel');
            const backdrop = modal.querySelector('.nook-confirm-backdrop');

            if (titleEl) titleEl.textContent = baslik;
            if (descEl) descEl.textContent = aciklama;
            if (confirmBtn) confirmBtn.textContent = onayMetni;

            const closeWith = (result) => {
                modal.classList.remove('is-open');
                if (confirmBtn) confirmBtn.onclick = null;
                if (cancelBtn) cancelBtn.onclick = null;
                if (backdrop) backdrop.onclick = null;
                resolve(result);
            };

            if (confirmBtn) confirmBtn.onclick = () => closeWith(true);
            if (cancelBtn) cancelBtn.onclick = () => closeWith(false);
            if (backdrop) backdrop.onclick = () => closeWith(false);

            modal.classList.add('is-open');
        });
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

        // Modalı uyarısız kapat ki kullanıcı kartı tam görebilsin
        await this.kapat({ force: true });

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
            const titleEl = document.getElementById('preview-bar-theme-name');
            const actionBtn = document.getElementById('preview-btn-action');
            const actionTextEl = document.getElementById('preview-btn-action-text');
            const cancelBtn = document.getElementById('preview-btn-cancel');
            const cancelTextEl = document.getElementById('preview-btn-cancel-text');

            if (titleEl) {
                titleEl.textContent = theme.name || 'Tema';
            }

            if (cancelTextEl) {
                cancelTextEl.textContent = isOwnedEdit ? 'İptal' : 'Geri Dön';
            }
            if (cancelBtn) {
                cancelBtn.onclick = () => this.onizlemeyiBitir(true, { returnToMarket: true, selectedThemeId: theme.id });
            }

            if (actionBtn) {
                const isFree = Number(theme.price_cents || 0) === 0;
                if (isOwned) {
                    if (actionTextEl) actionTextEl.textContent = 'Kaydet';
                    else actionBtn.textContent = 'Kaydet';
                    actionBtn.className = 'theme-preview-btn is-action';
                    actionBtn.onclick = () => this.onizlemeyiKaydet(theme);
                } else if (isFree) {
                    if (actionTextEl) actionTextEl.textContent = 'Ücretsiz Al';
                    else actionBtn.textContent = 'Ücretsiz Al';
                    actionBtn.className = 'theme-preview-btn is-action';
                    actionBtn.onclick = () => this.satinAl(theme);
                } else {
                    const label = `Satın Al ($${(Number(theme.price_cents || 0) / 100).toFixed(2)})`;
                    if (actionTextEl) actionTextEl.textContent = label;
                    else actionBtn.textContent = label;
                    actionBtn.className = 'theme-preview-btn is-action';
                    actionBtn.onclick = () => this.satinAl(theme);
                }
            }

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
                        const themeDot = document.getElementById('nav-theme-dot');
                        if (themeDot) themeDot.style.background = nextColor;
                    }
                });
            }

            this.previewBarEl.style.display = 'block';
        }

        if (typeof Onboarding !== 'undefined' && typeof Onboarding.onThemePreviewStarted === 'function') {
            Onboarding.onThemePreviewStarted();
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
        if (typeof kartVerisi !== 'undefined' && kartVerisi) {
            if (!kartVerisi.theme_config) kartVerisi.theme_config = {};
            kartVerisi.theme_config.theme_id = chosen.themeId;
            kartVerisi.theme_config.primary_color = chosen.color;
            kartVerisi.theme_config.preset = savedMode;
            if ('palette_id' in kartVerisi.theme_config) delete kartVerisi.theme_config.palette_id;
            if ('color_mode' in kartVerisi.theme_config) delete kartVerisi.theme_config.color_mode;
        }

        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;
        if (client && typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id) {
            try {
                const { error } = await client
                    .from('profiles')
                    .update({ theme_config: kartVerisi.theme_config })
                    .eq('auth_id', aktifKullaniciOturumu.user.id);
                if (error) throw error;

                if (typeof EditManager !== 'undefined' && EditManager.state?.orijinalVeri) {
                    if (!EditManager.state.orijinalVeri.theme_config) EditManager.state.orijinalVeri.theme_config = {};
                    EditManager.state.orijinalVeri.theme_config.theme_id = chosen.themeId;
                    EditManager.state.orijinalVeri.theme_config.primary_color = chosen.color;
                    EditManager.state.orijinalVeri.theme_config.preset = savedMode;
                    if ('palette_id' in EditManager.state.orijinalVeri.theme_config) {
                        delete EditManager.state.orijinalVeri.theme_config.palette_id;
                    }
                    if ('color_mode' in EditManager.state.orijinalVeri.theme_config) {
                        delete EditManager.state.orijinalVeri.theme_config.color_mode;
                    }
                }

                if (typeof ThemeManager !== 'undefined' && typeof ThemeManager.clearVisitorModeOverride === 'function') {
                    ThemeManager.clearVisitorModeOverride(kartVerisi.kullanici_adi);
                }

                if (typeof yerelOnbellekKaydet === 'function') {
                    yerelOnbellekKaydet(kartVerisi);
                }

                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster('Görünüm ayarları kaydedildi!', 3000, 'success');
                }
            } catch (err) {
                console.error('[ThemeMarket] Görünüm kaydedilemedi:', err);
                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster('Görünüm kaydedilemedi: ' + (err.message || 'Hata'), 4000, 'error');
                }
            }
        }

        // Sayfa sahibi modunu eksiksiz geri aç (modalı açmadan doğrudan sayfada kal)
        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
            EditManager.Appearance.unfreezeEditMode();
        }

        if (typeof ThemeManager !== 'undefined') {
            await ThemeManager.applyTheme(chosen.themeId, {
                fontUrl: theme?.font_url || theme?.fontUrl,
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
            const themeDot = document.getElementById('nav-theme-dot');
            if (themeDot && origColor) themeDot.style.background = origColor;
        }

        this.originalThemeId = null;
        this._originalSnapshot = null;

        if (options.returnToMarket) {
            await this.ac({ selectedThemeId: options.selectedThemeId });
        }
    },

    /**
     * Gumroad Satın Alma / $0 Sipariş Yönlendirmesi
     */
    satinAl(theme) {
        if (!theme?.checkout_url) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('Bu tema için ödeme bağlantısı henüz tanımlanmamış.', 3500, 'warning');
            }
            return;
        }
        const checkoutUrl = this.satinAlmaLinkiniUret(theme.checkout_url, theme.id);
        if (checkoutUrl) {
            window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
            this._bekleyenOdemeTakibiBaslat(theme);
        }
    },

    _bekleyenOdemeTakibiBaslat(theme) {
        if (!theme?.id) return;
        this._bekleyenOdemeTakibiTemizle();
        this._pendingCheckoutTheme = theme;

        let retryTimer = null;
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
                    if (this.detailViewEl && this.detailViewEl.style.display !== 'none' && this.selectedTheme?.id === theme.id) {
                        this.detayGoster(theme);
                    }
                    if (typeof window.toastBildirimiGoster === 'function') {
                        window.toastBildirimiGoster(`"${theme.name}" teması envanterine eklendi!`, 3500, 'success');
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

        this._cleanupCheckoutListeners = () => {
            window.removeEventListener('focus', onReturn);
            document.removeEventListener('visibilitychange', onVisibility);
            if (retryTimer) {
                clearTimeout(retryTimer);
                retryTimer = null;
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
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster("Satın alabilmek için lütfen giriş yapın.", 3500, 'warning');
            } else {
                alert("Satın alabilmek için lütfen giriş yapın.");
            }
            return null;
        }

        const userId = aktifKullaniciOturumu.user.id;
        const url = new URL(checkoutBaseUrl);
        url.searchParams.set('user_id', userId);
        url.searchParams.set('theme_id', themeId);
        
        return url.toString();
    },

    async temayiUygula(theme) {
        // Güvenlik: Sadece sayfa sahibi kendi profilindeyken tema uygulayabilir!
        if (typeof isOwner === 'undefined' || !isOwner || !aktifKullaniciOturumu?.user?.id) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster("Tema sadece profil sahibi tarafından uygulanabilir.", 3500, 'warning');
            }
            return;
        }

        try {
            const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;

            if (client) {
                const currentConfig = kartVerisi.theme_config || {};
                const newConfig = { ...currentConfig, theme_id: theme.id };

                const { error } = await client
                    .from('profiles')
                    .update({ theme_config: newConfig })
                    .eq('auth_id', aktifKullaniciOturumu.user.id);

                if (error) {
                    throw error;
                }

                kartVerisi.theme_config = newConfig;

                // EditManager state'ini eşitle
                if (typeof EditManager !== 'undefined' && EditManager.state && EditManager.state.orijinalVeri) {
                    EditManager.state.orijinalVeri.theme_config = JSON.parse(JSON.stringify(newConfig));
                }
            }

            // Temayı uygula
            if (typeof ThemeManager !== 'undefined') {
                await ThemeManager.applyTheme(theme.id, { 
                    fontUrl: theme.font_url || theme.fontUrl,
                    primaryColor: kartVerisi?.theme_config?.primary_color,
                    colorMode: (kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark'
                });
            }

            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(`"${theme.name}" teması profilinize uygulandı!`, 3000, 'success');
            }

            this.kapat();
        } catch (err) {
            console.error('[ThemeMarket] Tema kaydedilemedi:', err);
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster("Tema uygulanamadı: " + (err.message || "Hata"), 4000, 'error');
            }
        }
    }
};

window.ThemeMarket = ThemeMarket;
