import { AppState } from '../state.js';

const _vitrinT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

export const renderVitrinPart = {
    vitrinCiz(data) {
        if (!data) return;
        const front = data.front_data || {};
        const isim = front.gorunen_isim || data.kullanici_adi || '-';

        const bannerImg = document.getElementById('bannerImg');
        const avatarImg = document.getElementById('avatarImg');
        const profileName = document.getElementById('profileName');
        const profileTitle = document.getElementById('profileTitle');
        const profileBio = document.getElementById('profileBio');
        const tagsGrid = document.getElementById('tagsGrid');

        const defaultBanner = "https://i.ibb.co/RTNFJZXT/banner-placeholder.png";
        const defaultAvatar = "https://i.ibb.co/8gvf4SNF/pfp-placeholder.png";

        if (bannerImg) {
            const safeBanner = this.getGorselUrl(front.banner_url);
            const hasCustomBanner = Boolean(safeBanner && safeBanner !== '#');
            bannerImg.src = hasCustomBanner ? safeBanner : defaultBanner;
            bannerImg.onerror = () => {
                bannerImg.src = defaultBanner;
                bannerImg.closest('.banner-box')?.classList.add('is-default-media');
            };
            bannerImg.closest('.banner-box')?.classList.toggle('is-default-media', !hasCustomBanner);
        }
        if (avatarImg) {
            const safeAvatar = this.getGorselUrl(front.pfp_url || front.avatar_url);
            const hasCustomAvatar = Boolean(safeAvatar && safeAvatar !== '#');
            avatarImg.src = hasCustomAvatar ? safeAvatar : defaultAvatar;
            avatarImg.onerror = () => {
                avatarImg.src = defaultAvatar;
                avatarImg.closest('.avatar-box')?.classList.add('is-default-media');
            };
            avatarImg.closest('.avatar-box')?.classList.toggle('is-default-media', !hasCustomAvatar);
        }
        if (profileName) profileName.textContent = isim;
        if (profileTitle) {
            const rawUnvan = typeof front.unvan === 'string' ? front.unvan.trim() : '';
            const temizUnvan = rawUnvan === 'Nook Üyesi' ? '' : rawUnvan;
            profileTitle.textContent = temizUnvan;
            profileTitle.classList.toggle('is-empty', !temizUnvan);
        }
        if (profileBio) {
            const temizBio = typeof front.aciklama === 'string' ? front.aciklama.trim() : '';
            profileBio.textContent = temizBio;
            profileBio.classList.toggle('is-empty', !temizBio);
        }

        const sekmeNick = data.kullanici_adi || (typeof KULLANICI_ADI !== 'undefined' ? KULLANICI_ADI : null);
        if (sekmeNick) {
            document.title = `Nook - @${sekmeNick}`;
        }

        if (tagsGrid) {
            const tags = Array.isArray(front.tags)
                ? front.tags.filter(t => t && String(t).trim() !== '').slice(0, 6)
                : [];
            const [r1Count, r2Count] = this.normalizeTagRows(tags, front.tag_rows);
            const row1 = tags.slice(0, r1Count);
            const row2 = tags.slice(r1Count, r1Count + r2Count);

            const renderTagPill = (tag) => {
                const text = String(tag).trim();
                const shortCls = text.length <= 8 ? ' is-short-tag' : '';
                const esc = this.escapeHtml(text);
                return `<span class="tag-pill${shortCls}" data-tag="${esc}" data-tag-tooltip="${esc}"><span class="tag-text">${esc}</span></span>`;
            };

            const rowsHtml = [];
            if (row1.length > 0) {
                rowsHtml.push(`<div class="tags-row${row1.length >= 4 ? ' is-dense-row' : ''}" data-row="0">${row1.map(renderTagPill).join('')}</div>`);
            }
            if (row2.length > 0) {
                rowsHtml.push(`<div class="tags-row${row2.length >= 4 ? ' is-dense-row' : ''}" data-row="1">${row2.map(renderTagPill).join('')}</div>`);
            }
            tagsGrid.innerHTML = rowsHtml.join('');
            this.tagSatirDuzenle(tagsGrid);
            this._initTagTooltip();
        }

        // Eğer sahip modundaysak ve EditManager yüklüyse düzenleme kontrollerini bağla
        if (typeof isOwner !== 'undefined' && isOwner && typeof EditManager !== 'undefined') {
            EditManager.Vitrin?.init();
            EditManager.Media?.overlayleriYerlestir();
        }
    },

    _initTagTooltip() {
        if (this._tagTooltipReady) return;
        this._tagTooltipReady = true;

        const tooltipEl = document.createElement('div');
        tooltipEl.id = 'nookTagTooltip';
        tooltipEl.className = 'nook-tag-tooltip';
        tooltipEl.setAttribute('role', 'tooltip');
        tooltipEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(tooltipEl);

        let activePill = null;

        const hideTooltip = () => {
            activePill = null;
            tooltipEl.classList.remove('is-visible');
            tooltipEl.setAttribute('aria-hidden', 'true');
        };

        const showForPill = (pill) => {
            if (!pill || document.body.classList.contains('is-pointer-dragging')) {
                hideTooltip();
                return;
            }
            const fullText = pill.getAttribute('data-tag-tooltip');
            const textEl = pill.querySelector('.tag-text');
            if (!fullText || !textEl || textEl.scrollWidth <= textEl.clientWidth + 1) {
                hideTooltip();
                return;
            }

            activePill = pill;
            tooltipEl.textContent = fullText;
            tooltipEl.classList.add('is-visible');
            tooltipEl.setAttribute('aria-hidden', 'false');

            const pRect = pill.getBoundingClientRect();
            const tRect = tooltipEl.getBoundingClientRect();
            const margin = 8;

            let left = pRect.left + (pRect.width - tRect.width) / 2;
            left = Math.max(margin, Math.min(window.innerWidth - tRect.width - margin, left));

            let top = pRect.top - tRect.height - 8;
            if (top < margin) {
                top = pRect.bottom + 8;
            }

            tooltipEl.style.left = `${Math.round(left)}px`;
            tooltipEl.style.top = `${Math.round(top)}px`;
        };

        document.addEventListener('pointerover', (e) => {
            if (e.pointerType === 'touch') return;
            const pill = e.target.closest('.tag-pill[data-tag-tooltip]');
            if (pill && pill !== activePill) {
                showForPill(pill);
            }
        });

        document.addEventListener('pointerout', (e) => {
            if (!activePill) return;
            const related = e.relatedTarget;
            if (!related || !activePill.contains(related)) {
                hideTooltip();
            }
        });

        document.addEventListener('pointerdown', hideTooltip, { passive: true });
        window.addEventListener('scroll', hideTooltip, { passive: true, capture: true });
    },

    estimateTagRowWidthCqw(tags) {
        if (!Array.isArray(tags) || tags.length === 0) return 0;
        const gaps = Math.max(0, tags.length - 1) * 1.5;
        const pills = tags.reduce((sum, t) => {
            const len = String(t || '').trim().length;
            return sum + 4.8 + len * 1.95;
        }, 0);
        return pills + gaps;
    },

    canFitTagsInSingleRow(tags, maxWidthCqw = 83) {
        if (!Array.isArray(tags) || tags.length <= 2) return true;
        if (tags.length > 4) return false;
        return this.estimateTagRowWidthCqw(tags) <= maxWidthCqw;
    },

    normalizeTagRows(tags, rawRows) {
        const total = Array.isArray(tags) ? tags.length : 0;
        if (total === 0) return [0, 0];

        if (Array.isArray(rawRows) && rawRows.length >= 2) {
            const r1 = parseInt(rawRows[0], 10);
            const r2 = parseInt(rawRows[1], 10);
            if (Number.isFinite(r1) && Number.isFinite(r2) && r1 >= 0 && r2 >= 0 && r1 <= 4 && r2 <= 4 && (r1 + r2) === total) {
                if (r1 === 0 && r2 > 0) return [r2, 0];
                return [r1, r2];
            }
        }

        // Tek satıra sığan etiketleri ikinci satıra taşıma; sığmıyorsa dengeli böl
        if (total <= 2) {
            return [total, 0];
        }
        if (this.canFitTagsInSingleRow(tags)) {
            return [total, 0];
        }
        if (total === 3) {
            return [2, 1];
        }
        const half = Math.ceil(total / 2);
        return [Math.min(4, half), Math.max(0, total - Math.min(4, half))];
    },

    tagSatirDuzenle(tagsGrid) {
        if (!tagsGrid || tagsGrid.clientWidth === 0) return;

        if (!this._tagFontsHooked && document.fonts && document.fonts.status !== 'loaded' && document.fonts.ready) {
            this._tagFontsHooked = true;
            document.fonts.ready.then(() => {
                const grid = document.getElementById('tagsGrid');
                if (grid) this.tagSatirDuzenle(grid);
            }).catch(() => {});
        }

        tagsGrid.querySelectorAll('.tags-row').forEach((row) => {
            const items = row.querySelectorAll('.tag-pill:not(.is-drag-clone), .tag-add-pill');
            row.classList.toggle('is-dense-row', items.length >= 4);
        });
    },

    formatLinkDisplayUrl(url) {
        const fb = _vitrinT('profile.card.linkFallback', 'Bağlantı');
        if (!url || typeof url !== 'string') return fb;
        let p = url.trim();
        if (!p) return fb;
        try {
            if (!p.startsWith('http://') && !p.startsWith('https://')) p = 'https://' + p;
            const parsed = new URL(p);
            const host = parsed.hostname.replace(/^www\./, '');
            const path = (parsed.pathname === '/' && !parsed.search && !parsed.hash) ? '' : parsed.pathname;
            return host + path + parsed.search + parsed.hash;
        } catch (e) {
            return p.replace(/^https?:\/\/(www\.)?/i, '') || fb;
        }
    },

    extractDomainName(url) {
        const fb = _vitrinT('profile.card.linkFallback', 'Bağlantı');
        if (!url || typeof url !== 'string') return fb;
        let p = url.trim();
        if (!p) return fb;
        try {
            if (!p.startsWith('http://') && !p.startsWith('https://')) p = 'https://' + p;
            const host = new URL(p).hostname.replace(/^www\./, '').toLowerCase();
            const parts = host.split('.').filter(Boolean);
            let label = host;
            if (parts.length >= 3 && /^(com|co|org|net|edu|gov)$/.test(parts[parts.length - 2])) {
                label = parts[parts.length - 3];
            } else if (parts.length >= 2) {
                label = parts[parts.length - 2];
            } else if (parts.length === 1) {
                label = parts[0];
            }
            return (label.charAt(0).toUpperCase() + label.slice(1)).slice(0, 15) || fb;
        } catch (e) {
            return fb;
        }
    },

    // 1.2: Arka Yüz (Saf Linkler) Render Fonksiyonu
    linklerCiz(data) {
        const wrapper = document.getElementById('links-wrapper');
        if (!wrapper) return;

        const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
        const isPreview = typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive;

        // Sahip modunda (önizleme kapalıysa) doğrudan düzenlenebilir akordeon görünümünü çiz
        if (isUserOwner && !isPreview && typeof EditManager !== 'undefined' && EditManager.BackViews) {
            EditManager.BackViews.init();
            return;
        }

        const kart = (data && data.kullanici_adi) ? data : (typeof kartVerisi !== 'undefined' ? kartVerisi : {});
        const links = Array.isArray(kart.links) ? kart.links : (Array.isArray(data) ? data : []);

        if (links.length === 0) {
            wrapper.innerHTML = `<p class="placeholder-text" style="text-align: center; color: var(--text-tertiary); padding: 4cqh 0; font-size: var(--cq-fs-body);">${this.escapeHtml(_vitrinT('profile.card.emptyLinks', 'Henüz bağlantı eklenmemiş.'))}</p>`;
        } else {
            wrapper.innerHTML = links.map(link => {
                const baslik = (link.baslik || link.isim || '').trim() || this.extractDomainName(link.url);
                const domain = this.formatLinkDisplayUrl(link.url);

                return `
                    <a href="${this.escapeHtml(this.safeUrl(link.url))}" target="_blank" rel="noopener noreferrer" class="nook-link-row">
                        <div class="nook-link-main">
                            <div class="nook-link-icon">${this.getLinkIcon(link.url)}</div>
                            <div class="nook-link-info">
                                <span class="nook-link-name">${this.escapeHtml(baslik)}</span>
                                <span class="nook-link-domain">${this.escapeHtml(domain)}</span>
                            </div>
                        </div>
                    </a>
                `;
            }).join('');
        }
    },

safeUrl(url) {
        if (url === null || url === undefined) return '#';
        let temiz = String(url).trim();
        if (!temiz || /[\u0000-\u001F\u007F]/.test(temiz)) return '#';

        if (!/^https?:\/\//i.test(temiz)) {
            if (temiz.startsWith('//')) return '#';
            if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(temiz) && !/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+:\d+(?:[/?#]|$)/.test(temiz)) {
                return '#';
            }
            temiz = 'https://' + temiz;
        }

        try {
            const parsed = new URL(temiz);
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '#';
            if (!parsed.hostname || /\s/.test(parsed.href)) return '#';
            return parsed.href;
        } catch {
            return '#';
        }
    },

    getCleanDomain(url) {
        if (!url) return '';
        try {
            let parsed = String(url).trim();
            if (!parsed.startsWith('http://') && !parsed.startsWith('https://')) {
                parsed = 'https://' + parsed;
            }
            return new URL(parsed).hostname.replace(/^www\./i, '');
        } catch {
            return _vitrinT('profile.card.externalLink', 'Harici Bağlantı');
        }
    },

    getGorselUrl(url) {
        if (!url || typeof url !== 'string') return null;
        const temiz = url.trim();
        if (!temiz) return null;
        const safe = this.safeUrl(temiz);
        if (!safe || safe === '#') return null;
        if (safe.includes('image.tmdb.org/t/p/')) {
            return safe.replace(/\/t\/p\/w(?:92|154|185|342)\//, '/t/p/w500/');
        }
        return safe;
    },

    getLinkIcon(url) {
        const fallbackSvg = '<svg class="link-fallback-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>';
        if (!url) return fallbackSvg;
        try {
            let parsed = String(url).trim();
            if (!parsed.startsWith('http://') && !parsed.startsWith('https://')) {
                parsed = 'https://' + parsed;
            }
            const domain = new URL(parsed).hostname.replace(/^www\./, '');
            if (!domain) return fallbackSvg;
            return `<img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64" alt="${this.escapeHtml(_vitrinT('profile.card.siteIconAlt', 'Site İkonu'))}" loading="lazy" data-img-fallback="next-block"><svg class="link-fallback-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
        } catch (e) {
            return fallbackSvg;
        }
    },

escapeHtml(str) {
        if (typeof NookShared !== 'undefined' && typeof NookShared.escapeHtml === 'function') {
            return NookShared.escapeHtml(str);
        }
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
};
