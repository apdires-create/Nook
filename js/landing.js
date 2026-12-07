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
function createAuthFlipCardHtml(prefix, cardKey) {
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
                            <div class="landing-username-group" id="${prefix}-username-group">
                                <input type="text" id="${prefix}-username" class="landing-auth-input" placeholder="Kullanıcı Adı (Örn: apdi)" aria-label="Kullanıcı adı" autocomplete="off">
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

function landingEkraniniBaslat() {
    // 1. İki slota da birebir aynı kart bileşenini bas ve demo kartları mount et
    const heroCardSlot = document.getElementById('hero-card-slot');
    const aboutCardSlot = document.getElementById('about-card-slot');
    if (heroCardSlot) heroCardSlot.innerHTML = createAuthFlipCardHtml('landing', 'hero-card');
    if (aboutCardSlot) aboutCardSlot.innerHTML = createAuthFlipCardHtml('claim', 'claim-card');
    if (window.NookProfileCard) window.NookProfileCard.mountAll();

    // 2. Ortak DOM Elemanları
    const landingScreen = document.getElementById('landing-screen');
    const navUserMenu = document.getElementById('landing-user-menu');
    const navUserTrigger = document.getElementById('landing-user-trigger');
    const navDropdown = document.getElementById('landing-nav-dropdown');
    const navUserName = document.getElementById('landing-user-name');
    const navGoProfile = document.getElementById('landing-go-profile');
    const navLogoutBtn = document.getElementById('landing-logout-btn');

    const heroLoginBtn = document.getElementById('hero-login-btn');
    const heroStartBtn = document.getElementById('hero-start-btn');
    const heroDiscoverBtn = document.getElementById('hero-discover-btn');
    const mobileSectionLabel = document.getElementById('landing-mobile-section-label');
    const mobileMq = window.matchMedia
        ? window.matchMedia('(max-width: 900px), ((hover: none) and (pointer: coarse) and (max-width: 1380px)), ((max-width: 1120px) and (orientation: portrait))')
        : null;

    let activeSectionId = 'hero';
    let hoveredCardsCount = 0;
    let autoRotateTimer = null;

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

    function bindAuthCard(prefix) {
        const visualWrapper = document.getElementById(`${prefix}-visual-wrapper`);
        const flipCardInner = document.getElementById(`${prefix}-flip-card`);
        const flipFrontTrigger = document.getElementById(`${prefix}-flip-front-trigger`);
        const flipBackBtn = document.getElementById(`${prefix}-flip-back-btn`);
        const landingBox = document.getElementById(`${prefix}-landing-box`);
        const mainTitle = document.getElementById(`${prefix}-main-title`);
        const usernameInput = document.getElementById(`${prefix}-username`);
        const emailInput = document.getElementById(`${prefix}-email`);
        const passwordInput = document.getElementById(`${prefix}-password`);
        const submitBtn = document.getElementById(`${prefix}-submit-btn`);
        const switchText = document.getElementById(`${prefix}-switch-text`);
        const switchBtn = document.getElementById(`${prefix}-switch-action`);
        const auxLinks = document.getElementById(`${prefix}-aux-links`);
        const mainForm = document.getElementById(`${prefix}-main-form`);
        const forgotForm = document.getElementById(`${prefix}-forgot-form`);
        const forgotTrigger = document.getElementById(`${prefix}-forgot-trigger`);
        const forgotEmail = document.getElementById(`${prefix}-forgot-email`);
        const forgotSubmitBtn = document.getElementById(`${prefix}-forgot-submit-btn`);
        const forgotBackBtn = document.getElementById(`${prefix}-forgot-back-btn`);
        const turnstileId = `${prefix}-turnstile`;
        const forgotTurnstileId = `${prefix}-forgot-turnstile`;
        const errorBoxSelector = `#${prefix}-error-box`;

        let isLoginMode = true;
        if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(loginBasliklari);

        if (visualWrapper) {
            visualWrapper.addEventListener('mouseenter', () => { hoveredCardsCount++; });
            visualWrapper.addEventListener('mouseleave', () => { hoveredCardsCount = Math.max(0, hoveredCardsCount - 1); });
        }

        const flipToBack = (targetMode) => {
            if (flipCardInner && !flipCardInner.classList.contains('is-flipped')) {
                flipCardInner.classList.add('is-flipped');
                if (visualWrapper) visualWrapper.classList.add('is-flat');
                if (typeof turnstileWidgetiHazirla === 'function') {
                    requestAnimationFrame(() => turnstileWidgetiHazirla(turnstileId));
                }
            }
            if (targetMode === 'register' && isLoginMode && switchBtn) {
                switchBtn.click();
            } else if (targetMode === 'login' && !isLoginMode && switchBtn) {
                switchBtn.click();
            }
        };

        const flipToFront = () => {
            if (flipCardInner && flipCardInner.classList.contains('is-flipped')) {
                flipCardInner.classList.remove('is-flipped');
                if (visualWrapper) visualWrapper.classList.remove('is-flat');
            }
        };

        if (flipFrontTrigger) {
            flipFrontTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                flipToBack(isLoginMode ? 'login' : 'register');
            });
        }

        if (flipBackBtn) {
            flipBackBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                flipToFront();
            });
        }

        if (switchBtn) {
            switchBtn.addEventListener('click', () => {
                isLoginMode = !isLoginMode;
                if (typeof authHataTemizle === 'function') authHataTemizle(errorBoxSelector);

                if (isLoginMode) {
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
                    requestAnimationFrame(() => turnstileWidgetiHazirla(turnstileId));
                }
            });
        }

        if (forgotTrigger && mainForm && forgotForm) {
            forgotTrigger.addEventListener('click', () => {
                if (typeof authHataTemizle === 'function') authHataTemizle();
                mainForm.style.display = 'none';
                forgotForm.style.display = 'flex';
                if (mainTitle) mainTitle.textContent = 'Şifre Sıfırlama';
                if (emailInput?.value && forgotEmail) forgotEmail.value = emailInput.value;
                if (typeof turnstileWidgetiHazirla === 'function') {
                    requestAnimationFrame(() => turnstileWidgetiHazirla(forgotTurnstileId));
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
                    requestAnimationFrame(() => turnstileWidgetiHazirla(turnstileId));
                }
            });
        }

        if (forgotSubmitBtn) {
            forgotSubmitBtn.addEventListener('click', async () => {
                const email = forgotEmail?.value.trim();
                forgotSubmitBtn.disabled = true;
                forgotSubmitBtn.textContent = 'Gönderiliyor...';
                if (typeof sistemeSifreSifirlamaGonder === 'function') {
                    await sistemeSifreSifirlamaGonder(email, `#${prefix}-forgot-error-box`, forgotTurnstileId);
                }
                forgotSubmitBtn.disabled = false;
                forgotSubmitBtn.textContent = 'Sıfırlama Bağlantısı Gönder';
            });
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', async () => {
                const email = emailInput?.value.trim();
                const password = passwordInput?.value.trim();
                if (!email || !password) {
                    if (typeof authHataGoster === 'function') authHataGoster("E-posta ve şifre zorunludur!", errorBoxSelector);
                    return;
                }

                submitBtn.disabled = true;
                submitBtn.textContent = 'İşleniyor...';

                if (isLoginMode) {
                    if (typeof sistemeGirisYap === 'function') {
                        const ok = await sistemeGirisYap(email, password, turnstileId);
                        if (!ok && prefix !== 'landing') {
                            const fallbackErr = document.getElementById('landing-error-box')?.textContent?.trim();
                            if (fallbackErr && typeof authHataGoster === 'function') authHataGoster(fallbackErr, errorBoxSelector);
                        }
                    }
                } else {
                    const username = usernameInput?.value.trim();
                    if (!username || username.length < 3) {
                        if (typeof authHataGoster === 'function') authHataGoster("En az 3 karakterli bir kullanıcı adı gereklidir!", errorBoxSelector);
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Kayıt Ol';
                        return;
                    }
                    if (typeof sistemeKayitOl === 'function') {
                        const ok = await sistemeKayitOl(email, password, username, turnstileId);
                        if (!ok && prefix !== 'landing') {
                            const fallbackErr = document.getElementById('landing-error-box')?.textContent?.trim();
                            if (fallbackErr && typeof authHataGoster === 'function') authHataGoster(fallbackErr, errorBoxSelector);
                        }
                    }
                }

                submitBtn.disabled = false;
                submitBtn.textContent = isLoginMode ? 'Giriş Yap' : 'Kayıt Ol';
            });
        }

        if (passwordInput && submitBtn) {
            passwordInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submitBtn.click();
                }
            });
        }

        return {
            flipToBack,
            flipToFront,
            isFlipped: () => Boolean(flipCardInner && flipCardInner.classList.contains('is-flipped'))
        };
    }

    const heroCard = bindAuthCard('landing');
    const aboutCard = bindAuthCard('claim');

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
            if (document.hidden || hoveredCardsCount > 0) return;
            if (heroCard.isFlipped() && aboutCard.isFlipped()) return;
            window.NookProfileCard?.mountNext();
        }, 8000);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopCardRotation();
        else startCardRotation();
    });

    startCardRotation();

    // 3. Aksiyon Butonları, Akıllı Yönlendirme & Başla Kartı Otomatik Açılış
    let aboutAutoOpened = false;
    const hakkindaEl = document.getElementById('hakkinda');
    if ('IntersectionObserver' in window && hakkindaEl && landingScreen) {
        const aboutAutoObs = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting && !aboutAutoOpened && !aboutCard.isFlipped()) {
                    aboutAutoOpened = true;
                    window.setTimeout(() => {
                        if (!aboutCard.isFlipped()) aboutCard.flipToBack('register');
                    }, 260);
                    aboutAutoObs.disconnect();
                }
            });
        }, { root: landingScreen, threshold: 0.52 });
        aboutAutoObs.observe(hakkindaEl);
    }

    if (heroLoginBtn) {
        heroLoginBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isMobile = mobileMq ? mobileMq.matches : window.innerWidth <= 900;
            const useBottomCard = isMobile || activeSectionId === 'temalar' || activeSectionId === 'hakkinda';
            const targetSection = document.getElementById(useBottomCard ? 'hakkinda' : 'hero');
            if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            window.setTimeout(() => {
                if (useBottomCard) aboutCard.flipToBack('login');
                else heroCard.flipToBack('login');
            }, isMobile || activeSectionId === 'kesfet' || activeSectionId === 'temalar' ? 280 : 60);
        });
    }

    if (heroStartBtn) {
        heroStartBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            heroCard.flipToBack('register');
        });
    }

    if (heroDiscoverBtn) {
        heroDiscoverBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const kesfetEl = document.getElementById('kesfet');
            if (kesfetEl) kesfetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

    // 8. Üst Menü Yumuşak Kaydırma & ScrollSpy
    const navBrand = document.querySelector('.landing-nav-brand');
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
        const SECTION_NAMES = {
            hero: '',
            kesfet: 'Keşfet',
            temalar: 'Temalar',
            hakkinda: 'Başla'
        };
        const spyObserver = new IntersectionObserver((entries) => {
            let bestEntry = null;
            entries.forEach((entry) => {
                if (entry.isIntersecting && (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio)) {
                    bestEntry = entry;
                }
            });
            if (!bestEntry) return;
            const id = bestEntry.target.id;
            activeSectionId = id;
            navLinks.forEach((l) => l.classList.toggle('is-active', l.dataset.section === id));
            if (mobileSectionLabel) {
                const label = SECTION_NAMES[id] || '';
                mobileSectionLabel.textContent = label;
                mobileSectionLabel.classList.toggle('is-visible', Boolean(label));
            }
        }, { root: landingScreen, threshold: [0.45, 0.65] });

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
    const discoverTabsWrap = document.getElementById('discover-tabs');
    const discoverTabs = [...document.querySelectorAll('[data-discover-tab]')];
    const DISCOVER_TAB_ORDER = ['card', 'showcase', 'gaming', 'widgets'];
    let discoverActiveKey = 'card';
    let discoverFocusIdx = 0;
    let tabCycleTimer = null;
    let tabResumeTimer = null;
    let discoverSectionVisible = true;
    let discoverPointerInside = false;

    const DISCOVER_DECKS = {
        card: [
            {
                type: 'front',
                badge: 'PROFİL',
                initial: 'A',
                name: 'apdi',
                handle: '@apdi',
                role: 'Tasarımcı & Oyuncu',
                bio: 'Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek kartta toplayan dijital köşe.',
                pills: ['Valorant', 'Letterboxd', 'GitHub'],
                accent: '#2ee5c5',
                accentRgb: '46, 229, 197'
            },
            {
                type: 'front',
                badge: 'PROFİL',
                initial: 'M',
                name: 'mert',
                handle: '@mert',
                role: 'Geliştirici & Satranç',
                bio: 'Açık kaynak projelerini, klavye hızını ve günlük satranç elosunu tek bağlantıda topluyor.',
                pills: ['GitHub', 'Chess.com', 'Monkeytype'],
                accent: '#c084fc',
                accentRgb: '192, 132, 252'
            },
            {
                type: 'front',
                badge: 'PROFİL',
                initial: 'E',
                name: 'ece',
                handle: '@ece',
                role: 'Sinema & Müzik',
                bio: 'Favori filmlerini, dizi seçkilerini ve çalma listelerini kişisel vitrininde paylaşıyor.',
                pills: ['Letterboxd', 'Spotify', 'Duolingo'],
                accent: '#fbbf24',
                accentRgb: '251, 191, 36'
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
    let tabRemainingMs = 0;
    let tabTimerStartedAt = 0;
    const DESKTOP_TAB_DURATION_MS = 4500;
    let desktopTabWaitingAtCap = false;
    const MOBILE_DECK_DURATION_MS = 5200;
    const MOBILE_RELEASE_RESUME_MS = 1100;
    const isDiscoverMobile = () => (mobileMq ? mobileMq.matches : window.innerWidth <= 900);

    const syncMobileDeckLayout = () => {
        const stageEl = discoverStage?.querySelector('.discover-deck-stage');
        if (!stageEl || !isDiscoverMobile()) return false;
        const overflowX = Math.max(0, stageEl.scrollWidth - stageEl.clientWidth);
        if (overflowX > 4) {
            stageEl.style.setProperty('--deck-glide-x', `-${Math.round(overflowX)}px`);
            stageEl.classList.remove('is-centered');
            return true;
        }
        stageEl.style.setProperty('--deck-glide-x', '0px');
        stageEl.classList.add('is-centered');
        return false;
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
        const stageEl = discoverStage?.querySelector('.discover-deck-stage');
        if (stageEl) {
            stageEl.classList.remove('is-gliding', 'is-held');
        }
    };

    const scheduleMobileTabAdvance = (durationMs) => {
        if (deckDwellTimer) {
            clearTimeout(deckDwellTimer);
            deckDwellTimer = null;
        }
        tabRemainingMs = durationMs;
        tabTimerStartedAt = Date.now();
        syncTabProgressBar(durationMs, true);
        deckDwellTimer = window.setTimeout(() => {
            deckDwellTimer = null;
            if (!document.hidden && discoverSectionVisible && !discoverPointerInside && !discoverTouchPaused) {
                advanceDiscoverTab();
            }
        }, durationMs);
    };

    const startDiscoverMobileFlow = () => {
        stopDiscoverDeckMotion();
        if (document.hidden || !discoverSectionVisible || discoverPointerInside || discoverTouchPaused) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const stageEl = discoverStage?.querySelector('.discover-deck-stage');
        if (!stageEl) return;

        const needsGlide = syncMobileDeckLayout();
        if (needsGlide) {
            stageEl.classList.add('is-gliding');
        }
        scheduleMobileTabAdvance(MOBILE_DECK_DURATION_MS);
    };

    const renderDiscoverPreview = (key, onRendered, instant = false) => {
        if (!discoverStage) return;
        if (renderSwapTimer) {
            clearTimeout(renderSwapTimer);
            renderSwapTimer = null;
        }
        discoverActiveKey = DISCOVER_DECKS[key] ? key : 'card';
        const deck = DISCOVER_DECKS[discoverActiveKey];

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
            `;
            applyDeckPositions(0);
            syncMobileDeckLayout();
            discoverStage.querySelectorAll('.deck-card').forEach((cardEl, idx) => {
                cardEl.addEventListener('mouseenter', () => {
                    if (isDiscoverMobile()) return;
                    if (idx !== activeDeckFocusIdx) {
                        applyDeckPositions(idx);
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
            if (!discoverPointerInside) startDiscoverMobileFlow();
            return;
        }
        scheduleDesktopTabNext(DESKTOP_TAB_DURATION_MS);
    };

    if (discoverStage && discoverTabs.length > 0) {
        setActiveDiscoverTab('card', false);
        startDiscoverTabCycle();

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
            if (!isInsideDeckCard(e.target) || discoverPointerInside) return;
            discoverPointerInside = true;
            if (isDiscoverMobile()) {
                stopDiscoverTabCycle();
            }
        });

        discoverStage.addEventListener('mouseout', (e) => {
            if (!isInsideDeckCard(e.target) || isInsideDeckCard(e.relatedTarget)) return;
            if (!discoverPointerInside) return;
            discoverPointerInside = false;
            if (isDiscoverMobile()) {
                startDiscoverTabCycle();
                return;
            }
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
            discoverTouchPaused = true;
            if (tabResumeTimer) {
                clearTimeout(tabResumeTimer);
                tabResumeTimer = null;
            }
            if (deckDwellTimer) {
                clearTimeout(deckDwellTimer);
                deckDwellTimer = null;
                tabRemainingMs = Math.max(
                    MOBILE_RELEASE_RESUME_MS,
                    tabRemainingMs - (Date.now() - tabTimerStartedAt)
                );
            }
            const stageEl = discoverStage.querySelector('.discover-deck-stage');
            if (stageEl) stageEl.classList.add('is-held');
        }, { passive: true });

        const handleStageTouchRelease = () => {
            discoverTouchPaused = false;
            if (!isDiscoverMobile()) return;
            if (tabResumeTimer) clearTimeout(tabResumeTimer);
            tabResumeTimer = window.setTimeout(() => {
                tabResumeTimer = null;
                if (document.hidden || !discoverSectionVisible || discoverPointerInside || discoverTouchPaused) return;
                const stageEl = discoverStage.querySelector('.discover-deck-stage');
                if (stageEl) stageEl.classList.remove('is-held');
                scheduleMobileTabAdvance(Math.max(MOBILE_RELEASE_RESUME_MS, tabRemainingMs));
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
            syncMobileDeckLayout();
            if (discoverSectionVisible) {
                startDiscoverTabCycle();
            }
        };
        if (mobileMq && typeof mobileMq.addEventListener === 'function') {
            mobileMq.addEventListener('change', handleViewportChange);
        }
        window.addEventListener('resize', () => {
            syncMobileDeckLayout();
        }, { passive: true });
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

    const studioList = document.getElementById('landing-theme-list');
    if (studioCard) {
        renderThemeStudio();
        studioThemeBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                studioState.theme = btn.dataset.studioTheme || 'default';
                studioThemeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
                renderThemeStudio();
                if (studioList && (mobileMq ? mobileMq.matches : window.innerWidth <= 900)) {
                    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }
            });
        });
        if (studioList) {
            let themeScrollRaf = null;
            const syncThemeFromScroll = () => {
                themeScrollRaf = null;
                const isMobile = mobileMq ? mobileMq.matches : window.innerWidth <= 900;
                if (!isMobile) {
                    studioCard.style.removeProperty('--studio-tilt');
                    studioCard.style.removeProperty('--studio-scale');
                    studioCard.style.removeProperty('--studio-shift');
                    return;
                }
                const listRect = studioList.getBoundingClientRect();
                const centerX = listRect.left + listRect.width / 2;
                const halfSpan = Math.max(120, listRect.width * 0.45);
                let closestBtn = null;
                let closestOffset = 0;
                let minDiff = Infinity;
                studioThemeBtns.forEach((btn) => {
                    const r = btn.getBoundingClientRect();
                    const rawOffset = (r.left + r.width / 2) - centerX;
                    const diff = Math.abs(rawOffset);
                    if (diff < minDiff) {
                        minDiff = diff;
                        closestBtn = btn;
                        closestOffset = rawOffset / halfSpan;
                    }
                });
                const clamped = Math.max(-1, Math.min(1, closestOffset));
                studioCard.style.setProperty('--studio-tilt', `${(clamped * -14).toFixed(2)}deg`);
                studioCard.style.setProperty('--studio-scale', (1 - Math.abs(clamped) * 0.08).toFixed(3));
                studioCard.style.setProperty('--studio-shift', `${(clamped * -10).toFixed(1)}px`);
                if (closestBtn && closestBtn.dataset.studioTheme !== studioState.theme) {
                    studioState.theme = closestBtn.dataset.studioTheme || 'default';
                    studioThemeBtns.forEach((b) => b.classList.toggle('is-active', b === closestBtn));
                    renderThemeStudio();
                }
            };
            studioList.addEventListener('scroll', () => {
                if (!themeScrollRaf) {
                    themeScrollRaf = requestAnimationFrame(syncThemeFromScroll);
                }
            }, { passive: true });
        }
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

}
// #endregion
