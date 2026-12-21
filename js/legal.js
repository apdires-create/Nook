(function () {
    'use strict';

    var STORAGE_KEY = 'nook_lang';

    function getStoredLang() {
        try {
            var val = localStorage.getItem(STORAGE_KEY);
            if (val === 'tr' || val === 'en') return val;
        } catch (e) {}
        return 'en';
    }

    function applyLang(lang) {
        var isTr = lang === 'tr';
        var active = isTr ? 'tr' : 'en';
        document.documentElement.lang = active;

        var panels = document.querySelectorAll('[data-legal-lang]');
        panels.forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-legal-lang') !== active;
        });

        var titleKey = isTr ? 'data-title-tr' : 'data-title-en';
        var pageTitle = document.body.getAttribute(titleKey);
        if (pageTitle) document.title = pageTitle;

        var backLinks = document.querySelectorAll('[data-legal-back]');
        backLinks.forEach(function (el) {
            el.textContent = isTr ? '← Ana Sayfaya Dön' : '← Back to Home';
        });

        var toggleBtns = document.querySelectorAll('[data-legal-lang-toggle]');
        toggleBtns.forEach(function (btn) {
            btn.textContent = isTr ? 'TR' : 'EN';
            var label = isTr ? 'Switch language (TR / EN)' : 'Dili değiştir (EN / TR)';
            btn.setAttribute('aria-label', label);
            btn.setAttribute('title', label);
        });

        var copyBtns = document.querySelectorAll('[data-copy-email]');
        copyBtns.forEach(function (btn) {
            if (!btn.classList.contains('is-copied')) {
                var lbl = isTr ? 'E-postayı kopyala' : 'Copy email';
                btn.setAttribute('aria-label', lbl);
                btn.setAttribute('title', lbl);
            }
        });
    }

    var currentLang = getStoredLang();
    applyLang(currentLang);

    document.addEventListener('click', function (e) {
        var langBtn = e.target && e.target.closest ? e.target.closest('[data-legal-lang-toggle]') : null;
        if (langBtn) {
            currentLang = currentLang === 'tr' ? 'en' : 'tr';
            try {
                localStorage.setItem(STORAGE_KEY, currentLang);
            } catch (err) {}
            applyLang(currentLang);
            return;
        }

        var btn = e.target && e.target.closest ? e.target.closest('[data-copy-email]') : null;
        if (!btn) return;
        var email = btn.getAttribute('data-copy-email');
        if (!email) return;

        var markCopied = function () {
            var isTr = currentLang === 'tr';
            btn.classList.add('is-copied');
            btn.setAttribute('aria-label', isTr ? 'E-posta kopyalandı' : 'Email copied');
            btn.setAttribute('title', isTr ? 'Kopyalandı' : 'Copied');
            clearTimeout(btn._copyTimer);
            btn._copyTimer = setTimeout(function () {
                btn.classList.remove('is-copied');
                var resetLabel = currentLang === 'tr' ? 'E-postayı kopyala' : 'Copy email';
                btn.setAttribute('aria-label', resetLabel);
                btn.setAttribute('title', resetLabel);
            }, 1800);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(markCopied).catch(function () {});
        }
    });
})();
