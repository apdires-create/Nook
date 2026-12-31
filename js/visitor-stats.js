// #region ZİYARETÇİ SAYISI ROZETİ & SAHİP GÖRÜNÜRLÜK KONTROLÜ
const VIEW_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 saat
const VIEW_STORAGE_PREFIX = 'nook_viewed_';

const EYE_OPEN_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
const EYE_OFF_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"></path><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"></path><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"></path><path d="m2 2 20 20"></path></svg>`;

function _vsT(key, fallback = '') {
    return (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function')
        ? NookShared.t(key, fallback)
        : fallback;
}

const VisitorStats = {
    _wrapEl: null,
    _pillEl: null,
    _popoverEl: null,
    _switchEl: null,
    _count: 0,
    _showViews: false,
    _isOwner: false,
    _username: '',
    _profileId: null,
    _closeTimer: null,
    _trackedForKey: '',
    _saving: false,
    _globalBound: false,

    formatCount(n) {
        const num = Math.max(0, Math.floor(Number(n) || 0));
        if (num >= 1_000_000) {
            const v = (num / 1_000_000).toFixed(1).replace(/\.0$/, '');
            return `${v}M`;
        }
        if (num >= 1_000) {
            const v = (num / 1_000).toFixed(1).replace(/\.0$/, '');
            return `${v}K`;
        }
        return String(num);
    },

    _formatExact(n) {
        const num = Math.max(0, Math.floor(Number(n) || 0));
        const lang = (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function') ? I18n.getLang() : 'tr';
        return num.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR');
    },

    _ensureDom() {
        if (this._wrapEl && this._wrapEl.isConnected) return;
        let wrap = document.getElementById('nookVisitorBadge');
        if (!wrap) {
            wrap = document.createElement('aside');
            wrap.id = 'nookVisitorBadge';
            wrap.className = 'nook-visitor-wrap';
            wrap.hidden = true;
            wrap.setAttribute('aria-label', _vsT('profile.stats.viewsTitle', 'Ziyaretçi Sayısı'));

            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = 'nook-visitor-pill';
            pill.setAttribute('aria-expanded', 'false');
            pill.setAttribute('aria-controls', 'nookVisitorPopover');
            pill.innerHTML = `<span class="nook-visitor-icon">${EYE_OPEN_SVG}</span><span class="nook-visitor-count">0</span>`;

            const pop = document.createElement('div');
            pop.id = 'nookVisitorPopover';
            pop.className = 'nook-visitor-popover';
            pop.setAttribute('role', 'dialog');
            pop.setAttribute('aria-hidden', 'true');
            pop.innerHTML = `
                <div class="nook-visitor-pop-head">
                    <span class="nook-visitor-pop-title"></span>
                    <strong class="nook-visitor-pop-total">0</strong>
                </div>
                <div class="nook-visitor-pop-row">
                    <span class="nook-visitor-pop-label"></span>
                    <button type="button" class="nook-visitor-switch" role="switch" aria-checked="false">
                        <span class="nook-visitor-switch-thumb"></span>
                    </button>
                </div>
                <p class="nook-visitor-pop-hint"></p>
            `;

            wrap.appendChild(pop);
            wrap.appendChild(pill);
            document.body.appendChild(wrap);
        }

        this._wrapEl = wrap;
        this._pillEl = wrap.querySelector('.nook-visitor-pill');
        this._popoverEl = wrap.querySelector('.nook-visitor-popover');
        this._switchEl = wrap.querySelector('.nook-visitor-switch');

        this._bindEvents();
    },

    _bindEvents() {
        if (!this._wrapEl || !this._pillEl || !this._popoverEl || !this._switchEl) return;

        if (!this._wrapEl.dataset.vsBound) {
            this._wrapEl.dataset.vsBound = '1';

            const openOnHover = (e) => {
                if (!this._isOwner || e.pointerType === 'touch') return;
                this._cancelClose();
                this._setPopoverOpen(true);
            };
            const closeOnLeave = (e) => {
                if (!this._isOwner || e.pointerType === 'touch') return;
                this._scheduleClose();
            };

            this._wrapEl.addEventListener('pointerenter', openOnHover);
            this._wrapEl.addEventListener('pointerleave', closeOnLeave);

            this._pillEl.addEventListener('click', (e) => {
                if (!this._isOwner) return;
                e.stopPropagation();
                this._cancelClose();
                const isOpen = this._wrapEl.classList.contains('is-open');
                this._setPopoverOpen(!isOpen);
            });

            this._popoverEl.addEventListener('click', (e) => {
                e.stopPropagation();
            });

            this._switchEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!this._isOwner || this._saving) return;
                this.toggleVisibility();
            });
        }

        if (!this._globalBound) {
            this._globalBound = true;
            document.addEventListener('click', (e) => {
                if (!this._wrapEl || !this._wrapEl.classList.contains('is-open')) return;
                if (!this._wrapEl.contains(e.target)) {
                    this._setPopoverOpen(false);
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this._wrapEl?.classList.contains('is-open')) {
                    this._setPopoverOpen(false);
                }
            });
            document.addEventListener('nook:langchange', () => {
                if (this._wrapEl && !this._wrapEl.hidden) {
                    this._render();
                }
            });
        }
    },

    _cancelClose() {
        if (this._closeTimer) {
            clearTimeout(this._closeTimer);
            this._closeTimer = null;
        }
    },

    _scheduleClose() {
        this._cancelClose();
        this._closeTimer = setTimeout(() => {
            this._setPopoverOpen(false);
        }, 160);
    },

    _setPopoverOpen(open) {
        if (!this._wrapEl || !this._pillEl || !this._popoverEl) return;
        const next = Boolean(open && this._isOwner);
        this._wrapEl.classList.toggle('is-open', next);
        this._pillEl.setAttribute('aria-expanded', next ? 'true' : 'false');
        this._popoverEl.setAttribute('aria-hidden', next ? 'false' : 'true');
    },

    _render() {
        this._ensureDom();
        if (!this._wrapEl || !this._pillEl || !this._popoverEl || !this._switchEl) return;

        const shouldShow = Boolean(this._isOwner || this._showViews);
        this._wrapEl.hidden = !shouldShow;
        if (!shouldShow) {
            this._setPopoverOpen(false);
            return;
        }

        const isPrivateOwner = this._isOwner && !this._showViews;
        this._wrapEl.classList.toggle('is-owner-mode', this._isOwner);
        this._wrapEl.classList.toggle('is-readonly', !this._isOwner);
        this._wrapEl.setAttribute('aria-label', _vsT('profile.stats.viewsTitle', 'Ziyaretçi Sayısı'));

        this._pillEl.classList.toggle('is-private', isPrivateOwner);
        this._pillEl.title = `${_vsT('profile.stats.viewsTitle', 'Ziyaretçi Sayısı')}: ${this._formatExact(this._count)}`;
        this._pillEl.setAttribute('aria-label', `${_vsT('profile.stats.viewsLabel', 'Ziyaretçi')}: ${this._formatExact(this._count)}`);
        if (!this._isOwner) {
            this._pillEl.tabIndex = -1;
            this._setPopoverOpen(false);
        } else {
            this._pillEl.removeAttribute('tabindex');
        }

        const iconEl = this._pillEl.querySelector('.nook-visitor-icon');
        const countEl = this._pillEl.querySelector('.nook-visitor-count');
        if (iconEl) iconEl.innerHTML = isPrivateOwner ? EYE_OFF_SVG : EYE_OPEN_SVG;
        if (countEl) countEl.textContent = this.formatCount(this._count);

        const titleEl = this._popoverEl.querySelector('.nook-visitor-pop-title');
        const totalEl = this._popoverEl.querySelector('.nook-visitor-pop-total');
        const labelEl = this._popoverEl.querySelector('.nook-visitor-pop-label');
        const hintEl = this._popoverEl.querySelector('.nook-visitor-pop-hint');
        if (titleEl) titleEl.textContent = _vsT('profile.stats.viewsTitle', 'Ziyaretçi Sayısı');
        if (totalEl) totalEl.textContent = this._formatExact(this._count);
        if (labelEl) labelEl.textContent = _vsT('profile.stats.showToVisitors', 'Ziyaretçilere göster');
        if (hintEl) {
            hintEl.textContent = this._showViews
                ? _vsT('profile.stats.publicHint', 'Ziyaretçiler de görebilir')
                : _vsT('profile.stats.privateHint', 'Şu an sadece sen görüyorsun');
        }

        this._switchEl.setAttribute('aria-checked', this._showViews ? 'true' : 'false');
        this._switchEl.setAttribute('aria-label', _vsT('profile.stats.showToVisitors', 'Ziyaretçilere göster'));
        this._switchEl.classList.toggle('is-on', this._showViews);
        this._switchEl.disabled = this._saving;
    },

    async _fetchCount(profileId) {
        if (!profileId || typeof supabaseClient === 'undefined' || !supabaseClient) return null;
        try {
            const { data, error } = await supabaseClient
                .from('profile_stats')
                .select('view_count')
                .eq('profile_id', profileId)
                .maybeSingle();
            if (error) return null;
            return Number(data?.view_count ?? 0);
        } catch {
            return null;
        }
    },

    _shouldTrackLocally(username) {
        if (!username) return false;
        if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
        try {
            const key = VIEW_STORAGE_PREFIX + username.toLowerCase();
            const last = Number(localStorage.getItem(key) || 0);
            if (Number.isFinite(last) && last > 0 && (Date.now() - last) < VIEW_COOLDOWN_MS) {
                return false;
            }
            return true;
        } catch {
            return true;
        }
    },

    _markTrackedLocally(username) {
        if (!username) return;
        try {
            localStorage.setItem(VIEW_STORAGE_PREFIX + username.toLowerCase(), String(Date.now()));
        } catch {}
    },

    async _trackVisit(username) {
        if (typeof supabaseClient === 'undefined' || !supabaseClient?.functions) return;
        const trackKey = username.toLowerCase();
        if (this._trackedForKey === trackKey) return;
        if (!this._shouldTrackLocally(username)) return;

        this._trackedForKey = trackKey;
        try {
            const { data, error } = await supabaseClient.functions.invoke('bright-task', {
                body: { action: 'track_profile_view', kullanici_adi: username }
            });
            if (error) return;
            if (data && (data.counted === true || typeof data.view_count === 'number' || data.reason === 'OWNER')) {
                this._markTrackedLocally(username);
            }
            if (data && data.show_views === true && typeof data.view_count === 'number') {
                this._showViews = true;
                this._count = Math.max(this._count, Number(data.view_count) || 0);
                this._render();
            }
        } catch {}
    },

    async toggleVisibility() {
        if (!this._isOwner || this._saving) return;
        const prev = this._showViews;
        const nextVal = !prev;
        this._saving = true;
        this._showViews = nextVal;
        this._render();

        try {
            const uid = (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id)
                ? aktifKullaniciOturumu.user.id
                : null;
            if (!uid || typeof supabaseClient === 'undefined' || !supabaseClient) {
                throw new Error('AUTH_REQUIRED');
            }
            const { error } = await supabaseClient
                .from('profiles')
                .update({ show_views: nextVal })
                .eq('auth_id', uid);
            if (error) throw error;

            if (typeof kartVerisi !== 'undefined' && kartVerisi) {
                kartVerisi.show_views = nextVal;
                if (typeof yerelOnbellekKaydet === 'function') {
                    yerelOnbellekKaydet(kartVerisi);
                }
            }
        } catch {
            this._showViews = prev;
            if (typeof NookShared !== 'undefined' && typeof NookShared.bildirimGoster === 'function') {
                NookShared.bildirimGoster(_vsT('profile.stats.saveError', 'Ayar kaydedilemedi.'), 'hata');
            }
        } finally {
            this._saving = false;
            this._render();
        }
    },

    async initForProfile(data, ownerFlag) {
        if (!data || !data.kullanici_adi) return;
        this._username = String(data.kullanici_adi);
        this._profileId = data.id ?? null;
        this._isOwner = Boolean(ownerFlag);
        this._showViews = Boolean(data.show_views);

        this._ensureDom();

        if (this._isOwner) {
            this._render();
            const count = await this._fetchCount(this._profileId);
            if (count !== null) {
                this._count = count;
                this._render();
            }
            return;
        }

        if (this._showViews) {
            const count = await this._fetchCount(this._profileId);
            if (count !== null) {
                this._count = count;
            }
            this._render();
        } else {
            this._render();
        }

        await this._trackVisit(this._username);
    }
};

if (typeof window !== 'undefined') {
    window.VisitorStats = VisitorStats;
}
// #endregion
