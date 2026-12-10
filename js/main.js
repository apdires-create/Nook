// #region 1: UYGULAMA YÖNLENDİRME VE BAŞLATICI (BOOTSTRAP & ROUTER)
document.addEventListener('DOMContentLoaded', async () => {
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
        document.title = 'Nook';
        document.documentElement.classList.remove('is-profile-loading');
        if (profileStage) profileStage.style.display = 'none';
        if (profileTopNav) profileTopNav.style.display = 'none';
        if (ambientBg) ambientBg.style.display = 'none';
        if (appLoadingEl) appLoadingEl.style.display = 'none';
        if (landingScreen) landingScreen.style.display = 'block';

        if (typeof landingEkraniniBaslat === 'function') {
            landingEkraniniBaslat();
        }

        const fontReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
        await Promise.race([fontReady, new Promise((resolve) => setTimeout(resolve, 250))]);
        if (landingScreen) {
            requestAnimationFrame(() => landingScreen.classList.add('is-ready'));
        }

        await authPromise;
        if (typeof window.landingOturumMenusuGuncelle === 'function') {
            window.landingOturumMenusuGuncelle();
        }
        return;
    }

    await authPromise;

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
            Onboarding.init(typeof kartVerisi !== 'undefined' ? kartVerisi?.onboarding : null);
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
});
// #endregion

// #region 2: DÜZENLEME MODU LAZY-LOAD YÖNETİCİSİ (OWNER LAZY LOADER)
async function editModunuYukle() {
    // 1. Cropper.js CSS
    if (!document.querySelector('link[href*="cropper.min.css"]')) {
        const linkCropper = document.createElement('link');
        linkCropper.rel = 'stylesheet';
        linkCropper.href = 'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.css';
        document.head.appendChild(linkCropper);
    }

    // 2. Owner CSS (Tema cascade'ini bozmamak için theme.css varsa öncesine eklenir)
    if (!document.querySelector('link[href*="owner.css"]')) {
        const linkOwner = document.createElement('link');
        linkOwner.rel = 'stylesheet';
        linkOwner.href = 'css/owner.css';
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
            scriptCropper.onload = resolve;
            scriptCropper.onerror = resolve; // Hata olsa da akış kilitlenmesin
            document.body.appendChild(scriptCropper);
        });
    }

    // 4. EditManager Script
    if (typeof EditManager === 'undefined') {
        await new Promise((resolve) => {
            const scriptEdit = document.createElement('script');
            scriptEdit.src = 'js/edit.js';
            scriptEdit.onload = resolve;
            scriptEdit.onerror = resolve;
            document.body.appendChild(scriptEdit);
        });
    }
}
// #endregion

