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
    selectedTheme: null,
    userInventory: new Set(['default']), // Varsayılan temaya herkes sahiptir

    // Merkezi ThemeManager kayıt defterinden başlatılan katalog (DB verisiyle güncellenir)
    themesCatalog: (typeof ThemeManager !== 'undefined' && typeof ThemeManager.getThemeCatalog === 'function')
        ? ThemeManager.getThemeCatalog({ excludeDefault: true })
        : [
            {
                id: 'obsidian-minimal',
                name: 'Obsidian Minimal',
                description: 'Mat siyah zemin, monokrom tipografi, keskin hatlar ve lüks editoryal kart estetiği.',
                price_cents: 500,
                is_active: true,
                checkout_url: 'https://apdires.gumroad.com/l/obsidian-minimal',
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
        this.previewBarEl = document.getElementById('theme-preview-bar');

        if (!this.modalEl || !this.gridEl) return;

        // Top Nav Market Butonları (Hem Profil hem Landing)
        document.querySelectorAll('.nav-market-trigger-btn, #nav-market-trigger, #landing-market-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.ac();
            };
        });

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
            cancelPreviewBtn.onclick = () => this.onizlemeyiBitir();
        }

        // ESC tuşu ile kapatma
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (this.modalEl.classList.contains('is-open')) {
                    this.kapat();
                } else if (this.previewBarEl && this.previewBarEl.style.display !== 'none') {
                    this.onizlemeyiBitir();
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

    async ac() {
        if (!this.modalEl) return;
        this.katalogGoster();
        this.modalEl.classList.add('is-open');

        // Veritabanından güncel temaları ve kullanıcının envanterini yükle
        try {
            await this.temalariVeritabanindanYukle();
            await this.kullaniciEnvanteriniYukle();
            this.katalogCiz();
        } catch (e) {
            console.warn('[ThemeMarket] Katalog/Envanter yükleme hatası:', e);
            this.katalogCiz();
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

    kapat() {
        if (!this.modalEl) return;
        this.modalEl.classList.remove('is-open');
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

        // Giriş yapmış kullanıcının kendi aktif temasını belirle
        const activeThemeId = this.getActiveThemeId();

        // Sıralama: Kullanıcının kullandığı tema varsa EN YUKARI çıkar, yoksa standart sırada kalır
        const listToRender = [...this.themesCatalog].sort((a, b) => {
            if (a.id === activeThemeId) return -1;
            if (b.id === activeThemeId) return 1;
            return 0;
        });

        this.gridEl.innerHTML = listToRender.map(theme => {
            const isCurrentActive = (theme.id === activeThemeId);
            const isOwned = this.userInventory.has(theme.id);
            const isFree = theme.price_cents === 0;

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
                <div class="theme-market-card ${isCurrentActive ? 'is-active' : ''}" data-theme-id="${safeId}" role="button" tabindex="0">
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

        // Tıklayınca detay aç veya sahip olunan temada doğrudan Görünüm & Tema modalına yönlendir
        this.gridEl.querySelectorAll('.theme-market-card').forEach(card => {
            card.onclick = () => {
                const themeId = card.dataset.themeId;
                const theme = this.themesCatalog.find(t => t.id === themeId);
                if (!theme) return;

                const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
                const isOwned = this.userInventory.has(theme.id);

                // Kullanıcı envanterinde sahip olduğu bir temaya tıkladığında doğrudan Görünüm & Tema pop-up'ına yönlendir
                if (isUserOwner && isOwned) {
                    this.kapat();
                    if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
                        EditManager.Appearance.ac();
                        EditManager.Appearance.temaSec(theme.id);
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
            this.kapat();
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
            claimBtn.onclick = () => this.ucretsizAl(theme, { btnEl: claimBtn });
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
     * Canlı Önizleme Motoru
     * Kartın state'ini geçici olarak ezer ve yüzen önizleme barını açar
     */
    async onizlemeBaslat(theme) {
        if (!this.originalThemeId) {
            this.originalThemeId = kartVerisi?.theme_config?.theme_id || 'default';
        }

        // Modalı kapat ki kullanıcı kartı tam görebilsin
        this.kapat();

        // Kart düzenleme araçlarını dondur (inceleme modu)
        document.body.classList.add('is-theme-previewing');
        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
            EditManager.Appearance.freezeEditMode();
        }

        // Temayı geçici uygula
        const ownerMode = (kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark';
        const initialColor = kartVerisi?.theme_config?.primary_color || '#a855f7';
        this._previewState = { mode: ownerMode, color: initialColor };

        if (typeof ThemeManager !== 'undefined') {
            await ThemeManager.applyTheme(theme.id, {
                fontUrl: theme.font_url || theme.fontUrl,
                primaryColor: initialColor,
                colorMode: ownerMode,
                ignoreVisitorOverride: true
            });
        }

        // Yüzen Önizleme Barını Göster ve Güncelle
        if (this.previewBarEl) {
            const titleEl = document.getElementById('preview-bar-theme-name');
            const actionBtn = document.getElementById('preview-btn-action');
            const cancelBtn = document.getElementById('preview-btn-cancel');

            if (titleEl) {
                titleEl.textContent = `"${theme.name}" Önizleniyor`;
            }

            if (cancelBtn) {
                cancelBtn.onclick = () => this.onizlemeyiBitir(true);
            }

            if (actionBtn) {
                const isOwned = this.userInventory.has(theme.id);
                const isFree = Number(theme.price_cents || 0) === 0;
                if (isOwned) {
                    actionBtn.textContent = 'Görünümde Düzenle';
                    actionBtn.className = 'theme-preview-btn is-apply-action';
                    actionBtn.onclick = async () => {
                        const chosen = this._previewState ? { ...this._previewState } : null;
                        await this.onizlemeyiBitir(false);
                        if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
                            EditManager.Appearance.ac();
                            EditManager.Appearance.temaSec(theme.id);
                            if (chosen) {
                                EditManager.Appearance.modSec(chosen.mode, true);
                                EditManager.Appearance.renkSec(chosen.color, null, true);
                            }
                        }
                    };
                } else if (isFree) {
                    actionBtn.textContent = 'Ücretsiz Al';
                    actionBtn.className = 'theme-preview-btn is-action';
                    actionBtn.onclick = () => this.ucretsizAl(theme, { fromPreview: true, btnEl: actionBtn });
                } else {
                    actionBtn.textContent = `Satın Al ($${(Number(theme.price_cents || 0) / 100).toFixed(2)})`;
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
                    }
                });
            }

            this.previewBarEl.style.display = 'block';
        }

        if (typeof window.toastBildirimiGoster === 'function') {
            window.toastBildirimiGoster(`"${theme.name}" teması önizleniyor.`, 2500, 'info');
        }
    },

    /**
     * Önizleme Modundan Çıkış ve Eski Temaya Geri Dönüş
     */
    async onizlemeyiBitir(revertToOriginal = true) {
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

        if (revertToOriginal && this.originalThemeId) {
            if (typeof ThemeManager !== 'undefined') {
                const origTheme = this.themesCatalog.find(t => t.id === this.originalThemeId);
                await ThemeManager.applyTheme(this.originalThemeId, { 
                    fontUrl: origTheme?.font_url || origTheme?.fontUrl,
                    primaryColor: kartVerisi?.theme_config?.primary_color,
                    colorMode: (kartVerisi?.theme_config?.preset === 'light' || kartVerisi?.theme_config?.color_mode === 'light') ? 'light' : 'dark'
                });
            }
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster("Orijinal temaya dönüldü.", 2000, 'info');
            }
        }

        this.originalThemeId = null;
    },

    /**
     * Ücretsiz Temayı Supabase RPC ile Kullanıcı Envanterine Ekler
     */
    async ucretsizAl(theme, options = {}) {
        if (!theme?.id) return;

        const client = (typeof supabaseClient !== 'undefined' && supabaseClient) || null;
        const userId = (typeof aktifKullaniciOturumu !== 'undefined') ? aktifKullaniciOturumu?.user?.id : null;

        if (!client || !userId) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('Ücretsiz temayı eklemek için önce giriş yapmalısın.', 3000, 'info');
            }
            if (typeof AuthManager !== 'undefined' && typeof AuthManager.ac === 'function') {
                AuthManager.ac('login');
            } else {
                const authModal = document.getElementById('auth-modal');
                if (authModal) authModal.classList.add('is-open');
            }
            return;
        }

        const btn = options.btnEl || null;
        const prevText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Ekleniyor...';
        }

        try {
            const { error } = await client.rpc('claim_free_theme', { p_theme_id: theme.id });
            if (error) throw error;

            this.userInventory.add(theme.id);
            if (this.gridEl) {
                this.katalogCiz();
            }

            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(`"${theme.name}" teması kütüphanene eklendi!`, 3000, 'success');
            }

            if (options.fromPreview) {
                const chosen = this._previewState ? { ...this._previewState } : null;
                await this.onizlemeyiBitir(false);
                if (typeof EditManager !== 'undefined' && EditManager.Appearance) {
                    EditManager.Appearance.ac();
                    EditManager.Appearance.temaSec(theme.id);
                    if (chosen) {
                        EditManager.Appearance.modSec(chosen.mode, true);
                        EditManager.Appearance.renkSec(chosen.color, null, true);
                    }
                }
            } else {
                const isUserOwner = typeof isOwner !== 'undefined' && isOwner;
                if (isUserOwner && typeof EditManager !== 'undefined' && EditManager.Appearance) {
                    this.kapat();
                    EditManager.Appearance.ac();
                    EditManager.Appearance.temaSec(theme.id);
                } else {
                    this.detayGoster(theme);
                }
            }
        } catch (err) {
            console.error('[ThemeMarket] Ücretsiz tema eklenemedi:', err);
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('Tema eklenemedi: ' + (err.message || 'Bir hata oluştu'), 4000, 'error');
            }
            if (btn) {
                btn.disabled = false;
                btn.textContent = prevText || 'Ücretsiz Al';
            }
        }
    },

    /**
     * Gumroad Satın Alma Yönlendirmesi
     */
    satinAl(theme) {
        const checkoutUrl = this.satinAlmaLinkiniUret(theme.checkout_url || 'https://apdires.gumroad.com/l/obsidian-minimal', theme.id);
        if (checkoutUrl) {
            window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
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
