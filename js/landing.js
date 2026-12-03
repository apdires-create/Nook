// ==========================================================================
// NOOK LANDING PAGE (ALFA SÜRÜMÜ)
// Temiz & Sade: Demo Profil Kartı, 3D Flip Formu, Oturum ve Turnstile Akışı
// ==========================================================================

// #region 1: NOOK PROFIL KARTI DEMO MOTORU (4 TEMA DÜNYASI & ACCENT BÜTÜNLÜĞÜ)
(function () {
    const THEME_ORDER = ["default", "obsidian", "paper", "grid"];

    const NOOK_PROFILES = [
        { name: "Luna", role: "Professional Backlog Ignorer", bio: "Currently pretending I'll finish Hollow Knight before buying another indie game. My Steam wishlist has become its own ecosystem.", links: ["Steam", "Backloggd", "GitHub"], theme: "default", accent: "#7fdcff" },
        { name: "Sable", role: "Freelance Vibes Consultant", bio: "Designs interfaces, then spends four hours picking the border-radius. It's a whole personality now.", links: ["Dribbble", "Behance", "GitHub"], theme: "obsidian", accent: "#c084fc" },
        { name: "Wren", role: "Self-Appointed Playlist Curator", bio: "Makes a new playlist for every mood, every season, and one specifically for 'walking home in the rain thinking about anime.'", links: ["Spotify", "Letterboxd"], theme: "paper", accent: "#e08b4f" },
        { name: "Dex", role: "Undefeated at Losing Save Files", bio: "Lost 40 hours of a Stardew Valley save to a coffee spill. Rebuilt the farm out of spite. It's better now.", links: ["Steam", "itch.io", "GitHub"], theme: "grid", accent: "#4f8cff" },
        { name: "Mira", role: "Part-Time Main Character", bio: "Ranks anime openings more seriously than actual life decisions. Currently three rewatches deep into Frieren.", links: ["AniList", "Spotify", "Twitch"], theme: "default", accent: "#e879f9" },
        { name: "Nyx", role: "Full-Time Manga Chapter Refresher", bio: "Checks for new chapters every day at 9am like it's a job. Technically it kind of is now.", links: ["AniList", "GitHub", "Bionluk"], theme: "obsidian", accent: "#f472b6" },
        { name: "Kite", role: "Chronic Tab Hoarder", bio: "137 browser tabs open, 4 of them are things I actually need. The rest are just... company, I guess.", links: ["GitHub", "Letterboxd"], theme: "paper", accent: "#d4a373" },
        { name: "Yuki", role: "Backyard Astronomer, Indoor Cat", bio: "Owns a telescope. Has used it twice. Mostly just likes knowing it's there, like a very expensive houseplant.", links: ["GitHub", "Letterboxd", "Spotify"], theme: "grid", accent: "#2ee5c5" },
        { name: "Rook", role: "Amateur Speedrunner, Professional Rage Quitter", bio: "PB is 12:04. Personal worst is throwing the controller across the room at 11:58. Working on both.", links: ["Twitch", "YouTube"], theme: "default", accent: "#fbbf24" },
        { name: "Ash", role: "Certified Overthinker of Character Builds", bio: "Spent longer theorycrafting a Baldur's Gate 3 party comp than actually playing the game. No regrets.", links: ["Steam", "GitHub"], theme: "obsidian", accent: "#fb7185" }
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
        container.setAttribute("data-card-theme", themeId);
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

    window.NookProfileCard = { mountAll, mount, mountNext, themeOrder: THEME_ORDER, profiles: NOOK_PROFILES };
})();
// #endregion

// #region 2: LANDING SAYFA VE FORM YÖNETİCİSİ
function landingEkraniniBaslat() {
    // 1. Profil kartlarını mount et
    if (window.NookProfileCard) window.NookProfileCard.mountAll();

    // 2. DOM Elemanları
    const landingBox = document.getElementById('main-landing-box');
    const mainTitle = document.getElementById('landing-main-title');
    const usernameInput = document.getElementById('landing-username');
    const emailInput = document.getElementById('landing-email');
    const passwordInput = document.getElementById('landing-password');
    const submitBtn = document.getElementById('landing-submit-btn');
    const switchText = document.getElementById('landing-switch-text');
    const switchBtn = document.getElementById('landing-switch-action');

    const mainForm = document.getElementById('landing-main-form');
    const forgotForm = document.getElementById('landing-forgot-form');
    const forgotTrigger = document.getElementById('landing-forgot-trigger');
    const forgotEmail = document.getElementById('landing-forgot-email');
    const forgotSubmitBtn = document.getElementById('landing-forgot-submit-btn');
    const forgotBackBtn = document.getElementById('landing-forgot-back-btn');
    const auxLinks = document.getElementById('landing-aux-links');

    const navUserMenu = document.getElementById('landing-user-menu');
    const navUserTrigger = document.getElementById('landing-user-trigger');
    const navDropdown = document.getElementById('landing-nav-dropdown');
    const navUserName = document.getElementById('landing-user-name');
    const navGoProfile = document.getElementById('landing-go-profile');
    const navLogoutBtn = document.getElementById('landing-logout-btn');

    const flipCardInner = document.getElementById('hero-flip-card');
    const visualWrapper = document.querySelector('.tilted-visual-wrapper');
    const heroRight = document.querySelector('.landing-hero-right');
    const heroLoginBtn = document.getElementById('hero-login-btn');
    const heroStartBtn = document.getElementById('hero-start-btn');
    const heroDemoLink = document.getElementById('hero-demo-link');
    const flipFrontTrigger = document.getElementById('flip-front-trigger');
    const flipBackBtn = document.getElementById('flip-back-btn');

    // Örnek Profil (@apdi) bağlantısını ortam desteğine göre (localhost / subfolder / prod) dinamik ayarla
    if (heroDemoLink && typeof buildProfileUrl === 'function') {
        heroDemoLink.href = buildProfileUrl('apdi');
    }

    let isLandingLoginMode = true;
    let isCardHovered = false;
    let autoRotateTimer = null;

    function stopCardRotation() {
        if (autoRotateTimer) {
            clearInterval(autoRotateTimer);
            autoRotateTimer = null;
        }
    }

    function startCardRotation() {
        stopCardRotation();
        if (document.hidden) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        autoRotateTimer = window.setInterval(() => {
            if (document.hidden || isCardHovered) return;
            if (flipCardInner && flipCardInner.classList.contains('is-flipped')) return;
            window.NookProfileCard?.mountNext();
        }, 8000);
    }

    if (heroRight) {
        heroRight.addEventListener('mouseenter', () => { isCardHovered = true; });
        heroRight.addEventListener('mouseleave', () => { isCardHovered = false; });
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopCardRotation();
        } else {
            startCardRotation();
        }
    });

    startCardRotation();

    // 3. Form Modu ve Kart Dönüş Kontrolü
    function flipToBack(targetMode) {
        if (flipCardInner && !flipCardInner.classList.contains('is-flipped')) {
            flipCardInner.classList.add('is-flipped');
            if (visualWrapper) visualWrapper.classList.add('is-flat');
            if (typeof turnstileWidgetiHazirla === 'function') {
                requestAnimationFrame(() => turnstileWidgetiHazirla('landing-turnstile'));
            }
        }
        if (targetMode === 'register' && isLandingLoginMode) {
            if (switchBtn) switchBtn.click();
        } else if (targetMode === 'login' && !isLandingLoginMode) {
            if (switchBtn) switchBtn.click();
        }
    }

    function flipToFront() {
        if (flipCardInner && flipCardInner.classList.contains('is-flipped')) {
            flipCardInner.classList.remove('is-flipped');
            if (visualWrapper) visualWrapper.classList.remove('is-flat');
        }
    }

    if (heroLoginBtn) {
        heroLoginBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            flipToBack('login');
        });
    }

    if (heroStartBtn) {
        heroStartBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            flipToBack('register');
        });
    }

    if (flipFrontTrigger) {
        flipFrontTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            flipToBack(isLandingLoginMode ? 'login' : 'register');
        });
    }

    if (flipBackBtn) {
        flipBackBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            flipToFront();
        });
    }

    // 4. Oturum Açıksa Navbar Kullanıcı Menüsü (Idempotent)
    function guncelleNavbarOturumMenusu() {
        if (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu && typeof aktifKullaniciAdi !== 'undefined' && aktifKullaniciAdi) {
            if (heroLoginBtn) heroLoginBtn.style.display = 'none';
            if (navUserMenu) navUserMenu.style.display = 'block';
            if (navUserName) navUserName.textContent = `@${aktifKullaniciAdi}`;
            if (navGoProfile) navGoProfile.href = (typeof buildProfileUrl === 'function') ? buildProfileUrl(aktifKullaniciAdi) : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
            
            if (navUserTrigger && navDropdown && !navUserTrigger.dataset.bound) {
                navUserTrigger.dataset.bound = '1';
                navUserTrigger.addEventListener('click', (e) => {
                    e.stopPropagation();
                    navDropdown.classList.toggle('is-open');
                });
                document.addEventListener('click', () => {
                    navDropdown.classList.remove('is-open');
                });
            }

            if (navLogoutBtn && !navLogoutBtn.dataset.bound) {
                navLogoutBtn.dataset.bound = '1';
                navLogoutBtn.addEventListener('click', async () => {
                    if (typeof sistemdenCikisYap === 'function') {
                        await sistemdenCikisYap();
                    }
                });
            }
        }
    }

    window.landingOturumMenusuGuncelle = guncelleNavbarOturumMenusu;
    guncelleNavbarOturumMenusu();

    // 5. Başlık Havuzları & Mod Değişimi
    const loginBasliklari = [
        "Nook'a Dön",
        "Kendi Köşene Geç",
        "Tekrar Hoş Geldin",
        "Kaldığın Yerden"
    ];

    const registerBasliklari = [
        "Kendi Köşeni Yarat",
        "Dijital Denize Açıl",
        "Bir Nook İnşa Et",
        "Kendine Bir Alan Aç"
    ];

    const rastgeleBaslikSec = (dizi) => dizi[Math.floor(Math.random() * dizi.length)];
    if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(loginBasliklari);

    if (switchBtn) {
        switchBtn.addEventListener('click', () => {
            isLandingLoginMode = !isLandingLoginMode;
            if (typeof authHataTemizle === 'function') authHataTemizle();

            if (isLandingLoginMode) {
                if (landingBox) landingBox.classList.remove('register-mode');
                if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(loginBasliklari);
                if (submitBtn) submitBtn.textContent = 'Giriş Yap';
                if (switchText) switchText.textContent = 'Hesabın yok mu?';
                switchBtn.textContent = 'Kayıt Ol';
                if (usernameInput) usernameInput.value = '';
                if (auxLinks) auxLinks.style.display = 'flex';
            } else {
                if (landingBox) landingBox.classList.add('register-mode');
                if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(registerBasliklari);
                if (submitBtn) submitBtn.textContent = 'Kayıt Ol';
                if (switchText) switchText.textContent = 'Zaten hesabın var mı?';
                switchBtn.textContent = 'Giriş Yap';
                if (auxLinks) auxLinks.style.display = 'none';
            }
            if (typeof turnstileWidgetiHazirla === 'function') {
                requestAnimationFrame(() => turnstileWidgetiHazirla('landing-turnstile'));
            }
        });
    }

    // 6. Şifremi Unuttum Formu
    if (forgotTrigger && mainForm && forgotForm) {
        forgotTrigger.addEventListener('click', () => {
            if (typeof authHataTemizle === 'function') authHataTemizle();
            mainForm.style.display = 'none';
            forgotForm.style.display = 'flex';
            if (mainTitle) mainTitle.textContent = 'Şifre Sıfırlama';
            if (emailInput?.value && forgotEmail) forgotEmail.value = emailInput.value;
            if (typeof turnstileWidgetiHazirla === 'function') {
                requestAnimationFrame(() => turnstileWidgetiHazirla('landing-forgot-turnstile'));
            }
        });
    }

    if (forgotBackBtn && mainForm && forgotForm) {
        forgotBackBtn.addEventListener('click', () => {
            if (typeof authHataTemizle === 'function') authHataTemizle();
            forgotForm.style.display = 'none';
            mainForm.style.display = 'flex';
            if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(loginBasliklari);
            if (typeof turnstileWidgetiHazirla === 'function') {
                requestAnimationFrame(() => turnstileWidgetiHazirla('landing-turnstile'));
            }
        });
    }

    if (forgotSubmitBtn) {
        forgotSubmitBtn.addEventListener('click', async () => {
            const email = forgotEmail?.value.trim();
            forgotSubmitBtn.disabled = true;
            forgotSubmitBtn.textContent = 'Gönderiliyor...';
            if (typeof sistemeSifreSifirlamaGonder === 'function') {
                await sistemeSifreSifirlamaGonder(email, '#landing-forgot-error-box', 'landing-forgot-turnstile');
            }
            forgotSubmitBtn.disabled = false;
            forgotSubmitBtn.textContent = 'Sıfırlama Bağlantısı Gönder';
        });
    }

    // 7. Giriş / Kayıt Form Gönderimi
    if (submitBtn) {
        submitBtn.addEventListener('click', async () => {
            const email = emailInput?.value.trim();
            const password = passwordInput?.value.trim();
            if (!email || !password) {
                if (typeof authHataGoster === 'function') authHataGoster("E-posta ve şifre zorunludur!");
                return;
            }

            submitBtn.disabled = true;
            submitBtn.textContent = 'İşleniyor...';

            if (isLandingLoginMode) {
                if (typeof sistemeGirisYap === 'function') {
                    await sistemeGirisYap(email, password, 'landing-turnstile');
                }
            } else {
                const username = usernameInput?.value.trim();
                if (!username || username.length < 3) {
                    if (typeof authHataGoster === 'function') authHataGoster("En az 3 karakterli bir kullanıcı adı gereklidir!");
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Kayıt Ol';
                    return;
                }
                if (typeof sistemeKayitOl === 'function') {
                    await sistemeKayitOl(email, password, username, 'landing-turnstile');
                }
            }

            submitBtn.disabled = false;
            submitBtn.textContent = isLandingLoginMode ? 'Giriş Yap' : 'Kayıt Ol';
        });
    }

    if (passwordInput) {
        passwordInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (submitBtn) submitBtn.click();
            }
        });
    }
}
// #endregion
