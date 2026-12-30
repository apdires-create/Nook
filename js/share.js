/**
 * Nook — ShareManager (Hızlı Paylaşım & Temalı QR Kartı Motoru)
 * Her zaman o an aktif olarak görüntülenen profilin bağlantısını paylaşır.
 */

const _shareT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

const ShareManager = {
    QR_LIB_URL: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js',
    QR_LIB_SRI: 'sha384-lQXOAyZwHXE55JFyrOMB7nY2Wv+m5ZWNtJcHrd1rceRQXAYNLak8ukN5TjBTcIwz',
    modalEl: null,
    urlInputEl: null,
    handleEl: null,
    copyBtnEl: null,
    downloadBtnEl: null,
    nativeBtnEl: null,
    actionsRowEl: null,
    qrWrapEl: null,
    qrTipEl: null,
    canvasEl: null,
    statusEl: null,
    _copyResetTimer: null,
    _qrTipResetTimer: null,
    _qrLibPromise: null,
    _isQrReady: false,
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
        this.qrWrapEl = document.getElementById('share-qr-card-wrap');
        this.qrTipEl = document.getElementById('share-qr-cursor-tip');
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

        if (this.canvasEl) {
            this.canvasEl.addEventListener('click', () => this.qrKopyala());
            this.canvasEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.qrKopyala();
                }
            });

            const updateTipPos = (e) => {
                if (!this.qrTipEl || !this._isQrReady) return;
                const tipW = this.qrTipEl.offsetWidth || 140;
                const tipH = this.qrTipEl.offsetHeight || 28;
                const x = Math.min(e.clientX + 14, window.innerWidth - tipW - 12);
                const y = Math.min(e.clientY + 14, window.innerHeight - tipH - 12);
                this.qrTipEl.style.left = `${x}px`;
                this.qrTipEl.style.top = `${y}px`;
                this.qrTipEl.classList.add('is-visible');
            };

            this.canvasEl.addEventListener('mouseenter', updateTipPos);
            this.canvasEl.addEventListener('mousemove', updateTipPos);
            this.canvasEl.addEventListener('mouseleave', () => {
                if (this.qrTipEl) this.qrTipEl.classList.remove('is-visible');
            });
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
        if (typeof Onboarding !== 'undefined' && typeof Onboarding.onShareOpened === 'function') {
            Onboarding.onShareOpened();
        }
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
            this.copyBtnEl.textContent = _shareT('common.copy', 'Kopyala');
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
            script.integrity = this.QR_LIB_SRI;
            script.crossOrigin = 'anonymous';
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

        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = 1;
        sampleCanvas.height = 1;
        const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

        const parseRgb = (colorStr, fallbackRgb) => {
            if (!sampleCtx || !colorStr) return fallbackRgb;
            sampleCtx.clearRect(0, 0, 1, 1);
            sampleCtx.fillStyle = `rgb(${fallbackRgb.join(',')})`;
            sampleCtx.fillStyle = colorStr;
            sampleCtx.fillRect(0, 0, 1, 1);
            const data = sampleCtx.getImageData(0, 0, 1, 1).data;
            return [data[0], data[1], data[2]];
        };

        const accentRgb = parseRgb(rawAccent, [59, 91, 219]);
        const bgRgb = parseRgb(cardBg, isLight ? [250, 251, 254] : [11, 13, 18]);

        const inkColor = isLight ? '#0f172a' : '#f8fafc';
        const accentColor = `rgb(${accentRgb.join(',')})`;
        const finderColor = inkColor;
        const badgeBg = accentColor;
        const badgeFg = rawContrast;
        const subText = isLight ? 'rgba(15, 23, 42, 0.56)' : 'rgba(248, 250, 252, 0.56)';
        const borderColor = `rgba(${accentRgb.join(',')}, ${isLight ? 0.45 : 0.55})`;

        return {
            isLight,
            cardBg: `rgb(${bgRgb.join(',')})`,
            inkColor,
            finderColor,
            badgeBg,
            badgeFg,
            subText,
            borderColor,
            accentGlow: `rgba(${accentRgb.join(',')}, ${isLight ? 0.08 : 0.14})`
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
            this.statusEl.textContent = _shareT('share.qrGenerating', 'QR oluşturuluyor...');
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

            // 1. Mini Kart Zemini ve Accent Kenar Çerçevesi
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
            this._isQrReady = true;
        } catch (err) {
            this._isQrReady = false;
            console.warn('[ShareManager] QR üretilemedi:', err);
            if (this.statusEl) {
                this.statusEl.textContent = _shareT('share.qrLoadError', 'QR kod şu an yüklenemedi.');
                this.statusEl.style.display = 'flex';
            }
        }
    },

    async qrKopyala() {
        if (!this.canvasEl || !this._isQrReady) return;
        if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem === 'undefined') {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.clipboardUnsupported', 'Tarayıcınız görsel kopyalamayı desteklemiyor, QR İndir butonunu kullanabilirsiniz.'), 3200, 'warning');
            }
            return;
        }

        try {
            const blobPromise = new Promise((resolve, reject) => {
                this.canvasEl.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('QR görseli oluşturulamadı'));
                }, 'image/png');
            });

            await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blobPromise })
            ]);

            const hasHoverTip = Boolean(
                this.qrTipEl &&
                window.matchMedia &&
                window.matchMedia('(hover: hover) and (pointer: fine)').matches
            );

            if (hasHoverTip) {
                this.qrTipEl.textContent = _shareT('share.copiedCheck', 'Kopyalandı ✓');
                this.qrTipEl.classList.add('is-copied');
                if (this._qrTipResetTimer) clearTimeout(this._qrTipResetTimer);
                this._qrTipResetTimer = setTimeout(() => {
                    if (this.qrTipEl) {
                        this.qrTipEl.textContent = _shareT('share.cursorTip', 'Kopyalamak için tıkla');
                        this.qrTipEl.classList.remove('is-copied');
                    }
                }, 1600);
            } else if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.qrCopied', 'QR görseli panoya kopyalandı!'), 2600, 'success');
            }
        } catch (err) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.qrCopyError', 'QR görseli kopyalanamadı.'), 2800, 'warning');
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
                window.toastBildirimiGoster(_shareT('share.qrDownloaded', 'QR kartı indirildi!'), 2500, 'success');
            }
        } catch (err) {
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.qrDownloadError', 'QR indirilemedi.'), 3000, 'warning');
            }
        }
    },

    async linkiKopyala() {
        const url = this.getViewedProfileUrl();
        try {
            await navigator.clipboard.writeText(url);
            if (this.copyBtnEl) {
                this.copyBtnEl.textContent = _shareT('share.copied', 'Kopyalandı');
                this.copyBtnEl.classList.add('is-copied');
                if (this._copyResetTimer) clearTimeout(this._copyResetTimer);
                this._copyResetTimer = setTimeout(() => this._resetCopyButton(), 2000);
            }
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.linkCopied', 'Profil bağlantısı panoya kopyalandı!'), 2800, 'success');
            }
        } catch (err) {
            if (this.urlInputEl) {
                this.urlInputEl.focus();
                this.urlInputEl.select();
            }
            if (typeof window.toastBildirimiGoster === 'function') {
                window.toastBildirimiGoster(_shareT('share.linkCopyError', 'Bağlantı kopyalanamadı, lütfen seçili alanı kopyalayın.'), 3000, 'warning');
            }
        }
    },

    async yerelPaylas() {
        if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
        const username = this.getViewedUsername();
        const url = this.getViewedProfileUrl();
        const title = username ? `@${username} — Nook` : 'Nook';
        const text = username
            ? _shareT('share.nativeTextUser', '@{user} Nook profilini incele').replace('{user}', username)
            : _shareT('share.nativeTextGeneric', 'Nook profilini incele');

        try {
            await navigator.share({
                title,
                text,
                url
            });
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }
};

window.ShareManager = ShareManager;
