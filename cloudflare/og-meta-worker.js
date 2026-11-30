/**
 * Nook — Dinamik Paylaşım Önizlemesi (Cloudflare Worker + HTMLRewriter)
 *
 * Amaç:
 * Discord, X (Twitter), WhatsApp, Telegram vb. paylaşım botları `/@kullanici`
 * veya `/?user=kullanici` adresini taradığında, statik `index.html` içindeki
 * OG / Twitter / theme-color meta etiketlerini kullanıcının Supabase'deki
 * profil bilgileriyle anlık olarak değiştirir.
 *
 * Normal ziyaretçilerde hiçbir ek işlem yapmaz, doğrudan origin'den yanıt döner.
 */

const DEFAULT_SUPABASE_URL = 'https://acvpjytvkfxbsuiivqir.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_t5LYrH03nWrL1-tzhhXV4g_UF77mEAy';
const DEFAULT_OG_IMAGE = 'https://nookhub.space/og-image.png';
const DEFAULT_THEME_COLOR = '#3b5bdb';

const CRAWLER_UA_REGEX = /(discordbot|twitterbot|whatsapp|telegrambot|facebookexternalhit|facebot|slackbot|linkedinbot|embedly|applebot|pinterest|vkshare|skypeuripreview|redditbot|googlebot|bingbot)/i;

function extractUsername(url) {
    const cleanPath = url.pathname.replace(/^\/Nook\/?/i, '/');
    const pathMatch = cleanPath.match(/^\/@([a-zA-Z0-9_]{3,20})(?:\/.*)?$/);
    if (pathMatch) return pathMatch[1];

    const queryUser = url.searchParams.get('user')?.trim();
    if (queryUser && /^[a-zA-Z0-9_]{3,20}$/.test(queryUser)) {
        return queryUser;
    }
    return null;
}

function escapeIlike(val) {
    return String(val || '').replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

function safeHttpsUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol === 'https:') return parsed.toString();
    } catch {}
    return null;
}

function truncateText(text, maxLen = 160) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trimEnd()}…` : clean;
}

function buildMetaPayload(profile, requestedUsername, canonicalUrl) {
    const front = (profile && typeof profile.front_data === 'object' && profile.front_data) || {};
    const theme = (profile && typeof profile.theme_config === 'object' && profile.theme_config) || {};
    const username = profile?.kullanici_adi || requestedUsername;

    const unvan = truncateText(front.unvan, 60);
    const aciklama = truncateText(front.aciklama, 160);

    const title = unvan ? `@${username} — ${unvan} | Nook` : `@${username} — Nook`;
    const description = aciklama || (unvan ? `${unvan} • @${username} kişisel Nook kartı.` : `@${username} kullanıcısının kişisel Nook kartı.`);

    const pfpUrl = safeHttpsUrl(front.pfp_url);
    const bannerUrl = safeHttpsUrl(front.banner_url);
    const hasCustomAvatar = Boolean(pfpUrl);
    const image = pfpUrl || bannerUrl || DEFAULT_OG_IMAGE;
    const twitterCard = (hasCustomAvatar && !bannerUrl) ? 'summary' : (hasCustomAvatar ? 'summary' : 'summary_large_image');

    const rawColor = typeof theme.primary_color === 'string' ? theme.primary_color.trim() : '';
    const themeColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : DEFAULT_THEME_COLOR;

    return {
        title,
        description,
        image,
        hasCustomImage: Boolean(pfpUrl || bannerUrl),
        twitterCard,
        themeColor,
        canonicalUrl
    };
}

class TextReplacer {
    constructor(value) {
        this.value = value;
    }
    element(el) {
        el.setInnerContent(this.value);
    }
}

class AttrReplacer {
    constructor(attr, value) {
        this.attr = attr;
        this.value = value;
    }
    element(el) {
        el.setAttribute(this.attr, this.value);
    }
}

class ElementRemover {
    element(el) {
        el.remove();
    }
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const userAgent = request.headers.get('user-agent') || '';
        const cleanPath = url.pathname.replace(/^\/Nook\/?/i, '/');
        const isAtProfilePath = /^\/@([a-zA-Z0-9_]{3,20})(?:\/.*)?$/.test(cleanPath);
        const username = extractUsername(url);

        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return fetch(request);
        }

        const fetchOriginHtml = () => {
            if (!isAtProfilePath) {
                return fetch(request);
            }
            const rootUrl = new URL('/', url.origin);
            return fetch(rootUrl.toString(), {
                method: request.method,
                headers: request.headers
            });
        };

        // Normal ziyaretçiler: /@kullanici için kökten index.html döndür, diğer yollara dokunma
        if (!username || !CRAWLER_UA_REGEX.test(userAgent)) {
            return fetchOriginHtml();
        }

        const supabaseUrl = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
        const supabaseKey = env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

        const [originRes, profileRes] = await Promise.all([
            fetchOriginHtml(),
            fetch(
                `${supabaseUrl}/rest/v1/profiles?kullanici_adi=ilike.${encodeURIComponent(escapeIlike(username))}&select=kullanici_adi,front_data,theme_config&limit=1`,
                {
                    headers: {
                        apikey: supabaseKey,
                        Accept: 'application/json'
                    }
                }
            ).catch(() => null)
        ]);

        const contentType = originRes.headers.get('content-type') || '';
        if (!originRes.ok || !contentType.includes('text/html')) {
            return originRes;
        }

        let profile = null;
        if (profileRes && profileRes.ok) {
            try {
                const rows = await profileRes.json();
                if (Array.isArray(rows) && rows.length > 0) {
                    profile = rows[0];
                }
            } catch {}
        }

        // Profil yoksa statik meta etiketleriyle devam et
        if (!profile) {
            return originRes;
        }

        const canonicalUrl = `https://nookhub.space/@${encodeURIComponent(profile.kullanici_adi || username)}`;
        const meta = buildMetaPayload(profile, username, canonicalUrl);

        let rewriter = new HTMLRewriter()
            .on('title', new TextReplacer(meta.title))
            .on('meta[name="description"]', new AttrReplacer('content', meta.description))
            .on('meta[name="theme-color"]', new AttrReplacer('content', meta.themeColor))
            .on('link[rel="canonical"]', new AttrReplacer('href', meta.canonicalUrl))
            .on('meta[property="og:title"]', new AttrReplacer('content', meta.title))
            .on('meta[property="og:description"]', new AttrReplacer('content', meta.description))
            .on('meta[property="og:url"]', new AttrReplacer('content', meta.canonicalUrl))
            .on('meta[property="og:image"]', new AttrReplacer('content', meta.image))
            .on('meta[property="og:image:secure_url"]', new AttrReplacer('content', meta.image))
            .on('meta[property="og:image:alt"]', new AttrReplacer('content', meta.title))
            .on('meta[name="twitter:card"]', new AttrReplacer('content', meta.twitterCard))
            .on('meta[name="twitter:title"]', new AttrReplacer('content', meta.title))
            .on('meta[name="twitter:description"]', new AttrReplacer('content', meta.description))
            .on('meta[name="twitter:image"]', new AttrReplacer('content', meta.image));

        // Özel avatar/banner kullanıldığında sabit 1200x630 PNG boyut etiketlerini kaldır
        if (meta.hasCustomImage) {
            rewriter = rewriter
                .on('meta[property="og:image:width"]', new ElementRemover())
                .on('meta[property="og:image:height"]', new ElementRemover())
                .on('meta[property="og:image:type"]', new ElementRemover());
        }

        const transformed = rewriter.transform(originRes);
        const headers = new Headers(transformed.headers);
        headers.set('Cache-Control', 'public, max-age=300');

        return new Response(transformed.body, {
            status: transformed.status,
            statusText: transformed.statusText,
            headers
        });
    }
};
