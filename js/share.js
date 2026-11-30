/**
 * Nook — ShareManager (Hızlı Paylaşım & Temalı QR Kartı Motoru)
 * Her zaman o an aktif olarak görüntülenen profilin bağlantısını paylaşır.
 */

const ShareManager = {
    QR_LIB_URL: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js',
    modalEl: null,
    urlInputEl: null,
    handleEl: null,
    copyBtnEl: null,
    downloadBtnEl: null,
    nativeBtnEl: null,
    actionsRowEl: null,
    canvasEl: null,
    statusEl: null,
    _copyResetTimer: null,
    _qrLibPromise: null,
    _initialized: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;

        this.modalEl = document.getElementById('share-profile-modal');
        this.urlInputEl = document.getElementById('share-url-input');
        this.handleEl = document.getElementById('share-profile-handle');
        this.copyBtnEl = document.getElementById('share-copy-url-btn');
        this.downloadBtnEl = document.getElementById('share-download-qr-btn');
        this.nativeBtnEl = document.getElementById('share-native-btn');
        this.actionsRowEl = document.getElementById('share-actions-row');
        this.canvasEl = document.getElementById('share-qr-canvas');
        this.statusEl = document.getElementById('share-qr-status');

        const navShareBtn = document.getElementById('nav-share-btn');
        const closeBtn = document.getElementById('share-profile-close-btn');
        const backdrop = document.getElementById('share-profile-backdrop');

        if (navShareBtn) {
            navShareBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.ac();
            });
        }

        if (closeBtn) closeBtn.addEventListener('click', () => this.kapat());
        if (backdrop) backdrop.addEventListener('click', () => this.kapat());

        if (this.copyBtnEl) {
            this.copyBtnEl.addEventListener('click', () => this.linkiKopyala());
        }

        if (this.downloadBtnEl) {
            this.downloadBtnEl.addEventListener('click', () => this.qrIndir());
        }

        if (this.nativeBtnEl) {
            const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
            this.nativeBtnEl.style.display = supportsNativeShare ? 'inline-flex' : 'none';
            this.nativeBtnEl.addEventListener('click', () => this.yerelPaylas());
        }

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modalEl && this.modalEl.classList.contains('is-open')) {
                this.kapat();
            }
        });

        const refreshIfOpen = () => {
            if (this.modalEl && this.modalEl.classList.contains('is-open')) {
                this.qrCiz();
            }
        };
        window.addEventListener('nook:theme-applied', refreshIfOpen);
        window.addEventListener('nook:theme-cleared', refreshIfOpen);
        window.addEventListener('nook:mode-changed', refreshIfOpen);
    },

    getViewedUsername() {
        const fromUrl = (typeof KULLANICI_ADI !== 'undefined' && KULLANICI_ADI) ? String(KULLANICI_ADI).trim() : '';
        if (fromUrl) return fromUrl;
        const fromData = (typeof kartVerisi !== 'undefined' && kartVerisi?.kullanici_adi) ? String(kartVerisi.kullanici_adi).trim() : '';
        return fromData || null;
    },

    getViewedProfileUrl() {
        const username = this.getViewedUsername();
        if (!username) return window.location.href;
        if (typeof buildProfileUrl === 'function') {
            return buildProfileUrl(username);
        }
        return `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(username)}`;
    },

    async ac() {
        if (!this.modalEl) return;
        const username = this.getViewedUsername();
        const url = this.getViewedProfileUrl();

        if (this.handleEl) {
            this.handleEl.textContent = username ? `@${username}` : 'Nook';
        }
        if (this.urlInputEl) {
            this.urlInputEl.value = url;
        }
        this._resetCopyButton();
        this.modalEl.classList.add('is-open');
        await this.qrCiz();
    },

    kapat() {
        if (!this.modalEl) return;
        this.modalEl.classList.remove('is-open');
        this._resetCopyButton();
    },

    _resetCopyButton() {
        if (this._copyResetTimer) {
            clearTimeout(this._copyResetTimer);
            this._copyResetTimer = null;
        }
        if (this.copyBtnEl) {
            this.copyBtnEl.textContent = 'Kopyala';
            this.copyBtnEl.classList.remove('is-copied');
        }
    },

    _ensureQrLib() {
        if (typeof window.qrcode === 'function') {
            return Promise.resolve(window.qrcode);
        }
        if (this._qrLibPromise) {
            return this._qrLibPromise;
        }
        this._qrLibPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = this.QR_LIB_URL;
            script.async = true;
            script.onload = () => {
                if (typeof window.qrcode === 'function') {
                    resolve(window.qrcode);
                } else {
                    this._qrLibPromise = null;
                    reject(new Error('QR kütüphanesi başlatılamadı'));
                }
            };
            script.onerror = () => {
                this._qrLibPromise = null;
                reject(new Error('QR kütüphanesi yüklenemedi'));
            };
            document.head.appendChild(script);
        });
        return this._qrLibPromise;
    },

    _resolveThemeColors() {
        const isLight = document.documentElement.getAttribute('data-mode') === 'light';
        const cardFront = document.querySelector('.card-front');
        const rootStyle = getComputedStyle(document.documentElement);

        let cardBg = cardFront ? getComputedStyle(cardFront).backgroundColor : '';
        if (!cardBg || cardBg === 'rgba(0, 0, 0, 0)' || cardBg === 'transparent') {
            cardBg = isLight ? '#fafbfe' : '#0b0d12';
        }

        const rawAccent = rootStyle.getPropertyValue('--accent-color').trim() || '#3b5bdb';
        const rawContrast = rootStyle.getPropertyValue('--accent-contrast').trim() || '#ffffff';

        const parseRgb = (colorStr) => {
            const probe = document.createElement('span');
            probe.style.color = colorStr;
            probe.style.display = 'none';
            document.body.appendChild(probe);
            const resolved = getComputedStyle(probe).color;
            probe.remove();
            const m = resolved.match(/\d+/g);
            return m ? m.slice(0, 3).map(Number) : [59, 91, 219];
        };

        const getLum = ([r, g, b]) => {
            const lin = (c) => {
                const v = c / 255;
                return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        };

        const accentRgb = parseRgb(rawAccent);
        const bgRgb = parseRgb(cardBg);
        const accentLum = getLum(accentRgb);
        const bgLum = getLum(bgRgb);
        const contrastRatio = (Math.max(accentLum, bgLum) + 0.05) / (Math.min(accentLum, bgLum) + 0.05);

        const inkColor = isLight ? '#0f172a' : '#f8fafc';
        const finderColor = contrastRatio >= 2.2 ? `rgb(${accentRgb.join(',')})` : inkColor;
        const badgeBg = `rgb(${accentRgb.join(',')})`;
        const badgeFg = rawContrast;
        const subText = isLight ? 'rgba(15, 23, 42, 0.56)' : 'rgba(248, 250, 252, 0.56)';
        const borderColor = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';

        return {
            isLight,
            cardBg: `rgb(${bgRgb.join(',')})`,
            inkColor,
            finderColor,
            badgeBg,
            badgeFg,
            subText,
            borderColor,
            accentGlow: `rgba(${accentRgb.join(',')}, ${isLight ? 0.14 : 0.22})`
        };
    },

    _roundRectPath(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    },

    _drawFinderPattern(ctx, x, y, modSize, finderColor, cardBg) {
        const outer = 7 * modSize;
        const mid = 5 * modSize;
        const inner = 3 * modSize;

        ctx.fillStyle = finderColor;
        this._roundRectPath(ctx, x, y, outer, outer, modSize * 1.6);
        ctx.fill();

        ctx.fillStyle = cardBg;
        this._roundRectPath(ctx, x + modSize, y + modSize, mid, mid, modSize * 1.1);
        ctx.fill();

        ctx.fillStyle = finderColor;
        this._roundRectPath(ctx, x + 2 * modSize, y + 2 * modSize, inner, inner, modSize * 0.7);
        ctx.fill();
    },

    async qrCiz() {
        if (!this.canvasEl) return;

        if (this.downloadBtnEl) this.downloadBtnEl.disabled = true;
        if (this.statusEl) {
            this.statusEl.textContent = 'QR oluşturuluyor...';
            this.statusEl.style.display = 'flex';
        }

        try {
            const qrcodeFactory = await this._ensureQrLib();
            const url = this.getViewedProfileUrl();
            const username = this.getViewedUsername();
            const qr = qrcodeFactory(0, 'H');
            qr.addData(url);
            qr.make();

            const count = qr.getModuleCount();
            const canvas = this.canvasEl;
            const W = canvas.width;
            const H = canvas.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const colors = this._resolveThemeColors();
            ctx.clearRect(0, 0, W, H);

            // 1. Mini Kart Zemini ve Çerçeve
            ctx.fillStyle = colors.cardBg;
            this._roundRectPath(ctx, 2, 2, W - 4, H - 4, 32);
            ctx.fill();

            // Üstten hafif tema parıltısı
            const grad = ctx.createRadialGradient(W / 2, 0, 10, W / 2, 0, W * 0.85);
            grad.addColorStop(0, colors.accentGlow);
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            this._roundRectPath(ctx, 2, 2, W - 4, H - 4, 32);
            ctx.fill();

            ctx.strokeStyle = colors.borderColor;
            ctx.lineWidth = 3;
            this._roundRectPath(ctx, 2, 2, W - 4, H - 4, 32);
            ctx.stroke();

            // 2. QR Alanı Geometrisi (Quiet zone dahil)
            const qrBoxSize = 424;
            const qrStartX = (W - qrBoxSize) / 2;
            const qrStartY = 56;
            const modSize = qrBoxSize / count;

            const isFinder = (r, c) => (
                (r < 7 && c < 7) ||
                (r < 7 && c >= count - 7) ||
                (r >= count - 7 && c < 7)
            );

            // Ortadaki N rozeti için güvenli boşluk
            const centerModules = Math.ceil(count * 0.22);
            const centerMin = Math.floor((count - centerModules) / 2);
            const centerMax = centerMin + centerModules - 1;
            const isCenterBadge = (r, c) => (r >= centerMin && r <= centerMax && c >= centerMin && c <= centerMax);

            // 3. Veri Modülleri (Yüksek kontrast)
            ctx.fillStyle = colors.inkColor;
            const dotSize = modSize * 0.86;
            const dotOffset = (modSize - dotSize) / 2;
            for (let r = 0; r < count; r++) {
                for (let c = 0; c < count; c++) {
                    if (isFinder(r, c) || isCenterBadge(r, c)) continue;
                    if (qr.isDark(r, c)) {
                        this._roundRectPath(
                            ctx,
                            qrStartX + c * modSize + dotOffset,
                            qrStartY + r * modSize + dotOffset,
                            dotSize,
                            dotSize,
                            dotSize * 0.3
                        );
                        ctx.fill();
                    }
                }
            }

            // 4. 3 Köşe Odak Karesi (Tema vurgu rengi)
            this._drawFinderPattern(ctx, qrStartX, qrStartY, modSize, colors.finderColor, colors.cardBg);
            this._drawFinderPattern(ctx, qrStartX + (count - 7) * modSize, qrStartY, modSize, colors.finderColor, colors.cardBg);
            this._drawFinderPattern(ctx, qrStartX, qrStartY + (count - 7) * modSize, modSize, colors.finderColor, colors.cardBg);

            // 5. Ortadaki Nook Rozeti
            const badgeSize = Math.round(centerModules * modSize * 0.84);
            const badgeX = W / 2 - badgeSize / 2;
            const badgeY = qrStartY + qrBoxSize / 2 - badgeSize / 2;

            ctx.fillStyle = colors.cardBg;
            this._roundRectPath(ctx, badgeX - 6, badgeY - 6, badgeSize + 12, badgeSize + 12, 18);
            ctx.fill();

            ctx.fillStyle = colors.badgeBg;
            this._roundRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 14);
            ctx.fill();

            ctx.fillStyle = colors.badgeFg;
            ctx.font = `800 ${Math.round(badgeSize * 0.56)}px Montserrat, -apple-system, BlinkMacSystemFont, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('N', W / 2, badgeY + badgeSize / 2 + 2);

            // 6. Alt İmza (@kullanici & nookhub.space)
            ctx.fillStyle = colors.inkColor;
            ctx.font = '700 28px Montserrat, -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(username ? `@${username}` : 'Nook', W / 2, 558);

            ctx.fillStyle = colors.subText;
            ctx.font = '500 18px "Roboto Mono", ui-monospace, monospace';
            ctx.fillText('nookhub.space', W / 2, 594);

            if (this.statusEl) this.statusEl.style.display = 'none';
            if (this.downloadBtnEl) this.downloadBtnEl.disabled = false;
        } catch (err) {
            console.warn('[ShareManager] QR üretilemedi:', err);
            if (this.statusEl) {
                this.statusEl.textContent = 'QR kod şu an yüklenemedi.';
                this.statusEl.style.display = 'flex';
            }
        }
    },

    qrIndir() {
        if (!this.canvasEl) return;
        const username = this.getViewedUsername() || 'profil';
        try {
            const dataUrl = this.canvasEl.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `nook-${username}-qr.png`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            link.remove();
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('QR kartı indirildi!', 2500, 'success');
            }
        } catch (err) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('QR indirilemedi.', 3000, 'warning');
            }
        }
    },

    async linkiKopyala() {
        const url = this.getViewedProfileUrl();
        try {
            await navigator.clipboard.writeText(url);
            if (this.copyBtnEl) {
                this.copyBtnEl.textContent = 'Kopyalandı';
                this.copyBtnEl.classList.add('is-copied');
                if (this._copyResetTimer) clearTimeout(this._copyResetTimer);
                this._copyResetTimer = setTimeout(() => this._resetCopyButton(), 2000);
            }
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('Profil bağlantısı panoya kopyalandı!', 2800, 'success');
            }
        } catch (err) {
            if (this.urlInputEl) {
                this.urlInputEl.focus();
                this.urlInputEl.select();
            }
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster('Bağlantı kopyalanamadı, lütfen seçili alanı kopyalayın.', 3000, 'warning');
            }
        }
    },

    async yerelPaylas() {
        if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
        const username = this.getViewedUsername();
        const url = this.getViewedProfileUrl();
        const title = username ? `@${username} — Nook` : 'Nook';

        try {
            await navigator.share({
                title,
                text: username ? `@${username} Nook profilini incele` : 'Nook profilini incele',
                url
            });
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }
};

window.ShareManager = ShareManager;
