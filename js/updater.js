/* Nook — Sürüm Kontrolü, Güvenli Önbellek Yenileme & Güncelleme Notları Arayüzü */
const NookUpdater = {
    STORAGE_SEEN_VERSION: 'nook_seen_version',
    STORAGE_SCHEMA_VERSION: 'nook_schema_version',
    CHECK_INTERVAL_MS: 5 * 60 * 1000,

    _initialized: false,
    _build: { version: 'dev', schemaVersion: 0, buildId: 'dev' },
    _latestInfo: null,
    _lastCheckAt: 0,
    _toastEl: null,
    _toastMode: null,
    _notesModalEl: null,
    _majorModalEl: null,
    _escapeBound: false,

    _lang() {
        try {
            if (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function') {
                return I18n.getLang() === 'en' ? 'en' : 'tr';
            }
        } catch {}
        const htmlLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
        return htmlLang.startsWith('en') ? 'en' : 'tr';
    },

    _txt(key) {
        const lang = this._lang();
        const dict = {
            tr: {
                newUpdate: 'Yeni güncelleme var',
                tapForDetails: 'Detaylar için dokun',
                newBuildReady: 'Yeni sürüm hazır',
                reload: 'Yenile',
                close: 'Kapat',
                ok: 'Tamam',
                explore: 'Keşfet',
                joinDiscord: "Discord'a Katıl",
                majorBadge: 'Büyük Güncelleme',
                releaseNotesTitle: 'Yenilikler'
            },
            en: {
                newUpdate: 'New update available',
                tapForDetails: 'Tap for details',
                newBuildReady: 'New version ready',
                reload: 'Refresh',
                close: 'Close',
                ok: 'Got it',
                explore: 'Explore',
                joinDiscord: 'Join Discord',
                majorBadge: 'Major Update',
                releaseNotesTitle: "What's New"
            }
        };
        return (dict[lang] && dict[lang][key]) || dict.tr[key] || '';
    },

    clearProfileCaches() {
        try {
            const toRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('nook_profile_')) {
                    toRemove.push(k);
                }
            }
            toRemove.forEach((k) => localStorage.removeItem(k));
        } catch {}
    },

    syncSchemaVersion(targetSchema) {
        const next = Number(targetSchema) || 0;
        if (next <= 0) return false;
        try {
            const prev = parseInt(localStorage.getItem(this.STORAGE_SCHEMA_VERSION) || '0', 10) || 0;
            if (prev > 0 && prev < next) {
                this.clearProfileCaches();
                localStorage.setItem(this.STORAGE_SCHEMA_VERSION, String(next));
                return true;
            }
            if (prev !== next) {
                localStorage.setItem(this.STORAGE_SCHEMA_VERSION, String(next));
            }
        } catch {}
        return false;
    },

    _readSeenVersion() {
        try {
            return localStorage.getItem(this.STORAGE_SEEN_VERSION) || '';
        } catch {
            return '';
        }
    },

    _markVersionSeen(version) {
        if (!version) return;
        try {
            localStorage.setItem(this.STORAGE_SEEN_VERSION, String(version));
        } catch {}
    },

    init(buildMeta) {
        if (buildMeta && typeof buildMeta === 'object') {
            this._build = {
                version: String(buildMeta.version || 'dev'),
                schemaVersion: Number(buildMeta.schemaVersion) || 0,
                buildId: String(buildMeta.buildId || 'dev')
            };
        }

        // İlk açılışta eski şema önbelleklerini (nook_profile_*) güvenle temizle
        this.syncSchemaVersion(this._build.schemaVersion);

        if (this._initialized) return;
        this._initialized = true;

        this._bindEscapeOnce();

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && Date.now() - this._lastCheckAt >= this.CHECK_INTERVAL_MS) {
                this.checkForUpdates();
            }
        });

        window.addEventListener('nook:langchange', () => {
            if (this._toastEl && this._toastEl.classList.contains('is-visible') && this._latestInfo) {
                if (this._toastMode === 'reload') {
                    this._showReloadToast(this._latestInfo);
                } else if (this._toastMode === 'changelog') {
                    this._showChangelogToast(this._latestInfo);
                }
            }
            if (this._notesModalEl && this._notesModalEl.classList.contains('is-open') && this._latestInfo) {
                this._renderNotesModal(this._latestInfo);
            }
            if (this._majorModalEl && this._majorModalEl.classList.contains('is-open') && this._latestInfo) {
                this._renderMajorModal(this._latestInfo);
            }
        });

        // İlk yüklemeyi bloklamamak için kısa gecikmeyle kontrol et
        setTimeout(() => this.checkForUpdates(), 1200);
    },

    _bindEscapeOnce() {
        if (this._escapeBound) return;
        this._escapeBound = true;
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (this._notesModalEl && this._notesModalEl.classList.contains('is-open')) {
                this.closeNotesModal();
            }
            if (this._majorModalEl && this._majorModalEl.classList.contains('is-open')) {
                this.closeMajorModal();
            }
        });
    },

    async checkForUpdates() {
        if (this._build.version === 'dev' || this._build.buildId === 'dev') return;
        if (typeof fetch !== 'function') return;

        this._lastCheckAt = Date.now();
        try {
            const url = `/version.json?t=${Date.now()}`;
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) return;
            const info = await res.json();
            if (!info || typeof info !== 'object' || !info.version || !info.buildId) return;

            this._latestInfo = info;

            const remoteSchema = Number(info.schemaVersion) || 0;
            const isStaleSchema = remoteSchema > this._build.schemaVersion;
            const isStaleBuild = info.buildId !== this._build.buildId;

            if (isStaleSchema || isStaleBuild) {
                this._showReloadToast(info);
                return;
            }

            const seenVersion = this._readSeenVersion();
            if (!seenVersion) {
                this._markVersionSeen(info.version);
                return;
            }
            if (seenVersion !== info.version) {
                if (info.major === true) {
                    this.openMajorModal(info);
                } else {
                    this._showChangelogToast(info);
                }
            }
        } catch {
            // Ağ hatasında sessizce geç
        }
    },

    _ensureToastEl() {
        if (this._toastEl) return this._toastEl;
        const el = document.createElement('div');
        el.id = 'nookUpdateToast';
        el.className = 'nook-update-toast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
        this._toastEl = el;
        return el;
    },

    _hideToast() {
        this._toastMode = null;
        if (!this._toastEl) return;
        this._toastEl.classList.remove('is-visible');
    },

    _showReloadToast(info) {
        this._toastMode = 'reload';
        const toast = this._ensureToastEl();
        toast.innerHTML = '';
        toast.classList.remove('is-changelog');
        toast.classList.add('is-reload');

        const dot = document.createElement('span');
        dot.className = 'nook-update-dot';
        dot.setAttribute('aria-hidden', 'true');

        const textWrap = document.createElement('span');
        textWrap.className = 'nook-update-text';
        const titleEl = document.createElement('strong');
        titleEl.textContent = `${this._txt('newBuildReady')} · v${info.version}`;
        textWrap.appendChild(titleEl);

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'nook-update-action-btn';
        reloadBtn.textContent = this._txt('reload');
        reloadBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if ((Number(info.schemaVersion) || 0) > this._build.schemaVersion) {
                this.clearProfileCaches();
                try {
                    localStorage.setItem(this.STORAGE_SCHEMA_VERSION, String(info.schemaVersion));
                } catch {}
            }
            window.location.reload();
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'nook-update-close-btn';
        closeBtn.setAttribute('aria-label', this._txt('close'));
        closeBtn.textContent = '\u00d7';
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._hideToast();
        });

        toast.onclick = null;
        toast.append(dot, textWrap, reloadBtn, closeBtn);
        requestAnimationFrame(() => toast.classList.add('is-visible'));
    },

    _showChangelogToast(info) {
        this._toastMode = 'changelog';
        const toast = this._ensureToastEl();
        toast.innerHTML = '';
        toast.classList.remove('is-reload');
        toast.classList.add('is-changelog');

        const dot = document.createElement('span');
        dot.className = 'nook-update-dot';
        dot.setAttribute('aria-hidden', 'true');

        const textWrap = document.createElement('button');
        textWrap.type = 'button';
        textWrap.className = 'nook-update-trigger';

        const titleEl = document.createElement('strong');
        titleEl.textContent = this._txt('newUpdate');
        const subEl = document.createElement('span');
        subEl.textContent = `${this._txt('tapForDetails')} · v${info.version}`;
        textWrap.append(titleEl, subEl);

        const openDetails = () => {
            this._hideToast();
            this.openNotes(info);
        };
        textWrap.addEventListener('click', (e) => {
            e.stopPropagation();
            openDetails();
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'nook-update-close-btn';
        closeBtn.setAttribute('aria-label', this._txt('close'));
        closeBtn.textContent = '\u00d7';
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._markVersionSeen(info.version);
            this._hideToast();
        });

        toast.onclick = null;
        toast.append(dot, textWrap, closeBtn);
        requestAnimationFrame(() => toast.classList.add('is-visible'));
    },

    openNotes(info = null) {
        const data = info || this._latestInfo;
        if (!data) return;
        this._markVersionSeen(data.version);
        if (data.major === true) {
            this.openMajorModal(data);
        } else {
            this.openNotesModal(data);
        }
    },

    _ensureNotesModal() {
        if (this._notesModalEl) return this._notesModalEl;
        const modal = document.createElement('div');
        modal.id = 'nookUpdateModal';
        modal.className = 'nook-update-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'nookUpdateModalTitle');

        const backdrop = document.createElement('div');
        backdrop.className = 'nook-update-backdrop';
        backdrop.addEventListener('click', () => this.closeNotesModal());

        const panel = document.createElement('div');
        panel.className = 'nook-update-panel';

        modal.append(backdrop, panel);
        document.body.appendChild(modal);
        this._notesModalEl = modal;
        return modal;
    },

    _renderNotesModal(info) {
        const modal = this._ensureNotesModal();
        const panel = modal.querySelector('.nook-update-panel');
        if (!panel) return;
        panel.innerHTML = '';

        const lang = this._lang();
        const titleText = info.title?.[lang] || info.title?.tr || this._txt('releaseNotesTitle');
        const notes = Array.isArray(info.notes?.[lang]) ? info.notes[lang] : (Array.isArray(info.notes?.tr) ? info.notes.tr : []);

        const head = document.createElement('div');
        head.className = 'nook-update-modal-head';

        const meta = document.createElement('div');
        meta.className = 'nook-update-modal-meta';
        const verBadge = document.createElement('span');
        verBadge.className = 'nook-update-ver-badge';
        verBadge.textContent = `v${info.version}`;
        meta.appendChild(verBadge);
        if (info.date) {
            const dateEl = document.createElement('span');
            dateEl.className = 'nook-update-date';
            dateEl.textContent = info.date;
            meta.appendChild(dateEl);
        }

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'nook-update-modal-close';
        closeBtn.setAttribute('aria-label', this._txt('close'));
        closeBtn.textContent = '\u00d7';
        closeBtn.addEventListener('click', () => this.closeNotesModal());

        head.append(meta, closeBtn);

        const titleEl = document.createElement('h3');
        titleEl.id = 'nookUpdateModalTitle';
        titleEl.className = 'nook-update-modal-title';
        titleEl.textContent = titleText;

        const list = document.createElement('ul');
        list.className = 'nook-update-notes-list';
        notes.forEach((line) => {
            const li = document.createElement('li');
            li.textContent = String(line);
            list.appendChild(li);
        });

        const foot = document.createElement('div');
        foot.className = 'nook-update-modal-foot';
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = 'nook-update-primary-btn';
        okBtn.textContent = this._txt('ok');
        okBtn.addEventListener('click', () => this.closeNotesModal());
        foot.appendChild(okBtn);

        panel.append(head, titleEl, list, foot);
    },

    openNotesModal(info) {
        this._renderNotesModal(info);
        this._hideToast();
        this._notesModalEl.classList.add('is-open');
    },

    closeNotesModal() {
        if (this._latestInfo?.version) {
            this._markVersionSeen(this._latestInfo.version);
        }
        if (this._notesModalEl) {
            this._notesModalEl.classList.remove('is-open');
        }
    },

    _ensureMajorModal() {
        if (this._majorModalEl) return this._majorModalEl;
        const modal = document.createElement('div');
        modal.id = 'nookMajorModal';
        modal.className = 'nook-major-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'nookMajorModalTitle');

        const backdrop = document.createElement('div');
        backdrop.className = 'nook-major-backdrop';
        backdrop.addEventListener('click', () => this.closeMajorModal());

        const panel = document.createElement('div');
        panel.className = 'nook-major-panel';

        modal.append(backdrop, panel);
        document.body.appendChild(modal);
        this._majorModalEl = modal;
        return modal;
    },

    _renderMajorModal(info) {
        const modal = this._ensureMajorModal();
        const panel = modal.querySelector('.nook-major-panel');
        if (!panel) return;
        panel.innerHTML = '';

        const lang = this._lang();
        const titleText = info.title?.[lang] || info.title?.tr || this._txt('majorBadge');
        const summaryText = (info.summary?.[lang] || info.summary?.tr || '').trim();
        const notes = Array.isArray(info.notes?.[lang]) ? info.notes[lang] : (Array.isArray(info.notes?.tr) ? info.notes.tr : []);

        const hero = document.createElement('div');
        hero.className = 'nook-major-hero';

        const topRow = document.createElement('div');
        topRow.className = 'nook-major-top-row';

        const badgeWrap = document.createElement('div');
        badgeWrap.className = 'nook-major-badges';
        const majorBadge = document.createElement('span');
        majorBadge.className = 'nook-major-badge';
        majorBadge.textContent = this._txt('majorBadge');
        const verBadge = document.createElement('span');
        verBadge.className = 'nook-update-ver-badge';
        verBadge.textContent = `v${info.version}`;
        badgeWrap.append(majorBadge, verBadge);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'nook-update-modal-close';
        closeBtn.setAttribute('aria-label', this._txt('close'));
        closeBtn.textContent = '\u00d7';
        closeBtn.addEventListener('click', () => this.closeMajorModal());

        topRow.append(badgeWrap, closeBtn);

        const titleEl = document.createElement('h2');
        titleEl.id = 'nookMajorModalTitle';
        titleEl.className = 'nook-major-title';
        titleEl.textContent = titleText;

        hero.append(topRow, titleEl);

        if (summaryText) {
            const summaryWrap = document.createElement('div');
            summaryWrap.className = 'nook-major-summary-wrap';
            summaryText.split(/\n{2,}/).forEach((para) => {
                const clean = para.trim();
                if (!clean) return;
                const summaryEl = document.createElement('p');
                summaryEl.className = 'nook-major-summary';
                summaryEl.textContent = clean;
                summaryWrap.appendChild(summaryEl);
            });
            hero.appendChild(summaryWrap);
        }

        if (info.date) {
            const dateEl = document.createElement('div');
            dateEl.className = 'nook-update-date';
            dateEl.textContent = info.date;
            hero.appendChild(dateEl);
        }

        const foot = document.createElement('div');
        foot.className = 'nook-major-foot';

        const discordUrl = (typeof NookShared !== 'undefined' && NookShared.DISCORD_INVITE_URL)
            ? NookShared.DISCORD_INVITE_URL
            : 'https://discord.gg/sQajEU4yZt';
        const discordBtn = document.createElement('a');
        discordBtn.className = 'nook-major-discord-btn';
        discordBtn.href = discordUrl;
        discordBtn.target = '_blank';
        discordBtn.rel = 'noopener noreferrer';
        discordBtn.textContent = this._txt('joinDiscord');

        const ctaBtn = document.createElement('button');
        ctaBtn.type = 'button';
        ctaBtn.className = 'nook-update-primary-btn is-major';
        ctaBtn.textContent = this._txt('explore');
        ctaBtn.addEventListener('click', () => this.closeMajorModal());

        foot.append(discordBtn, ctaBtn);

        if (notes.length > 0) {
            const list = document.createElement('ul');
            list.className = 'nook-major-notes-list';
            notes.forEach((line, idx) => {
                const li = document.createElement('li');
                li.className = 'nook-major-note-item';
                const num = document.createElement('span');
                num.className = 'nook-major-note-num';
                num.textContent = String(idx + 1).padStart(2, '0');
                const txt = document.createElement('span');
                txt.className = 'nook-major-note-text';
                txt.textContent = String(line);
                li.append(num, txt);
                list.appendChild(li);
            });
            panel.append(hero, list, foot);
        } else {
            panel.append(hero, foot);
        }
    },

    openMajorModal(info) {
        this._renderMajorModal(info);
        this._hideToast();
        this._majorModalEl.classList.add('is-open');
    },

    closeMajorModal() {
        if (this._latestInfo?.version) {
            this._markVersionSeen(this._latestInfo.version);
        }
        if (this._majorModalEl) {
            this._majorModalEl.classList.remove('is-open');
        }
    }
};

window.NookUpdater = NookUpdater;
