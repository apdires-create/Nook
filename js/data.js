function escapeIlike(val) {
    return (val || '').replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

function _dataT(key, fallback = '') {
    return (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
        ? I18n.t(key, fallback)
        : fallback;
}

// #region 1: SUPABASE PROFİL VERİ ÇEKME MOTORU (DATA FETCHING)
async function tumVerileriCek() {
    if (!KULLANICI_ADI || !supabaseClient) {
        yuklemeHataDurumunuGoster(_dataT('profile.error.dbMissing', 'Veritabanı bağlantısı kurulamadı veya kullanıcı adı bulunamadı.'));
        return false;
    }

    // Kullanıcı adı format kontrolü: Geçersizse doğrudan bulunamadı ekranı göster
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(KULLANICI_ADI)) {
        yuklemeHataDurumunuGoster(_dataT('profile.error.notFound', 'Aradığınız kullanıcı bulunamadı veya profil henüz oluşturulmamış.'));
        return false;
    }

    // 1. Yerel önbellekte veri varsa ekrana anında yansıt (0ms bekleme)
    const onbellektenGeldi = yerelOnbellekYukle();

    try {
        const isOwnTarget = Boolean(
            typeof aktifKullaniciOturumu !== 'undefined'
            && aktifKullaniciOturumu?.user?.id
            && typeof aktifKullaniciAdi !== 'undefined'
            && aktifKullaniciAdi
            && aktifKullaniciAdi.toLowerCase() === KULLANICI_ADI.toLowerCase()
        );

        let profil = null;
        let error = null;

        if (isOwnTarget) {
            const ownRes = await supabaseClient
                .from('profiles')
                .select('*')
                .eq('auth_id', aktifKullaniciOturumu.user.id)
                .single();
            profil = ownRes.data;
            error = ownRes.error;
        }

        if (!isOwnTarget || (!profil && error?.code !== 'PGRST116')) {
            const publicRes = await supabaseClient
                .from('public_profiles')
                .select('*')
                .ilike('kullanici_adi', escapeIlike(KULLANICI_ADI))
                .single();
            profil = publicRes.data;
            error = publicRes.error;
        }

        if (error || !profil) {
            if (error?.code === 'PGRST116') {
                try {
                    localStorage.removeItem('nook_profile_' + KULLANICI_ADI.toLowerCase());
                    localStorage.removeItem('nook_profile_' + KULLANICI_ADI);
                } catch {}
                yuklemeHataDurumunuGoster(_dataT('profile.error.deleted', 'Aradığınız kullanıcı bulunamadı veya profil silinmiş.'));
                return false;
            }
            if (!onbellektenGeldi) {
                console.warn("Profil bulunamadı:", error?.message);
                yuklemeHataDurumunuGoster(_dataT('profile.error.notFound', 'Aradığınız kullanıcı bulunamadı veya profil henüz oluşturulmamış.'));
                return false;
            }
            console.warn("Ağdan profil güncellenemedi, mevcut yerel önbellek gösteriliyor:", error?.message);
            return true;
        }

        const guvenliObje = (v) => {
            if (!v) return {};
            if (typeof v === 'string') {
                try {
                    const parsed = JSON.parse(v);
                    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
                } catch {
                    return {};
                }
            }
            return (typeof v === 'object' && !Array.isArray(v)) ? v : {};
        };

        const guvenliDizi = (v) => {
            if (!v) return [];
            if (typeof v === 'string') {
                try {
                    const parsed = JSON.parse(v);
                    return Array.isArray(parsed) ? parsed : [];
                } catch {
                    return [];
                }
            }
            return Array.isArray(v) ? v : [];
        };

        // Yeni veritabanı şemasına göre kartVerisi'ni doldur (harici ziyaretlerde auth_id null kalır)
        const ownAuthId = (typeof aktifKullaniciOturumu !== 'undefined' && aktifKullaniciOturumu?.user?.id)
            ? aktifKullaniciOturumu.user.id
            : null;
        const resolvedUsername = profil.kullanici_adi || KULLANICI_ADI;
        const isOwnResolved = Boolean(
            ownAuthId && (
                profil.auth_id === ownAuthId ||
                (typeof aktifKullaniciAdi !== 'undefined' && aktifKullaniciAdi && aktifKullaniciAdi.toLowerCase() === resolvedUsername.toLowerCase())
            )
        );
        kartVerisi.auth_id = isOwnResolved ? ownAuthId : null;
        kartVerisi.kullanici_adi = profil.kullanici_adi;
        kartVerisi.front_data = guvenliObje(profil.front_data);
        if (typeof kartVerisi.front_data.unvan === 'string' && kartVerisi.front_data.unvan.trim() === 'Nook Üyesi') {
            kartVerisi.front_data.unvan = '';
        }
        kartVerisi.links = guvenliDizi(profil.links);
        const rawTops = guvenliObje(profil.tops);
        let normalizeTops = { aktifListeId: null, listeler: [] };

        if (rawTops && Array.isArray(rawTops.listeler)) {
            // Zaten yeni formatta
            normalizeTops.listeler = rawTops.listeler.map((l, lIdx) => ({
                id: l.id || ('list_' + (lIdx + 1)),
                kategori: l.kategori || 'Favorilerim',
                tur: l.tur || 'film',
                harici_link: l.harici_link || null,
                ogeler: Array.isArray(l.ogeler) ? l.ogeler.map((item, i) => ({
                    id: item.id || item.kimlik || ('top_' + (i + 1)),
                    baslik: item.baslik || '',
                    aciklama: item.aciklama || '',
                    afis_url: item.afis_url || item.gorsel_url || null,
                    yil: item.yil || null,
                    skor: item.skor || null,
                    yonetmen: item.yonetmen || null,
                    yayinci: item.yayinci || null,
                    studyo: item.studyo || null,
                    seri: item.seri || null,
                    yazar: item.yazar || null,
                    sanatci: item.sanatci || null,
                    album: item.album || null,
                    sure: item.sure || null,
                    onizleme_url: item.onizleme_url || null,
                    parca_linki: item.parca_linki || null
                })) : []
            }));
            normalizeTops.aktifListeId = null;
        } else if (rawTops && (rawTops.kategori || Array.isArray(rawTops.ogeler))) {
            // Eski tekil tops formatını yeni çoklu listeler formatına göç ettir
            const tekilListe = {
                id: 'list_1',
                kategori: rawTops.kategori || 'Favorilerim',
                tur: rawTops.tur || 'film',
                harici_link: rawTops.harici_link || null,
                ogeler: Array.isArray(rawTops.ogeler) ? rawTops.ogeler.map((item, i) => ({
                    id: item.id || item.kimlik || ('top_' + (i + 1)),
                    baslik: item.baslik || '',
                    aciklama: item.aciklama || '',
                    afis_url: item.afis_url || item.gorsel_url || null,
                    yil: item.yil || null,
                    skor: item.skor || null
                })) : []
            };
            normalizeTops.listeler = [tekilListe];
            normalizeTops.aktifListeId = 'list_1';
        }

        kartVerisi.tops = normalizeTops;
        const rawGaming = guvenliDizi(profil.gaming);
        const rawTrophies = guvenliDizi(profil.trophies);
        const rawWidgets = guvenliDizi(profil.widgets);

        const gamingTurleri = new Set(['valorant', 'lol', 'cs2', 'faceit', 'tft', 'brawlhalla']);
        const widgetTurleri = new Set(['monkeytype', 'chess', 'duolingo', 'osu', 'lichess']);

        // Eğer yeni 'gaming' sütunu henüz boşsa ama eski 'trophies' içinde oyun kaydı varsa otomatik taşı
        if (rawGaming.length === 0 && rawTrophies.length > 0) {
            rawTrophies.forEach(item => {
                if (item && typeof item === 'object' && gamingTurleri.has(item.tur)) {
                    rawGaming.push(item);
                } else if (item && typeof item === 'object' && widgetTurleri.has(item.tur)) {
                    if (!rawWidgets.some(w => w && w.tur === item.tur)) {
                        rawWidgets.push({ tur: item.tur, kullanici: item.kullanici || item.ayarlar?.kullanici || '' });
                    }
                }
            });
        }

        kartVerisi.gaming = rawGaming;
        kartVerisi.trophies = rawTrophies.filter(item => item && typeof item === 'object' && !gamingTurleri.has(item.tur) && !widgetTurleri.has(item.tur));
        kartVerisi.widgets = rawWidgets;
        kartVerisi.theme_config = guvenliObje(profil.theme_config);
        kartVerisi.kullanici_notlari = guvenliObje(profil.kullanici_notlari);
        kartVerisi.onboarding = guvenliObje(profil.onboarding);

        // Sahip kontrolü
        if (isOwnResolved && ownAuthId) {
            isOwner = true;
            document.body.classList.add('is-owner');
        } else {
            isOwner = false;
            document.body.classList.remove('is-owner');
        }

        const loadingUserEl = document.getElementById('app-loading-user');
        if (loadingUserEl) {
            loadingUserEl.classList.add('is-loaded');
        }

        // Yerel önbelleği güncelle ve görselleri önceden yükle
        yerelOnbellekKaydet(kartVerisi);
        tumGorselleriPreloadEt(kartVerisi);

        // Arayüzü yeni verilerle çiz
        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            if (kartVerisi.tops) {
                RenderEngine.companionCiz(kartVerisi.tops);
            }
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }

        // İsteğe bağlı alan flag'lerini (Gaming / Widgets / Trophies / Showcase) güncelle
        if (typeof SectionManager !== 'undefined') SectionManager.flaglariGuncelle(kartVerisi);

        // Canlı Widget / Trophies Skorlarını Asenkron Sorgula (Non-blocking)
        if (typeof TrophiesManager !== 'undefined' && typeof TrophiesManager.tumCanliVerileriYukle === 'function') {
            TrophiesManager.tumCanliVerileriYukle(kartVerisi);
        } else {
            const mtWidget = (Array.isArray(kartVerisi.trophies) ? kartVerisi.trophies.find(t => t && t.tur === 'monkeytype') : null)
                || (kartVerisi.trophies?.monkeytype ? kartVerisi.trophies.monkeytype : null)
                || (Array.isArray(kartVerisi.widgets) ? kartVerisi.widgets.find(w => w && w.tur === 'monkeytype') : null);

            if (mtWidget) {
                const mtUser = mtWidget.ayarlar?.kullanici || mtWidget.kullanici || mtWidget.username;
                if (mtUser && typeof canliMonkeytypeVerisiCek === 'function') {
                    canliMonkeytypeVerisiCek(mtUser).then(skorlar => {
                        if (skorlar) {
                            kartVerisi.canli_monkeytype = skorlar;
                            if (typeof RenderEngine !== 'undefined') {
                                if (typeof RenderEngine.trophiesCiz === 'function') {
                                    RenderEngine.trophiesCiz(kartVerisi);
                                }
                                RenderEngine.monkeytypeGuncelle(skorlar);
                            }
                        }
                    });
                }
            }
        }

        return true;
    } catch (err) {
        console.error("Veriler çekilirken beklenmeyen hata:", err);
        yuklemeHataDurumunuGoster(_dataT('profile.error.loadFailed', 'Profil yüklenirken bir sorun meydana geldi.'));
        return false;
    }
}
// #endregion

// #region 3: HATA VE BULUNAMADI DURUMU
function yuklemeHataDurumunuGoster(mesaj) {
    document.documentElement.classList.remove('is-profile-loading');
    const profileStage = document.getElementById('profileStage');
    const cardContainer = document.getElementById('cardContainer');
    const appLoadingEl = document.getElementById('app-loading-screen');
    const loadingUserEl = document.getElementById('app-loading-user');
    const errorHintEl = document.getElementById('app-loading-error-hint');
    const loadingBrandEl = document.getElementById('app-loading-brand');

    if (profileStage) profileStage.style.display = 'none';
    if (cardContainer) cardContainer.style.display = 'none';
    if (!appLoadingEl) return;

    appLoadingEl.classList.add('is-error');
    appLoadingEl.style.display = 'flex';
    appLoadingEl.classList.remove('is-hidden');

    if (loadingUserEl) {
        loadingUserEl.textContent = mesaj || _dataT('profile.error.defaultNotFound', 'Aradığınız kullanıcı bulunamadı.');
        loadingUserEl.classList.remove('is-loaded');
    }

    if (errorHintEl) {
        errorHintEl.textContent = _dataT('profile.error.homeHint', 'Ana sayfaya dönmek için Nook logosuna tıklayın');
    }

    if (loadingBrandEl) {
        loadingBrandEl.title = _dataT('profile.error.homeTitle', 'Ana Sayfaya Dön');
        loadingBrandEl.style.cursor = "pointer";
        loadingBrandEl.onclick = () => {
            window.location.href = '/';
        };
    }
}
// #endregion

// #region 4: İÇERİK ARAMA SERVİSİ (SUPABASE EDGE FUNCTION)
async function icerikAra(aramaMetni, aramaTuru) {
    if (!aramaMetni || !aramaMetni.trim()) return [];
    const query = aramaMetni.trim();
    if (query.length < 2) return [];
    const tur = (aramaTuru || 'film').toLowerCase();

    if (!supabaseClient || typeof supabaseClient.functions === 'undefined') {
        console.warn("Supabase Functions servisi bulunamadı.");
        return [];
    }

    try {
        const lang = (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function') ? I18n.getLang() : 'tr';
        const { data, error } = await supabaseClient.functions.invoke('bright-task', {
            body: {
                action: 'search',
                arama_metni: query,
                arama_turu: tur,
                lang
            }
        });

        if (error) {
            console.error("Supabase Functions arama hatası:", error);
            const status = error.context?.status || error.status;
            if (status === 429) {
                const rateLimitErr = new Error(_dataT('api.error.RATE_LIMITED', _dataT('profile.error.rateLimit', 'Çok hızlı arama yapıyorsunuz. Lütfen birkaç saniye bekleyin.')));
                rateLimitErr.code = 'RATE_LIMIT';
                throw rateLimitErr;
            }
            return [];
        }

        if (data?.error_code === 'RATE_LIMITED') {
            const rateLimitErr = new Error(_dataT('api.error.RATE_LIMITED', _dataT('profile.error.rateLimit', 'Çok hızlı arama yapıyorsunuz. Lütfen birkaç saniye bekleyin.')));
            rateLimitErr.code = 'RATE_LIMIT';
            throw rateLimitErr;
        }

        if (data && Array.isArray(data.sonuclar)) {
            return data.sonuclar.map(item => ({
                id: item.id || item.kimlik,
                baslik: item.baslik || _dataT('api.unknownTitle', 'Bilinmeyen Yapım'),
                afis_url: item.afis_url || item.gorsel_url || null,
                skor: item.skor || null,
                yil: item.yil || null,
                aciklama: item.aciklama || item.seri || item.yazar || '',
                yonetmen: item.yonetmen || null,
                yayinci: item.yayinci || null,
                studyo: item.studyo || null,
                seri: item.seri || null,
                yazar: item.yazar || null,
                sanatci: item.sanatci || null,
                album: item.album || null,
                sure: item.sure || null,
                onizleme_url: item.onizleme_url || null,
                parca_linki: item.parca_linki || null
            }));
        }
    } catch (err) {
        if (err?.code === 'RATE_LIMIT') throw err;
        console.error("Supabase Functions arama çağrısı sırasında hata oluştu:", err);
    }

    return [];
}
// #endregion

// #region 5: YEREL ÖNBELLEK VE GÖRSEL PRELOAD MOTORU (LOCALSTORAGE & PRELOAD ENGINE)

// Eski Base64 görsel önbellek kayıtlarını (nook_img_*) tek seferlik temizle
(function temizleEskiGorselOnbellek() {
    try {
        const silinecekler = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('nook_img_')) silinecekler.push(k);
        }
        silinecekler.forEach(k => localStorage.removeItem(k));
    } catch {}
})();

function yerelOnbellekVarMi() {
    if (!KULLANICI_ADI) return false;
    try {
        const lowerKey = 'nook_profile_' + KULLANICI_ADI.toLowerCase();
        const raw = localStorage.getItem(lowerKey) || localStorage.getItem('nook_profile_' + KULLANICI_ADI);
        return !!raw;
    } catch {
        return false;
    }
}

function yerelOnbellekYukle() {
    if (!KULLANICI_ADI) return false;
    try {
        const lowerKey = 'nook_profile_' + KULLANICI_ADI.toLowerCase();
        const raw = localStorage.getItem(lowerKey) || localStorage.getItem('nook_profile_' + KULLANICI_ADI);
        if (!raw) return false;
        const profil = JSON.parse(raw);
        if (!profil || typeof profil !== 'object') return false;

        // kartVerisi nesnesini yerel verilerle doldur (auth_id önbellekten asla okunmaz)
        const { auth_id: _ignoredCachedAuthId, ...safeCachedProfil } = profil;
        Object.assign(kartVerisi, safeCachedProfil);

        const cachedUsername = (kartVerisi.kullanici_adi || KULLANICI_ADI || '').toLowerCase();
        const isOwnCached = Boolean(
            typeof aktifKullaniciOturumu !== 'undefined'
            && aktifKullaniciOturumu?.user?.id
            && typeof aktifKullaniciAdi !== 'undefined'
            && aktifKullaniciAdi
            && aktifKullaniciAdi.toLowerCase() === cachedUsername
        );
        kartVerisi.auth_id = isOwnCached ? aktifKullaniciOturumu.user.id : null;

        // Sahip kontrolü
        if (isOwnCached) {
            isOwner = true;
            document.body.classList.add('is-owner');
        } else {
            isOwner = false;
            document.body.classList.remove('is-owner');
        }

        // Tema ve rengini önbellekten hemen uygula (FOUC önleyici 0ms)
        const cachedMode = (kartVerisi.theme_config?.preset === 'light' || kartVerisi.theme_config?.color_mode === 'light') ? 'light' : 'dark';
        if (typeof ThemeManager !== 'undefined') {
            const userThemeId = kartVerisi.theme_config?.theme_id || 'default';
            ThemeManager.applyTheme(userThemeId, {
                primaryColor: kartVerisi.theme_config?.primary_color,
                colorMode: cachedMode
            });
        } else {
            if (kartVerisi.theme_config?.primary_color) {
                document.documentElement.style.setProperty('--accent-color', kartVerisi.theme_config.primary_color);
            }
            document.documentElement.setAttribute('data-mode', cachedMode);
        }

        const loadingUserEl = document.getElementById('app-loading-user');
        if (loadingUserEl) {
            loadingUserEl.classList.add('is-loaded');
        }

        // Arayüzü önbellekten hemen çiz
        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            if (kartVerisi.tops) {
                RenderEngine.companionCiz(kartVerisi.tops);
            }
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }
        if (typeof SectionManager !== 'undefined') SectionManager.flaglariGuncelle(kartVerisi);

        // Görselleri arka planda yüklemeye başla (non-blocking)
        tumGorselleriPreloadEt(kartVerisi);

        return true;
    } catch (err) {
        console.warn("Yerel önbellek okunurken hata:", err);
        return false;
    }
}

function yerelOnbellekKaydet(veri) {
    if (!KULLANICI_ADI || !veri) return;
    try {
        const { auth_id: _omitAuthId, ...cachePayload } = veri;
        const lowerKey = 'nook_profile_' + KULLANICI_ADI.toLowerCase();
        localStorage.setItem(lowerKey, JSON.stringify(cachePayload));
        if (KULLANICI_ADI !== KULLANICI_ADI.toLowerCase()) {
            localStorage.removeItem('nook_profile_' + KULLANICI_ADI);
        }
    } catch (err) {
        console.warn("Yerel önbelleğe kaydedilemedi:", err);
    }
}

function gorseliOnbellegeAl(url) {
    if (!url || typeof url !== 'string') return;
    const temizUrl = url.trim();
    if (!temizUrl.startsWith('http://') && !temizUrl.startsWith('https://')) return;

    // Tarayıcı Bellek ve HTTP Ön Yüklemesi (RAM Texture Cache)
    const preloadCache = (typeof AppState !== 'undefined' && AppState.imagePreloadCache)
        ? AppState.imagePreloadCache
        : null;
    if (preloadCache && !preloadCache.has(temizUrl)) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.decoding = 'async';
        img.src = temizUrl;
        preloadCache.set(temizUrl, img);
    }
}

function tumGorselleriPreloadEt(veri) {
    if (!veri || typeof veri !== 'object') return;
    const urls = new Set();

    // Vitrin görselleri (Avatar & Banner)
    if (veri.front_data?.banner_url) urls.add(veri.front_data.banner_url);
    if (veri.front_data?.pfp_url) urls.add(veri.front_data.pfp_url);
    if (veri.front_data?.avatar_url) urls.add(veri.front_data.avatar_url);

    // Tops kürasyon afişleri (Tüm listeler)
    if (veri.tops && Array.isArray(veri.tops.listeler)) {
        veri.tops.listeler.forEach(l => {
            if (Array.isArray(l.ogeler)) {
                l.ogeler.forEach(item => {
                    const afis = item.afis_url || item.gorsel_url;
                    if (afis) urls.add(afis);
                });
            }
        });
    }

    // Asenkron ve paralel olarak tüm görselleri önceden yükle
    urls.forEach(url => gorseliOnbellegeAl(url));
}

if (typeof window !== 'undefined') {
    Object.assign(window, {
        escapeIlike,
        tumVerileriCek,
        yuklemeHataDurumunuGoster,
        icerikAra,
        yerelOnbellekVarMi,
        yerelOnbellekYukle,
        yerelOnbellekKaydet,
        gorseliOnbellegeAl,
        tumGorselleriPreloadEt
    });
}
// #endregion
