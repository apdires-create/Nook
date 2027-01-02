export function initDiscoverShowcase({ landingScreen, mobileMq } = {}) {
    // 9. Keşfet Bölümü: 5:7 Hareketli Kart Destesi Önizlemeleri
    const discoverStage = document.getElementById('discover-stage-card');
    const discoverTabsWrap = document.getElementById('discover-tabs');
    const discoverTabs = [...document.querySelectorAll('[data-discover-tab]')];
    const DISCOVER_TAB_ORDER = ['card', 'showcase', 'gaming', 'widgets'];
    let discoverActiveKey = 'card';
    let discoverFocusIdx = 0;
    let tabCycleTimer = null;
    let tabResumeTimer = null;
    let discoverSectionVisible = true;
    let discoverPointerInside = false;

    const getDiscoverDecks = (isEn) => ({
        card: [
            {
                type: 'front',
                badge: isEn ? 'PROFILE' : 'PROFİL',
                initial: 'A',
                name: 'apdi',
                handle: '@apdi',
                role: isEn ? 'Designer & Gamer' : 'Tasarımcı & Oyuncu',
                bio: isEn
                    ? 'A digital corner collecting favorite works, ranks, and links in a single card.'
                    : 'Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek kartta toplayan dijital köşe.',
                pills: ['Valorant', 'Letterboxd', 'GitHub'],
                accent: '#2ee5c5',
                accentRgb: '46, 229, 197'
            },
            {
                type: 'front',
                badge: isEn ? 'PROFILE' : 'PROFİL',
                initial: 'M',
                name: 'mert',
                handle: '@mert',
                role: isEn ? 'Developer & Chess' : 'Geliştirici & Satranç',
                bio: isEn
                    ? 'Collects open-source projects, typing speed, and daily chess elo in one link.'
                    : 'Açık kaynak projelerini, klavye hızını ve günlük satranç elosunu tek bağlantıda topluyor.',
                pills: ['GitHub', 'Chess.com', 'Monkeytype'],
                accent: '#c084fc',
                accentRgb: '192, 132, 252'
            },
            {
                type: 'front',
                badge: isEn ? 'PROFILE' : 'PROFİL',
                initial: 'E',
                name: 'ece',
                handle: '@ece',
                role: isEn ? 'Film & Music' : 'Sinema & Müzik',
                bio: isEn
                    ? 'Shares favorite movies, series picks, and playlists inside a personal showcase.'
                    : 'Favori filmlerini, dizi seçkilerini ve çalma listelerini kişisel vitrininde paylaşıyor.',
                pills: ['Letterboxd', 'Spotify', 'Duolingo'],
                accent: '#fbbf24',
                accentRgb: '251, 191, 36'
            }
        ],
        showcase: [
            {
                type: 'showcase',
                heading: isEn ? 'Anime & Series' : 'Anime & Dizi',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Frieren', note: isEn ? 'A quiet story about the journey itself.' : 'Yolculuğun kendisini anlatan en sakin seri.', poster: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Arcane', note: isEn ? 'Every frame is a painting.' : 'Her karesi tablo.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/536/1340287.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Edgerunners', note: isEn ? 'Short and unforgettable.' : 'Kısa ama çarpıcı.', poster: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/small/bx120377-ayZPoxiWt4Li.jpg' }
                ]
            },
            {
                type: 'showcase',
                heading: isEn ? 'Game Showcase' : 'Oyun Vitrini',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Hollow Knight', note: isEn ? 'Unmatched sense of wonder and mood.' : 'Keşif hissi ve atmosferi hâlâ rakipsiz.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/367520/library_600x900.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Elden Ring', note: isEn ? 'Peak exploration.' : 'Keşif duygusu zirve.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Hades', note: isEn ? 'Effortless flow.' : 'Akıcılığı kusursuz.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1145360/library_600x900.jpg' }
                ]
            },
            {
                type: 'showcase',
                heading: isEn ? 'Series Picks' : 'Dizi Seçkisi',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Breaking Bad', note: isEn ? 'A masterclass in tension and editing.' : 'Her bölümü gerilim ve kurgu dersi.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/501/1253519.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Severance', note: isEn ? 'Flawless suspense.' : 'Gerilimi kusursuz.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Mr. Robot', note: isEn ? 'Peak cyber storytelling.' : 'Siber anlatının zirvesi.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/211/528026.jpg' }
                ]
            }
        ],
        gaming: [
            {
                type: 'gaming',
                game: 'Valorant',
                tag: 'RIOT ID',
                rank: 'Ascendant 2',
                score: isEn ? '68 RR · 56% WR' : '68 RR · %56 WR',
                emblem: 'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/22/smallicon.png',
                peakLabel: isEn ? 'PEAK' : 'ZİRVE',
                peak: 'Immortal 1',
                peakEmblem: 'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/24/smallicon.png',
                banner: 'assets/images/valo-banner-2.webp',
                accent: '#ff4655'
            },
            {
                type: 'gaming',
                game: 'League of Legends',
                tag: 'TR1',
                rank: 'Emerald I',
                score: '74 LP · Support',
                emblem: 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/emerald.svg',
                peakLabel: isEn ? 'PEAK' : 'ZİRVE',
                peak: 'Diamond IV',
                peakEmblem: 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/diamond.svg',
                banner: 'assets/images/lol-banner-2.webp',
                accent: '#c89b3c'
            },
            {
                type: 'gaming',
                game: 'Counter-Strike 2',
                tag: 'FACEIT',
                rank: 'Level 8',
                score: isEn ? '1,790 Elo · 54% Win' : '1,790 Elo · %54 Win',
                faceitLevel: '8',
                peakLabel: isEn ? 'PEAK' : 'ZİRVE',
                peak: 'Level 9',
                peakFaceitLevel: '9',
                banner: 'assets/images/cs2-banner.jpg',
                accent: '#de6b2c'
            }
        ],
        widgets: [
            {
                type: 'widget',
                kind: 'monkeytype',
                name: 'Monkeytype',
                tag: isEn ? '60S TEST' : '60SN TEST',
                metric: '128',
                unit: 'WPM',
                heroSub: isEn ? 'English 1k · Live Speed' : 'İngilizce 1k · Canlı Hız',
                stats: [
                    { k: isEn ? 'Accuracy' : 'Doğruluk', v: isEn ? '98%' : '%98' },
                    { k: isEn ? 'Consistency' : 'Tutarlılık', v: isEn ? '91%' : '%91' }
                ],
                barPct: 98,
                footerLabel: isEn ? '15s Best' : '15sn En İyi',
                footerVal: '141 WPM',
                accent: '#e2b714'
            },
            {
                type: 'widget',
                kind: 'chess',
                name: 'Chess.com',
                tag: isEn ? 'CHESS' : 'SATRANÇ',
                metric: '1840',
                unit: 'ELO',
                heroSub: isEn ? 'Rapid Rating · @apdi' : 'Rapid Puanı · @apdi',
                modes: [
                    { k: 'Rapid', v: '1840' },
                    { k: 'Blitz', v: '1765' },
                    { k: 'Bullet', v: '1710' }
                ],
                footerLabel: isEn ? 'Win Rate' : 'Galibiyet',
                footerVal: isEn ? '58% · 1,240 Games' : '%58 · 1,240 Oyun',
                accent: '#81b64c'
            },
            {
                type: 'widget',
                kind: 'duolingo',
                name: 'Duolingo',
                tag: isEn ? 'STREAK' : 'SERİ',
                metric: '420',
                unit: isEn ? 'DAYS' : 'GÜN',
                heroSub: isEn ? 'Unbroken Daily Streak' : 'Kesintisiz Günlük Seri',
                stats: [
                    { k: isEn ? 'League' : 'Lig', v: isEn ? 'Emerald' : 'Zümrüt' },
                    { k: isEn ? 'Total XP' : 'Toplam XP', v: '14.2K' }
                ],
                days: isEn ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'],
                footerLabel: isEn ? 'Active Language' : 'Aktif Dil',
                footerVal: isEn ? 'Spanish · B1' : 'İspanyolca · B1',
                accent: '#58cc02'
            }
        ]
    });
    const isEnglishLang = () => typeof I18n !== 'undefined' && typeof I18n.getLang === 'function' && I18n.getLang() === 'en';
    const getCurrentDecks = () => getDiscoverDecks(isEnglishLang());

    const getWidgetIcon = (kind) => {
        if (kind === 'monkeytype') return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"></rect><line x1="6" y1="10" x2="6.01" y2="10"></line><line x1="10" y1="10" x2="10.01" y2="10"></line><line x1="14" y1="10" x2="14.01" y2="10"></line><line x1="18" y1="10" x2="18.01" y2="10"></line><line x1="7" y1="14" x2="17" y2="14"></line></svg>';
        if (kind === 'chess') return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 4 3 4-2 5H9l-2-5 3-4-1-4z"></path><line x1="6" y1="20" x2="18" y2="20"></line></svg>';
        return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c2.5 3.5 5 6 5 10a5 5 0 0 1-10 0c0-2.5 1.2-4.5 2.5-6.5.5 1.5 1.5 2.5 2.5 2.5 0-2 0-4 0-6z"></path></svg>';
    };

    const renderDeckCardInner = (card) => {
        if (card.type === 'front') {
            const initial = card.initial || (card.name || 'N').charAt(0).toUpperCase();
            return `
                <div class="deck-face-banner">
                    <span class="deck-face-badge">${card.badge || 'PROFİL'}</span>
                </div>
                <div class="deck-face-avatar">${initial}</div>
                <strong class="deck-face-name">${card.name}</strong>
                <span class="deck-face-handle">${card.handle} · ${card.role}</span>
                <p class="deck-face-bio">${card.bio}</p>
                <div class="deck-face-pills">${card.pills.map((p) => `<span>${p}</span>`).join('')}</div>
            `;
        }
        if (card.type === 'showcase') {
            return `
                <div class="deck-wing-head"><span>SHOWCASE</span><strong>${card.heading}</strong></div>
                <div class="deck-showcase-rows">
                    ${card.items.map((it, idx) => `
                        <div class="deck-showcase-row ${it.tier}${idx === 0 ? ' is-hero-item' : ''}">
                            <img src="${it.poster}" alt="${it.title}" loading="lazy" decoding="async">
                            <div class="deck-showcase-meta">
                                <span class="discover-tier-badge ${it.tier}">${it.rank}</span>
                                <strong>${it.title}</strong>
                                <p>${it.note}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        if (card.type === 'gaming') {
            const currentEmblem = card.emblem
                ? `<img src="${card.emblem}" alt="${card.rank}" class="deck-gaming-emblem" loading="lazy" decoding="async">`
                : `<span class="deck-faceit-badge" style="border-color: ${card.accent}; color: ${card.accent};">${card.faceitLevel}</span>`;
            const peakEmblem = card.peakEmblem
                ? `<img src="${card.peakEmblem}" alt="${card.peak}" class="deck-gaming-peak-emblem" loading="lazy" decoding="async">`
                : `<span class="deck-faceit-badge is-sm" style="border-color: ${card.accent}; color: ${card.accent};">${card.peakFaceitLevel}</span>`;
            return `
                <div class="deck-gaming-banner" style="background-image: linear-gradient(180deg, rgba(13,7,24,0.12) 0%, rgba(13,7,24,0.94) 95%), url('${card.banner}');">
                    <span class="deck-gaming-tag" style="border-color: ${card.accent};">${card.tag}</span>
                    <span class="deck-gaming-game">${card.game}</span>
                </div>
                <div class="deck-gaming-body">
                    <div class="deck-gaming-stat-box is-current" style="border-color: color-mix(in oklab, ${card.accent} 45%, transparent);">
                        ${currentEmblem}
                        <div class="deck-gaming-stat-text">
                            <strong class="deck-gaming-rank" style="color: ${card.accent};">${card.rank}</strong>
                            <span class="deck-gaming-sub">${card.score}</span>
                        </div>
                    </div>
                    <div class="deck-gaming-stat-box is-peak">
                        <span class="deck-gaming-peak-label">${card.peakLabel}</span>
                        <div class="deck-gaming-peak-right">
                            ${peakEmblem}
                            <strong class="deck-gaming-peak-val">${card.peak}</strong>
                        </div>
                    </div>
                </div>
            `;
        }
        let widgetMiddle = '';
        if (card.kind === 'monkeytype') {
            widgetMiddle = `
                <div class="deck-widget-stats-row">
                    ${card.stats.map((s) => `<div class="deck-widget-stat-cell"><span>${s.k}</span><strong>${s.v}</strong></div>`).join('')}
                </div>
                <div class="deck-widget-progress-track"><div class="deck-widget-progress-fill" style="width: ${card.barPct}%; background: ${card.accent};"></div></div>
            `;
        } else if (card.kind === 'chess') {
            widgetMiddle = `
                <div class="deck-widget-mode-grid">
                    ${card.modes.map((m) => `<div class="deck-widget-mode-cell"><span>${m.k}</span><strong>${m.v}</strong></div>`).join('')}
                </div>
            `;
        } else {
            widgetMiddle = `
                <div class="deck-widget-stats-row">
                    ${card.stats.map((s) => `<div class="deck-widget-stat-cell"><span>${s.k}</span><strong>${s.v}</strong></div>`).join('')}
                </div>
                <div class="deck-widget-streak-dots">
                    ${card.days.map((d) => `<span style="border-color: ${card.accent}; background: color-mix(in oklab, ${card.accent} 22%, transparent); color: ${card.accent};">${d}</span>`).join('')}
                </div>
            `;
        }
        return `
            <div class="deck-wing-head">
                <div class="deck-widget-head-left" style="color: ${card.accent};">${getWidgetIcon(card.kind)}<strong>${card.name}</strong></div>
                <span>${card.tag}</span>
            </div>
            <div class="deck-widget-body">
                <div class="deck-widget-hero" style="border-color: color-mix(in oklab, ${card.accent} 38%, transparent); background: radial-gradient(circle at 50% 35%, color-mix(in oklab, ${card.accent} 18%, transparent), rgba(255,255,255,0.03));">
                    <div class="deck-widget-hero-val">
                        <strong class="deck-widget-metric" style="color: ${card.accent};">${card.metric}</strong>
                        <span class="deck-widget-unit">${card.unit}</span>
                    </div>
                    <span class="deck-widget-hero-sub">${card.heroSub}</span>
                </div>
                <div class="deck-widget-middle">
                    ${widgetMiddle}
                </div>
                <div class="deck-widget-footer-bar">
                    <span>${card.footerLabel}</span>
                    <strong>${card.footerVal}</strong>
                </div>
            </div>
        `;
    };

    let activeDeckFocusIdx = 0;

    const applyDeckPositions = (focusIdx = activeDeckFocusIdx) => {
        if (!discoverStage) return;
        activeDeckFocusIdx = focusIdx;
        const cards = [...discoverStage.querySelectorAll('.deck-card')];
        cards.forEach((el, idx) => {
            el.classList.remove('is-focus', 'is-prev', 'is-next', 'is-active-front');
            if (idx === 0) {
                el.classList.add('is-focus');
            } else if (idx === 1) {
                el.classList.add('is-prev');
            } else {
                el.classList.add('is-next');
            }
            if (idx === activeDeckFocusIdx) {
                el.classList.add('is-active-front');
            }
            el.style.zIndex = String(4 - Math.abs(idx - activeDeckFocusIdx));
        });
    };

    let deckDwellTimer = null;
    let renderSwapTimer = null;
    let discoverTouchPaused = false;
    let mobileScrollRaf = null;
    const DESKTOP_TAB_DURATION_MS = 4500;
    let desktopTabWaitingAtCap = false;
    const MOBILE_DECK_DURATION_MS = 5200;
    const MOBILE_RELEASE_RESUME_MS = 1500;
    const isDiscoverMobile = () => (mobileMq ? mobileMq.matches : window.innerWidth <= 900);

    const syncMobileDeckCentered = () => {
        const stageEl = discoverStage?.querySelector('.discover-deck-stage');
        if (!stageEl) return;
        if (!isDiscoverMobile()) {
            stageEl.classList.remove('is-centered');
            return;
        }
        stageEl.classList.toggle('is-centered', stageEl.scrollWidth <= stageEl.clientWidth + 4);
    };

    const setActiveMobileDot = (activeIdx) => {
        if (!discoverStage) return;
        discoverStage.querySelectorAll('.discover-deck-dot').forEach((dot, idx) => {
            const isActive = idx === activeIdx;
            dot.classList.toggle('is-active', isActive);
            dot.setAttribute('aria-current', isActive ? 'true' : 'false');
        });
    };

    const updateMobileDots = () => {
        const stageEl = discoverStage?.querySelector('.discover-deck-stage');
        if (!stageEl || !isDiscoverMobile()) return;
        const cards = [...stageEl.querySelectorAll('.deck-card')];
        if (!cards.length) return;
        const stageRect = stageEl.getBoundingClientRect();
        const centerX = stageRect.left + stageRect.width / 2;
        let closestIdx = 0;
        let minDiff = Infinity;
        cards.forEach((card, idx) => {
            const r = card.getBoundingClientRect();
            const diff = Math.abs((r.left + r.width / 2) - centerX);
            if (diff < minDiff) {
                minDiff = diff;
                closestIdx = idx;
            }
        });
        setActiveMobileDot(closestIdx);
    };

    const syncTabProgressBar = (durationMs, active, reset = true) => {
        if (!discoverTabsWrap) return;
        if (!active) {
            discoverTabsWrap.classList.remove('is-progress-running', 'is-progress-capped', 'is-progress-completing');
            return;
        }
        if (reset) {
            discoverTabsWrap.classList.remove('is-progress-running', 'is-progress-capped', 'is-progress-completing');
            discoverTabsWrap.style.setProperty('--tab-cycle-ms', `${durationMs}ms`);
            void discoverTabsWrap.offsetWidth;
            discoverTabsWrap.classList.add('is-progress-running');
        }
    };

    const capTabProgressBar = () => {
        if (!discoverTabsWrap) return;
        discoverTabsWrap.classList.remove('is-progress-running', 'is-progress-completing');
        discoverTabsWrap.classList.add('is-progress-capped');
    };

    const advanceDiscoverTab = () => {
        const curIdx = DISCOVER_TAB_ORDER.indexOf(discoverActiveKey);
        const nextKey = DISCOVER_TAB_ORDER[(curIdx + 1) % DISCOVER_TAB_ORDER.length];
        setActiveDiscoverTab(nextKey);
    };

    const stopDiscoverDeckMotion = () => {
        if (deckDwellTimer) {
            clearTimeout(deckDwellTimer);
            deckDwellTimer = null;
        }
        if (mobileScrollRaf) {
            cancelAnimationFrame(mobileScrollRaf);
            mobileScrollRaf = null;
        }
    };

    const scheduleMobileTabAdvance = (durationMs = MOBILE_DECK_DURATION_MS) => {
        if (deckDwellTimer) {
            clearTimeout(deckDwellTimer);
            deckDwellTimer = null;
        }
        if (document.hidden || !discoverSectionVisible || discoverTouchPaused) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        syncTabProgressBar(durationMs, true, true);
        deckDwellTimer = window.setTimeout(() => {
            deckDwellTimer = null;
            if (!document.hidden && discoverSectionVisible && !discoverTouchPaused && isDiscoverMobile()) {
                advanceDiscoverTab();
            }
        }, durationMs);
    };

    const startDiscoverMobileFlow = () => {
        stopDiscoverDeckMotion();
        syncMobileDeckCentered();
        updateMobileDots();
        if (document.hidden || !discoverSectionVisible || discoverTouchPaused) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        scheduleMobileTabAdvance(MOBILE_DECK_DURATION_MS);
    };

    const renderDiscoverPreview = (key, onRendered, instant = false) => {
        if (!discoverStage) return;
        if (renderSwapTimer) {
            clearTimeout(renderSwapTimer);
            renderSwapTimer = null;
        }
        const decks = getCurrentDecks();
        discoverActiveKey = decks[key] ? key : 'card';
        const deck = decks[discoverActiveKey];
        const dotsAria = isEnglishLang() ? 'Card preview order' : 'Kart önizleme sırası';

        const commitRender = () => {
            discoverStage.innerHTML = `
                <div class="discover-deck-stage">
                    ${deck.map((card, idx) => {
                        const accentStyle = card.accent && card.accentRgb
                            ? ` style="--landing-teal: ${card.accent}; --landing-teal-rgb: ${card.accentRgb};"`
                            : '';
                        return `
                        <div class="deck-card" data-deck-idx="${idx}" tabindex="0"${accentStyle}>
                            ${renderDeckCardInner(card)}
                        </div>
                    `;
                    }).join('')}
                </div>
                <div class="discover-deck-dots" role="tablist" aria-label="${dotsAria}">
                    ${deck.map((_, idx) => `<button type="button" class="discover-deck-dot${idx === 0 ? ' is-active' : ''}" data-deck-dot="${idx}" aria-label="${idx + 1} / ${deck.length}" aria-current="${idx === 0 ? 'true' : 'false'}"></button>`).join('')}
                </div>
            `;
            applyDeckPositions(0);
            const stageEl = discoverStage.querySelector('.discover-deck-stage');
            if (stageEl) {
                stageEl.scrollLeft = 0;
                stageEl.addEventListener('scroll', () => {
                    if (!isDiscoverMobile()) return;
                    if (!mobileScrollRaf) {
                        mobileScrollRaf = requestAnimationFrame(() => {
                            mobileScrollRaf = null;
                            updateMobileDots();
                        });
                    }
                    if (deckDwellTimer) {
                        clearTimeout(deckDwellTimer);
                        deckDwellTimer = null;
                    }
                    if (tabResumeTimer) clearTimeout(tabResumeTimer);
                    tabResumeTimer = window.setTimeout(() => {
                        tabResumeTimer = null;
                        if (!document.hidden && discoverSectionVisible && !discoverTouchPaused && isDiscoverMobile()) {
                            scheduleMobileTabAdvance(MOBILE_DECK_DURATION_MS);
                        }
                    }, MOBILE_RELEASE_RESUME_MS);
                }, { passive: true });
            }
            syncMobileDeckCentered();
            setActiveMobileDot(0);

            discoverStage.querySelectorAll('.deck-card').forEach((cardEl, idx) => {
                cardEl.addEventListener('mouseenter', () => {
                    if (isDiscoverMobile()) return;
                    if (idx !== activeDeckFocusIdx) {
                        applyDeckPositions(idx);
                    }
                });
            });

            discoverStage.querySelectorAll('.discover-deck-dot').forEach((dotBtn) => {
                dotBtn.addEventListener('click', () => {
                    const targetIdx = Number(dotBtn.dataset.deckDot);
                    const targetCard = discoverStage.querySelector(`.deck-card[data-deck-idx="${targetIdx}"]`);
                    if (targetCard && typeof targetCard.scrollIntoView === 'function') {
                        targetCard.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    }
                    setActiveMobileDot(targetIdx);
                    if (isDiscoverMobile()) {
                        scheduleMobileTabAdvance(MOBILE_DECK_DURATION_MS);
                    }
                });
            });

            if (instant) {
                discoverStage.classList.remove('is-updating');
                if (typeof onRendered === 'function') onRendered();
                return;
            }
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    discoverStage.classList.remove('is-updating');
                    if (typeof onRendered === 'function') onRendered();
                });
            });
        };

        if (instant) {
            commitRender();
            return;
        }

        discoverStage.classList.add('is-updating');
        renderSwapTimer = window.setTimeout(() => {
            renderSwapTimer = null;
            commitRender();
        }, 120);
    };

    const setActiveDiscoverTab = (key, autoStartMobile = true, instant = false) => {
        stopDiscoverDeckMotion();
        desktopTabWaitingAtCap = false;
        discoverTabs.forEach((t) => {
            const active = t.dataset.discoverTab === key;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', String(active));
        });
        if (discoverStage) {
            discoverStage.setAttribute('aria-labelledby', `discover-tab-${key}`);
        }
        renderDiscoverPreview(key, () => {
            if (autoStartMobile && isDiscoverMobile()) {
                startDiscoverMobileFlow();
            }
        }, instant);
    };

    const stopDiscoverTabCycle = () => {
        if (tabCycleTimer) {
            clearTimeout(tabCycleTimer);
            tabCycleTimer = null;
        }
        if (tabResumeTimer) {
            clearTimeout(tabResumeTimer);
            tabResumeTimer = null;
        }
        desktopTabWaitingAtCap = false;
        syncTabProgressBar(DESKTOP_TAB_DURATION_MS, false);
        stopDiscoverDeckMotion();
    };

    const scheduleDesktopTabNext = (delayMs = DESKTOP_TAB_DURATION_MS) => {
        if (tabCycleTimer) {
            clearTimeout(tabCycleTimer);
            tabCycleTimer = null;
        }
        desktopTabWaitingAtCap = false;
        syncTabProgressBar(DESKTOP_TAB_DURATION_MS, true, true);
        tabCycleTimer = window.setTimeout(() => {
            tabCycleTimer = null;
            if (document.hidden || !discoverSectionVisible || isDiscoverMobile()) return;
            if (discoverPointerInside) {
                desktopTabWaitingAtCap = true;
                capTabProgressBar();
                return;
            }
            advanceDiscoverTab();
            scheduleDesktopTabNext(DESKTOP_TAB_DURATION_MS);
        }, delayMs);
    };

    const startDiscoverTabCycle = () => {
        if (tabCycleTimer) {
            clearTimeout(tabCycleTimer);
            tabCycleTimer = null;
        }
        if (tabResumeTimer) {
            clearTimeout(tabResumeTimer);
            tabResumeTimer = null;
        }
        if (document.hidden || !discoverSectionVisible || discoverTouchPaused) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (isDiscoverMobile()) {
            startDiscoverMobileFlow();
            return;
        }
        scheduleDesktopTabNext(DESKTOP_TAB_DURATION_MS);
    };

    if (discoverStage && discoverTabs.length > 0) {
        setActiveDiscoverTab('card', false);
        startDiscoverTabCycle();

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                stopDiscoverTabCycle();
            } else if (discoverSectionVisible) {
                startDiscoverTabCycle();
            }
        });

        const kesfetSection = document.getElementById('kesfet');
        if ('IntersectionObserver' in window && kesfetSection && landingScreen) {
            const kesfetObs = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    discoverSectionVisible = entry.isIntersecting;
                    if (discoverSectionVisible) startDiscoverTabCycle();
                    else stopDiscoverTabCycle();
                });
            }, { root: landingScreen, threshold: 0.2 });
            kesfetObs.observe(kesfetSection);
        }

        const isInsideDeckCard = (el) => Boolean(el && el.closest && el.closest('.deck-card'));

        discoverStage.addEventListener('mouseover', (e) => {
            if (isDiscoverMobile()) return;
            if (!isInsideDeckCard(e.target) || discoverPointerInside) return;
            discoverPointerInside = true;
        });

        discoverStage.addEventListener('mouseout', (e) => {
            if (isDiscoverMobile()) return;
            if (!isInsideDeckCard(e.target) || isInsideDeckCard(e.relatedTarget)) return;
            if (!discoverPointerInside) return;
            discoverPointerInside = false;
            if (desktopTabWaitingAtCap) {
                desktopTabWaitingAtCap = false;
                if (discoverTabsWrap) {
                    discoverTabsWrap.classList.remove('is-progress-capped');
                    discoverTabsWrap.classList.add('is-progress-completing');
                }
                if (tabResumeTimer) clearTimeout(tabResumeTimer);
                tabResumeTimer = window.setTimeout(() => {
                    tabResumeTimer = null;
                    if (document.hidden || !discoverSectionVisible || discoverPointerInside || isDiscoverMobile()) return;
                    advanceDiscoverTab();
                    scheduleDesktopTabNext(DESKTOP_TAB_DURATION_MS);
                }, 150);
            }
        });

        discoverStage.addEventListener('touchstart', () => {
            if (!isDiscoverMobile()) return;
            discoverTouchPaused = true;
            if (tabResumeTimer) {
                clearTimeout(tabResumeTimer);
                tabResumeTimer = null;
            }
            if (deckDwellTimer) {
                clearTimeout(deckDwellTimer);
                deckDwellTimer = null;
            }
            syncTabProgressBar(MOBILE_DECK_DURATION_MS, false);
        }, { passive: true });

        const handleStageTouchRelease = () => {
            discoverTouchPaused = false;
            if (!isDiscoverMobile()) return;
            if (tabResumeTimer) clearTimeout(tabResumeTimer);
            tabResumeTimer = window.setTimeout(() => {
                tabResumeTimer = null;
                if (document.hidden || !discoverSectionVisible || discoverTouchPaused) return;
                scheduleMobileTabAdvance(MOBILE_DECK_DURATION_MS);
            }, MOBILE_RELEASE_RESUME_MS);
        };

        discoverStage.addEventListener('touchend', handleStageTouchRelease, { passive: true });
        discoverStage.addEventListener('touchcancel', handleStageTouchRelease, { passive: true });

        discoverTabs.forEach((tab) => {
            tab.addEventListener('click', () => {
                const key = tab.dataset.discoverTab;
                discoverTouchPaused = false;
                if (tabResumeTimer) {
                    clearTimeout(tabResumeTimer);
                    tabResumeTimer = null;
                }
                setActiveDiscoverTab(key, true, true);
                if (!isDiscoverMobile()) {
                    scheduleDesktopTabNext(DESKTOP_TAB_DURATION_MS);
                }
            });
        });

        const handleViewportChange = () => {
            syncMobileDeckCentered();
            updateMobileDots();
            if (discoverSectionVisible) {
                startDiscoverTabCycle();
            }
        };
        if (mobileMq && typeof mobileMq.addEventListener === 'function') {
            mobileMq.addEventListener('change', handleViewportChange);
        }
        window.addEventListener('resize', () => {
            syncMobileDeckCentered();
            updateMobileDots();
        }, { passive: true });
        window.addEventListener('nook:langchange', () => {
            const savedFocus = activeDeckFocusIdx;
            renderDiscoverPreview(discoverActiveKey, () => {
                applyDeckPositions(savedFocus);
            }, true);
        });
    }
}
