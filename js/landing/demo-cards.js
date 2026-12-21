export const NookProfileCard = (() => {
    const THEME_ORDER = ["default", "obsidian", "paper", "grid"];

    const NOOK_PROFILES = [
        {
            name: "Luna",
            role: "Oyun Koleksiyoncusu",
            roleEn: "Game Collector",
            bio: "Hollow Knight'ı bitirmeden yeni bir indie oyun almamaya çalışıyor. Steam istek listesi artık başlı başına bir ekosistem.",
            bioEn: "Trying not to buy another indie game before finishing Hollow Knight. Her Steam wishlist is now its own ecosystem.",
            tags: ["GAMER", "INDIE", "COLLECTOR", "PIXEL ART", "OST", "COZY"],
            linkDetails: [
                { title: "Steam", url: "steamcommunity.com/id/luna", color: "#66c0f4", badge: "ST" },
                { title: "Backloggd", url: "backloggd.com/u/luna", color: "#ea6d8c", badge: "BG" },
                { title: "Discord", url: "discord.gg/lunacove", color: "#5865f2", badge: "DC" },
                { title: "GitHub", url: "github.com/luna-dev", color: "#e6edf3", badge: "GH" },
                { title: "YouTube", url: "youtube.com/@lunaplays", color: "#ff0033", badge: "YT" }
            ],
            theme: "default", accent: "#7fdcff"
        },
        {
            name: "Sable",
            role: "Arayüz Tasarımcısı",
            roleEn: "UI Designer",
            bio: "Arayüz tasarlıyor, sonra dört saat boyunca doğru köşe yuvarlaklığını seçmeye çalışıyor. Artık bir yaşam biçimi.",
            bioEn: "Designs interfaces, then spends four hours picking the exact border radius. It is a lifestyle now.",
            tags: ["DESIGNER", "UI/UX", "CODER", "TYPE", "MINIMAL", "CSS"],
            linkDetails: [
                { title: "Dribbble", url: "dribbble.com/sable", color: "#ea4c89", badge: "DR" },
                { title: "Behance", url: "behance.net/sableui", color: "#1769ff", badge: "BE" },
                { title: "GitHub", url: "github.com/sable-ui", color: "#e6edf3", badge: "GH" },
                { title: "Figma", url: "figma.com/@sable", color: "#a259ff", badge: "FG" },
                { title: "Pinterest", url: "pinterest.com/sableui", color: "#e60023", badge: "PI" }
            ],
            theme: "obsidian", accent: "#c084fc"
        },
        {
            name: "Wren",
            role: "Çalma Listesi Küratörü",
            roleEn: "Playlist Curator",
            bio: "Her ruh hali, her mevsim ve özellikle yağmurda eve yürürken dinlenebilecek anime müzikleri için ayrı liste yapıyor.",
            bioEn: "Makes a separate playlist for every mood, season, and especially anime OSTs for walking home in the rain.",
            tags: ["MUSIC", "CURATOR", "ANIME", "FILM", "VINYL", "LOFI"],
            linkDetails: [
                { title: "Spotify", url: "open.spotify.com/user/wren", color: "#1db954", badge: "SP" },
                { title: "Letterboxd", url: "letterboxd.com/wren", color: "#00e054", badge: "LB" },
                { title: "AniList", url: "anilist.co/user/wren", color: "#02a9ff", badge: "AL" },
                { title: "Tumblr", url: "tumblr.com/wrennotes", color: "#529ecc", badge: "TB" },
                { title: "YouTube", url: "youtube.com/@wrenost", color: "#ff0033", badge: "YT" }
            ],
            theme: "paper", accent: "#e08b4f"
        },
        {
            name: "Dex",
            role: "Indie Developer",
            roleEn: "Indie Developer",
            bio: "Kahve dökülünce 40 saatlik Stardew Valley çiftliğini kaybetti. İnadına sıfırdan kurdu; şimdi çok daha iyi.",
            bioEn: "Lost a 40-hour Stardew Valley farm to spilled coffee. Rebuilt it out of spite; now it is even better.",
            tags: ["CODER", "GAMER", "INDIE", "RETRO", "PIXEL", "COFFEE"],
            linkDetails: [
                { title: "Steam", url: "steamcommunity.com/id/dex", color: "#66c0f4", badge: "ST" },
                { title: "itch.io", url: "dexbuilds.itch.io", color: "#fa5c5c", badge: "IT" },
                { title: "GitHub", url: "github.com/dexbuilds", color: "#e6edf3", badge: "GH" },
                { title: "Discord", url: "discord.gg/dexlab", color: "#5865f2", badge: "DC" },
                { title: "YouTube", url: "youtube.com/@dexdev", color: "#ff0033", badge: "YT" }
            ],
            theme: "grid", accent: "#4f8cff"
        },
        {
            name: "Mira",
            role: "Anime Küratörü",
            roleEn: "Anime Curator",
            bio: "Anime açılışlarını hayat kararlarından daha ciddiye alıyor. Şu sıralar Frieren'i üçüncü kez izliyor.",
            bioEn: "Takes anime openings more seriously than life decisions. Currently rewatching Frieren for the third time.",
            tags: ["ANIME", "MUSIC", "STREAMER", "MANGA", "OST", "WRITER"],
            linkDetails: [
                { title: "AniList", url: "anilist.co/user/mira", color: "#02a9ff", badge: "AL" },
                { title: "Spotify", url: "open.spotify.com/user/mira", color: "#1db954", badge: "SP" },
                { title: "Twitch", url: "twitch.tv/miracafe", color: "#9146ff", badge: "TW" },
                { title: "Discord", url: "discord.gg/miracafe", color: "#5865f2", badge: "DC" },
                { title: "Pinterest", url: "pinterest.com/miraart", color: "#e60023", badge: "PI" }
            ],
            theme: "default", accent: "#e879f9"
        },
        {
            name: "Nyx",
            role: "Manga Okuyucusu",
            roleEn: "Manga Reader",
            bio: "Her sabah saat 09.00'da yeni bölüm çıkmış mı diye kontrol ediyor. Teknik olarak artık tam zamanlı bir iş sayılır.",
            bioEn: "Checks for new chapters every morning at 9 AM sharp. Technically qualifies as a full-time job now.",
            tags: ["MANGA", "WRITER", "DESIGNER", "ANIME", "READER", "MUSIC"],
            linkDetails: [
                { title: "AniList", url: "anilist.co/user/nyx", color: "#02a9ff", badge: "AL" },
                { title: "GitHub", url: "github.com/nyxnotes", color: "#e6edf3", badge: "GH" },
                { title: "Bionluk", url: "bionluk.com/nyx_tl", color: "#ff4f5a", badge: "BI" },
                { title: "Tumblr", url: "tumblr.com/nyxpages", color: "#529ecc", badge: "TB" },
                { title: "Discord", url: "discord.gg/nyxread", color: "#5865f2", badge: "DC" }
            ],
            theme: "obsidian", accent: "#f472b6"
        },
        {
            name: "Kite",
            role: "Full-Stack Developer",
            roleEn: "Full-Stack Developer",
            bio: "Tarayıcıda 137 sekme açık, sadece 4 tanesi gerçekten lazım. Geri kalanı ise ekranı boş bırakmamak için arkadaşlık ediyor.",
            bioEn: "Has 137 browser tabs open and only needs 4 of them. The rest are just there for emotional support.",
            tags: ["CODER", "FILM", "LINUX", "MUSIC", "READER", "GAMER"],
            linkDetails: [
                { title: "GitHub", url: "github.com/kitedev", color: "#e6edf3", badge: "GH" },
                { title: "Letterboxd", url: "letterboxd.com/kite", color: "#00e054", badge: "LB" },
                { title: "Monkeytype", url: "monkeytype.com/kite", color: "#e2b714", badge: "MT" },
                { title: "Discord", url: "discord.gg/kitedev", color: "#5865f2", badge: "DC" },
                { title: "YouTube", url: "youtube.com/@kitedev", color: "#ff0033", badge: "YT" }
            ],
            theme: "paper", accent: "#d4a373"
        },
        {
            name: "Yuki",
            role: "Balkon Astronomu",
            roleEn: "Balcony Astronomer",
            bio: "Bir teleskobu var. Şimdiye kadar iki kez kullandı. Genelde çok pahalı bir salon bitkisi gibi köşede durmasını seviyor.",
            bioEn: "Owns a telescope and has used it twice. Mostly enjoys keeping it in the corner like a pricey houseplant.",
            tags: ["SCIFI", "FILM", "CODER", "MUSIC", "PHOTO", "SPACE"],
            linkDetails: [
                { title: "GitHub", url: "github.com/yukisky", color: "#e6edf3", badge: "GH" },
                { title: "Letterboxd", url: "letterboxd.com/yukisky", color: "#00e054", badge: "LB" },
                { title: "Spotify", url: "open.spotify.com/user/yuki", color: "#1db954", badge: "SP" },
                { title: "Pinterest", url: "pinterest.com/yukisky", color: "#e60023", badge: "PI" },
                { title: "Tumblr", url: "tumblr.com/yukisky", color: "#529ecc", badge: "TB" }
            ],
            theme: "grid", accent: "#2ee5c5"
        },
        {
            name: "Rook",
            role: "Amatör Speedrunner",
            roleEn: "Amateur Speedrunner",
            bio: "Kişisel rekoru 12:04. En kötü anısı ise 11:58'de kontrolcüyü yere bırakmak. İkisi üzerinde de çalışıyor.",
            bioEn: "Personal best is 12:04. Worst memory is dropping the controller at 11:58. Working on both.",
            tags: ["GAMER", "SPEEDRUN", "STREAM", "CHESS", "RETRO", "CLIPS"],
            linkDetails: [
                { title: "Twitch", url: "twitch.tv/rookruns", color: "#9146ff", badge: "TW" },
                { title: "YouTube", url: "youtube.com/@rookruns", color: "#ff0033", badge: "YT" },
                { title: "Chess.com", url: "chess.com/member/rook", color: "#81b64c", badge: "CH" },
                { title: "Discord", url: "discord.gg/rookruns", color: "#5865f2", badge: "DC" },
                { title: "Steam", url: "steamcommunity.com/id/rook", color: "#66c0f4", badge: "ST" }
            ],
            theme: "default", accent: "#fbbf24"
        },
        {
            name: "Ash",
            role: "RPG Build Uzmanı",
            roleEn: "RPG Build Crafter",
            bio: "Baldur's Gate 3'te parti kurgulamaya, oyunun kendisinden daha fazla saat harcadı. Hiç pişman değil.",
            bioEn: "Spent more hours planning parties in Baldur's Gate 3 than actually playing it. Zero regrets.",
            tags: ["GAMER", "RPG", "GUIDES", "WRITER", "FANTASY", "OST"],
            linkDetails: [
                { title: "Steam", url: "steamcommunity.com/id/ash", color: "#66c0f4", badge: "ST" },
                { title: "GitHub", url: "github.com/ashbuilds", color: "#e6edf3", badge: "GH" },
                { title: "Discord", url: "discord.gg/ashbuilds", color: "#5865f2", badge: "DC" },
                { title: "YouTube", url: "youtube.com/@ashbuilds", color: "#ff0033", badge: "YT" },
                { title: "Pinterest", url: "pinterest.com/ashbuilds", color: "#e60023", badge: "PI" }
            ],
            theme: "obsidian", accent: "#fb7185"
        }
    ];

    const STORAGE_PREFIX = "nook_last_profile__";

    const TAG_TR_MAP = {
        "GAMER": "OYUNCU",
        "COLLECTOR": "KOLEKSİYON",
        "PIXEL ART": "PİKSEL SANAT",
        "PIXEL": "PİKSEL",
        "DESIGNER": "TASARIMCI",
        "CODER": "YAZILIM",
        "TYPE": "TİPOGRAFİ",
        "MINIMAL": "MİNİMAL",
        "MUSIC": "MÜZİK",
        "CURATOR": "KÜRATÖR",
        "ANIME": "ANİME",
        "FILM": "FİLM",
        "VINYL": "PLAK",
        "COFFEE": "KAHVE",
        "STREAMER": "YAYINCI",
        "STREAM": "YAYIN",
        "WRITER": "YAZAR",
        "READER": "OKUR",
        "SCIFI": "BİLİM KURGU",
        "PHOTO": "FOTOĞRAF",
        "SPACE": "UZAY",
        "CHESS": "SATRANÇ",
        "CLIPS": "KLİP",
        "GUIDES": "REHBER",
        "FANTASY": "FANTASTİK"
    };

    function pickRandomIndex(poolLength, excludeIndex) {
        if (poolLength <= 1) return 0;
        let index;
        do { index = Math.floor(Math.random() * poolLength); } while (index === excludeIndex);
        return index;
    }

    function getLastIndex(key) {
        try {
            const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
            return raw === null ? -1 : parseInt(raw, 10);
        } catch (e) { return -1; }
    }

    function setLastIndex(key, index) {
        try { window.localStorage.setItem(STORAGE_PREFIX + key, String(index)); } catch (e) {}
    }

    function initials(name) { return name.trim().charAt(0).toUpperCase(); }

    function getAccentInk(hex) {
        const clean = (hex || "").replace("#", "");
        if (clean.length !== 6) return "#0d0718";
        const r = parseInt(clean.slice(0, 2), 16) / 255;
        const g = parseInt(clean.slice(2, 4), 16) / 255;
        const b = parseInt(clean.slice(4, 6), 16) / 255;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return lum > 0.38 ? "#0d0718" : "#ffffff";
    }

    const FALLBACK_LINK_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
    const faviconCache = new Map();

    function extractDomainFromUrl(rawUrl) {
        const clean = String(rawUrl || '').trim().replace(/^https?:\/\//i, '');
        return clean.split(/[/?#]/)[0].trim().toLowerCase();
    }

    function applyFaviconToSlot(slotEl, domain) {
        if (!slotEl || !domain) return;
        let entry = faviconCache.get(domain);

        const mountImg = (resolved) => {
            if (!slotEl.isConnected) return;
            const img = resolved.img.cloneNode(false);
            img.className = 'demo-back-favicon-img';
            img.alt = '';
            img.setAttribute('aria-hidden', 'true');
            slotEl.innerHTML = '';
            slotEl.appendChild(img);
        };

        if (entry) {
            if (entry.status === 'loaded') {
                mountImg(entry);
            } else if (entry.status === 'loading') {
                entry.listeners.add(mountImg);
            }
            return;
        }

        const url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
        const img = new Image();
        img.decoding = 'async';
        entry = { status: 'loading', url, img, listeners: new Set([mountImg]) };
        faviconCache.set(domain, entry);

        img.onload = () => {
            entry.status = 'loaded';
            entry.listeners.forEach((fn) => fn(entry));
            entry.listeners.clear();
        };
        img.onerror = () => {
            entry.status = 'error';
            entry.listeners.clear();
        };
        img.src = url;
    }

    function isEnglishLang() {
        return typeof I18n !== 'undefined' && typeof I18n.getLang === 'function' && I18n.getLang() === 'en';
    }

    function renderBack(backEl, profile) {
        if (!backEl) return;
        const isEn = isEnglishLang();
        const liveAccent = profile.accent || "#2ee5c5";
        const themeId = profile.theme || "default";
        const mode = profile.mode || "dark";
        const linkDetails = Array.isArray(profile.linkDetails) ? profile.linkDetails : [];
        const backLabel = isEn ? "Back to front" : "Ön yüze dön";
        const linksTitle = isEn ? "Links" : "Bağlantılar";

        backEl.setAttribute("data-card-theme", themeId);
        backEl.setAttribute("data-card-mode", mode);
        backEl.style.setProperty("--card-accent", liveAccent);
        backEl.style.setProperty("--card-accent-ink", getAccentInk(liveAccent));

        backEl.innerHTML = `
            <div class="demo-back-inner">
                <div class="demo-back-header">
                    <button type="button" class="demo-back-flip-btn" data-demo-flip-back aria-label="${backLabel}">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <polyline points="15 18 9 12 15 6"></polyline>
                        </svg>
                    </button>
                    <h3 class="demo-back-title">${linksTitle}</h3>
                </div>
                <div class="demo-back-links">
                    ${linkDetails.map((item) => {
                        const domain = extractDomainFromUrl(item.url);
                        return `
                            <div class="demo-back-link-row">
                                <span class="demo-back-link-icon" data-favicon-domain="${domain}" style="color: ${item.color || "var(--card-accent)"};">${FALLBACK_LINK_SVG}</span>
                                <div class="demo-back-link-copy">
                                    <strong>${item.title}</strong>
                                    <span>${item.url}</span>
                                </div>
                                <span class="demo-back-link-arrow" aria-hidden="true">↗</span>
                            </div>
                        `;
                    }).join("")}
                </div>
            </div>
        `;

        backEl.querySelectorAll('.demo-back-link-icon[data-favicon-domain]').forEach((slotEl) => {
            applyFaviconToSlot(slotEl, slotEl.dataset.faviconDomain);
        });
    }

    function render(container, profile, isEntering) {
        const isEn = isEnglishLang();
        container._currentProfile = profile;
        const liveAccent = profile.accent || "#2ee5c5";
        const themeId = profile.theme || "default";
        const mode = profile.mode || "dark";
        const rawTags = Array.isArray(profile.tags) ? profile.tags : [];
        const tags = isEn ? rawTags : rawTags.map((t) => TAG_TR_MAP[t] || t);
        const hasFlipBack = Boolean(container.closest(".flip-card-inner")?.querySelector("[data-nook-card-back]"));
        const displayRole = (isEn && profile.roleEn) ? profile.roleEn : profile.role;
        const displayBio = (isEn && profile.bioEn) ? profile.bioEn : profile.bio;
        const flipLabel = isEn ? "View links" : "Bağlantıları gör";

        container.setAttribute("data-card-theme", themeId);
        container.setAttribute("data-card-mode", mode);
        container.style.setProperty("--card-accent", liveAccent);
        container.style.setProperty("--card-accent-ink", getAccentInk(liveAccent));

        const enteringClass = isEntering ? " is-entering" : "";
        container.innerHTML = `
            <div class="user-card-preview-inner${enteringClass}">
                <div class="user-card-preview-banner">
                    ${hasFlipBack ? `
                        <button type="button" class="user-card-flip-icon" data-demo-flip-front aria-label="${flipLabel}" title="${flipLabel}">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <polyline points="17 1 21 5 17 9"></polyline>
                                <path d="M3 11V9a4 4 0 0 1 4-4h14"></path>
                                <polyline points="7 23 3 19 7 15"></polyline>
                                <path d="M21 13v2a4 4 0 0 1-4 4H3"></path>
                            </svg>
                        </button>
                    ` : ""}
                </div>
                <div class="user-card-preview-avatar">
                    ${initials(profile.name)}
                </div>
                <div class="user-card-preview-body">
                    <div class="user-card-preview-name">${profile.name}</div>
                    <div class="user-card-preview-role" style="color: var(--card-accent);">${displayRole}</div>
                    <div class="user-card-preview-bio">${displayBio}</div>
                    <div class="user-card-preview-tags">
                        ${tags.map(t => `<span class="user-card-preview-pill">${t}</span>`).join("")}
                    </div>
                </div>
            </div>
        `;

        if (hasFlipBack) {
            const backEl = container.closest(".flip-card-inner")?.querySelector("[data-nook-card-back]");
            renderBack(backEl, profile);
        }

        if (isEntering) {
            const nextInner = container.querySelector(".user-card-preview-inner");
            if (nextInner) {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        nextInner.classList.remove("is-entering");
                    });
                });
            }
        }
    }

    function swapProfile(container, profile) {
        if (container._swapTimer) {
            clearTimeout(container._swapTimer);
            container._swapTimer = null;
        }
        const inner = container.querySelector(".user-card-preview-inner");
        if (!inner) {
            render(container, profile, false);
            return;
        }
        inner.classList.add("is-switching");
        container._swapTimer = window.setTimeout(() => {
            container._swapTimer = null;
            render(container, profile, true);
        }, 300);
    }

    function mount(container) {
        const key = container.dataset.nookKey || "global";
        const lastIndex = getLastIndex(key);
        const nextIndex = pickRandomIndex(NOOK_PROFILES.length, lastIndex);
        setLastIndex(key, nextIndex);
        render(container, NOOK_PROFILES[nextIndex]);
    }

    function mountNext() {
        document.querySelectorAll("[data-nook-card]").forEach((container) => {
            const flipInner = container.closest(".flip-card-inner");
            if (flipInner && flipInner.classList.contains("is-flipped")) return;
            const currentTheme = container.getAttribute("data-card-theme") || "default";
            const currentName = container.querySelector(".user-card-preview-name")?.textContent || "";
            const nextTheme = THEME_ORDER[(THEME_ORDER.indexOf(currentTheme) + 1) % THEME_ORDER.length];
            const pool = NOOK_PROFILES.filter((p) => p.theme === nextTheme && p.name !== currentName);
            const fallbackPool = NOOK_PROFILES.filter((p) => p.name !== currentName);
            const candidates = pool.length ? pool : fallbackPool;
            const chosen = candidates[Math.floor(Math.random() * candidates.length)];
            if (chosen) swapProfile(container, chosen);
        });
    }

    function mountAll() {
        document.querySelectorAll("[data-nook-card]").forEach(mount);
    }

    if (typeof window !== "undefined") {
        window.addEventListener("nook:langchange", () => {
            document.querySelectorAll("[data-nook-card]").forEach((container) => {
                if (container._currentProfile) {
                    render(container, container._currentProfile, false);
                }
            });
        });
    }

    return { mountAll, mount, mountNext, renderCard: render, themeOrder: THEME_ORDER, profiles: NOOK_PROFILES };
})();

if (typeof window !== 'undefined') {
    window.NookProfileCard = NookProfileCard;
}

export function createDemoFlipCardHtml(prefix, cardKey) {
    return `
        <div class="tilted-visual-wrapper" id="${prefix}-visual-wrapper" data-nook-demo-flip>
            <div class="flip-card-inner" id="${prefix}-flip-card">
                <div class="flip-card-front" id="${prefix}-flip-front-trigger">
                    <div class="nook-profile-card nook-user-card-preview" data-nook-card data-nook-key="${cardKey}"></div>
                </div>
                <div class="flip-card-back" id="${prefix}-flip-back-trigger">
                    <div class="nook-profile-card nook-demo-card-back" id="${prefix}-demo-back" data-nook-card-back="${cardKey}"></div>
                </div>
            </div>
        </div>
    `;
}

export function createAuthFlipCardHtml(prefix, cardKey, options = {}) {
    const startOpen = Boolean(options.startOpen);
    const wrapperClasses = startOpen ? "tilted-visual-wrapper is-flat is-auth-only" : "tilted-visual-wrapper";
    const innerClasses = startOpen ? "flip-card-inner is-flipped" : "flip-card-inner";
    const boxClasses = startOpen ? "landing-box register-mode" : "landing-box";
    const closeStyle = startOpen ? ' style="display: none;"' : "";
    return `
        <div class="${wrapperClasses}" id="${prefix}-visual-wrapper">
            <div class="${innerClasses}" id="${prefix}-flip-card">
                <div class="flip-card-front" id="${prefix}-flip-front-trigger" style="cursor: pointer;" title="Giriş / Kayıt için tıkla" data-i18n-title="landing.auth.flipToAuth">
                    <div class="nook-profile-card nook-user-card-preview" data-nook-card data-nook-key="${cardKey}"></div>
                </div>
                <div class="flip-card-back">
                    <div class="${boxClasses}" id="${prefix}-landing-box">
                        <button type="button" class="landing-box-close" id="${prefix}-flip-back-btn" aria-label="Giriş formunu kapat" data-i18n-aria="landing.auth.closeForm"${closeStyle}>&times;</button>
                        <h2 id="${prefix}-main-title" class="landing-title">Nook</h2>
                        <div class="landing-form-container" id="${prefix}-main-form">
                            <div class="landing-oauth-row" id="${prefix}-oauth-row">
                                <button type="button" class="landing-oauth-btn landing-oauth-google" id="${prefix}-oauth-google" data-oauth-provider="google">
                                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                                        <path fill="#EA4335" d="M12 10.2v3.92h5.45c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.04H12z"/>
                                        <path fill="#34A853" d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22z"/>
                                        <path fill="#FBBC05" d="M6.3 13.75a6 6 0 0 1 0-3.5V7.61H2.89a10 10 0 0 0 0 8.78l3.41-2.64z"/>
                                        <path fill="#4285F4" d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.75 2 12 2a10 10 0 0 0-9.11 5.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"/>
                                    </svg>
                                    <span>Google</span>
                                </button>
                                <button type="button" class="landing-oauth-btn landing-oauth-discord" id="${prefix}-oauth-discord" data-oauth-provider="discord">
                                    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                                        <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.3 18.3 0 0 0-5.48 0 12.6 12.6 0 0 0-.62-1.25.07.07 0 0 0-.08-.04A19.7 19.7 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z"/>
                                    </svg>
                                    <span>Discord</span>
                                </button>
                            </div>
                            <div class="landing-auth-divider" aria-hidden="true"><span data-i18n="common.or">veya</span></div>
                            <div class="landing-username-group" id="${prefix}-username-group">
                                <input type="text" id="${prefix}-username" class="landing-auth-input" placeholder="Kullanıcı Adı (Örn: apdi)" data-i18n-placeholder="auth.usernamePlaceholder" aria-label="Kullanıcı adı" data-i18n-aria="auth.username" maxlength="20" autocomplete="username" spellcheck="false">
                                <div class="username-live-meta is-landing" id="${prefix}-username-meta">
                                    <span class="username-live-preview" id="${prefix}-username-preview">nookhub.space/@kullanici</span>
                                    <span class="username-live-status" id="${prefix}-username-status" aria-live="polite"></span>
                                </div>
                            </div>
                            <div>
                                <input type="email" id="${prefix}-email" class="landing-auth-input" placeholder="E-posta" data-i18n-placeholder="auth.email" aria-label="E-posta adresi" data-i18n-aria="auth.emailAddress" autocomplete="email">
                            </div>
                            <div>
                                <input type="password" id="${prefix}-password" class="landing-auth-input" placeholder="Şifre" data-i18n-placeholder="auth.password" aria-label="Şifre" data-i18n-aria="auth.password">
                            </div>
                            <div class="landing-aux-links" id="${prefix}-aux-links">
                                <button type="button" class="auth-link-btn" id="${prefix}-forgot-trigger" data-i18n="auth.forgotTrigger">Şifremi unuttum</button>
                            </div>
                            <div class="auth-error-box" id="${prefix}-error-box" style="display: none;"></div>
                            <div id="${prefix}-turnstile" class="cf-turnstile"></div>
                            <button type="button" id="${prefix}-submit-btn" class="landing-submit-btn" data-i18n="auth.login">Giriş Yap</button>
                            <div class="landing-auth-switch">
                                <span id="${prefix}-switch-text" data-i18n="auth.switchToRegister.0">Hesabın yok mu?</span>
                                <button type="button" id="${prefix}-switch-action" class="landing-auth-switch-btn" data-i18n="auth.register">Kayıt Ol</button>
                            </div>
                        </div>
                        <div class="landing-form-container" id="${prefix}-forgot-form" style="display: none;">
                            <p class="auth-info-desc" data-i18n="auth.forgotDesc">Hesabına kayıtlı e-posta adresini gir, sana şifre sıfırlama bağlantısı gönderelim.</p>
                            <div>
                                <input type="email" id="${prefix}-forgot-email" class="landing-auth-input" placeholder="E-posta" data-i18n-placeholder="auth.email" autocomplete="email">
                            </div>
                            <div class="auth-error-box" id="${prefix}-forgot-error-box" style="display: none;"></div>
                            <div id="${prefix}-forgot-turnstile" class="cf-turnstile"></div>
                            <button type="button" id="${prefix}-forgot-submit-btn" class="landing-submit-btn" data-i18n="auth.forgotSubmit">Sıfırlama Bağlantısı Gönder</button>
                            <div class="landing-auth-switch">
                                <button type="button" id="${prefix}-forgot-back-btn" class="landing-auth-switch-btn" data-i18n="auth.forgotBack">← Giriş Yap'a Dön</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}
