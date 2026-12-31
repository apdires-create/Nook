import { AppState } from '../state.js';
import { NookProfileCard, createAuthFlipCardHtml, createDemoFlipCardHtml } from './demo-cards.js';
import { initDiscoverShowcase } from './discover-decks.js';
import { initLandingAudio } from './audio.js';

export function landingEkraniniBaslat() {
    if (AppState.landingInitialized) return;
    AppState.landingInitialized = true;
    const landingAudio = initLandingAudio();
    // 1. Hero'da gerçek çift yüzlü demo kartı, Başla bölümünde doğrudan açık kayıt/giriş kartı
    const heroCardSlot = document.getElementById('hero-card-slot');
    const aboutCardSlot = document.getElementById('about-card-slot');
    if (heroCardSlot) heroCardSlot.innerHTML = createDemoFlipCardHtml('hero-demo', 'hero-card');
    if (aboutCardSlot) aboutCardSlot.innerHTML = createAuthFlipCardHtml('claim', 'claim-card', { startOpen: true });
    if (window.NookProfileCard) window.NookProfileCard.mountAll();
    if (typeof I18n !== 'undefined' && typeof I18n.applyDom === 'function') {
        I18n.applyDom(document.getElementById('landing-screen') || document);
    }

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
    const heroExampleBtn = document.getElementById('hero-example-btn');
    const heroDiscoverBtn = document.getElementById('hero-discover-btn');
    if (typeof buildProfileUrl === 'function') {
        const exampleProfileUrl = buildProfileUrl('apdi');
        if (heroExampleBtn) heroExampleBtn.href = exampleProfileUrl;
        const footerExampleBtn = document.getElementById('footer-example-btn');
        if (footerExampleBtn) footerExampleBtn.href = exampleProfileUrl;
    }
    const mobileSectionLabel = document.getElementById('landing-mobile-section-label');
    const mobileMq = window.matchMedia
        ? window.matchMedia('(max-width: 900px), ((hover: none) and (pointer: coarse) and (max-width: 1380px)), ((max-width: 1120px) and (orientation: portrait))')
        : null;

    let activeSectionId = 'hero';
    let hoveredCardsCount = 0;
    let autoRotateTimer = null;

    const getAuthHeadings = (kind) => {
        const prefix = kind === 'register' ? 'landing.auth.registerTitle.' : 'landing.auth.loginTitle.';
        const fallback = kind === 'register'
            ? ['Kendi Köşeni Yarat', 'Dijital Denize Açıl', 'Bir Nook İnşa Et', 'Kendine Bir Alan Aç']
            : ["Nook'a Dön", 'Kendi Köşene Geç', 'Tekrar Hoş Geldin', 'Kaldığın Yerden'];
        if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
            return [0, 1, 2, 3].map((i) => I18n.t(prefix + i, fallback[i]));
        }
        return fallback;
    };

    const tr = (key, fallback) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(key, fallback) : fallback;

    const rastgeleBaslikSec = (dizi) => dizi[Math.floor(Math.random() * dizi.length)];

    function bindDemoFlipCard(prefix) {
        const visualWrapper = document.getElementById(`${prefix}-visual-wrapper`);
        const flipCardInner = document.getElementById(`${prefix}-flip-card`);
        const flipFrontTrigger = document.getElementById(`${prefix}-flip-front-trigger`);
        const flipBackTrigger = document.getElementById(`${prefix}-flip-back-trigger`);

        if (visualWrapper) {
            const resetTilt = () => {
                visualWrapper.style.setProperty('--tilt-x', '0deg');
                visualWrapper.style.setProperty('--tilt-y', '0deg');
                visualWrapper.classList.remove('is-tilting');
            };
            visualWrapper.addEventListener('mouseenter', () => { hoveredCardsCount++; });
            visualWrapper.addEventListener('mousemove', (e) => {
                if (flipCardInner && flipCardInner.classList.contains('is-flipped')) return;
                const rect = visualWrapper.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const px = (e.clientX - rect.left) / rect.width - 0.5;
                const py = (e.clientY - rect.top) / rect.height - 0.5;
                const rotY = (px * 7).toFixed(2);
                const rotX = (-py * 6).toFixed(2);
                visualWrapper.style.setProperty('--tilt-x', `${rotX}deg`);
                visualWrapper.style.setProperty('--tilt-y', `${rotY}deg`);
                visualWrapper.classList.add('is-tilting');
            });
            visualWrapper.addEventListener('mouseleave', () => {
                hoveredCardsCount = Math.max(0, hoveredCardsCount - 1);
                resetTilt();
            });
        }

        const flipToBack = () => {
            if (visualWrapper) {
                visualWrapper.style.setProperty('--tilt-x', '0deg');
                visualWrapper.style.setProperty('--tilt-y', '0deg');
                visualWrapper.classList.remove('is-tilting');
                visualWrapper.classList.add('is-flat');
            }
            if (flipCardInner) flipCardInner.classList.add('is-flipped');
            landingAudio.playSfx('flip');
        };

        const flipToFront = () => {
            if (flipCardInner) flipCardInner.classList.remove('is-flipped');
            if (visualWrapper) visualWrapper.classList.remove('is-flat');
            landingAudio.playSfx('flip');
        };

        if (flipFrontTrigger) {
            flipFrontTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                flipToBack();
            });
            flipFrontTrigger.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    flipToBack();
                }
            });
        }

        if (flipBackTrigger) {
            flipBackTrigger.addEventListener('click', (e) => {
                if (e.target.closest('.demo-back-link-row')) return;
                e.stopPropagation();
                flipToFront();
            });
        }

        return {
            flipToBack,
            flipToFront,
            isFlipped: () => Boolean(flipCardInner && flipCardInner.classList.contains('is-flipped'))
        };
    }

    function bindAuthCard(prefix, options = {}) {
        const visualWrapper = document.getElementById(`${prefix}-visual-wrapper`);
        const flipCardInner = document.getElementById(`${prefix}-flip-card`);
        const flipFrontTrigger = document.getElementById(`${prefix}-flip-front-trigger`);
        const flipBackBtn = document.getElementById(`${prefix}-flip-back-btn`);
        const landingBox = document.getElementById(`${prefix}-landing-box`);
        const mainTitle = document.getElementById(`${prefix}-main-title`);
        const oauthGoogleBtn = document.getElementById(`${prefix}-oauth-google`);
        const oauthDiscordBtn = document.getElementById(`${prefix}-oauth-discord`);
        const usernameInput = document.getElementById(`${prefix}-username`);
        const usernameStatus = document.getElementById(`${prefix}-username-status`);
        const usernamePreview = document.getElementById(`${prefix}-username-preview`);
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

        let isLoginMode = options.defaultMode !== 'register';
        const applyModeUI = () => {
            if (isLoginMode) {
                if (landingBox) landingBox.classList.remove('register-mode');
                if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(getAuthHeadings('login'));
                if (submitBtn) submitBtn.textContent = tr('auth.login', 'Giriş Yap');
                if (switchText) switchText.textContent = tr('auth.switchToRegister.0', 'Hesabın yok mu?');
                if (switchBtn) switchBtn.textContent = tr('auth.register', 'Kayıt Ol');
                if (auxLinks) auxLinks.style.display = 'flex';
            } else {
                if (landingBox) landingBox.classList.add('register-mode');
                if (mainTitle) mainTitle.textContent = rastgeleBaslikSec(getAuthHeadings('register'));
                if (submitBtn) submitBtn.textContent = tr('auth.register', 'Kayıt Ol');
                if (switchText) switchText.textContent = tr('auth.hasAccount', 'Zaten hesabın var mı?');
                if (switchBtn) switchBtn.textContent = tr('auth.login', 'Giriş Yap');
                if (auxLinks) auxLinks.style.display = 'none';
            }
        };
        applyModeUI();
        window.addEventListener('nook:langchange', applyModeUI);

        const usernameCtrl = (typeof window.kullaniciAdiKontroluBagla === 'function')
            ? window.kullaniciAdiKontroluBagla({
                inputEl: usernameInput,
                statusEl: usernameStatus,
                previewEl: usernamePreview
            })
            : null;

        [oauthGoogleBtn, oauthDiscordBtn].forEach((btn) => {
            if (!btn) return;
            const defaultLabel = btn.querySelector('span')?.textContent || '';
            btn.addEventListener('click', async () => {
                if (typeof window.oauthIleGirisYap !== 'function') return;
                const provider = btn.dataset.oauthProvider;
                const span = btn.querySelector('span');
                if (oauthGoogleBtn) oauthGoogleBtn.disabled = true;
                if (oauthDiscordBtn) oauthDiscordBtn.disabled = true;
                if (span) span.textContent = '...';

                const ok = await window.oauthIleGirisYap(provider, errorBoxSelector);
                if (!ok) {
                    if (oauthGoogleBtn) oauthGoogleBtn.disabled = false;
                    if (oauthDiscordBtn) oauthDiscordBtn.disabled = false;
                    if (span) span.textContent = defaultLabel;
                }
            });
        });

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
                    if (usernameInput) usernameInput.value = '';
                    usernameCtrl?.reset();
                } else {
                    usernameCtrl?.triggerCheck();
                }
                applyModeUI();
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
                    const uState = usernameCtrl?.getState();
                    if (uState === 'taken' || uState === 'reserved') {
                        const msg = uState === 'reserved'
                            ? "Bu kullanıcı adı sistem tarafından ayrılmıştır. Lütfen başka bir isim seçin."
                            : "Bu kullanıcı adı zaten alınmış! Lütfen başka bir isim dene.";
                        if (typeof authHataGoster === 'function') authHataGoster(msg, errorBoxSelector);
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
            prepareTurnstile: () => {
                if (typeof turnstileWidgetiHazirla === 'function') {
                    requestAnimationFrame(() => turnstileWidgetiHazirla(turnstileId));
                }
            },
            isFlipped: () => Boolean(flipCardInner && flipCardInner.classList.contains('is-flipped'))
        };
    }

    const heroCard = bindDemoFlipCard('hero-demo');
    const aboutCard = bindAuthCard('claim', { startOpen: true, defaultMode: 'register' });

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

    // 3. Aksiyon Butonları -> auth-modal & Başla Kartı Turnstile Hazırlığı
    let aboutTurnstileReady = false;
    const hakkindaEl = document.getElementById('hakkinda');
    if ('IntersectionObserver' in window && hakkindaEl && landingScreen) {
        const aboutAutoObs = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting && !aboutTurnstileReady) {
                    aboutTurnstileReady = true;
                    aboutCard.prepareTurnstile();
                    aboutAutoObs.disconnect();
                }
            });
        }, { root: landingScreen, threshold: 0.35 });
        aboutAutoObs.observe(hakkindaEl);
    }

    if (heroLoginBtn) {
        heroLoginBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof window.authModaliniAc === 'function') {
                window.authModaliniAc('login');
                return;
            }
            const targetSection = document.getElementById('hakkinda');
            if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            aboutCard.flipToBack('login');
        });
    }

    if (heroStartBtn) {
        heroStartBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            landingAudio.playSfx('click');
            if (typeof window.authModaliniAc === 'function') {
                window.authModaliniAc('register');
                return;
            }
            const targetSection = document.getElementById('hakkinda');
            if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            aboutCard.flipToBack('register');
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
            if (heroLoginBtn) {
                heroLoginBtn.classList.remove('is-auth-checking');
                heroLoginBtn.removeAttribute('aria-busy');
                heroLoginBtn.style.display = 'none';
            }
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
        } else if (heroLoginBtn) {
            if (window.__nookAuthResolved !== true) {
                heroLoginBtn.classList.add('is-auth-checking');
                heroLoginBtn.setAttribute('aria-busy', 'true');
            } else {
                heroLoginBtn.classList.remove('is-auth-checking');
                heroLoginBtn.removeAttribute('aria-busy');
                heroLoginBtn.style.display = '';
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
            landingScreen.classList.toggle('is-ocean-dimmed', p >= 0.92);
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


    initDiscoverShowcase({ landingScreen, mobileMq });
    document.querySelectorAll('[data-discover-tab]').forEach((tab) => {
        tab.addEventListener('click', () => landingAudio.playSfx('tab'));
    });

    // 10. Temalar Bölümü: Canlı Tema Stüdyosu
    const studioCard = document.getElementById('theme-studio-card');
    const studioThemeBtns = [...document.querySelectorAll('[data-studio-theme]')];
    const studioSwatchBtns = [...document.querySelectorAll('[data-studio-accent]')];
    const studioModeBtn = document.getElementById('landing-theme-mode-toggle');
    const studioModeLabel = document.getElementById('landing-theme-mode-label');
    const studioState = {
        name: 'apdi',
        role: 'Tasarımcı & Oyuncu',
        roleEn: 'Designer & Gamer',
        bio: 'Sevdiği yapımları sıralayan, rekorlarını ve bağlantılarını tek bir Nook kartında toplayan dijital koleksiyoncu.',
        bioEn: 'Digital collector curating favorite works, game ranks, and links inside a single Nook card.',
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
                landingAudio.playSfx('tab');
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
                landingAudio.playSfx('tab');
            });
        });
        if (studioModeBtn) {
            studioModeBtn.addEventListener('click', () => {
                studioState.mode = studioState.mode === 'dark' ? 'light' : 'dark';
                const isLight = studioState.mode === 'light';
                studioModeBtn.classList.toggle('is-light', isLight);
                studioModeBtn.setAttribute('aria-pressed', String(isLight));
                if (studioModeLabel) {
                    studioModeLabel.textContent = isLight
                        ? tr('landing.themes.modeLight', 'Açık')
                        : tr('landing.themes.modeDark', 'Koyu');
                }
                renderThemeStudio();
                landingAudio.playSfx('tab');
            });
        }
        window.addEventListener('nook:langchange', () => {
            if (studioModeLabel) {
                const isLight = studioState.mode === 'light';
                studioModeLabel.textContent = isLight
                    ? tr('landing.themes.modeLight', 'Açık')
                    : tr('landing.themes.modeDark', 'Koyu');
            }
            renderThemeStudio();
        });
    }

    // Footer e-posta kopyalama butonu
    document.querySelectorAll('[data-copy-email]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const email = btn.getAttribute('data-copy-email');
            if (!email || !navigator.clipboard?.writeText) return;
            try {
                await navigator.clipboard.writeText(email);
                btn.classList.add('is-copied');
                btn.setAttribute('aria-label', 'E-posta kopyalandı');
                btn.setAttribute('title', 'Kopyalandı');
                if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster('E-posta kopyalandı', 2000, 'success');
                }
                clearTimeout(btn._copyTimer);
                btn._copyTimer = setTimeout(() => {
                    btn.classList.remove('is-copied');
                    btn.setAttribute('aria-label', 'E-postayı kopyala');
                    btn.setAttribute('title', 'E-postayı kopyala');
                }, 1800);
            } catch {}
        });
    });

    // Footer Discord topluluk tanıtım pop-up'ı
    const discordTrigger = document.getElementById('landing-discord-trigger');
    const discordModal = document.getElementById('landing-discord-modal');
    const discordClose = document.getElementById('landing-discord-close');
    const discordJoin = document.getElementById('landing-discord-join');
    if (discordJoin && typeof NookShared !== 'undefined' && NookShared.DISCORD_INVITE_URL) {
        discordJoin.href = NookShared.DISCORD_INVITE_URL;
    }
    if (discordTrigger && discordModal) {
        const closeDiscordModal = () => {
            if (discordModal.hidden) return;
            discordModal.hidden = true;
            discordTrigger.focus?.();
        };
        const openDiscordModal = () => {
            discordModal.hidden = false;
            landingAudio.playSfx('tab');
            (discordJoin || discordClose)?.focus?.();
        };
        discordTrigger.addEventListener('click', openDiscordModal);
        discordClose?.addEventListener('click', closeDiscordModal);
        discordModal.addEventListener('click', (e) => {
            if (e.target === discordModal) closeDiscordModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !discordModal.hidden) {
                closeDiscordModal();
            }
        });
    }

}
