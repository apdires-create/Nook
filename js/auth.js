// #region 1: DURUM DEĞİŞKENLERİ VE HATA YÖNETİMİ
function _authT(key, fallback = '') {
    return (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;
}

let isLoginMode = true;
let hataliGirisDenemesi = 0;
let girisKilitliMi = false;
let turnstileToken = null;
const turnstileTokens = {};
const turnstileBekleyenler = {};

const NOOK_REZERVE_ISIMLER = ['admin', 'api', 'login', 'register', 'nook', 'www', 'support', 'help', 'settings', 'about', 'terms', 'privacy'];
const NOOK_USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

function kullaniciSifreIleMiGirdi(user) {
    if (!user) return true;
    if (Array.isArray(user.identities) && user.identities.length > 0) {
        return user.identities.some((ident) => ident && ident.provider === 'email');
    }
    const providers = user.app_metadata?.providers;
    if (Array.isArray(providers) && providers.length > 0) {
        return providers.includes('email');
    }
    return user.app_metadata?.provider === 'email';
}

let oauthPfpImportInFlight = false;

function izinliOAuthAvatarUrlMi(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
            return false;
        }
        const host = parsed.hostname.toLowerCase();
        return host === 'cdn.discordapp.com'
            || host === 'media.discordapp.net'
            || host === 'lh3.googleusercontent.com'
            || host.endsWith('.googleusercontent.com');
    } catch {
        return false;
    }
}

function gorseliWebpBlobaCevir(imageUrl, size = 512, timeoutMs = 5000) {
    return new Promise((resolve) => {
        if (typeof Image !== 'function' || typeof document === 'undefined') {
            resolve(null);
            return;
        }
        let settled = false;
        const done = (val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(val);
        };
        const timer = setTimeout(() => done(null), timeoutMs);

        try {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.decoding = 'async';
            img.onload = () => {
                try {
                    const w = img.naturalWidth || img.width;
                    const h = img.naturalHeight || img.height;
                    if (!w || !h) {
                        done(null);
                        return;
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = size;
                    canvas.height = size;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) {
                        done(null);
                        return;
                    }
                    const minSide = Math.min(w, h);
                    const sx = (w - minSide) / 2;
                    const sy = (h - minSide) / 2;
                    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                    canvas.toBlob(
                        (blob) => done(blob && blob.type === 'image/webp' ? blob : null),
                        'image/webp',
                        0.85
                    );
                } catch {
                    done(null);
                }
            };
            img.onerror = () => done(null);
            img.src = imageUrl;
        } catch {
            done(null);
        }
    });
}

async function oauthAvatarIceAktar(user, profileRow = null) {
    if (!supabaseClient || !user || !user.id || oauthPfpImportInFlight) return false;
    const rawAvatar = String(user.user_metadata?.avatar_url || user.user_metadata?.picture || '').trim();
    if (!izinliOAuthAvatarUrlMi(rawAvatar)) return false;

    oauthPfpImportInFlight = true;
    try {
        let row = profileRow;
        if (!row) {
            const { data } = await supabaseClient
                .from('profiles')
                .select('kullanici_adi, front_data, onboarding')
                .eq('auth_id', user.id)
                .single();
            row = data;
        }
        if (!row) return false;

        const onboarding = (row.onboarding && typeof row.onboarding === 'object') ? row.onboarding : {};
        const frontData = (row.front_data && typeof row.front_data === 'object') ? row.front_data : {};
        if (onboarding.oauth_pfp_imported === true) return false;
        if (frontData.pfp_url && String(frontData.pfp_url).trim() !== '') return false;

        const webpBlob = await gorseliWebpBlobaCevir(rawAvatar, 512, 5000);
        if (!webpBlob || webpBlob.size > 2 * 1024 * 1024) return false;

        const storagePath = `${user.id}/pfp.webp`;
        const { error: uploadErr } = await supabaseClient.storage
            .from('avatars-and-banners')
            .upload(storagePath, webpBlob, {
                contentType: 'image/webp',
                upsert: true,
                cacheControl: '3600'
            });
        if (uploadErr) return false;

        const pfpUrl = `${SUPABASE_URL}/storage/v1/object/public/avatars-and-banners/${user.id}/pfp.webp?v=${Date.now()}`;
        const nextFrontData = { ...frontData, pfp_url: pfpUrl };
        const nextOnboarding = { ...onboarding, oauth_pfp_imported: true };

        const { error: updateErr } = await supabaseClient
            .from('profiles')
            .update({ front_data: nextFrontData, onboarding: nextOnboarding })
            .eq('auth_id', user.id);
        if (updateErr) return false;

        if (row.kullanici_adi) {
            try {
                localStorage.removeItem(`nook_profile_${row.kullanici_adi}`);
                localStorage.removeItem(`nook_profile_${row.kullanici_adi.toLowerCase()}`);
            } catch {}
        }
        return true;
    } catch {
        return false;
    } finally {
        oauthPfpImportInFlight = false;
    }
}
window.oauthAvatarIceAktar = oauthAvatarIceAktar;

function getOAuthRedirectUrl() {
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (isLocal) {
        return `${window.location.origin}${window.location.pathname}`;
    }
    const isSubfolder = window.location.pathname.startsWith('/Nook');
    return isSubfolder ? `${window.location.origin}/Nook/` : `${window.location.origin}/`;
}

async function oauthIleGirisYap(provider, hedefBox = null) {
    if (!supabaseClient) return false;
    if (provider !== 'google' && provider !== 'discord') return false;
    authHataTemizle(hedefBox);

    try {
        const { error } = await supabaseClient.auth.signInWithOAuth({
            provider,
            options: {
                redirectTo: getOAuthRedirectUrl()
            }
        });
        if (error) {
            const msg = error.message || '';
            const lower = msg.toLowerCase();
            let trMsg = _authT('auth.oauthStartError', 'Giriş başlatılamadı: {msg}').replace('{msg}', msg);
            if (lower.includes('provider is not enabled')) {
                const prov = provider === 'google' ? 'Google' : 'Discord';
                trMsg = _authT('auth.oauthNotEnabled', '{provider} ile giriş şu anda sunucuda etkinleştirilmemiş.').replace('{provider}', prov);
            } else if (lower.includes('rate limit')) {
                trMsg = _authT('auth.rateLimit', 'Çok fazla deneme yapıldı. Lütfen biraz bekleyin.');
            }
            authHataGoster(trMsg, hedefBox);
            return false;
        }
        return true;
    } catch (err) {
        authHataGoster(_authT('auth.unexpectedConnError', 'Bağlantı sırasında beklenmedik bir hata oluştu.'), hedefBox);
        return false;
    }
}
window.oauthIleGirisYap = oauthIleGirisYap;

async function kullaniciAdiMusaitlikSorgula(username) {
    if (!supabaseClient) return { ok: false, available: false };
    const escaped = (username || '').replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const { data, error } = await supabaseClient
        .from('public_profiles')
        .select('kullanici_adi')
        .ilike('kullanici_adi', escaped)
        .maybeSingle();

    if (error) {
        return { ok: false, available: false, error };
    }
    return { ok: true, available: !data };
}

function kullaniciAdiKontroluBagla({
    inputEl,
    statusEl,
    previewEl,
    ignoreUsername = null,
    debounceMs = 450,
    onStateChange = null
} = {}) {
    if (!inputEl) return null;

    let timer = null;
    let reqSeq = 0;
    let state = 'empty';
    let currentIgnore = ignoreUsername || null;

    const setStatus = (nextState, text, rawValue) => {
        state = nextState;
        if (previewEl) {
            const previewHandle = (rawValue || '').trim() || 'kullanici';
            previewEl.textContent = `nookhub.space/@${previewHandle}`;
        }
        if (statusEl) {
            statusEl.textContent = text || '';
            statusEl.className = 'username-live-status';
            if (nextState === 'checking') statusEl.classList.add('is-checking');
            else if (nextState === 'available') statusEl.classList.add('is-available');
            else if (nextState === 'taken' || nextState === 'reserved') statusEl.classList.add('is-taken');
            else if (nextState === 'invalid') statusEl.classList.add('is-invalid');
        }
        inputEl.classList.toggle('is-valid', nextState === 'available');
        inputEl.classList.toggle('is-invalid', nextState === 'taken' || nextState === 'reserved' || nextState === 'invalid');
        if (typeof onStateChange === 'function') onStateChange(nextState);
    };

    const evaluate = () => {
        clearTimeout(timer);
        const mySeq = ++reqSeq;
        const raw = inputEl.value || '';
        const clean = raw.trim();

        if (!clean) {
            setStatus('empty', '', '');
            return;
        }

        if (clean.length < 3) {
            setStatus('invalid', _authT('auth.usernameMin3', 'En az 3 karakter'), clean);
            return;
        }

        if (!NOOK_USERNAME_REGEX.test(clean)) {
            setStatus('invalid', _authT('auth.usernameCharsOnly', 'Yalnızca harf, rakam ve _'), clean);
            return;
        }

        if (NOOK_REZERVE_ISIMLER.includes(clean.toLowerCase())) {
            setStatus('reserved', _authT('auth.statusReserved', '✕ ayrılmış'), clean);
            return;
        }

        if (currentIgnore && clean.toLowerCase() === currentIgnore.toLowerCase()) {
            setStatus('available', _authT('auth.statusAvailable', '✓ müsait'), clean);
            return;
        }

        setStatus('checking', _authT('auth.statusChecking', 'Kontrol ediliyor...'), clean);
        timer = setTimeout(async () => {
            const res = await kullaniciAdiMusaitlikSorgula(clean);
            if (mySeq !== reqSeq) return;
            if ((inputEl.value || '').trim() !== clean) return;

            if (!res.ok) {
                setStatus('error', _authT('auth.statusCheckFailed', 'Kontrol edilemedi'), clean);
                return;
            }
            if (res.available) {
                setStatus('available', _authT('auth.statusAvailable', '✓ müsait'), clean);
            } else {
                setStatus('taken', _authT('auth.statusTaken', '✕ alınmış'), clean);
            }
        }, debounceMs);
    };

    inputEl.addEventListener('input', evaluate);

    return {
        reset() {
            clearTimeout(timer);
            reqSeq++;
            setStatus('empty', '', '');
        },
        triggerCheck: evaluate,
        getState: () => state,
        setIgnoreUsername(val) {
            currentIgnore = val || null;
        }
    };
}
window.kullaniciAdiKontroluBagla = kullaniciAdiKontroluBagla;

function turnstileTokenAlindi(token, widgetEl) {
    turnstileToken = token;
    const widgetId = (widgetEl && widgetEl.id) ? widgetEl.id : 'auth-turnstile';
    turnstileTokens[widgetId] = token;

    // Onay alındığında ilgili kutuyu gizle
    if (widgetEl) {
        widgetEl.classList.remove('is-active');
    } else {
        document.querySelectorAll('.cf-turnstile').forEach(el => el.classList.remove('is-active'));
    }

    // Bekleyen Promise'leri çöz ve devam ettir
    if (turnstileBekleyenler[widgetId] && turnstileBekleyenler[widgetId].length > 0) {
        const bekleyenler = turnstileBekleyenler[widgetId].splice(0);
        bekleyenler.forEach(item => item.resolve(token));
    }
}

function turnstileHata(widgetEl) {
    const widgetId = (widgetEl && widgetEl.id) ? widgetEl.id : 'auth-turnstile';
    if (turnstileToken && turnstileTokens[widgetId] === turnstileToken) {
        turnstileToken = null;
    }
    delete turnstileTokens[widgetId];

    if (widgetEl) {
        widgetEl.classList.remove('is-active');
    } else {
        document.querySelectorAll('.cf-turnstile').forEach(el => el.classList.remove('is-active'));
    }

    if (turnstileBekleyenler[widgetId] && turnstileBekleyenler[widgetId].length > 0) {
        const bekleyenler = turnstileBekleyenler[widgetId].splice(0);
        bekleyenler.forEach(item => item.reject(new Error("TURNSTILE_ERROR")));
    }
}

function turnstileSuresiDoldu(widgetEl) {
    const widgetId = (widgetEl && widgetEl.id) ? widgetEl.id : 'auth-turnstile';
    if (turnstileToken && turnstileTokens[widgetId] === turnstileToken) {
        turnstileToken = null;
    }
    delete turnstileTokens[widgetId];

    if (widgetEl) {
        widgetEl.classList.remove('is-active');
    } else {
        document.querySelectorAll('.cf-turnstile').forEach(el => el.classList.remove('is-active'));
    }
}

function turnstileTokenAl(hedefId) {
    if (hedefId && turnstileTokens[hedefId]) return turnstileTokens[hedefId];
    return turnstileToken;
}

function turnstileTokenBekle(hedefId = 'auth-turnstile', timeoutMs = 8000) {
    const mevcutToken = turnstileTokenAl(hedefId);
    if (mevcutToken) {
        return Promise.resolve(mevcutToken);
    }

    return new Promise((resolve, reject) => {
        if (!turnstileBekleyenler[hedefId]) {
            turnstileBekleyenler[hedefId] = [];
        }

        const timer = setTimeout(() => {
            if (turnstileBekleyenler[hedefId]) {
                turnstileBekleyenler[hedefId] = turnstileBekleyenler[hedefId].filter(item => item.resolve !== resolve);
            }
            reject(new Error("TURNSTILE_TIMEOUT"));
        }, timeoutMs);

        turnstileBekleyenler[hedefId].push({
            resolve: (token) => {
                clearTimeout(timer);
                resolve(token);
            },
            reject: (err) => {
                clearTimeout(timer);
                reject(err);
            }
        });
    });
}

const turnstileWidgetIds = {};

function turnstileSifirla(hedefId = null) {
    if (hedefId) {
        if (turnstileToken && turnstileTokens[hedefId] === turnstileToken) {
            turnstileToken = null;
        }
        delete turnstileTokens[hedefId];
        const el = document.getElementById(hedefId);
        if (el) el.classList.remove('is-active');
    } else {
        turnstileToken = null;
        Object.keys(turnstileTokens).forEach(k => delete turnstileTokens[k]);
        document.querySelectorAll('.cf-turnstile').forEach(el => el.classList.remove('is-active'));
    }
    if (!window.turnstile) return;
    try {
        if (hedefId && turnstileWidgetIds[hedefId] !== undefined) {
            window.turnstile.reset(turnstileWidgetIds[hedefId]);
        } else if (!hedefId) {
            window.turnstile.reset();
        }
    } catch (err) {
        console.warn('Turnstile reset sırasında hata:', err);
    }
}

function turnstileWidgetiHazirla(hedefId = 'auth-turnstile') {
    const widget = document.getElementById(hedefId);
    if (!widget) return;

    const renderEt = () => {
        if (!window.turnstile) return;
        try {
            if (turnstileWidgetIds[hedefId] !== undefined) {
                // Halihazırda bu widget için geçerli bir token yoksa yeniden çözdür
                if (!turnstileTokens[hedefId]) {
                    window.turnstile.reset(turnstileWidgetIds[hedefId]);
                }
                widget.classList.remove('is-active');
                return;
            }

            const widgetId = window.turnstile.render('#' + hedefId, {
                sitekey: '0x4AAAAAAFGojYtbrPQuD8-O',
                callback: (token) => turnstileTokenAlindi(token, widget),
                'error-callback': () => turnstileHata(widget),
                'expired-callback': () => turnstileSuresiDoldu(widget),
                'before-interactive-callback': () => {
                    // Yalnızca kullanıcıdan manuel etkileşim (tıklama/doğrulama) istendiğinde kutuyu görünür yap
                    widget.classList.add('is-active');
                },
                'after-interactive-callback': () => {
                    // Etkileşim biter bitmez kutuyu tekrar zarifçe kapat
                    setTimeout(() => widget.classList.remove('is-active'), 400);
                },
                theme: 'dark'
            });

            turnstileWidgetIds[hedefId] = widgetId;
            widget.dataset.turnstileRendered = 'true';
        } catch (err) {
            console.warn('Turnstile render hatası:', err);
        }
    };

    if (window.turnstile) {
        renderEt();
    } else {
        const timer = setInterval(() => {
            if (window.turnstile) {
                clearInterval(timer);
                renderEt();
            }
        }, 100);
        setTimeout(() => clearInterval(timer), 4000);
    }
}

function authMesajGoster(mesaj, tur = 'error', hedefBox = null) {
    const boxes = hedefBox 
        ? (typeof hedefBox === 'string' ? document.querySelectorAll(hedefBox) : [hedefBox])
        : document.querySelectorAll('.auth-error-box');

    boxes.forEach(box => {
        if (!box) return;
        box.textContent = mesaj;
        box.style.display = 'block';
        box.classList.toggle('auth-success-box', tur === 'success');
        box.classList.toggle('is-visible', true);

        if (tur === 'success') {
            box.classList.remove('shake-box-animation');
            box.classList.add('success-box-animation');
            setTimeout(() => box.classList.remove('success-box-animation'), 400);
        } else {
            box.classList.remove('success-box-animation');
            box.classList.add('shake-box-animation');
            setTimeout(() => box.classList.remove('shake-box-animation'), 400);
        }
    });
}

function authHataGoster(mesaj, hedefBox = null) {
    authMesajGoster(mesaj, 'error', hedefBox);
}

function authBasariGoster(mesaj, hedefBox = null) {
    authMesajGoster(mesaj, 'success', hedefBox);
}

function authHataTemizle(hedefBox = null) {
    const boxes = hedefBox 
        ? (typeof hedefBox === 'string' ? document.querySelectorAll(hedefBox) : [hedefBox])
        : document.querySelectorAll('.auth-error-box');

    boxes.forEach(box => {
        if (!box) return;
        box.textContent = '';
        box.style.display = 'none';
        box.classList.remove('is-visible', 'auth-success-box', 'shake-box-animation', 'success-box-animation');
    });
}
// #endregion

// #region 2: OTURUM KONTROLÜ (SESSION CHECK)
async function oturumuKontrolEt() {
    if (!supabaseClient) return;
    try {
        let user = null;
        let session = null;

        // 1. URL'de onay bağlantısı hatası var mı kontrol et (#error=access_denied&error_description=...)
        if (window.location.hash && window.location.hash.includes('error=')) {
            const hashParams = new URLSearchParams(window.location.hash.substring(1));
            const errorDesc = hashParams.get('error_description') || _authT('auth.urlErrorDefault', 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.');
            let temizMesaj = _authT('auth.urlErrorDefault', 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.');
            try {
                temizMesaj = decodeURIComponent(errorDesc.replace(/\+/g, ' '));
            } catch {
                temizMesaj = errorDesc.replace(/\+/g, ' ');
            }
            console.warn("Auth URL hatası:", temizMesaj);
            authHataGoster(temizMesaj);
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }

        // 2. Şifre sıfırlama (Recovery) ve Auth bağlantısı parametrelerini incele
        const hashStr = window.location.hash || '';
        const searchStr = window.location.search || '';
        const urlParams = new URLSearchParams(searchStr);
        const hashParams = new URLSearchParams(hashStr.startsWith('#') ? hashStr.substring(1) : hashStr);

        const isRecoveryParam = urlParams.get('recovery') === 'true';
        const isRecoveryHash = hashStr.includes('type=recovery') || hashParams.get('type') === 'recovery';
        const isPasswordRecovery = isRecoveryParam || isRecoveryHash;
        const authCode = urlParams.get('code');
        const isEmailConfirm = hashParams.get('type') === 'signup' || urlParams.get('type') === 'signup' || Boolean(authCode && !isPasswordRecovery);

        // PKCE Flow: URL query (?code=...) ile gelindiyse oturuma çevir
        if (authCode && typeof supabaseClient.auth.exchangeCodeForSession === 'function') {
            try {
                const { data: exchanged, error: exchErr } = await supabaseClient.auth.exchangeCodeForSession(authCode);
                if (exchErr) {
                    console.warn("PKCE code exchange hatası:", exchErr.message);
                } else if (exchanged?.session) {
                    session = exchanged.session;
                    user = exchanged.user || exchanged.session.user;
                }
            } catch (pkceErr) {
                console.warn("PKCE işlemi sırasında hata:", pkceErr);
            }
        }

        // Implicit Flow: URL hash (#access_token=...&refresh_token=...) ile gelindiyse oturumu kaydet
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
            try {
                const { data: setSessionData, error: setSessionErr } = await supabaseClient.auth.setSession({
                    access_token: accessToken,
                    refresh_token: refreshToken
                });
                if (setSessionErr) {
                    console.warn("Implicit setSession hatası:", setSessionErr.message);
                } else if (setSessionData?.session) {
                    session = setSessionData.session;
                    user = setSessionData.user || setSessionData.session.user;
                }
            } catch (tokenErr) {
                console.warn("setSession işlemi sırasında hata:", tokenErr);
            }
        }

        // Eğer yukarıdaki el sıkışmalardan oturum gelmediyse yerel/sunucu oturumunu kontrol et
        if (!user) {
            const { data: userData, error: userError } = await supabaseClient.auth.getUser();

            if (!userError && userData?.user) {
                user = userData.user;
                const { data: sessionData } = await supabaseClient.auth.getSession();
                session = sessionData?.session || null;
            } else if (userError && userError.name !== 'AuthSessionMissingError') {
                // Sunucu oturumu geçersiz kıldıysa (401, kullanıcı silinmiş, token süresi dolmuş vb.)
                console.warn("Geçersiz oturum tespit edildi, oturum temizleniyor:", userError.message);
                await supabaseClient.auth.signOut().catch(() => {});
            }
        } else if (!session) {
            const { data: sessionData } = await supabaseClient.auth.getSession();
            session = sessionData?.session || null;
        }

        aktifKullaniciOturumu = session;

        if (user) {
            const { data } = await supabaseClient
                .from('profiles')
                .select('kullanici_adi, auth_id, onboarding, front_data')
                .eq('auth_id', user.id)
                .single();

            if (data && data.kullanici_adi) {
                aktifKullaniciAdi = data.kullanici_adi;
            } else {
                // Profil tablosu henüz yüklenmediyse veya metadata'da varsa yedek isim
                aktifKullaniciAdi = user.user_metadata?.kullanici_adi || (user.email ? user.email.split('@')[0] : 'kullanici');
            }

            const needsUsername = Boolean(data?.onboarding?.needs_username);
            window.nookNeedsUsername = needsUsername;
            const isAuthCallback = Boolean(isEmailConfirm || (accessToken && !isPasswordRecovery));

            if (!needsUsername && data && !data.onboarding?.oauth_pfp_imported && !data.front_data?.pfp_url) {
                const rawMetaAvatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || '';
                if (rawMetaAvatar) {
                    await oauthAvatarIceAktar(user, data);
                }
            }

            // Şifre kurtarma (recovery) ile gelindiyse ve henüz kullanıcının profil sayfasında değilsek,
            // kullanıcıyı doğrudan kendi profil sayfasına yönlendir.
            if (isPasswordRecovery && aktifKullaniciAdi) {
                const currentU = (typeof KULLANICI_ADI !== 'undefined' && KULLANICI_ADI) ? KULLANICI_ADI : new URLSearchParams(window.location.search).get('user');
                if (!currentU || currentU.toLowerCase() !== aktifKullaniciAdi.toLowerCase()) {
                    const targetBase = (typeof buildProfileUrl === 'function') ? buildProfileUrl(aktifKullaniciAdi) : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                    const sep = targetBase.includes('?') ? '&' : '?';
                    window.location.replace(`${targetBase}${sep}recovery=true`);
                    return;
                }
            }

            if (needsUsername) {
                setTimeout(() => {
                    if (typeof window.authModaliniAc === 'function') {
                        window.authModaliniAc('claim-username');
                    }
                }, 150);
            } else if (isAuthCallback && aktifKullaniciAdi) {
                // E-posta onayı veya OAuth dönüşüyle gelindiyse kendi profiline yönlendir.
                const currentU = (typeof KULLANICI_ADI !== 'undefined' && KULLANICI_ADI) ? KULLANICI_ADI : new URLSearchParams(window.location.search).get('user');
                if (!currentU || currentU.toLowerCase() !== aktifKullaniciAdi.toLowerCase()) {
                    const targetBase = (typeof buildProfileUrl === 'function') ? buildProfileUrl(aktifKullaniciAdi) : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                    window.location.replace(targetBase);
                    return;
                }
            }

            if (aktifKullaniciAdi && KULLANICI_ADI && KULLANICI_ADI.toLowerCase() === aktifKullaniciAdi.toLowerCase()) {
                isOwner = true;
                document.body.classList.add('is-owner');
            }
        } else {
            aktifKullaniciAdi = null;
            window.nookNeedsUsername = false;
            isOwner = false;
            document.body.classList.remove('is-owner');
        }

        if (isPasswordRecovery) {
            window.isPasswordRecoveryMode = true;
            setTimeout(() => {
                if (typeof window.authModaliniAc === 'function') {
                    window.authModaliniAc('recovery');
                }
            }, 200);
        }

        authButonMetniniGuncelle();

        // 3. Oturum başarıyla kurulduktan veya kurtarma modu kaydedildikten sonra URL'deki hassas parametreleri temizle
        if (window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('type='))) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
        if (urlParams.has('code')) {
            urlParams.delete('code');
            const newSearch = urlParams.toString() ? `?${urlParams.toString()}` : '';
            window.history.replaceState(null, '', window.location.pathname + newSearch + window.location.hash);
        }

        if (!AppState.authStateListenerRegistered) {
            AppState.authStateListenerRegistered = true;
            supabaseClient.auth.onAuthStateChange((event, newSession) => {
                aktifKullaniciOturumu = newSession;
                if (event === 'SIGNED_OUT') {
                    const oncekiSahip = isOwner;
                    aktifKullaniciAdi = null;
                    isOwner = false;
                    document.body.classList.remove('is-owner');
                    authButonMetniniGuncelle();

                    if (oncekiSahip) {
                        oturumSuresiDolduUyarisi(_authT('auth.sessionExpired', 'Oturum süreniz doldu veya oturum sonlandırıldı. Lütfen tekrar giriş yapın.'));
                    }
                } else if (event === 'PASSWORD_RECOVERY') {
                    window.isPasswordRecoveryMode = true;
                    if (aktifKullaniciAdi) {
                        const curU = (typeof KULLANICI_ADI !== 'undefined' && KULLANICI_ADI) ? KULLANICI_ADI : new URLSearchParams(window.location.search).get('user');
                        if (!curU || curU.toLowerCase() !== aktifKullaniciAdi.toLowerCase()) {
                            const targetBase = (typeof buildProfileUrl === 'function') ? buildProfileUrl(aktifKullaniciAdi) : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                            const sep = targetBase.includes('?') ? '&' : '?';
                            window.location.replace(`${targetBase}${sep}recovery=true`);
                            return;
                        }
                    }
                    if (typeof window.authModaliniAc === 'function') {
                        window.authModaliniAc('recovery');
                    }
                } else if (event === 'TOKEN_REFRESHED') {
                    // Token sessizce yenilendi
                }
            });

            // Sekmeye geri dönüldüğünde arka planda sessiz oturum geçerlilik denetimi
            document.addEventListener('visibilitychange', async () => {
                if (document.visibilityState === 'visible' && isOwner && supabaseClient) {
                    try {
                        const { data: vData, error: vErr } = await supabaseClient.auth.getUser();
                        if (vErr || !vData?.user) {
                            console.warn("Sekmeye dönüşte oturumun geçersiz olduğu anlaşıldı:", vErr?.message);
                            await supabaseClient.auth.signOut().catch(() => {});
                            oturumSuresiDolduUyarisi(_authT('auth.sessionExpiredSave', 'Oturum süreniz doldu. Değişiklikleri kaydetmek için lütfen tekrar giriş yapın.'));
                        }
                    } catch (e) {
                        console.warn("Visibility auth check hatası:", e);
                    }
                }
            });
        }
    } catch (err) {
        console.error("Oturum denetlenirken hata:", err);
    }
}

function toastBildirimiGoster(mesaj, sure = 3000, tur = 'success') {
    let toast = document.getElementById('nook-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'nook-toast';
        toast.className = 'nook-toast';
        document.body.appendChild(toast);
    }
    toast.textContent = mesaj;
    toast.className = `nook-toast nook-toast-${tur}`;
    toast.classList.add('is-visible');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
        toast.classList.remove('is-visible');
    }, sure);
}
window.toastBildirimiGoster = toastBildirimiGoster;

function oturumSuresiDolduUyarisi(mesaj = _authT('auth.sessionExpiredDefault', 'Oturum süreniz doldu. Lütfen tekrar giriş yapın.')) {
    isOwner = false;
    document.body.classList.remove('is-owner');
    authButonMetniniGuncelle();
    toastBildirimiGoster(mesaj, 5000);

    // Auth modalını giriş modunda otomatik aç
    if (typeof window.authModaliniAc === 'function') {
        window.authModaliniAc('login');
    }
}

const AUTH_LOGIN_CTA_SEEN_KEY = 'nook_login_cta_seen';
const AUTH_SWITCH_TO_REGISTER_TEXTS = [
    'Hesabın yok mu?',
    "Kendi Nook'unu kurmak ister misin?",
    'Dijital köşeni henüz açmadın mı?',
    'Sen de kendi kartını oluştur:'
];

function authLoginCtaGorulduMu() {
    try {
        return sessionStorage.getItem(AUTH_LOGIN_CTA_SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function authLoginCtaGorulduIsaretle(btn) {
    if (btn) btn.classList.add('is-cta-seen');
    try {
        sessionStorage.setItem(AUTH_LOGIN_CTA_SEEN_KEY, '1');
    } catch {}
}

function authSwitchToRegisterMetniSec() {
    const idx = Math.floor(Math.random() * AUTH_SWITCH_TO_REGISTER_TEXTS.length);
    if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
        return I18n.t('auth.switchToRegister.' + idx, AUTH_SWITCH_TO_REGISTER_TEXTS[idx]);
    }
    return AUTH_SWITCH_TO_REGISTER_TEXTS[idx];
}

function authButonMetniniGuncelle() {
    const loginTrigger = document.getElementById('auth-login-trigger');
    const userMenu = document.getElementById('profile-user-menu');
    const profileUserName = document.getElementById('profile-user-name');
    const navMarketBtn = document.getElementById('nav-market-trigger');

    const isAuthenticated = Boolean(aktifKullaniciOturumu && aktifKullaniciAdi);
    if (isAuthenticated) {
        if (loginTrigger) loginTrigger.style.display = 'none';
        if (userMenu) userMenu.style.display = 'inline-block';
        if (profileUserName) profileUserName.textContent = `@${aktifKullaniciAdi}`;
        if (navMarketBtn) navMarketBtn.style.display = 'inline-flex';
    } else {
        if (loginTrigger) {
            loginTrigger.style.display = 'inline-flex';
            if (authLoginCtaGorulduMu()) {
                loginTrigger.classList.add('is-cta-seen');
            }
        }
        if (userMenu) userMenu.style.display = 'none';
        if (navMarketBtn) navMarketBtn.style.display = 'none';
    }

    // Sahiplik değişmiş olabilir: "+" alan flag'inin görünürlüğünü güncelle
    if (typeof SectionManager !== 'undefined' && typeof kartVerisi !== 'undefined' && kartVerisi?.kullanici_adi) {
        SectionManager.flaglariGuncelle(kartVerisi);
    }
}
// #endregion

// #region 3: GİRİŞ VE KAYIT İŞLEMLERİ (SUPABASE AUTH)
async function sistemeGirisYap(email, password, turnstileId = 'auth-turnstile') {
    authHataTemizle();
    if (girisKilitliMi) {
        authHataGoster(_authT('auth.lockedOut', 'Çok fazla hatalı deneme yaptın. Lütfen daha sonra tekrar dene.'));
        return false;
    }
    if (!email || !password) {
        authHataGoster(_authT('auth.enterEmailPass', 'Lütfen e-posta ve şifrenizi girin.'));
        return false;
    }
    if (password.length < 8) {
        authHataGoster(_authT('auth.passMin8', 'Şifre en az 8 karakter olmalıdır.'));
        return false;
    }
    let aktifToken = turnstileTokenAl(turnstileId);
    if (!aktifToken) {
        const widgetEl = document.getElementById(turnstileId);
        if (widgetEl) widgetEl.classList.add('is-active');

        const submitBtn = document.getElementById('auth-submit-btn') || document.getElementById('landing-submit-btn');
        const eskiText = submitBtn ? submitBtn.textContent : '';
        const verifyingLabel = _authT('auth.verifying', 'Doğrulanıyor...');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = verifyingLabel;
        }
        try {
            aktifToken = await turnstileTokenBekle(turnstileId, 8000);
        } catch (e) {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
            authHataGoster(_authT('auth.turnstileFailed', 'Güvenlik doğrulaması tamamlanamadı. Lütfen tekrar deneyin.'));
            return false;
        } finally {
            if (submitBtn && submitBtn.textContent === verifyingLabel) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
        }
    }

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken: aktifToken }
    });
    turnstileSifirla(turnstileId);
    if (error) {
        hataliGirisDenemesi++;
        if (hataliGirisDenemesi >= 5) {
            girisKilitliMi = true;
            authHataGoster(_authT('auth.tooManyAttempts', 'Hatalı deneme limiti aşıldı. Giriş 30 saniye kilitlendi.'));
            setTimeout(() => { girisKilitliMi = false; hataliGirisDenemesi = 0; authHataTemizle(); }, 30000);
        } else {
            let hataMesaji = _authT('auth.invalidCredentials', 'Giriş Hatası: E-posta veya şifre hatalı.');
            if (error.message.includes("Email not confirmed")) hataMesaji = _authT('auth.emailNotConfirmed', 'Lütfen e-posta adresinizi doğrulayın. Onay mailini gelen kutunuzda göremiyorsanız spam/gereksiz klasörünü kontrol edin.');
            authHataGoster(hataMesaji);
        }
        return false;
    }

    const { data: profileData } = await supabaseClient
        .from('profiles')
        .select('kullanici_adi')
        .eq('auth_id', data.user.id)
        .single();

    if (profileData && profileData.kullanici_adi) {
        window.location.href = (typeof buildProfileUrl === 'function') ? buildProfileUrl(profileData.kullanici_adi) : `?user=${encodeURIComponent(profileData.kullanici_adi)}`;
    } else {
        await supabaseClient.auth.signOut();
        authHataGoster(_authT('auth.noProfileFound', 'Bu hesaba ait bir arşiv bulunamadı veya silinmiş. Lütfen yeniden kayıt olun.'));
        return false;
    }
    return true;
}

async function sistemeKayitOl(email, password, username, turnstileId = 'auth-turnstile') {
    authHataTemizle();
    const temizKullaniciAdi = (username || '').trim();

    if (!temizKullaniciAdi || !email || !password) {
        authHataGoster(_authT('auth.fillAllFields', 'Lütfen tüm alanları doldurun.'));
        return false;
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(temizKullaniciAdi)) {
        authHataGoster(_authT('auth.usernameFormat', 'Kullanıcı adı 3-20 karakter olmalı, harf, rakam veya alt çizgi (_) içermelidir.'));
        return false;
    }
    if (password.length < 8) {
        authHataGoster(_authT('auth.passMin8Yours', 'Şifreniz en az 8 karakter olmalıdır.'));
        return false;
    }
    let aktifToken = turnstileTokenAl(turnstileId);
    if (!aktifToken) {
        const widgetEl = document.getElementById(turnstileId);
        if (widgetEl) widgetEl.classList.add('is-active');

        const submitBtn = document.getElementById('auth-submit-btn') || document.getElementById('landing-submit-btn');
        const eskiText = submitBtn ? submitBtn.textContent : '';
        const verifyingLabel = _authT('auth.verifying', 'Doğrulanıyor...');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = verifyingLabel;
        }
        try {
            aktifToken = await turnstileTokenBekle(turnstileId, 8000);
        } catch (e) {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
            authHataGoster(_authT('auth.turnstileFailed', 'Güvenlik doğrulaması tamamlanamadı. Lütfen tekrar deneyin.'));
            return false;
        } finally {
            if (submitBtn && submitBtn.textContent === verifyingLabel) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
        }
    }

    if (NOOK_REZERVE_ISIMLER.includes(temizKullaniciAdi.toLowerCase())) {
        authHataGoster(_authT('auth.usernameReserved', 'Bu kullanıcı adı sistem tarafından ayrılmıştır. Lütfen başka bir isim seçin.'));
        return false;
    }

    const musaitlik = await kullaniciAdiMusaitlikSorgula(temizKullaniciAdi);
    if (musaitlik.ok && !musaitlik.available) {
        authHataGoster(_authT('auth.usernameTaken', 'Bu kullanıcı adı zaten alınmış! Lütfen başka bir isim dene.'));
        return false;
    }

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: { kullanici_adi: temizKullaniciAdi },
            emailRedirectTo: (typeof buildProfileUrl === 'function')
                ? buildProfileUrl(temizKullaniciAdi)
                : `${window.location.origin}/@${encodeURIComponent(temizKullaniciAdi)}`,
            captchaToken: aktifToken
        }
    });
    turnstileSifirla(turnstileId);

    if (error) {
        let hataMesaji = _authT('auth.registerError', 'Kayıt Hatası: {msg}').replace('{msg}', error.message);
        const errLower = (error.message || '').toLowerCase();
        if (errLower.includes("rate limit")) {
            hataMesaji = _authT('auth.rateLimit', 'Çok fazla istek yapıldı. Lütfen biraz bekleyin.');
        } else if (errLower.includes("database error saving new user")) {
            hataMesaji = _authT('auth.registerDbError', 'Kayıt sırasında bir hata oluştu. Lütfen bilgilerinizi kontrol edin veya farklı bir kullanıcı adı deneyin.');
        } else if (errLower.includes("user already registered")) {
            hataMesaji = _authT('auth.emailAlreadyRegistered', 'Bu e-posta adresi zaten kayıtlı! Lütfen giriş yapın.');
        }
        authHataGoster(hataMesaji);
        return false;
    }

    if (data?.user) {
        if (data.user.identities && data.user.identities.length === 0) {
            authHataGoster(_authT('auth.emailAlreadyRegistered', 'Bu e-posta adresi zaten kayıtlı! Lütfen giriş yapın.'));
            return false;
        }

        const regPass = document.getElementById('auth-password');
        const landPass = document.getElementById('landing-password');
        if (regPass) regPass.value = '';
        if (landPass) landPass.value = '';

        authBasariGoster(_authT('auth.registerSuccess', 'Kayıt başarılı! Lütfen gelen kutunu kontrol edip e-posta adresini onayla. (Mail gelmediyse spam/gereksiz klasörüne de göz at.)'));
        return true;
    }

    authHataGoster(_authT('auth.registerFailed', 'Kayıt işlemi tamamlanamadı. Lütfen tekrar deneyin.'));
    return false;
}


async function sistemeSifreSifirlamaGonder(email, hedefBox = null, turnstileId = 'auth-forgot-turnstile') {
    authHataTemizle(hedefBox);
    const temizEmail = (email || '').trim();
    if (!temizEmail) {
        authHataGoster(_authT('auth.enterEmail', 'Lütfen e-posta adresinizi girin.'), hedefBox);
        return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(temizEmail)) {
        authHataGoster(_authT('auth.enterValidEmail', 'Lütfen geçerli bir e-posta adresi girin.'), hedefBox);
        return false;
    }

    let aktifToken = turnstileTokenAl(turnstileId);
    if (!aktifToken) {
        const widgetEl = document.getElementById(turnstileId);
        if (widgetEl) widgetEl.classList.add('is-active');

        const submitBtn = document.getElementById('auth-forgot-submit-btn') || document.getElementById('landing-forgot-submit-btn');
        const eskiText = submitBtn ? submitBtn.textContent : '';
        const verifyingLabel = _authT('auth.verifying', 'Doğrulanıyor...');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = verifyingLabel;
        }
        try {
            aktifToken = await turnstileTokenBekle(turnstileId, 8000);
        } catch (e) {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
            authHataGoster(_authT('auth.turnstileFailed', 'Güvenlik doğrulaması tamamlanamadı. Lütfen tekrar deneyin.'), hedefBox);
            return false;
        } finally {
            if (submitBtn && submitBtn.textContent === verifyingLabel) {
                submitBtn.disabled = false;
                submitBtn.textContent = eskiText;
            }
        }
    }
    const redirectTo = `${window.location.origin}${window.location.pathname}?recovery=true`;
    const { data, error } = await supabaseClient.auth.resetPasswordForEmail(temizEmail, {
        redirectTo: redirectTo,
        captchaToken: aktifToken || undefined
    });
    turnstileSifirla(turnstileId);

    if (error) {
        let msg = _authT('auth.resetError', 'Şifre sıfırlama hatası: {msg}').replace('{msg}', error.message);
        if (error.message.includes("rate limit")) msg = _authT('auth.rateLimit', 'Çok fazla istek yapıldı. Lütfen biraz bekleyin.');
        authHataGoster(msg, hedefBox);
        return false;
    }

    authBasariGoster(_authT('auth.resetSent', 'Şifre sıfırlama bağlantısı e-posta adresine gönderildi! Lütfen gelen kutunu (ve gerekiyorsa spam/gereksiz klasörünü) kontrol et.'), hedefBox);
    return true;
}
window.sistemeSifreSifirlamaGonder = sistemeSifreSifirlamaGonder;

async function sistemeYeniSifreKaydet(yeniSifre, tekrarSifre, hedefBox = '#auth-recovery-error-box') {
    authHataTemizle(hedefBox);
    const sifre = (yeniSifre || '').trim();
    const tekrar = (tekrarSifre || '').trim();

    if (!sifre || !tekrar) {
        authHataGoster(_authT('auth.enterBothPasswords', 'Lütfen her iki şifre alanını da doldurun.'), hedefBox);
        return false;
    }
    if (sifre.length < 8) {
        authHataGoster(_authT('auth.newPassMin8', 'Yeni şifre en az 8 karakter olmalıdır.'), hedefBox);
        return false;
    }
    if (sifre !== tekrar) {
        authHataGoster(_authT('auth.passwordsMismatch', 'Girdiğin şifreler eşleşmiyor.'), hedefBox);
        return false;
    }

    const { data, error } = await supabaseClient.auth.updateUser({
        password: sifre
    });

    if (error) {
        authHataGoster(_authT('auth.passSaveError', 'Şifre kaydedilemedi: {msg}').replace('{msg}', error.message), hedefBox);
        return false;
    }

    authBasariGoster(_authT('auth.passSavedRedirect', 'Şifreniz başarıyla kaydedildi! Sayfa yönlendiriliyor...'), hedefBox);
    
    // Kullanıcının profiline yönlendir
    let hedefSayfa = window.location.pathname;
    try {
        const { data: userData } = await supabaseClient.auth.getUser();
        if (userData?.user?.id) {
            const { data: profile } = await supabaseClient
                .from('profiles')
                .select('kullanici_adi')
                .eq('auth_id', userData.user.id)
                .single();
            if (profile?.kullanici_adi) {
                hedefSayfa = (typeof buildProfileUrl === 'function') ? buildProfileUrl(profile.kullanici_adi) : `?user=${encodeURIComponent(profile.kullanici_adi)}`;
            }
        }
    } catch (e) {
        console.warn("Profil yönlendirme tespiti hatası:", e);
    }

    setTimeout(() => {
        window.location.href = hedefSayfa;
    }, 1200);
    return true;
}
window.sistemeYeniSifreKaydet = sistemeYeniSifreKaydet;

async function sistemdenCikisYap(redirectUrl = null) {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    window.location.href = redirectUrl || window.location.pathname;
}
// #endregion

// #region 4: AUTH MODALI BAŞLATMA VE ETKİLEŞİMLER
function authModaliniBaslat() {
    if (AppState.authModalInitialized) return;
    AppState.authModalInitialized = true;

    const loginTriggerBtn = document.getElementById('auth-login-trigger');
    const userTriggerBtn = document.getElementById('profile-user-trigger');
    const userDropdown = document.getElementById('profile-user-dropdown');
    const navAccountBtn = document.getElementById('nav-item-account');
    const navLogoutBtn = document.getElementById('nav-item-logout');

    const modal = document.getElementById('auth-modal');
    const backdrop = document.getElementById('auth-modal-backdrop');
    const closeBtn = document.getElementById('auth-modal-close');

    // Modaldaki bölümler
    const formContainer = document.getElementById('auth-form-container');
    const forgotContainer = document.getElementById('auth-forgot-container');
    const recoveryContainer = document.getElementById('auth-recovery-container');
    const claimContainer = document.getElementById('auth-claim-container');
    const loggedInView = document.getElementById('auth-logged-in-view');

    // Başlık ve form alanları
    const title = document.getElementById('auth-title');
    const oauthGoogleBtn = document.getElementById('auth-oauth-google');
    const oauthDiscordBtn = document.getElementById('auth-oauth-discord');
    const usernameGroup = document.getElementById('auth-username-group');
    const usernameInput = document.getElementById('auth-username');
    const usernamePreview = document.getElementById('auth-username-preview');
    const usernameStatus = document.getElementById('auth-username-status');
    const emailInput = document.getElementById('auth-email');
    const passwordInput = document.getElementById('auth-password');
    const auxLinks = document.getElementById('auth-aux-links');
    const submitBtn = document.getElementById('auth-submit-btn');
    const switchText = document.getElementById('auth-switch-text');
    const switchBtn = document.getElementById('auth-switch-action');

    // OAuth ilk giriş kullanıcı adı belirleme elemanları
    const claimUsernameInput = document.getElementById('auth-claim-username');
    const claimUsernamePreview = document.getElementById('auth-claim-username-preview');
    const claimUsernameStatus = document.getElementById('auth-claim-username-status');
    const claimSubmitBtn = document.getElementById('auth-claim-submit-btn');
    const claimLogoutBtn = document.getElementById('auth-claim-logout-btn');

    // Şifremi Unuttum elemanları
    const forgotTrigger = document.getElementById('auth-forgot-trigger');
    const forgotEmail = document.getElementById('auth-forgot-email');
    const forgotSubmitBtn = document.getElementById('auth-forgot-submit-btn');
    const forgotBackBtn = document.getElementById('auth-forgot-back-btn');

    // Recovery elemanları
    const recoveryPassword = document.getElementById('auth-recovery-password');
    const recoveryPasswordConfirm = document.getElementById('auth-recovery-password-confirm');
    const recoverySubmitBtn = document.getElementById('auth-recovery-submit-btn');

    // Hesabım elemanları
    const accountDisplayUsername = document.getElementById('account-display-username');
    const accountDisplayEmail = document.getElementById('account-display-email');
    const accountAvatarInitial = document.getElementById('account-avatar-initial');
    const accountPageLink = document.getElementById('account-page-link');
    const accountProviderNote = document.getElementById('account-provider-note');
    const accountPasswordGroup = document.getElementById('account-password-group');
    const accountTogglePassBtn = document.getElementById('account-toggle-pass-btn');
    const accountPassSection = document.getElementById('account-password-section');
    const accountCurrentPassword = document.getElementById('account-current-password');
    const accountNewPassword = document.getElementById('account-new-password');
    const accountConfirmPassword = document.getElementById('account-confirm-password');
    const accountChangePassBtn = document.getElementById('account-change-password-btn');
    const deleteAccountBtn = document.getElementById('auth-delete-account-btn');
    const deleteConfirmBox = document.getElementById('account-delete-confirm-box');
    const deleteWarningText = document.getElementById('account-delete-warning-text');
    const deletePasswordInput = document.getElementById('account-delete-password');
    const deleteConfirmBtn = document.getElementById('account-delete-confirm-btn');
    const deleteCancelBtn = document.getElementById('account-delete-cancel-btn');

    if (!modal) return;

    const registerUsernameCtrl = kullaniciAdiKontroluBagla({
        inputEl: usernameInput,
        statusEl: usernameStatus,
        previewEl: usernamePreview
    });

    const claimUsernameCtrl = kullaniciAdiKontroluBagla({
        inputEl: claimUsernameInput,
        statusEl: claimUsernameStatus,
        previewEl: claimUsernamePreview
    });

    modal.querySelectorAll('form').forEach((formEl) => {
        formEl.addEventListener('submit', (e) => e.preventDefault());
    });

    const modaliAc = (mode = 'login') => {
        authHataTemizle();
        modal.classList.add('is-open');
        modal.classList.toggle('is-locked', mode === 'claim-username');

        // Form görünürlüklerini ayarla
        if (formContainer) formContainer.style.display = 'none';
        if (forgotContainer) forgotContainer.style.display = 'none';
        if (recoveryContainer) recoveryContainer.style.display = 'none';
        if (claimContainer) claimContainer.style.display = 'none';
        if (loggedInView) loggedInView.style.display = 'none';

        if (mode === 'claim-username') {
            if (claimContainer) claimContainer.style.display = 'flex';
            if (title) title.textContent = _authT('auth.claimTitle', 'Kullanıcı Adını Seç');
            const suggested = NOOK_USERNAME_REGEX.test(aktifKullaniciAdi || '') ? aktifKullaniciAdi : '';
            if (claimUsernameInput) claimUsernameInput.value = suggested;
            if (claimUsernameCtrl) {
                claimUsernameCtrl.setIgnoreUsername(suggested || null);
                claimUsernameCtrl.triggerCheck();
            }
            setTimeout(() => claimUsernameInput?.focus(), 60);
        } else if (mode === 'account') {
            if (loggedInView) loggedInView.style.display = 'flex';
            if (title) title.textContent = _authT('auth.account', 'Hesabım');

            const uName = aktifKullaniciAdi || (aktifKullaniciOturumu?.user?.email?.split('@')[0]) || _authT('profile.card.userFallback', 'Kullanıcı');
            const uEmail = aktifKullaniciOturumu?.user?.email || '';
            const hasPassword = kullaniciSifreIleMiGirdi(aktifKullaniciOturumu?.user);

            if (accountDisplayUsername) accountDisplayUsername.textContent = `@${uName}`;
            if (accountDisplayEmail) accountDisplayEmail.textContent = uEmail;
            if (accountAvatarInitial) accountAvatarInitial.textContent = uName.charAt(0).toUpperCase();
            if (accountPageLink) {
                accountPageLink.href = (typeof buildProfileUrl === 'function') ? buildProfileUrl(uName) : `?user=${encodeURIComponent(uName)}`;
                accountPageLink.style.display = (KULLANICI_ADI && KULLANICI_ADI.toLowerCase() === uName.toLowerCase()) ? 'none' : 'inline-flex';
            }

            if (accountPasswordGroup) {
                accountPasswordGroup.style.display = hasPassword ? 'flex' : 'none';
            }
            if (accountProviderNote) {
                if (!hasPassword) {
                    const providerName = aktifKullaniciOturumu?.user?.app_metadata?.provider === 'discord' ? 'Discord' : 'Google';
                    accountProviderNote.textContent = _authT('auth.providerLinkedNote', 'Bu hesap {provider} ile bağlıdır.').replace('{provider}', providerName);
                    accountProviderNote.style.display = 'block';
                } else {
                    accountProviderNote.style.display = 'none';
                }
            }

            if (accountPassSection) accountPassSection.style.display = 'none';
            if (accountTogglePassBtn) accountTogglePassBtn.classList.remove('is-active');
            if (accountCurrentPassword) accountCurrentPassword.value = '';
            if (accountNewPassword) accountNewPassword.value = '';
            if (accountConfirmPassword) accountConfirmPassword.value = '';
            turnstileSifirla('account-pass-turnstile');

            // Hesap silme panelini sıfırla
            if (deleteConfirmBox) deleteConfirmBox.style.display = 'none';
            if (deleteAccountBtn) deleteAccountBtn.style.display = 'inline-block';
            if (deleteWarningText) {
                deleteWarningText.textContent = hasPassword
                    ? _authT('auth.deleteWarningPass', 'Bu işlem geri alınamaz. Hesabını ve tüm içeriklerini silmek için şifreni gir:')
                    : _authT('auth.deleteWarningOAuth', 'Bu işlem geri alınamaz. Onaylamak için kullanıcı adını (@{user}) yaz:').replace('{user}', uName);
            }
            if (deletePasswordInput) {
                deletePasswordInput.value = '';
                deletePasswordInput.type = hasPassword ? 'password' : 'text';
                deletePasswordInput.placeholder = hasPassword ? _authT('auth.currentAccountPassPlaceholder', 'Mevcut Hesap Şifresi') : uName;
                deletePasswordInput.autocomplete = hasPassword ? 'current-password' : 'off';
            }
            turnstileSifirla('account-delete-turnstile');
        } else if (mode === 'recovery') {
            if (recoveryContainer) recoveryContainer.style.display = 'flex';
            if (title) title.textContent = _authT('auth.recoveryTitle', 'Yeni Şifre Belirle');
            if (recoveryPassword) recoveryPassword.value = '';
            if (recoveryPasswordConfirm) recoveryPasswordConfirm.value = '';
            setTimeout(() => recoveryPassword?.focus(), 50);
        } else if (mode === 'forgot') {
            if (forgotContainer) forgotContainer.style.display = 'flex';
            if (title) title.textContent = _authT('auth.resetPassword', 'Şifre Sıfırlama');
            if (forgotEmail) {
                if (emailInput?.value) forgotEmail.value = emailInput.value;
                setTimeout(() => forgotEmail.focus(), 50);
            }
            requestAnimationFrame(() => {
                turnstileWidgetiHazirla('auth-forgot-turnstile');
            });
        } else {
            // 'login' veya 'register'
            if (formContainer) formContainer.style.display = 'flex';
            isLoginMode = (mode !== 'register');

            if (isLoginMode) {
                const tr = (k, fb) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(k, fb) : fb;
                if (title) title.textContent = tr('auth.login', 'Giriş Yap');
                if (usernameGroup) usernameGroup.style.display = 'none';
                if (usernameInput) usernameInput.value = '';
                registerUsernameCtrl?.reset();
                if (auxLinks) auxLinks.style.display = 'flex';
                if (submitBtn) submitBtn.textContent = tr('auth.login', 'Giriş Yap');
                if (switchText) switchText.textContent = authSwitchToRegisterMetniSec();
                if (switchBtn) switchBtn.textContent = tr('auth.register', 'Kayıt Ol');
            } else {
                const tr = (k, fb) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(k, fb) : fb;
                if (title) title.textContent = tr('auth.register', 'Kayıt Ol');
                if (usernameGroup) usernameGroup.style.display = 'flex';
                registerUsernameCtrl?.triggerCheck();
                if (auxLinks) auxLinks.style.display = 'none';
                if (submitBtn) submitBtn.textContent = tr('auth.register', 'Kayıt Ol');
                if (switchText) switchText.textContent = tr('auth.hasAccount', 'Zaten hesabın var mı?');
                if (switchBtn) switchBtn.textContent = tr('auth.login', 'Giriş Yap');
            }

            if (emailInput) setTimeout(() => emailInput.focus(), 50);

            requestAnimationFrame(() => {
                turnstileWidgetiHazirla('auth-turnstile');
            });
        }
    };
    window.authModaliniAc = modaliAc;
    window.hesapModaliniAc = () => modaliAc('account');
    window.recoveryModaliniAc = () => modaliAc('recovery');

    const modaliKapat = () => {
        if (modal.classList.contains('is-locked')) return;
        modal.classList.remove('is-open');
        authHataTemizle();
    };

    // Giriş yap butonu (logged-out)
    if (loginTriggerBtn) {
        if (authLoginCtaGorulduMu()) {
            loginTriggerBtn.classList.add('is-cta-seen');
        }
        loginTriggerBtn.addEventListener('pointerenter', () => authLoginCtaGorulduIsaretle(loginTriggerBtn), { once: true });
        loginTriggerBtn.addEventListener('click', () => {
            authLoginCtaGorulduIsaretle(loginTriggerBtn);
            modaliAc('login');
        });
    }

    // Profil kullanıcı dropdown'ı
    if (userTriggerBtn && userDropdown) {
        userTriggerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            userDropdown.classList.toggle('is-open');
        });
        document.addEventListener('click', (e) => {
            if (!userDropdown.contains(e.target) && !userTriggerBtn.contains(e.target)) {
                userDropdown.classList.remove('is-open');
            }
        });
    }

    if (navAccountBtn) {
        navAccountBtn.addEventListener('click', () => {
            if (userDropdown) userDropdown.classList.remove('is-open');
            const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
            if (!isUserOwner && aktifKullaniciAdi) {
                const targetUrl = (typeof buildProfileUrl === 'function')
                    ? buildProfileUrl(aktifKullaniciAdi)
                    : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                window.location.href = targetUrl;
                return;
            }
            modaliAc('account');
        });
    }

    if (navLogoutBtn) {
        navLogoutBtn.addEventListener('click', async () => {
            if (userDropdown) userDropdown.classList.remove('is-open');
            await sistemdenCikisYap();
        });
    }

    if (closeBtn) closeBtn.addEventListener('click', modaliKapat);
    if (backdrop) backdrop.addEventListener('click', modaliKapat);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('is-open')) modaliKapat();
    });

    // Giriş / Kayıt Geçişi
    if (switchBtn) {
        switchBtn.addEventListener('click', () => {
            authHataTemizle();
            modaliAc(isLoginMode ? 'register' : 'login');
        });
    }

    // OAuth Butonları (Google & Discord)
    [oauthGoogleBtn, oauthDiscordBtn].forEach((btn) => {
        if (!btn) return;
        const defaultLabel = btn.querySelector('span')?.textContent || '';
        btn.addEventListener('click', async () => {
            const provider = btn.dataset.oauthProvider;
            const span = btn.querySelector('span');
            if (oauthGoogleBtn) oauthGoogleBtn.disabled = true;
            if (oauthDiscordBtn) oauthDiscordBtn.disabled = true;
            if (span) span.textContent = _authT('auth.redirecting', 'Yönlendiriliyor...');

            const ok = await oauthIleGirisYap(provider, '#auth-error-box');
            if (!ok) {
                if (oauthGoogleBtn) oauthGoogleBtn.disabled = false;
                if (oauthDiscordBtn) oauthDiscordBtn.disabled = false;
                if (span) span.textContent = defaultLabel;
            }
        });
    });

    // OAuth İlk Giriş: Kullanıcı Adını Onayla
    if (claimSubmitBtn) {
        claimSubmitBtn.addEventListener('click', async () => {
            const errBox = '#auth-claim-error-box';
            authHataTemizle(errBox);
            const clean = (claimUsernameInput?.value || '').trim();
            if (!NOOK_USERNAME_REGEX.test(clean)) {
                authHataGoster(_authT('auth.usernameFormat', 'Kullanıcı adı 3-20 karakter olmalı, harf, rakam veya alt çizgi (_) içermelidir.'), errBox);
                claimUsernameInput?.focus();
                return;
            }
            if (NOOK_REZERVE_ISIMLER.includes(clean.toLowerCase())) {
                authHataGoster(_authT('auth.usernameReserved', 'Bu kullanıcı adı sistem tarafından ayrılmıştır. Lütfen başka bir isim seçin.'), errBox);
                claimUsernameInput?.focus();
                return;
            }

            claimSubmitBtn.disabled = true;
            claimSubmitBtn.textContent = _authT('auth.saving', 'Kaydediliyor...');
            try {
                const { data: claimed, error } = await supabaseClient.rpc('claim_username', { p_username: clean });
                if (error) {
                    authHataGoster(error.message || _authT('auth.claimSaveError', 'Kullanıcı adı kaydedilemedi.'), errBox);
                    claimSubmitBtn.disabled = false;
                    claimSubmitBtn.textContent = _authT('auth.claimSubmit', 'Kullanıcı Adını Onayla');
                    return;
                }
                aktifKullaniciAdi = claimed || clean;
                window.nookNeedsUsername = false;
                if (aktifKullaniciOturumu?.user) {
                    await oauthAvatarIceAktar(aktifKullaniciOturumu.user);
                }
                authButonMetniniGuncelle();
                authBasariGoster(_authT('auth.claimSuccess', 'Kullanıcı adın kaydedildi! Profiline yönlendiriliyorsun...'), errBox);
                const targetUrl = (typeof buildProfileUrl === 'function')
                    ? buildProfileUrl(aktifKullaniciAdi)
                    : `?user=${encodeURIComponent(aktifKullaniciAdi)}`;
                setTimeout(() => {
                    window.location.href = targetUrl;
                }, 600);
            } catch (err) {
                authHataGoster(_authT('auth.actionFailed', 'İşlem gerçekleştirilemedi: {msg}').replace('{msg}', err.message || err), errBox);
                claimSubmitBtn.disabled = false;
                claimSubmitBtn.textContent = _authT('auth.claimSubmit', 'Kullanıcı Adını Onayla');
            }
        });
    }

    if (claimUsernameInput && claimSubmitBtn) {
        claimUsernameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                claimSubmitBtn.click();
            }
        });
    }

    if (claimLogoutBtn) {
        claimLogoutBtn.addEventListener('click', async () => {
            await sistemdenCikisYap('/');
        });
    }

    // Giriş & Kayıt Gönder
    if (submitBtn) {
        submitBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            const email = emailInput?.value.trim();
            const password = passwordInput?.value.trim();
            if (!email || !password) {
                authHataGoster(_authT('auth.emailAndPassRequired', 'E-posta ve şifre zorunludur!'));
                return;
            }
            if (!isLoginMode && registerUsernameCtrl) {
                const uState = registerUsernameCtrl.getState();
                if (uState === 'taken') {
                    authHataGoster(_authT('auth.usernameTaken', 'Bu kullanıcı adı zaten alınmış! Lütfen başka bir isim dene.'));
                    return;
                }
                if (uState === 'reserved') {
                    authHataGoster(_authT('auth.usernameReserved', 'Bu kullanıcı adı sistem tarafından ayrılmıştır. Lütfen başka bir isim seçin.'));
                    return;
                }
            }

            submitBtn.disabled = true;
            submitBtn.textContent = _authT('auth.processing', 'İşleniyor...');

            try {
                if (isLoginMode) {
                    await sistemeGirisYap(email, password);
                } else {
                    const username = usernameInput?.value.trim();
                    if (!username || username.length < 3) {
                        authHataGoster(_authT('auth.usernameMin3Register', 'Kayıt olmak için en az 3 karakterli bir kullanıcı adı gereklidir!'));
                        return;
                    }
                    await sistemeKayitOl(email, password, username);
                }
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = isLoginMode ? _authT('auth.login', 'Giriş Yap') : _authT('auth.register', 'Kayıt Ol');
            }
        });
    }

    // Şifremi Unuttum Bağlantısı & Ekranı
    if (forgotTrigger) {
        forgotTrigger.addEventListener('click', () => modaliAc('forgot'));
    }
    if (forgotBackBtn) {
        forgotBackBtn.addEventListener('click', () => modaliAc('login'));
    }
    if (forgotSubmitBtn) {
        forgotSubmitBtn.addEventListener('click', async () => {
            const email = forgotEmail?.value.trim();
            forgotSubmitBtn.disabled = true;
            forgotSubmitBtn.textContent = _authT('auth.sending', 'Gönderiliyor...');
            try {
                await sistemeSifreSifirlamaGonder(email, '#auth-forgot-error-box');
            } finally {
                forgotSubmitBtn.disabled = false;
                forgotSubmitBtn.textContent = _authT('auth.forgotSubmit', 'Sıfırlama Bağlantısı Gönder');
            }
        });
    }

    // Şifre Kurtarma (Recovery) Yeni Şifre Gönder
    if (recoverySubmitBtn) {
        recoverySubmitBtn.addEventListener('click', async () => {
            const pass = recoveryPassword?.value;
            const confirm = recoveryPasswordConfirm?.value;
            recoverySubmitBtn.disabled = true;
            recoverySubmitBtn.textContent = _authT('auth.saving', 'Kaydediliyor...');
            try {
                await sistemeYeniSifreKaydet(pass, confirm, '#auth-recovery-error-box');
            } finally {
                recoverySubmitBtn.disabled = false;
                recoverySubmitBtn.textContent = _authT('auth.updatePassAndLogin', 'Şifreyi Güncelle ve Giriş Yap');
            }
        });
    }

    // Hesabım: Şifre Değiştir Akordiyon Butonu
    if (accountTogglePassBtn && accountPassSection) {
        accountTogglePassBtn.addEventListener('click', () => {
            const isClosed = accountPassSection.style.display === 'none' || !accountPassSection.style.display;
            accountPassSection.style.display = isClosed ? 'flex' : 'none';
            accountTogglePassBtn.classList.toggle('is-active', isClosed);
            if (isClosed) {
                setTimeout(() => accountCurrentPassword?.focus(), 50);
                requestAnimationFrame(() => {
                    if (window.turnstile) turnstileWidgetiHazirla('account-pass-turnstile');
                });
            } else {
                turnstileSifirla('account-pass-turnstile');
            }
        });
    }

    // Hesabım: Şifre Değiştir
    if (accountChangePassBtn) {
        accountChangePassBtn.addEventListener('click', async () => {
            const currentPass = (accountCurrentPassword?.value || '').trim();
            const newPass = (accountNewPassword?.value || '').trim();
            const confirmPass = (accountConfirmPassword?.value || '').trim();
            const msgBox = document.getElementById('account-password-msg');

            authHataTemizle(msgBox);

            if (!currentPass || !newPass || !confirmPass) {
                authHataGoster(_authT('auth.fillAllPassFields', 'Lütfen tüm şifre alanlarını doldurun.'), msgBox);
                return;
            }
            if (newPass.length < 8) {
                authHataGoster(_authT('auth.newPassMin8', 'Yeni şifre en az 8 karakter olmalıdır.'), msgBox);
                return;
            }
            if (newPass !== confirmPass) {
                authHataGoster(_authT('auth.newPasswordsMismatch', 'Girdiğin yeni şifreler uyuşmuyor.'), msgBox);
                return;
            }

            let token = turnstileTokens['account-pass-turnstile'] || turnstileToken;
            if (!token) {
                accountChangePassBtn.disabled = true;
                accountChangePassBtn.textContent = _authT('auth.verifying', 'Doğrulanıyor...');
                try {
                    token = await turnstileTokenBekle('account-pass-turnstile', 8000);
                } catch (e) {
                    accountChangePassBtn.disabled = false;
                    accountChangePassBtn.textContent = _authT('auth.updatePassword', 'Şifreyi Güncelle');
                    authHataGoster(_authT('auth.turnstileFailed', 'Güvenlik doğrulaması tamamlanamadı. Lütfen tekrar deneyin.'), msgBox);
                    return;
                }
            }

            const currentUserEmail = aktifKullaniciOturumu?.user?.email;
            if (!currentUserEmail) {
                authHataGoster(_authT('auth.sessionMissingRefresh', 'Oturum bilgisine ulaşılamadı. Lütfen sayfayı yenileyip tekrar giriş yapın.'), msgBox);
                return;
            }

            accountChangePassBtn.disabled = true;
            accountChangePassBtn.textContent = _authT('auth.verifying', 'Doğrulanıyor...');

            try {
                // 1. Mevcut şifreyi signInWithPassword ve Turnstile token ile doğrula
                const { error: verifyErr } = await supabaseClient.auth.signInWithPassword({
                    email: currentUserEmail,
                    password: currentPass,
                    options: { captchaToken: token }
                });
                turnstileSifirla('account-pass-turnstile');

                if (verifyErr) {
                    console.error("[Şifre Güncelleme] Doğrulama hatası:", verifyErr);
                    accountChangePassBtn.disabled = false;
                    accountChangePassBtn.textContent = _authT('auth.updatePassword', 'Şifreyi Güncelle');
                    const errLower = (verifyErr.message || '').toLowerCase();
                    if (errLower.includes('invalid login credentials') || errLower.includes('invalid_credentials')) {
                        authHataGoster(_authT('auth.currentPassWrong', 'Mevcut şifreniz hatalı.'), msgBox);
                    } else {
                        authHataGoster(_authT('auth.verifyError', 'Doğrulama hatası: {msg}').replace('{msg}', verifyErr.message), msgBox);
                    }
                    accountCurrentPassword?.focus();
                    return;
                }

                // 2. Doğrulama başarılı -> Yeni şifreyi kaydet (Supabase "Require current password" politikası için current_password gönderilir)
                accountChangePassBtn.textContent = _authT('auth.updating', 'Güncelleniyor...');
                const { error: updateErr } = await supabaseClient.auth.updateUser({
                    password: newPass,
                    current_password: currentPass
                });

                accountChangePassBtn.disabled = false;
                accountChangePassBtn.textContent = _authT('auth.updatePassword', 'Şifreyi Güncelle');

                if (updateErr) {
                    console.error("[Şifre Güncelleme] updateUser hatası:", updateErr);
                    const errLower = (updateErr.message || '').toLowerCase();
                    if (errLower.includes('current password') || errLower.includes('invalid credentials')) {
                        authHataGoster(_authT('auth.currentPassWrong', 'Mevcut şifreniz hatalı.'), msgBox);
                    } else {
                        authHataGoster(_authT('auth.passUpdateError', 'Şifre güncellenemedi: {msg}').replace('{msg}', updateErr.message), msgBox);
                    }
                } else {
                    authBasariGoster(_authT('auth.passUpdated', 'Şifreniz başarıyla güncellendi!'), msgBox);
                    if (accountCurrentPassword) accountCurrentPassword.value = '';
                    if (accountNewPassword) accountNewPassword.value = '';
                    if (accountConfirmPassword) accountConfirmPassword.value = '';
                    setTimeout(() => {
                        if (accountPassSection) accountPassSection.style.display = 'none';
                        if (accountTogglePassBtn) accountTogglePassBtn.classList.remove('is-active');
                        authHataTemizle(msgBox);
                    }, 1800);
                }
            } catch (err) {
                console.error("[Şifre Güncelleme] Beklenmedik hata:", err);
                turnstileSifirla('account-pass-turnstile');
                accountChangePassBtn.disabled = false;
                accountChangePassBtn.textContent = _authT('auth.updatePassword', 'Şifreyi Güncelle');
                authHataGoster(_authT('auth.unexpectedError', 'Beklenmedik bir hata oluştu: {msg}').replace('{msg}', err.message || err), msgBox);
            }
        });
    }

    // Hesabı Silme Akışı: Butona basıldığında onay ve şifre giriş panelini aç
    if (deleteAccountBtn && deleteConfirmBox) {
        deleteAccountBtn.addEventListener('click', () => {
            deleteAccountBtn.style.display = 'none';
            deleteConfirmBox.style.display = 'flex';
            const deleteMsgBox = document.getElementById('account-delete-msg');
            if (deleteMsgBox) authHataTemizle(deleteMsgBox);
            if (deletePasswordInput) {
                deletePasswordInput.value = '';
                setTimeout(() => deletePasswordInput.focus(), 60);
            }
            requestAnimationFrame(() => {
                if (window.turnstile) turnstileWidgetiHazirla('account-delete-turnstile');
            });
        });
    }

    if (deleteCancelBtn && deleteConfirmBox && deleteAccountBtn) {
        deleteCancelBtn.addEventListener('click', () => {
            deleteConfirmBox.style.display = 'none';
            deleteAccountBtn.style.display = 'inline-block';
            if (deletePasswordInput) deletePasswordInput.value = '';
            const deleteMsgBox = document.getElementById('account-delete-msg');
            if (deleteMsgBox) authHataTemizle(deleteMsgBox);
            turnstileSifirla('account-delete-turnstile');
        });
    }

    // Hesabı Şifre veya Kullanıcı Adı Doğrulamasıyla Kalıcı Olarak Sil
    if (deleteConfirmBtn) {
        deleteConfirmBtn.addEventListener('click', async () => {
            const hasPassword = kullaniciSifreIleMiGirdi(aktifKullaniciOturumu?.user);
            const girilenDeger = (deletePasswordInput?.value || '').trim();
            const deleteMsgBox = document.getElementById('account-delete-msg');
            if (deleteMsgBox) authHataTemizle(deleteMsgBox);

            if (!girilenDeger) {
                const bosUyari = hasPassword
                    ? _authT('auth.enterAccountPass', 'Lütfen hesap şifrenizi girin.')
                    : _authT('auth.enterUsernameToConfirm', 'Lütfen onaylamak için kullanıcı adınızı yazın.');
                if (deleteMsgBox) authHataGoster(bosUyari, deleteMsgBox);
                else toastBildirimiGoster(bosUyari, 3500, 'warning');
                deletePasswordInput?.focus();
                return;
            }

            if (!hasPassword) {
                const temizOnay = girilenDeger.replace(/^@+/, '').trim();
                const beklenen = (aktifKullaniciAdi || '').trim();
                if (!beklenen || temizOnay.toLowerCase() !== beklenen.toLowerCase()) {
                    const eslesmedi = _authT('auth.usernameMismatchNotDeleted', 'Girdiğiniz kullanıcı adı eşleşmiyor. Hesap silinmedi.');
                    if (deleteMsgBox) authHataGoster(eslesmedi, deleteMsgBox);
                    toastBildirimiGoster(eslesmedi, 4000, 'error');
                    deletePasswordInput?.focus();
                    return;
                }

                deleteConfirmBtn.disabled = true;
                if (deleteCancelBtn) deleteCancelBtn.disabled = true;
                deleteConfirmBtn.textContent = _authT('auth.deleting', 'Siliniyor...');

                try {
                    try {
                        const authId = aktifKullaniciOturumu.user.id;
                        const { data: dosyalar, error: listError } = await supabaseClient.storage
                            .from('avatars-and-banners')
                            .list(authId);

                        if (!listError && dosyalar && dosyalar.length > 0) {
                            const silinecekYollar = dosyalar.map(d => `${authId}/${d.name}`);
                            await supabaseClient.storage.from('avatars-and-banners').remove(silinecekYollar);
                        }
                    } catch (storageErr) {
                        console.error('Storage temizliği sırasında hata:', storageErr);
                    }

                    const { error: rpcErr } = await supabaseClient.rpc('delete_user_account');
                    if (rpcErr) {
                        deleteConfirmBtn.disabled = false;
                        if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                        deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                        const errTxt = _authT('auth.deleteError', 'Hesap silinirken hata oluştu: {msg}').replace('{msg}', rpcErr.message);
                        if (deleteMsgBox) authHataGoster(errTxt, deleteMsgBox);
                        toastBildirimiGoster(errTxt, 4500, 'error');
                    } else {
                        toastBildirimiGoster(_authT('auth.deleteSuccess', 'Hesabınız kalıcı olarak silindi. Hoşça kalın.'), 4000, 'success');
                        modaliKapat();
                        setTimeout(async () => {
                            await sistemdenCikisYap('/');
                        }, 1200);
                    }
                } catch (genelErr) {
                    console.error("Hesap silme işleminde beklenmedik hata:", genelErr);
                    deleteConfirmBtn.disabled = false;
                    if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                    deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                    const msg = _authT('auth.actionFailed', 'İşlem gerçekleştirilemedi: {msg}').replace('{msg}', genelErr.message || genelErr);
                    if (deleteMsgBox) authHataGoster(msg, deleteMsgBox);
                    toastBildirimiGoster(msg, 4000, 'error');
                }
                return;
            }

            const girilenSifre = girilenDeger;

            let token = turnstileTokens['account-delete-turnstile'] || turnstileToken;
            if (!token) {
                deleteConfirmBtn.disabled = true;
                if (deleteCancelBtn) deleteCancelBtn.disabled = true;
                deleteConfirmBtn.textContent = _authT('auth.verifying', 'Doğrulanıyor...');
                try {
                    token = await turnstileTokenBekle('account-delete-turnstile', 8000);
                } catch (e) {
                    deleteConfirmBtn.disabled = false;
                    if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                    deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                    const tfMsg = _authT('auth.turnstileFailed', 'Güvenlik doğrulaması tamamlanamadı. Lütfen tekrar deneyin.');
                    if (deleteMsgBox) authHataGoster(tfMsg, deleteMsgBox);
                    else toastBildirimiGoster(tfMsg, 3500, 'warning');
                    return;
                }
            }

            const currentUserEmail = aktifKullaniciOturumu?.user?.email;
            if (!currentUserEmail) {
                toastBildirimiGoster(_authT('auth.sessionMissingRelogin', 'Oturum bilgisine ulaşılamadı. Lütfen tekrar giriş yapın.'), 3500, 'error');
                return;
            }

            deleteConfirmBtn.disabled = true;
            if (deleteCancelBtn) deleteCancelBtn.disabled = true;
            deleteConfirmBtn.textContent = _authT('auth.verifying', 'Doğrulanıyor...');

            try {
                // 1. Şifre Doğrulaması: Kullanıcının girdiği şifreyi signInWithPassword ve Turnstile token ile doğrula
                const { error: authErr } = await supabaseClient.auth.signInWithPassword({
                    email: currentUserEmail,
                    password: girilenSifre,
                    options: { captchaToken: token }
                });
                turnstileSifirla('account-delete-turnstile');

                if (authErr) {
                    deleteConfirmBtn.disabled = false;
                    if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                    deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                    const errLower = (authErr.message || '').toLowerCase();
                    let mesaj = _authT('auth.verifyError', 'Doğrulama hatası: {msg}').replace('{msg}', authErr.message);
                    if (errLower.includes('invalid login credentials') || errLower.includes('invalid_credentials')) {
                        mesaj = _authT('auth.wrongPassNotDeleted', 'Girdiğiniz şifre hatalı. Hesap silinmedi.');
                    }
                    if (deleteMsgBox) authHataGoster(mesaj, deleteMsgBox);
                    toastBildirimiGoster(mesaj, 4000, 'error');
                    deletePasswordInput?.focus();
                    return;
                }

                // 2. Şifre doğru, silme işlemini başlat
                deleteConfirmBtn.textContent = _authT('auth.deleting', 'Siliniyor...');

                try {
                    const authId = aktifKullaniciOturumu.user.id;
                    const { data: dosyalar, error: listError } = await supabaseClient.storage
                        .from('avatars-and-banners')
                        .list(authId);

                    if (!listError && dosyalar && dosyalar.length > 0) {
                        const silinecekYollar = dosyalar.map(d => `${authId}/${d.name}`);
                        await supabaseClient.storage.from('avatars-and-banners').remove(silinecekYollar);
                    }
                } catch (storageErr) {
                    console.error('Storage temizliği sırasında hata:', storageErr);
                }

                const { error: rpcErr } = await supabaseClient.rpc('delete_user_account');

                if (rpcErr) {
                    deleteConfirmBtn.disabled = false;
                    if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                    deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                    const errTxt = _authT('auth.deleteError', 'Hesap silinirken hata oluştu: {msg}').replace('{msg}', rpcErr.message);
                    if (deleteMsgBox) authHataGoster(errTxt, deleteMsgBox);
                    toastBildirimiGoster(errTxt, 4500, 'error');
                } else {
                    toastBildirimiGoster(_authT('auth.deleteSuccess', 'Hesabınız kalıcı olarak silindi. Hoşça kalın.'), 4000, 'success');
                    modaliKapat();
                    setTimeout(async () => {
                        await sistemdenCikisYap('/');
                    }, 1200);
                }
            } catch (genelErr) {
                console.error("Hesap silme işleminde beklenmedik hata:", genelErr);
                turnstileSifirla('account-delete-turnstile');
                deleteConfirmBtn.disabled = false;
                if (deleteCancelBtn) deleteCancelBtn.disabled = false;
                deleteConfirmBtn.textContent = _authT('auth.deleteConfirmBtn', 'Evet, Hesabımı Sil');
                const msg = _authT('auth.actionFailed', 'İşlem gerçekleştirilemedi: {msg}').replace('{msg}', genelErr.message || genelErr);
                if (deleteMsgBox) authHataGoster(msg, deleteMsgBox);
                toastBildirimiGoster(msg, 4000, 'error');
            }
        });
    }

    if (deletePasswordInput && deleteConfirmBtn) {
        deletePasswordInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                deleteConfirmBtn.click();
            }
        });
    }

    if (passwordInput) {
        passwordInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitBtn?.click();
            }
        });
    }
}
// #endregion
