// #region 1: UYGULAMA YÖNLENDİRME VE BAŞLATICI (BOOTSTRAP & ROUTER)
import './state.js';

const BUNDLE_PATHS = {
    landingJs: typeof __NOOK_LANDING_JS__ !== 'undefined' ? __NOOK_LANDING_JS__ : './landing.js',
    profileJs: typeof __NOOK_PROFILE_JS__ !== 'undefined' ? __NOOK_PROFILE_JS__ : './entries/profile.js',
    ownerJs: typeof __NOOK_OWNER_JS__ !== 'undefined' ? __NOOK_OWNER_JS__ : './edit.js',
    ownerCss: typeof __NOOK_OWNER_CSS__ !== 'undefined' ? __NOOK_OWNER_CSS__ : 'css/owner.css'
};

const NOOK_BUILD = {
    version: typeof __NOOK_APP_VERSION__ !== 'undefined' ? __NOOK_APP_VERSION__ : 'dev',
    schemaVersion: typeof __NOOK_SCHEMA_VERSION__ !== 'undefined' ? __NOOK_SCHEMA_VERSION__ : 0,
    buildId: typeof __NOOK_BUILD_ID__ !== 'undefined' ? __NOOK_BUILD_ID__ : 'dev'
};

if (typeof window !== 'undefined') {
    window.NOOK_BUILD = NOOK_BUILD;
}

const initApp = async () => {
    const syncPageHiddenState = () => {
        document.documentElement.classList.toggle('is-page-hidden', document.hidden);
    };
    syncPageHiddenState();
    document.addEventListener('visibilitychange', syncPageHiddenState);

    // 0. Çoklu dil (TR / EN) yöneticisini başlat
    if (typeof I18n !== 'undefined' && typeof I18n.init === 'function') {
        I18n.init();
    }

    // 0.5: Sürüm kontrolü ve güvenli önbellek şema temizliği
    if (typeof NookUpdater !== 'undefined' && typeof NookUpdater.init === 'function') {
        NookUpdater.init(NOOK_BUILD);
    }

    // 1. Auth modalını tüm sayfalarda ve kurtarma akışlarında global olarak hazırla
    if (typeof authModaliniBaslat === 'function') {
        authModaliniBaslat();
    }

    // 2. Oturum ve şifre kurtarma kontrolünü arka planda başlat
    const authPromise = (typeof oturumuKontrolEt === 'function') ? oturumuKontrolEt() : Promise.resolve();

    // 2.5: Tema Marketi'ni başlat
    if (typeof ThemeMarket !== 'undefined') {
        ThemeMarket.init();
    }

    const landingScreen = document.getElementById('landing-screen');
    const profileStage = document.getElementById('profileStage');
    const profileTopNav = document.getElementById('profileTopNav');
    const ambientBg = document.getElementById('ambientBackground');
    const appLoadingEl = document.getElementById('app-loading-screen');
    const cardContainer = document.getElementById('cardContainer');

    // ========================================================
    // SENARYO A: URL PARAMETRESİ YOKSA -> LANDING PAGE
    // ========================================================
    if (!KULLANICI_ADI) {
        const isMeRedirect = (typeof urlParams !== 'undefined' ? urlParams : new URLSearchParams(window.location.search)).get('me') === '1';
        if (isMeRedirect) {
            await authPromise;
            if (typeof aktifKullaniciAdi !== 'undefined' && aktifKullaniciAdi) {
                const targetUrl = (typeof buildProfileUrl === 'function')
                    ? buildProfileUrl(aktifKullaniciAdi)
                    : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                window.location.replace(targetUrl);
                return;
            }
        }

        document.title = 'Nook';
        document.documentElement.classList.remove('is-profile-loading');
        if (profileStage) profileStage.style.display = 'none';
        if (profileTopNav) profileTopNav.style.display = 'none';
        if (ambientBg) ambientBg.style.display = 'none';
        if (appLoadingEl) appLoadingEl.style.display = 'none';
        if (landingScreen) landingScreen.style.display = 'block';

        try {
            await import(BUNDLE_PATHS.landingJs);
        } catch (err) {
            console.warn('[Main] Landing modülü yüklenemedi:', err);
        }

        window.__nookAuthResolved = false;
        if (typeof landingEkraniniBaslat === 'function') {
            landingEkraniniBaslat();
        }

        const fontReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
        await Promise.race([fontReady, new Promise((resolve) => setTimeout(resolve, 250))]);
        if (landingScreen) {
            requestAnimationFrame(() => landingScreen.classList.add('is-ready'));
        }

        await authPromise;
        window.__nookAuthResolved = true;
        if (typeof window.landingOturumMenusuGuncelle === 'function') {
            window.landingOturumMenusuGuncelle();
        }
        return;
    }

    // ========================================================
    // SENARYO B: URL PARAMETRESİ VARSA -> 5:7 PROFİL KARTI
    // ========================================================
    document.title = `Nook - @${KULLANICI_ADI}`;
    if (landingScreen) landingScreen.style.display = 'none';
    if (profileStage) profileStage.style.display = 'none';
    if (profileTopNav) profileTopNav.style.display = 'none';
    if (ambientBg) ambientBg.style.display = 'none';

    if (appLoadingEl) {
        appLoadingEl.style.display = 'flex';
        appLoadingEl.classList.remove('is-hidden');
    }

    await Promise.all([
        authPromise,
        import(BUNDLE_PATHS.profileJs).catch((err) => {
            console.warn('[Main] Profil modülü yüklenemedi:', err);
        })
    ]);

    // 2. İnteraktif Motorları Başlat
    if (typeof ThemeManager !== 'undefined' && typeof ThemeManager.initModeToggle === 'function') {
        ThemeManager.initModeToggle();
    }

    if (typeof Router !== 'undefined') {
        Router.init();
    }

    if (typeof SpotlightEngine !== 'undefined') {
        SpotlightEngine.init();
    }

    if (typeof ShareManager !== 'undefined') {
        ShareManager.init();
    }

    // 3. Veri Çekimi ve Akıcı Bekleme Süresi (FOUC Önleyici)
    const onbellekVar = typeof yerelOnbellekVarMi === 'function' && yerelOnbellekVarMi();
    const MIN_BEKLEME_MS = onbellekVar ? 0 : 150;
    const baslangic = Date.now();

    const basarili = await tumVerileriCek();

    // 3.1: Kullanıcı Temasını Enjekte Et ve Yükle
    if (basarili && typeof ThemeManager !== 'undefined') {
        const themeConfig = (typeof kartVerisi !== 'undefined' && kartVerisi?.theme_config) || {};
        const userThemeId = themeConfig.theme_id || themeConfig.theme || null;
        const ownerMode = (themeConfig.preset === 'light' || themeConfig.color_mode === 'light') ? 'light' : 'dark';
        if (userThemeId && userThemeId !== 'default') {
            await ThemeManager.applyTheme(userThemeId, {
                primaryColor: themeConfig.primary_color,
                colorMode: ownerMode
            });
        } else {
            ThemeManager.clearTheme({
                primaryColor: themeConfig.primary_color,
                colorMode: ownerMode
            });
        }
    }

    // 3.2: Sayfa Sahibi İse Düzenleme Modunu Perde Arkasındayken Yükle (Flash / FOUC Önleyici)
    if (basarili && typeof isOwner !== 'undefined' && isOwner) {
        if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.kullaniciEnvanteriniYukle === 'function') {
            ThemeMarket.kullaniciEnvanteriniYukle().catch(() => {});
        }
        await editModunuYukle();
        if (typeof EditManager !== 'undefined') {
            EditManager.init();
        }
    }

    // Bekleme süresini ve aktif web fontlarının yüklenmesini (maks. 1200ms) tamamla
    const gecen = Date.now() - baslangic;
    const kalan = Math.max(0, MIN_BEKLEME_MS - gecen);
    const minWait = kalan > 0 ? new Promise(resolve => setTimeout(resolve, kalan)) : Promise.resolve();
    const fontWait = (document.fonts && document.fonts.ready)
        ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1200))])
        : Promise.resolve();
    await Promise.all([minWait, fontWait]);

    if (basarili) {
        // Sahneyi opak yükleme perdesinin arkasında boyayıp GPU doku katmanlarını hazırla
        if (profileStage) profileStage.style.display = 'flex';
        if (profileTopNav) profileTopNav.style.display = 'flex';
        if (ambientBg) ambientBg.style.display = 'block';
        if (cardContainer) cardContainer.style.display = 'block';

        // Fontlar hazır ve sahne ölçümlenebilirken tag satır düzenini kesinleştir
        if (typeof RenderEngine !== 'undefined' && typeof RenderEngine.tagSatirDuzenle === 'function') {
            RenderEngine.tagSatirDuzenle(document.getElementById('tagsGrid'));
        }

        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        // 3.3: Onboarding durumunu perde kalkmadan senkronize et (açılışta pop'lama olmasın)
        if (typeof Onboarding !== 'undefined') {
            Onboarding.init(typeof kartVerisi !== 'undefined' ? kartVerisi?.onboarding : null);
            if (typeof Onboarding.evaluateAffordances === 'function') {
                Onboarding.evaluateAffordances({ deferMotions: true });
            }
            if (typeof Onboarding.refreshChecklist === 'function') {
                Onboarding.refreshChecklist();
            }
        }

        // FOUC önleyici perde sınıfını kaldır ve yükleme perdesini aç
        document.documentElement.classList.remove('is-profile-loading');

        if (appLoadingEl) {
            appLoadingEl.classList.add('is-revealed');
            setTimeout(() => {
                appLoadingEl.style.display = 'none';
                appLoadingEl.classList.remove('is-revealed');
            }, 450);
        }

        if (typeof Onboarding !== 'undefined') {
            setTimeout(() => {
                Onboarding.startSessionUX();
            }, 500);
        }

        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.initProfile === 'function') {
            AudioEngine.initProfile(typeof kartVerisi !== 'undefined' ? kartVerisi : null, {
                isOwner: (typeof isOwner !== 'undefined' && !!isOwner)
            });
        }
    } else {
        document.documentElement.classList.remove('is-profile-loading');
    }
};

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
}
// #endregion

// #region 2: DÜZENLEME MODU LAZY-LOAD YÖNETİCİSİ (OWNER LAZY LOADER)
async function editModunuYukle() {
    // 1. Cropper.js CSS
    if (!document.querySelector('link[href*="cropper.min.css"]')) {
        const linkCropper = document.createElement('link');
        linkCropper.rel = 'stylesheet';
        linkCropper.href = 'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.css';
        linkCropper.integrity = 'sha384-AMJcAgMUmNt1Zo4ranquGLeT5m7yOrVbtNsNk0oZohvxqKk6RRzXHqlEaS9gFXR7';
        linkCropper.crossOrigin = 'anonymous';
        document.head.appendChild(linkCropper);
    }

    // 2. Owner CSS (Tema cascade'ini bozmamak için theme.css varsa öncesine eklenir)
    if (!document.querySelector('link[data-nook-owner-css="1"], link[href*="owner.css"]')) {
        const linkOwner = document.createElement('link');
        linkOwner.rel = 'stylesheet';
        linkOwner.setAttribute('data-nook-owner-css', '1');
        linkOwner.href = BUNDLE_PATHS.ownerCss;
        const themeLink = document.getElementById('nook-theme-stylesheet');
        if (themeLink && themeLink.parentNode === document.head) {
            document.head.insertBefore(linkOwner, themeLink);
        } else {
            document.head.appendChild(linkOwner);
        }
    }

    // 3. Cropper.js Script
    if (typeof Cropper === 'undefined') {
        await new Promise((resolve) => {
            const scriptCropper = document.createElement('script');
            scriptCropper.src = 'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.js';
            scriptCropper.integrity = 'sha384-jzwsV9ieM/KUDMeo+d8dc+jm0GEl7ywPNwg10alB5BodVuC/Kx9RpEnyrl2Om9zH';
            scriptCropper.crossOrigin = 'anonymous';
            scriptCropper.onload = resolve;
            scriptCropper.onerror = resolve; // Hata olsa da akış kilitlenmesin
            document.body.appendChild(scriptCropper);
        });
    }

    // 4. EditManager ES Modülü (Dinamik import)
    if (typeof EditManager === 'undefined') {
        try {
            await import(BUNDLE_PATHS.ownerJs);
        } catch (err) {
            console.warn('[Main] EditManager modülü yüklenemedi:', err);
        }
    }
}

if (typeof window !== 'undefined') {
    window.editModunuYukle = editModunuYukle;
}
// #endregion

