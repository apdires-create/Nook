(function () {
    'use strict';

    document.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-copy-email]') : null;
        if (!btn) return;
        var email = btn.getAttribute('data-copy-email');
        if (!email) return;

        var markCopied = function () {
            btn.classList.add('is-copied');
            btn.setAttribute('aria-label', 'E-posta kopyalandı');
            btn.setAttribute('title', 'Kopyalandı');
            clearTimeout(btn._copyTimer);
            btn._copyTimer = setTimeout(function () {
                btn.classList.remove('is-copied');
                btn.setAttribute('aria-label', 'E-postayı kopyala');
                btn.setAttribute('title', 'E-postayı kopyala');
            }, 1800);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(markCopied).catch(function () {});
        }
    });
})();
