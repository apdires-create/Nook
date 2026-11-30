/**
 * Nook — ShareManager (Hızlı Paylaşım Motoru)
 * Her zaman o an aktif olarak görüntülenen profilin bağlantısını paylaşır.
 */

const ShareManager = {
    modalEl: null,
    urlInputEl: null,
    handleEl: null,
    copyBtnEl: null,
    nativeBtnEl: null,
    actionsRowEl: null,
    _copyResetTimer: null,
    _initialized: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;

        this.modalEl = document.getElementById('share-profile-modal');
        this.urlInputEl = document.getElementById('share-url-input');
        this.handleEl = document.getElementById('share-profile-handle');
        this.copyBtnEl = document.getElementById('share-copy-url-btn');
        this.nativeBtnEl = document.getElementById('share-native-btn');
        this.actionsRowEl = document.getElementById('share-actions-row');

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

        if (this.nativeBtnEl) {
            const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
            this.nativeBtnEl.style.display = supportsNativeShare ? 'inline-flex' : 'none';
            if (this.actionsRowEl) {
                this.actionsRowEl.classList.toggle('is-empty', !supportsNativeShare);
            }
            this.nativeBtnEl.addEventListener('click', () => this.yerelPaylas());
        }

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modalEl && this.modalEl.classList.contains('is-open')) {
                this.kapat();
            }
        });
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

    ac() {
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
