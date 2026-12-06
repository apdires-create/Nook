// ==========================================================================
// NOOK LANDING PAGE (ALFA SÜRÜMÜ)
// Temiz & Sade: Demo Profil Kartı, 3D Flip Formu, Oturum ve Turnstile Akışı
// ==========================================================================

// #region 1: NOOK PROFIL KARTI DEMO MOTORU (4 TEMA DÜNYASI & ACCENT BÜTÜNLÜĞÜ)
(function () {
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

    window.NookProfileCard = { mountAll, mount, mountNext, renderCard: render, themeOrder: THEME_ORDER, profiles: NOOK_PROFILES };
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

    // 8. Üst Menü Yumuşak Kaydırma & ScrollSpy
    const landingScreen = document.getElementById('landing-screen');
    const navBrand = document.querySelector('.landing-nav-brand');
    const heroScrollHint = document.getElementById('hero-scroll-hint');
    const navLinks = [...document.querySelectorAll('.landing-nav-link[href^="#"]')];

    const scrollToSection = (id) => {
        const target = document.getElementById(id);
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    navLinks.forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = (link.getAttribute('href') || '').slice(1);
            if (!targetId) return;
            navLinks.forEach((l) => l.classList.toggle('is-active', l === link));
            scrollToSection(targetId);
        });
    });

    if (navBrand) {
        navBrand.addEventListener('click', (e) => {
            e.preventDefault();
            scrollToSection('hero');
        });
    }

    if (heroScrollHint) {
        heroScrollHint.addEventListener('click', (e) => {
            e.preventDefault();
            scrollToSection('kesfet');
        });
    }

    if (landingScreen) {
        let scrollRaf = null;
        let currentP = 0;
        let targetP = 0;
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const applyBackdropProgress = (p) => {
            landingScreen.style.setProperty('--landing-scroll-p', p.toFixed(4));
            landingScreen.classList.toggle('is-scrolled', p > 0.02);
        };

        const tickBackdrop = () => {
            const diff = targetP - currentP;
            if (Math.abs(diff) < 0.001) {
                currentP = targetP;
                applyBackdropProgress(currentP);
                scrollRaf = null;
                return;
            }
            currentP += diff * 0.04;
            applyBackdropProgress(currentP);
            scrollRaf = requestAnimationFrame(tickBackdrop);
        };

        const updateScrollTarget = () => {
            const vh = landingScreen.clientHeight || window.innerHeight || 800;
            const start = vh * 0.22;
            const end = vh * 0.78;
            const raw = (landingScreen.scrollTop - start) / Math.max(1, end - start);
            targetP = Math.max(0, Math.min(1, raw));
            if (reducedMotion) {
                currentP = targetP;
                applyBackdropProgress(currentP);
                return;
            }
            if (!scrollRaf) {
                scrollRaf = requestAnimationFrame(tickBackdrop);
            }
        };

        landingScreen.addEventListener('scroll', updateScrollTarget, { passive: true });
        updateScrollTarget();
    }

    if ('IntersectionObserver' in window && landingScreen) {
        const observedIds = ['hero', 'kesfet', 'temalar', 'hakkinda'];
        const spyObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const id = entry.target.id;
                navLinks.forEach((l) => l.classList.toggle('is-active', l.dataset.section === id));
            });
        }, { root: landingScreen, threshold: 0.45 });

        observedIds.forEach((id) => {
            const el = document.getElementById(id);
            if (el) spyObserver.observe(el);
        });

        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { root: landingScreen, threshold: 0.14 });

        document.querySelectorAll('.landing-reveal').forEach((el) => revealObserver.observe(el));
    } else {
        document.querySelectorAll('.landing-reveal').forEach((el) => el.classList.add('is-visible'));
    }

    // 9. Keşfet Bölümü: 5:7 Hareketli Kart Destesi Önizlemeleri
    const discoverStage = document.getElementById('discover-stage-card');
    const discoverTabs = [...document.querySelectorAll('[data-discover-tab]')];
    let discoverActiveKey = 'card';
    let discoverFocusIdx = 0;
    let discoverDeckTimer = null;
    let discoverHovered = false;

    const DISCOVER_DECKS = {
        card: [
            {
                type: 'front',
                name: 'apdi',
                handle: '@apdi',
                role: 'Tasarımcı & Oyuncu',
                bio: 'Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek kartta toplayan dijital köşe.',
                pills: ['Valorant', 'Letterboxd', 'GitHub']
            },
            {
                type: 'back',
                title: 'Bağlantılar',
                links: [
                    { label: 'GitHub', sub: '@apdi', icon: 'code' },
                    { label: 'Spotify', sub: 'Çalma Listesi', icon: 'music' },
                    { label: 'Steam', sub: 'Kütüphane', icon: 'game' },
                    { label: 'Letterboxd', sub: 'Favoriler', icon: 'film' }
                ]
            }
        ],
        showcase: [
            {
                type: 'showcase',
                heading: 'Anime & Dizi',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Frieren', note: 'Yolculuğun kendisini anlatan en sakin seri.', poster: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Arcane', note: 'Her karesi tablo.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/536/1340287.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Edgerunners', note: 'Kısa ama çarpıcı.', poster: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/small/bx120377-ayZPoxiWt4Li.jpg' }
                ]
            },
            {
                type: 'showcase',
                heading: 'Oyun Vitrini',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Hollow Knight', note: 'Keşif hissi ve atmosferi hâlâ rakipsiz.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/367520/library_600x900.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Elden Ring', note: 'Keşif duygusu zirve.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Hades', note: 'Akıcılığı kusursuz.', poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1145360/library_600x900.jpg' }
                ]
            },
            {
                type: 'showcase',
                heading: 'Dizi Seçkisi',
                items: [
                    { rank: '#1', tier: 'tier-gold', title: 'Breaking Bad', note: 'Her bölümü gerilim ve kurgu dersi.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/501/1253519.jpg' },
                    { rank: '#2', tier: 'tier-silver', title: 'Severance', note: 'Gerilimi kusursuz.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg' },
                    { rank: '#3', tier: 'tier-bronze', title: 'Mr. Robot', note: 'Siber anlatının zirvesi.', poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/211/528026.jpg' }
                ]
            }
        ],
        gaming: [
            {
                type: 'gaming',
                game: 'Valorant',
                tag: 'RIOT ID',
                rank: 'Ascendant 2',
                score: '68 RR · %56 WR',
                emblem: 'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/22/smallicon.png',
                peakLabel: 'ZİRVE',
                peak: 'Immortal 1',
                peakEmblem: 'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/24/smallicon.png',
                banner: 'assets/images/valo-banner-2.jpg',
                accent: '#ff4655'
            },
            {
                type: 'gaming',
                game: 'League of Legends',
                tag: 'TR1',
                rank: 'Emerald I',
                score: '74 LP · Support',
                emblem: 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/emerald.svg',
                peakLabel: 'ZİRVE',
                peak: 'Diamond IV',
                peakEmblem: 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/diamond.svg',
                banner: 'assets/images/lol-banner-2.jpg',
                accent: '#c89b3c'
            },
            {
                type: 'gaming',
                game: 'Counter-Strike 2',
                tag: 'FACEIT',
                rank: 'Level 8',
                score: '1,790 Elo · %54 Win',
                faceitLevel: '8',
                peakLabel: 'ZİRVE',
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
                tag: '60SN TEST',
                metric: '128',
                unit: 'WPM',
                heroSub: 'İngilizce 1k · Canlı Hız',
                stats: [
                    { k: 'Doğruluk', v: '%98' },
                    { k: 'Tutarlılık', v: '%91' }
                ],
                barPct: 98,
                footerLabel: '15sn En İyi',
                footerVal: '141 WPM',
                accent: '#e2b714'
            },
            {
                type: 'widget',
                kind: 'chess',
                name: 'Chess.com',
                tag: 'SATRANÇ',
                metric: '1840',
                unit: 'ELO',
                heroSub: 'Rapid Puanı · @apdi',
                modes: [
                    { k: 'Rapid', v: '1840' },
                    { k: 'Blitz', v: '1765' },
                    { k: 'Bullet', v: '1710' }
                ],
                footerLabel: 'Galibiyet',
                footerVal: '%58 · 1,240 Oyun',
                accent: '#81b64c'
            },
            {
                type: 'widget',
                kind: 'duolingo',
                name: 'Duolingo',
                tag: 'SERİ',
                metric: '420',
                unit: 'GÜN',
                heroSub: 'Kesintisiz Günlük Seri',
                stats: [
                    { k: 'Lig', v: 'Zümrüt' },
                    { k: 'Toplam XP', v: '14.2K' }
                ],
                days: ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'],
                footerLabel: 'Aktif Dil',
                footerVal: 'İspanyolca · B1',
                accent: '#58cc02'
            }
        ]
    };

    const getDeckLinkIcon = (icon) => {
        if (icon === 'code') return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>';
        if (icon === 'music') return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>';
        if (icon === 'game') return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="4"></rect><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><circle cx="16" cy="12" r="0.8" fill="currentColor"></circle></svg>';
        return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><line x1="7" y1="4" x2="7" y2="20"></line><line x1="17" y1="4" x2="17" y2="20"></line></svg>';
    };

    const getWidgetIcon = (kind) => {
        if (kind === 'monkeytype') return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"></rect><line x1="6" y1="10" x2="6.01" y2="10"></line><line x1="10" y1="10" x2="10.01" y2="10"></line><line x1="14" y1="10" x2="14.01" y2="10"></line><line x1="18" y1="10" x2="18.01" y2="10"></line><line x1="7" y1="14" x2="17" y2="14"></line></svg>';
        if (kind === 'chess') return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 4 3 4-2 5H9l-2-5 3-4-1-4z"></path><line x1="6" y1="20" x2="18" y2="20"></line></svg>';
        return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c2.5 3.5 5 6 5 10a5 5 0 0 1-10 0c0-2.5 1.2-4.5 2.5-6.5.5 1.5 1.5 2.5 2.5 2.5 0-2 0-4 0-6z"></path></svg>';
    };

    const renderDeckCardInner = (card) => {
        if (card.type === 'front') {
            return `
                <div class="deck-face-banner">
                    <span class="deck-face-badge">ÖN YÜZ</span>
                </div>
                <div class="deck-face-avatar">A</div>
                <strong class="deck-face-name">${card.name}</strong>
                <span class="deck-face-handle">${card.handle} · ${card.role}</span>
                <p class="deck-face-bio">${card.bio}</p>
                <div class="deck-face-pills">${card.pills.map((p) => `<span>${p}</span>`).join('')}</div>
            `;
        }
        if (card.type === 'back') {
            return `
                <div class="deck-back-head"><span>ARKA YÜZ</span><strong>${card.title}</strong></div>
                <div class="deck-back-links">
                    ${card.links.map((l) => `
                        <div class="deck-back-row">
                            <div class="deck-back-row-left">
                                <span class="deck-back-icon">${getDeckLinkIcon(l.icon)}</span>
                                <strong>${l.label}</strong>
                            </div>
                            <span class="deck-back-sub">${l.sub}</span>
                        </div>
                    `).join('')}
                </div>
                <div class="deck-back-wings"><span>Showcase</span><span>Gaming</span><span>Widgets</span></div>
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

    const applyDeckPositions = () => {
        if (!discoverStage) return;
        const cards = [...discoverStage.querySelectorAll('.deck-card')];
        const total = cards.length;
        cards.forEach((el, idx) => {
            el.classList.remove('is-focus', 'is-prev', 'is-next', 'is-pair-left', 'is-pair-right');
            if (total === 2) {
                if (idx === discoverFocusIdx) {
                    el.classList.add('is-focus');
                } else {
                    el.classList.add(idx < discoverFocusIdx ? 'is-pair-left' : 'is-pair-right');
                }
            } else {
                if (idx === discoverFocusIdx) {
                    el.classList.add('is-focus');
                } else if (idx === (discoverFocusIdx - 1 + total) % total) {
                    el.classList.add('is-prev');
                } else {
                    el.classList.add('is-next');
                }
            }
        });
    };

    const renderDiscoverPreview = (key) => {
        if (!discoverStage) return;
        discoverActiveKey = DISCOVER_DECKS[key] ? key : 'card';
        discoverFocusIdx = 0;
        const deck = DISCOVER_DECKS[discoverActiveKey];
        discoverStage.classList.add('is-updating');
        window.setTimeout(() => {
            discoverStage.innerHTML = `
                <div class="discover-deck-stage is-count-${deck.length}">
                    ${deck.map((card, idx) => `
                        <div class="deck-card" data-deck-idx="${idx}" role="button" tabindex="0" aria-label="Kartı öne getir">
                            ${renderDeckCardInner(card)}
                        </div>
                    `).join('')}
                </div>
            `;
            applyDeckPositions();
            discoverStage.querySelectorAll('.deck-card').forEach((el) => {
                const bringToFront = () => {
                    discoverFocusIdx = parseInt(el.dataset.deckIdx || '0', 10);
                    applyDeckPositions();
                };
                el.addEventListener('click', bringToFront);
                el.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        bringToFront();
                    }
                });
            });
            discoverStage.classList.remove('is-updating');
        }, 120);
    };

    const startDiscoverCycle = () => {
        if (discoverDeckTimer) clearInterval(discoverDeckTimer);
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        discoverDeckTimer = window.setInterval(() => {
            if (document.hidden || discoverHovered) return;
            const deck = DISCOVER_DECKS[discoverActiveKey];
            if (!deck || deck.length <= 1) return;
            discoverFocusIdx = (discoverFocusIdx + 1) % deck.length;
            applyDeckPositions();
        }, 3600);
    };

    if (discoverStage && discoverTabs.length > 0) {
        renderDiscoverPreview('card');
        startDiscoverCycle();
        discoverStage.addEventListener('mouseenter', () => { discoverHovered = true; });
        discoverStage.addEventListener('mouseleave', () => { discoverHovered = false; });
        discoverTabs.forEach((tab) => {
            tab.addEventListener('click', () => {
                const key = tab.dataset.discoverTab;
                discoverTabs.forEach((t) => {
                    const active = t === tab;
                    t.classList.toggle('is-active', active);
                    t.setAttribute('aria-selected', String(active));
                });
                renderDiscoverPreview(key);
                startDiscoverCycle();
            });
        });
    }

    // 10. Temalar Bölümü: Canlı Tema Stüdyosu
    const studioCard = document.getElementById('theme-studio-card');
    const studioThemeBtns = [...document.querySelectorAll('[data-studio-theme]')];
    const studioSwatchBtns = [...document.querySelectorAll('[data-studio-accent]')];
    const studioModeBtn = document.getElementById('landing-theme-mode-toggle');
    const studioModeLabel = document.getElementById('landing-theme-mode-label');
    const studioState = {
        name: 'apdi',
        role: 'Tasarımcı & Oyuncu',
        bio: 'Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek bir Nook kartında toplayan dijital koleksiyoncu.',
        links: ['Valorant', 'Letterboxd', 'GitHub'],
        theme: 'default',
        accent: '#2ee5c5',
        mode: 'dark'
    };

    const renderThemeStudio = () => {
        if (!studioCard || !window.NookProfileCard?.renderCard) return;
        window.NookProfileCard.renderCard(studioCard, studioState, false);
    };

    if (studioCard) {
        renderThemeStudio();
        studioThemeBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                studioState.theme = btn.dataset.studioTheme || 'default';
                studioThemeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
                renderThemeStudio();
            });
        });
        studioSwatchBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                studioState.accent = btn.dataset.studioAccent || '#2ee5c5';
                studioSwatchBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
                renderThemeStudio();
            });
        });
        if (studioModeBtn) {
            studioModeBtn.addEventListener('click', () => {
                studioState.mode = studioState.mode === 'dark' ? 'light' : 'dark';
                const isLight = studioState.mode === 'light';
                studioModeBtn.classList.toggle('is-light', isLight);
                studioModeBtn.setAttribute('aria-pressed', String(isLight));
                if (studioModeLabel) studioModeLabel.textContent = isLight ? 'Açık' : 'Koyu';
                renderThemeStudio();
            });
        }
    }

    // 11. Hakkında Bölümü: Hızlı Kullanıcı Adı Başlatıcısı (Claim CTA)
    const claimForm = document.getElementById('landing-claim-form');
    const claimInput = document.getElementById('landing-claim-input');
    if (claimForm) {
        claimForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const rawName = (claimInput?.value || '').trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
            scrollToSection('hero');
            window.setTimeout(() => {
                flipToBack('register');
                if (usernameInput && rawName) {
                    usernameInput.value = rawName;
                }
                if (rawName && emailInput) {
                    emailInput.focus();
                } else if (usernameInput) {
                    usernameInput.focus();
                }
            }, 340);
        });
    }
}
// #endregion
