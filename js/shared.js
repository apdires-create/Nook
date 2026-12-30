// #region 1: PAYLAŞILAN ÇEKİRDEK YARDIMCILAR & CSP OLAY YÖNETİMİ
const DEFAULT_THEME_REGISTRY = {
    'default': {
        id: 'default',
        name: 'Nook Orijinal',
        description: 'Klasik, dengeli ve zarif varsayılan Nook kart deneyimi.',
        banner_icon: '✨',
        font: 'Montserrat & Roboto Mono',
        font_url: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Roboto+Mono:wght@500;700&display=swap',
        price_cents: 0,
        is_active: true
    },
    'obsidian-minimal': {
        id: 'obsidian-minimal',
        name: 'Obsidian Minimal',
        description: 'Mat siyah zemin, monokrom tipografi, keskin hatlar ve lüks editoryal kart estetiği.',
        banner_icon: '🖤',
        font: 'Cormorant Garamond & Plus Jakarta Sans',
        font_url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
        price_cents: 0,
        is_active: true
    },
    'paper-minimal': {
        id: 'paper-minimal',
        name: 'Paper Minimal',
        description: 'Sıcak kâğıt lifi dokusu, mürekkep tonları ve mat karton gölgeleriyle sakin editoryal estetik.',
        banner_icon: '📜',
        font: 'Lora & DM Sans',
        font_url: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Lora:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap',
        price_cents: 0,
        is_active: true
    },
    'grid-minimal': {
        id: 'grid-minimal',
        name: 'Grid Minimal',
        description: 'İki kademeli mimari blueprint ızgarası, keskin çerçeveler ve teknik monospaced tipografi.',
        banner_icon: '📐',
        font: 'Space Grotesk & JetBrains Mono',
        font_url: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap',
        price_cents: 0,
        is_active: true
    }
};

if (typeof window !== 'undefined' && (!window.NOOK_THEME_REGISTRY || typeof window.NOOK_THEME_REGISTRY !== 'object')) {
    window.NOOK_THEME_REGISTRY = DEFAULT_THEME_REGISTRY;
}

const NookShared = {
    DISCORD_INVITE_URL: 'https://discord.gg/sQajEU4yZt',
    THEME_REGISTRY: DEFAULT_THEME_REGISTRY,
    _imgDelegationBound: false,

    escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    t(key, fallback = '') {
        if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
            return I18n.t(key, fallback);
        }
        if (typeof window !== 'undefined' && typeof window.I18n?.t === 'function') {
            return window.I18n.t(key, fallback);
        }
        return fallback;
    },

    getContrastColor(hexColor) {
        if (typeof hexColor !== 'string') return '#ffffff';
        let clean = hexColor.trim();
        if (!clean.startsWith('#')) return '#ffffff';
        clean = clean.slice(1);
        if (!/^[0-9a-fA-F]{3,8}$/.test(clean)) return '#ffffff';

        if (clean.length === 3 || clean.length === 4) {
            clean = clean.slice(0, 3).split('').map(c => c + c).join('');
        } else if (clean.length >= 6) {
            clean = clean.slice(0, 6);
        } else {
            return '#ffffff';
        }

        const r = parseInt(clean.slice(0, 2), 16) / 255;
        const g = parseInt(clean.slice(2, 4), 16) / 255;
        const b = parseInt(clean.slice(4, 6), 16) / 255;
        const lin = c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
        const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return luminance > 0.36 ? '#0b0d12' : '#ffffff';
    },

    confirmDialog(secenekler = {}) {
        const opts = (typeof secenekler === 'string')
            ? { aciklama: secenekler }
            : (secenekler || {});
        const {
            baslik = 'Onay Gerekli',
            aciklama = 'Bu işlemi gerçekleştirmek istediğinizden emin misiniz?',
            onayMetni = 'Onayla',
            iptalMetni = 'İptal',
            tehlikeliMi = true,
            variant = 'auto'
        } = opts;

        return new Promise((resolve) => {
            if (typeof document === 'undefined') {
                resolve(false);
                return;
            }

            const blockModal = (variant !== 'market') ? document.getElementById('block-delete-modal') : null;
            if (blockModal) {
                const titleEl = document.getElementById('block-delete-title');
                const descEl = document.getElementById('block-delete-desc');
                const confirmBtn = document.getElementById('block-delete-confirm');
                const cancelBtn = document.getElementById('block-delete-cancel');
                const backdrop = document.getElementById('block-delete-backdrop');

                if (titleEl) titleEl.textContent = baslik;
                if (descEl) descEl.textContent = aciklama;
                if (confirmBtn) {
                    confirmBtn.textContent = onayMetni;
                    confirmBtn.className = `block-delete-btn confirm ${tehlikeliMi ? 'is-danger' : ''}`;
                }
                if (cancelBtn) cancelBtn.textContent = iptalMetni;

                let settled = false;
                const finish = (res) => {
                    if (settled) return;
                    settled = true;
                    blockModal.classList.remove('is-open');
                    blockModal._targetCat = null;
                    if (confirmBtn) confirmBtn.onclick = null;
                    if (cancelBtn) cancelBtn.onclick = null;
                    if (backdrop) backdrop.onclick = null;
                    document.removeEventListener('keydown', onEsc, true);
                    resolve(res);
                };
                const onEsc = (e) => {
                    if (e.key === 'Escape') {
                        e.stopPropagation();
                        finish(false);
                    }
                };

                if (confirmBtn) confirmBtn.onclick = (e) => { e?.stopPropagation?.(); finish(true); };
                if (cancelBtn) cancelBtn.onclick = (e) => { e?.stopPropagation?.(); finish(false); };
                if (backdrop) backdrop.onclick = (e) => { e?.stopPropagation?.(); finish(false); };
                document.addEventListener('keydown', onEsc, true);
                blockModal.classList.add('is-open');
                return;
            }

            let modal = document.getElementById('nook-market-confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'nook-market-confirm-modal';
                modal.className = 'nook-confirm-modal';
                modal.setAttribute('role', 'dialog');
                modal.setAttribute('aria-modal', 'true');
                modal.setAttribute('aria-labelledby', 'nook-confirm-title');
                modal.innerHTML = `
                    <div class="nook-confirm-backdrop"></div>
                    <div class="nook-confirm-panel">
                        <div class="nook-confirm-icon">
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </div>
                        <div>
                            <h3 id="nook-confirm-title" class="nook-confirm-title"></h3>
                            <p class="nook-confirm-desc"></p>
                        </div>
                        <div class="nook-confirm-actions">
                            <button type="button" class="nook-confirm-btn is-cancel"></button>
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
            if (cancelBtn) cancelBtn.textContent = iptalMetni;

            let settled = false;
            const closeWith = (result) => {
                if (settled) return;
                settled = true;
                modal.classList.remove('is-open');
                if (confirmBtn) confirmBtn.onclick = null;
                if (cancelBtn) cancelBtn.onclick = null;
                if (backdrop) backdrop.onclick = null;
                document.removeEventListener('keydown', onEsc, true);
                resolve(result);
            };
            const onEsc = (e) => {
                if (e.key === 'Escape') {
                    e.stopPropagation();
                    closeWith(false);
                }
            };

            if (confirmBtn) confirmBtn.onclick = () => closeWith(true);
            if (cancelBtn) cancelBtn.onclick = () => closeWith(false);
            if (backdrop) backdrop.onclick = () => closeWith(false);
            document.addEventListener('keydown', onEsc, true);
            modal.classList.add('is-open');
        });
    },

    initImageFallbackDelegation() {
        if (this._imgDelegationBound || typeof document === 'undefined') return;
        this._imgDelegationBound = true;

        document.addEventListener('error', (e) => {
            const img = e.target;
            if (!img || img.tagName !== 'IMG' || !img.getAttribute) return;
            const action = img.getAttribute('data-img-fallback');
            if (!action) return;

            if (action === 'hide') {
                img.style.display = 'none';
            } else if (action === 'hide-unshimmer') {
                img.style.display = 'none';
                if (img.parentElement) img.parentElement.classList.remove('skeleton-shimmer');
            } else if (action === 'next-inline-flex') {
                img.style.display = 'none';
                if (img.nextElementSibling) img.nextElementSibling.style.display = 'inline-flex';
            } else if (action === 'next-block') {
                img.style.display = 'none';
                if (img.nextElementSibling) img.nextElementSibling.style.display = 'block';
            } else if (action === 'opacity-dim') {
                img.style.opacity = '0.2';
            } else if (action === 'parent-error') {
                const w = img.parentElement;
                if (w) {
                    w.classList.remove('is-loading');
                    w.classList.add('is-error');
                }
            } else if (action === 'src') {
                const fallbackSrc = img.getAttribute('data-img-fallback-src');
                img.removeAttribute('data-img-fallback');
                if (fallbackSrc) {
                    img.src = fallbackSrc;
                }
            }
        }, true);

        document.addEventListener('load', (e) => {
            const img = e.target;
            if (!img || img.tagName !== 'IMG' || !img.getAttribute) return;
            const action = img.getAttribute('data-img-load');
            if (!action) return;

            if (action === 'parent-loaded') {
                const w = img.parentElement;
                if (w) {
                    w.classList.remove('is-loading');
                    w.classList.add('is-loaded');
                }
            } else if (action === 'self-loaded-unshimmer') {
                img.classList.add('is-loaded');
                if (img.parentElement) img.parentElement.classList.remove('skeleton-shimmer');
            }
        }, true);
    }
};

NookShared.initImageFallbackDelegation();
// #endregion

// #region 2: MERKEZİ SIRALI PROFİL YAZIM KUYRUĞU (PROFILESTORE)
const ProfileStore = {
    _queue: Promise.resolve(),
    _activeCount: 0,
    _listeners: new Set(),

    isSaving() {
        return this._activeCount > 0;
    },

    subscribe(fn) {
        if (typeof fn !== 'function') return () => {};
        this._listeners.add(fn);
        return () => {
            this._listeners.delete(fn);
        };
    },

    _emit(state, detail = null) {
        this._listeners.forEach((fn) => {
            try {
                fn(state, detail);
            } catch (_) {}
        });
    },

    _isAuthError(err) {
        if (!err) return false;
        if (err.status === 401 || err.statusCode === 401 || err.code === 'PGRST301') return true;
        const msg = String(err.message || '');
        return /jwt|expired|unauthorized|invalid claim/i.test(msg);
    },

    save(patch, options = {}) {
        const silent = Boolean(options && options.silent);
        if (!silent) {
            this._activeCount += 1;
            if (this._activeCount === 1) {
                this._emit('saving');
            }
        }

        const run = async () => {
            let failed = false;
            try {
                return await this._executeSave(patch, options);
            } catch (err) {
                failed = true;
                if (!silent) {
                    this._emit('error', err);
                }
                throw err;
            } finally {
                if (!silent) {
                    this._activeCount = Math.max(0, this._activeCount - 1);
                    if (!failed && this._activeCount === 0) {
                        this._emit('idle');
                    }
                }
            }
        };

        const task = this._queue.then(run);
        // Bir hata sonraki kayıt işlemlerini kilitlemesin
        this._queue = task.catch(() => {});
        return task;
    },

    async _executeSave(patch, options = {}) {
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
            throw new Error('Geçersiz profil güncelleme verisi.');
        }

        const client = options.client || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
        const authId = options.authId
            || (typeof kartVerisi !== 'undefined' && kartVerisi?.auth_id)
            || (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id);

        if (!client || !authId) {
            throw new Error('Supabase istemcisi veya kullanıcı oturumu bulunamadı.');
        }

        const clonedPatch = JSON.parse(JSON.stringify(patch));
        let query = client
            .from('profiles')
            .update(clonedPatch)
            .eq('auth_id', authId);

        if (options.requireRow !== false) {
            query = query.select('id');
        }

        const { data, error } = await query;
        if (error) {
            if (this._isAuthError(error) && !options._retriedAuth && client.auth && typeof client.auth.refreshSession === 'function') {
                try {
                    const { data: refData, error: refErr } = await client.auth.refreshSession();
                    if (!refErr && refData?.session?.user?.id) {
                        if (typeof aktifKullaniciOturumu !== 'undefined') {
                            aktifKullaniciOturumu = refData.session;
                        }
                        return this._executeSave(patch, {
                            ...options,
                            authId: refData.session.user.id,
                            _retriedAuth: true
                        });
                    }
                } catch (_) {}
                error.isAuthError = true;
            } else if (this._isAuthError(error)) {
                error.isAuthError = true;
            }
            throw error;
        }

        if (options.requireRow !== false && (!data || data.length === 0)) {
            throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');
        }

        if (options.syncOriginal && typeof EditManager !== 'undefined' && EditManager.state?.orijinalVeri) {
            Object.keys(clonedPatch).forEach((key) => {
                EditManager.state.orijinalVeri[key] = JSON.parse(JSON.stringify(clonedPatch[key]));
            });
        }

        if (options.syncCache !== false && typeof yerelOnbellekKaydet === 'function' && typeof kartVerisi !== 'undefined' && kartVerisi) {
            yerelOnbellekKaydet(kartVerisi);
        }

        return data;
    }
};
// #endregion

if (typeof window !== 'undefined') {
    window.NookShared = NookShared;
    window.ProfileStore = ProfileStore;
}
