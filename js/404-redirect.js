(function () {
    'use strict';

    try {
        var path = window.location.pathname || '/';
        var subMatch = path.match(/^(\/Nook)(?:\/|$)/i);
        var base = subMatch ? subMatch[1] + '/' : '/';
        var cleanPath = path.replace(/^\/Nook\/?/i, '/');
        if (/^\/me\/?$/i.test(cleanPath)) {
            var meParams = new URLSearchParams(window.location.search);
            meParams.set('me', '1');
            window.location.replace(base + '?' + meParams.toString() + window.location.hash);
            return;
        }
        var match = cleanPath.match(/^\/@([a-zA-Z0-9_]{3,20})(?:\/.*)?$/);
        if (match) {
            var params = new URLSearchParams(window.location.search);
            params.set('user', match[1]);
            window.location.replace(base + '?' + params.toString() + window.location.hash);
            return;
        }

        var syncHomeHref = function () {
            if (subMatch) {
                var link = document.getElementById('home-link');
                if (link) link.href = subMatch[1] + '/';
            }
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', syncHomeHref, { once: true });
        } else {
            syncHomeHref();
        }
    } catch (e) {}
})();
