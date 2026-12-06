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
        const observedIds = ['hero', 'kesfet', 'temalar', 'entegrasyonlar', 'hakkinda'];
        const spyObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const id = entry.target.id;
                if (id === 'hero') {
                    navLinks.forEach((l) => l.classList.toggle('is-active', l.dataset.section === 'kesfet'));
                    return;
                }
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

    // 9. Keşfet Bölümü: Gerçek Bileşen Önizleme Sekmeleri
    const discoverStage = document.getElementById('discover-stage-card');
    const discoverTabs = [...document.querySelectorAll('[data-discover-tab]')];
    const DISCOVER_PREVIEWS = {
        card: {
            badge: '5:7 ANA KART',
            sub: 'Ön & Arka Yüz',
            type: 'card'
        },
        showcase: {
            badge: 'SHOWCASE',
            sub: 'Altın · Gümüş · Bronz',
            type: 'showcase',
            items: [
                {
                    rank: '#1',
                    tier: 'tier-gold',
                    title: "Frieren: Beyond Journey's End",
                    quote: '"Yolculuğun kendisini anlatan en sakin seri."',
                    category: 'Anime',
                    poster: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg'
                },
                {
                    rank: '#2',
                    tier: 'tier-silver',
                    title: 'Hollow Knight',
                    quote: '"Keşif hissi ve atmosferi hâlâ rakipsiz."',
                    category: 'Oyun',
                    poster: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/367520/library_600x900.jpg'
                },
                {
                    rank: '#3',
                    tier: 'tier-bronze',
                    title: 'Arcane',
                    quote: '"Her karesi tablo gibi işlenmiş bir anlatı."',
                    category: 'Dizi',
                    poster: 'https://static.tvmaze.com/uploads/images/medium_portrait/536/1340287.jpg'
                }
            ]
        },
        gaming: {
            badge: 'GAMING',
            sub: 'Rekabetçi Kariyer',
            type: 'gaming',
            items: [
                {
                    game: 'Valorant',
                    rank: 'Ascendant 2',
                    detail: '68 RR · Peak: Immortal 1',
                    tag: 'Riot ID',
                    banner: 'assets/images/valo-banner.jpg'
                },
                {
                    game: 'League of Legends',
                    rank: 'Emerald I',
                    detail: '74 LP · %58 WR · Support',
                    tag: 'TR1',
                    banner: 'assets/images/lol-banner.jpg'
                },
                {
                    game: 'Counter-Strike 2',
                    rank: 'FACEIT Level 8',
                    detail: '1,790 Elo · %54 Win',
                    tag: 'FPS',
                    banner: 'assets/images/cs-banner.jpg'
                }
            ]
        },
        widgets: {
            badge: 'WIDGETS',
            sub: 'Yetenek & Alışkanlık',
            type: 'widgets',
            items: [
                {
                    brand: 'Monkeytype',
                    metric: '128 WPM',
                    sub: '60sn Test · %98 Doğruluk',
                    badge: 'Klavye'
                },
                {
                    brand: 'Chess.com / Lichess',
                    metric: '1840 Elo',
                    sub: 'Rapid & Blitz canlı dereceler',
                    badge: 'Satranç'
                },
                {
                    brand: 'Duolingo & osu!',
                    metric: '420 Gün',
                    sub: 'Kesintisiz seri & global sıralama',
                    badge: 'Ritim & Dil'
                }
            ]
        }
    };

    const buildDiscoverBody = (data) => {
        if (data.type === 'card') {
            return `
                <div class="discover-dual-card-wrap">
                    <div class="discover-mini-face is-front">
                        <div class="discover-mini-banner"><span>NOOK</span></div>
                        <div class="discover-mini-avatar">A</div>
                        <strong class="discover-mini-name">@apdi</strong>
                        <span class="discover-mini-role">Tasarımcı &amp; Oyuncu</span>
                        <p class="discover-mini-bio">Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek kartta toplayan dijital köşe.</p>
                        <div class="discover-mini-pills">
                            <span>Valorant</span><span>Letterboxd</span><span>GitHub</span>
                        </div>
                    </div>
                    <div class="discover-mini-face is-back">
                        <div class="discover-mini-back-head">Arka Yüz · Bağlantılar</div>
                        <div class="discover-mini-link-row"><span>GitHub</span><span>@apdi</span></div>
                        <div class="discover-mini-link-row"><span>Spotify</span><span>Çalma Listesi</span></div>
                        <div class="discover-mini-link-row"><span>Steam</span><span>Profil</span></div>
                        <div class="discover-mini-wing-bar">
                            <span>Showcase</span><span>Gaming</span><span>Widgets</span>
                        </div>
                    </div>
                </div>
            `;
        }
        if (data.type === 'showcase') {
            return `
                <div class="discover-showcase-list">
                    ${data.items.map((item) => `
                        <div class="discover-showcase-item ${item.tier}">
                            <img src="${item.poster}" alt="${item.title}" class="discover-showcase-poster" loading="lazy" decoding="async">
                            <div class="discover-showcase-body">
                                <div class="discover-showcase-top">
                                    <span class="discover-tier-badge ${item.tier}">${item.rank}</span>
                                    <span class="discover-cat-pill">${item.category}</span>
                                </div>
                                <strong>${item.title}</strong>
                                <p>${item.quote}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        if (data.type === 'gaming') {
            return `
                <div class="discover-gaming-list">
                    ${data.items.map((item) => `
                        <div class="discover-gaming-card" style="background-image: linear-gradient(95deg, rgba(13, 7, 24, 0.92) 28%, rgba(13, 7, 24, 0.58) 100%), url('${item.banner}');">
                            <div class="discover-gaming-info">
                                <span class="discover-gaming-title">${item.game}</span>
                                <strong class="discover-gaming-rank">${item.rank}</strong>
                                <span class="discover-gaming-detail">${item.detail}</span>
                            </div>
                            <span class="discover-gaming-tag">${item.tag}</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        return `
            <div class="discover-widgets-list">
                ${data.items.map((item) => `
                    <div class="discover-widget-card">
                        <div class="discover-widget-left">
                            <span class="discover-widget-badge">${item.badge}</span>
                            <strong>${item.brand}</strong>
                            <span>${item.sub}</span>
                        </div>
                        <div class="discover-widget-metric">${item.metric}</div>
                    </div>
                `).join('')}
            </div>
        `;
    };

    const renderDiscoverPreview = (key) => {
        if (!discoverStage) return;
        const data = DISCOVER_PREVIEWS[key] || DISCOVER_PREVIEWS.card;
        discoverStage.classList.add('is-updating');
        window.setTimeout(() => {
            discoverStage.innerHTML = `
                <div class="stage-preview-head">
                    <span class="stage-preview-badge">${data.badge}</span>
                    <span class="stage-preview-sub">${data.sub}</span>
                </div>
                ${buildDiscoverBody(data)}
            `;
            discoverStage.classList.remove('is-updating');
        }, 120);
    };

    if (discoverStage && discoverTabs.length > 0) {
        renderDiscoverPreview('card');
        discoverTabs.forEach((tab) => {
            tab.addEventListener('click', () => {
                const key = tab.dataset.discoverTab;
                discoverTabs.forEach((t) => {
                    const active = t === tab;
                    t.classList.toggle('is-active', active);
                    t.setAttribute('aria-selected', String(active));
                });
                renderDiscoverPreview(key);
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
