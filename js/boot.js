/* Nook — İlk Boyama Öncesi Erken Bootstrap & Sıfır İsraf Rota CSS Yükleyici */
(function () {
    'use strict';

    window.NOOK_THEME_REGISTRY = {
        'default': {
            id: 'default',
            name: 'Nook Orijinal',
            description: 'Klasik, dengeli ve zarif varsayılan Nook kart deneyimi.',
            banner_icon: '✨',
            font: 'Montserrat & Roboto Mono',
            font_url: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Roboto+Mono:wght@500;700&display=swap',
            price_cents: 0,
            is_active: true
        },
        'obsidian-minimal': {
            id: 'obsidian-minimal',
            name: 'Obsidian Minimal',
            description: 'Mat siyah zemin, monokrom tipografi, keskin hatlar ve lüks editoryal kart estetiği.',
            banner_icon: '🖤',
            font: 'Cormorant Garamond & Plus Jakarta Sans',
            font_url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
            price_cents: 0,
            is_active: true
        },
        'paper-minimal': {
            id: 'paper-minimal',
            name: 'Paper Minimal',
            description: 'Sıcak kâğıt lifi dokusu, mürekkep tonları ve mat karton gölgeleriyle sakin editoryal estetik.',
            banner_icon: '📜',
            font: 'Lora & DM Sans',
            font_url: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Lora:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap',
            price_cents: 0,
            is_active: true
        },
        'grid-minimal': {
            id: 'grid-minimal',
            name: 'Grid Minimal',
            description: 'İki kademeli mimari blueprint ızgarası, keskin çerçeveler ve teknik monospaced tipografi.',
            banner_icon: '📐',
            font: 'Space Grotesk & JetBrains Mono',
            font_url: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap',
            price_cents: 0,
            is_active: true
        }
    };

    try {
        var path = window.location.pathname || '/';
        var cleanPath = path.replace(/^\/Nook\/?/i, '/');
        var match = cleanPath.match(/^\/@([a-zA-Z0-9_]{3,20})(?:\/.*)?$/);
        var rawQueryUser = new URLSearchParams(window.location.search).get('user');
        var validQueryUser = rawQueryUser ? rawQueryUser.trim() : '';
        if (validQueryUser && !/^[a-zA-Z0-9_]{3,20}$/.test(validQueryUser)) {
            validQueryUser = '';
        }
        var user = match ? match[1] : (validQueryUser || null);
        window.initialUserParam = user;

        if (user) {
            document.documentElement.classList.add('is-profile-loading');
        }

        var registry = window.NOOK_THEME_REGISTRY || {};
        var themeId = 'default';
        var primaryColor = null;
        var ownerMode = 'dark';

        if (user) {
            var cached = localStorage.getItem('nook_profile_' + user) || localStorage.getItem('nook_profile_' + user.toLowerCase());
            if (cached) {
                var parsed = JSON.parse(cached);
                if (parsed && parsed.theme_config) {
                    var rawThemeId = parsed.theme_config.theme_id;
                    if (rawThemeId && rawThemeId !== 'default' && /^[a-z0-9_-]{1,50}$/i.test(rawThemeId)) {
                        themeId = rawThemeId;
                    }
                    var rawColor = parsed.theme_config.primary_color;
                    if (typeof rawColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(rawColor.trim())) {
                        primaryColor = rawColor.trim();
                    }
                    if (parsed.theme_config.preset === 'light' || parsed.theme_config.preset === 'dark') {
                        ownerMode = parsed.theme_config.preset;
                    } else if (parsed.theme_config.color_mode === 'light' || parsed.theme_config.color_mode === 'dark') {
                        ownerMode = parsed.theme_config.color_mode;
                    }
                }
            }
        }

        var visitorOverride = null;
        try {
            var vKey = 'nook_visitor_mode_' + (user ? user.trim().toLowerCase() : 'default');
            var vVal = sessionStorage.getItem(vKey);
            if (vVal === 'light' || vVal === 'dark') visitorOverride = vVal;
        } catch (e) {}

        var effectiveMode = visitorOverride || ownerMode;
        document.documentElement.setAttribute('data-mode', effectiveMode);

        var themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
            themeMeta.setAttribute('content', effectiveMode === 'light' ? '#f3f5fa' : '#0b0e14');
        }

        var themeEntry = registry[themeId] || registry['default'];
        var fontUrl = (themeEntry && themeEntry.font_url) || 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Roboto+Mono:wght@500;700&display=swap';

        if (themeId !== 'default') {
            document.documentElement.setAttribute('data-theme', themeId);
            window.__nookBootThemeId = themeId;
        }

        if (primaryColor) {
            document.documentElement.style.setProperty('--accent-color', primaryColor);
            var hex = primaryColor.slice(1);
            if (hex.length === 3 || hex.length === 4) {
                hex = hex.slice(0, 3).split('').map(function (c) { return c + c; }).join('');
            }
            if (hex.length >= 6) {
                var r = parseInt(hex.slice(0, 2), 16) / 255;
                var g = parseInt(hex.slice(2, 4), 16) / 255;
                var b = parseInt(hex.slice(4, 6), 16) / 255;
                var lin = function (c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
                var lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
                document.documentElement.style.setProperty('--accent-contrast', lum > 0.36 ? '#0b0d12' : '#ffffff');
            }
        }

        // Rota bazlı CSS enjeksiyonu (Landing yalnızca kendi CSS'ini, Profil kendi CSS'ini alır)
        // document.write ile senkron render-blocking enjeksiyon F5 yenilemede FOUC/flicker'ı önler
        var landingCssList = typeof __NOOK_LANDING_CSS__ !== 'undefined'
            ? __NOOK_LANDING_CSS__
            : ['css/tokens.css', 'css/base.css', 'css/landing.css', 'css/modal.css', 'css/auth.css'];
        var profileCssList = typeof __NOOK_PROFILE_CSS__ !== 'undefined'
            ? __NOOK_PROFILE_CSS__
            : ['css/tokens.css', 'css/base.css', 'css/front.css', 'css/back.css', 'css/bento.css', 'css/modal.css', 'css/auth.css', 'css/onboarding.css'];

        var escapeAttr = function (val) {
            return String(val).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        };
        var appendStylesheetSync = function (href, attrs) {
            if (document.readyState === 'loading') {
                var attrStr = '';
                if (attrs) {
                    for (var k in attrs) {
                        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] != null) {
                            attrStr += ' ' + k + '="' + escapeAttr(attrs[k]) + '"';
                        }
                    }
                }
                document.write('<link rel="stylesheet" href="' + escapeAttr(href) + '"' + attrStr + '>');
                return;
            }
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = href;
            if (attrs) {
                for (var key in attrs) {
                    if (Object.prototype.hasOwnProperty.call(attrs, key) && attrs[key] != null) {
                        link.setAttribute(key, attrs[key]);
                    }
                }
            }
            document.head.appendChild(link);
        };

        var routeCssList = user ? profileCssList : landingCssList;
        for (var i = 0; i < routeCssList.length; i++) {
            appendStylesheetSync(routeCssList[i]);
        }

        if (window.__nookBootThemeId) {
            appendStylesheetSync('themes/' + window.__nookBootThemeId + '/theme.css', {
                id: 'nook-theme-stylesheet',
                'data-loaded-theme': window.__nookBootThemeId
            });
        }

        var fontLink = document.createElement('link');
        fontLink.id = 'nook-theme-fonts';
        fontLink.rel = 'stylesheet';
        fontLink.href = fontUrl;
        document.head.appendChild(fontLink);

        if (!user) {
            var heroPreload = document.createElement('link');
            heroPreload.rel = 'preload';
            heroPreload.as = 'image';
            heroPreload.href = 'assets/images/nook.png';
            document.head.appendChild(heroPreload);

            var landingFonts = document.createElement('link');
            landingFonts.id = 'nook-landing-fonts';
            landingFonts.rel = 'stylesheet';
            landingFonts.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Lora:wght@600;700&family=Nunito:wght@600;700;800&family=Space+Grotesk:wght@500;700&display=swap';
            document.head.appendChild(landingFonts);
        }

        // İlk yükleme perdesindeki kullanıcı adını DOM hazır olur olmaz satır içi <script> olmadan doldur
        if (user) {
            var applyInitialUserText = function () {
                var el = document.getElementById('app-loading-user');
                if (el) {
                    el.textContent = user;
                    return true;
                }
                return false;
            };
            if (!applyInitialUserText()) {
                if (typeof MutationObserver === 'function') {
                    var obs = new MutationObserver(function () {
                        if (applyInitialUserText()) {
                            obs.disconnect();
                        }
                    });
                    obs.observe(document.documentElement, { childList: true, subtree: true });
                }
                document.addEventListener('DOMContentLoaded', applyInitialUserText, { once: true });
            }
        }
    } catch (e) {}
})();
