export const NookProfileCard = (() => {
    const THEME_ORDER = ["default", "obsidian", "paper", "grid"];

    const NOOK_PROFILES = [
        { name: "Luna", role: "Oyun Koleksiyoncusu", bio: "Hollow Knight'ı bitirmeden yeni bir indie oyun almamaya çalışıyor. Steam istek listesi artık başlı başına bir ekosistem.", links: ["Steam", "Backloggd", "GitHub"], theme: "default", accent: "#7fdcff" },
        { name: "Sable", role: "Arayüz Tasarımcısı", bio: "Arayüz tasarlıyor, sonra dört saat boyunca doğru köşe yuvarlaklığını seçmeye çalışıyor. Artık bir yaşam biçimi.", links: ["Dribbble", "Behance", "GitHub"], theme: "obsidian", accent: "#c084fc" },
        { name: "Wren", role: "Çalma Listesi Küratörü", bio: "Her ruh hali, her mevsim ve özellikle yağmurda eve yürürken dinlenebilecek anime müzikleri için ayrı liste yapıyor.", links: ["Spotify", "Letterboxd"], theme: "paper", accent: "#e08b4f" },
        { name: "Dex", role: "Kayıt Dosyası Mağduru", bio: "Kahve dökülünce 40 saatlik Stardew Valley çiftliğini kaybetti. İnadına sıfırdan kurdu; şimdi çok daha iyi.", links: ["Steam", "itch.io", "GitHub"], theme: "grid", accent: "#4f8cff" },
        { name: "Mira", role: "Yarı Zamanlı Başrol", bio: "Anime açılışlarını hayat kararlarından daha ciddiye alıyor. Şu sıralar Frieren'i üçüncü kez izliyor.", links: ["AniList", "Spotify", "Twitch"], theme: "default", accent: "#e879f9" },
        { name: "Nyx", role: "Manga Okuyucusu", bio: "Her sabah saat 09.00'da yeni bölüm çıkmış mı diye kontrol ediyor. Teknik olarak artık tam zamanlı bir iş sayılır.", links: ["AniList", "GitHub", "Bionluk"], theme: "obsidian", accent: "#f472b6" },
        { name: "Kite", role: "Sekme Biriktiricisi", bio: "Tarayıcıda 137 sekme açık, sadece 4 tanesi gerçekten lazım. Geri kalanı ise ekranı boş bırakmamak için arkadaşlık ediyor.", links: ["GitHub", "Letterboxd"], theme: "paper", accent: "#d4a373" },
        { name: "Yuki", role: "Balkon Astronomu", bio: "Bir teleskobu var. Şimdiye kadar iki kez kullandı. Genelde çok pahalı bir salon bitkisi gibi köşede durmasını seviyor.", links: ["GitHub", "Letterboxd", "Spotify"], theme: "grid", accent: "#2ee5c5" },
        { name: "Rook", role: "Amatör Speedrunner", bio: "Kişisel rekoru 12:04. En kötü anısı ise 11:58'de kontrolcüyü yere bırakmak. İkisi üzerinde de çalışıyor.", links: ["Twitch", "YouTube"], theme: "default", accent: "#fbbf24" },
        { name: "Ash", role: "Karakter Yapılandırma Uzmanı", bio: "Baldur's Gate 3'te parti kurgulamaya, oyunun kendisinden daha fazla saat harcadı. Hiç pişman değil.", links: ["Steam", "GitHub"], theme: "obsidian", accent: "#fb7185" }
    ];

    const STORAGE_PREFIX = "nook_last_profile__";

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

    function render(container, profile, isEntering) {
        const liveAccent = profile.accent || "#2ee5c5";
        const themeId = profile.theme || "default";
        const mode = profile.mode || "dark";
        container.setAttribute("data-card-theme", themeId);
        container.setAttribute("data-card-mode", mode);
        container.style.setProperty("--card-accent", liveAccent);
        container.style.setProperty("--card-accent-ink", getAccentInk(liveAccent));

        const enteringClass = isEntering ? " is-entering" : "";
        container.innerHTML = `
            <div class="user-card-preview-inner${enteringClass}">
                <div class="user-card-preview-banner">
                    <span class="user-card-badge">NOOK</span>
                </div>
                <div class="user-card-preview-avatar">
                    ${initials(profile.name)}
                </div>
                <div class="user-card-preview-body">
                    <div class="user-card-preview-name">${profile.name}</div>
                    <div class="user-card-preview-role" style="color: var(--card-accent);">${profile.role}</div>
                    <div class="user-card-preview-bio">${profile.bio}</div>
                    <div class="user-card-preview-tags">
                        ${profile.links.map(l => `<span class="user-card-preview-pill">${l}</span>`).join("")}
                    </div>
                </div>
            </div>
        `;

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

    return { mountAll, mount, mountNext, renderCard: render, themeOrder: THEME_ORDER, profiles: NOOK_PROFILES };
})();

if (typeof window !== 'undefined') {
    window.NookProfileCard = NookProfileCard;
}

export function createAuthFlipCardHtml(prefix, cardKey) {
    return `
        <div class="tilted-visual-wrapper" id="${prefix}-visual-wrapper">
            <div class="flip-card-inner" id="${prefix}-flip-card">
                <div class="flip-card-front" id="${prefix}-flip-front-trigger" style="cursor: pointer;" title="Giriş / Kayıt için tıkla">
                    <div class="nook-profile-card nook-user-card-preview" data-nook-card data-nook-key="${cardKey}"></div>
                </div>
                <div class="flip-card-back">
                    <div class="landing-box" id="${prefix}-landing-box">
                        <button type="button" class="landing-box-close" id="${prefix}-flip-back-btn" aria-label="Giriş formunu kapat">&times;</button>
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
                            <div class="landing-auth-divider" aria-hidden="true"><span>veya</span></div>
                            <div class="landing-username-group" id="${prefix}-username-group">
                                <input type="text" id="${prefix}-username" class="landing-auth-input" placeholder="Kullanıcı Adı (Örn: apdi)" aria-label="Kullanıcı adı" maxlength="20" autocomplete="username" spellcheck="false">
                                <div class="username-live-meta is-landing" id="${prefix}-username-meta">
                                    <span class="username-live-preview" id="${prefix}-username-preview">nookhub.space/@kullanici</span>
                                    <span class="username-live-status" id="${prefix}-username-status" aria-live="polite"></span>
                                </div>
                            </div>
                            <div>
                                <input type="email" id="${prefix}-email" class="landing-auth-input" placeholder="E-posta" aria-label="E-posta adresi" autocomplete="email">
                            </div>
                            <div>
                                <input type="password" id="${prefix}-password" class="landing-auth-input" placeholder="Şifre" aria-label="Şifre">
                            </div>
                            <div class="landing-aux-links" id="${prefix}-aux-links">
                                <button type="button" class="auth-link-btn" id="${prefix}-forgot-trigger">Şifremi unuttum</button>
                            </div>
                            <div class="auth-error-box" id="${prefix}-error-box" style="display: none;"></div>
                            <div id="${prefix}-turnstile" class="cf-turnstile"></div>
                            <button type="button" id="${prefix}-submit-btn" class="landing-submit-btn">Giriş Yap</button>
                            <div class="landing-auth-switch">
                                <span id="${prefix}-switch-text">Hesabın yok mu?</span>
                                <button type="button" id="${prefix}-switch-action" class="landing-auth-switch-btn">Kayıt Ol</button>
                            </div>
                        </div>
                        <div class="landing-form-container" id="${prefix}-forgot-form" style="display: none;">
                            <p class="auth-info-desc">Hesabına kayıtlı e-posta adresini gir, sana şifre sıfırlama bağlantısı gönderelim.</p>
                            <div>
                                <input type="email" id="${prefix}-forgot-email" class="landing-auth-input" placeholder="E-posta" autocomplete="email">
                            </div>
                            <div class="auth-error-box" id="${prefix}-forgot-error-box" style="display: none;"></div>
                            <div id="${prefix}-forgot-turnstile" class="cf-turnstile"></div>
                            <button type="button" id="${prefix}-forgot-submit-btn" class="landing-submit-btn">Sıfırlama Bağlantısı Gönder</button>
                            <div class="landing-auth-switch">
                                <button type="button" id="${prefix}-forgot-back-btn" class="landing-auth-switch-btn">← Giriş Yap'a Dön</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}
