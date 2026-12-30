import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function walkJs(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkJs(p));
        else if (entry.name.endsWith('.js')) out.push(p);
    }
    return out.sort();
}

function assertStrictCspHtml(relPath) {
    const html = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const scriptBlocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const [, attrs, body] of scriptBlocks) {
        const isJsonLd = /type\s*=\s*["']application\/ld\+json["']/i.test(attrs);
        const hasSrc = /\bsrc\s*=/i.test(attrs);
        if (!isJsonLd && !hasSrc) {
            assert.equal(body.trim(), '', `${relPath} içinde çalıştırılabilir satır içi <script> bulundu`);
        }
    }
    assert.equal(/\son[a-z]+\s*=/i.test(html), false, `${relPath} içinde satır içi on* olay işleyicisi bulundu`);

    if (relPath.startsWith('dist')) {
        const cspMatch = html.match(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*content=(["'])([\s\S]*?)\1/i);
        assert.ok(cspMatch, `${relPath} içinde Content-Security-Policy meta etiketi eksik`);
        const csp = cspMatch[2];
        const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/i);
        assert.ok(scriptSrcMatch, `${relPath} CSP içinde script-src eksik`);
        assert.equal(/'unsafe-inline'|'unsafe-eval'/i.test(scriptSrcMatch[1]), false, `${relPath} script-src 'unsafe-inline'/'unsafe-eval' içeremez`);
        assert.equal(/frame-ancestors/i.test(csp), false, `${relPath} <meta> CSP frame-ancestors içeremez`);
    }
}

function kb(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main() {
    assert.ok(fs.existsSync(DIST), 'dist/ dizini yok — önce npm run build çalıştırın');
    const manifestPath = path.join(DIST, 'bundle-manifest.json');
    assert.ok(fs.existsSync(manifestPath), 'dist/bundle-manifest.json eksik');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    // 1. Gerekli statik dosyalar ve bundle dosyaları
    for (const rel of [
        'dist/index.html',
        'dist/404.html',
        'dist/version.json',
        'dist/CNAME',
        'dist/.nojekyll',
        'dist/favicon.svg',
        'dist/og-image.png',
        'dist/robots.txt',
        'dist/sitemap.xml',
        'dist/css/legal.css',
        'dist/js/legal.js',
        'dist/privacy/index.html',
        'dist/terms/index.html',
        'dist/assets/images/nook.png',
        'dist/themes/grid-minimal/theme.css',
        'dist/themes/obsidian-minimal/theme.css',
        'dist/themes/paper-minimal/theme.css'
    ]) {
        assert.ok(fs.existsSync(path.join(ROOT, rel)), `Eksik çıktı dosyası: ${rel}`);
    }

    for (const [key, info] of Object.entries(manifest.bundles)) {
        const bundlePath = path.join(DIST, 'bundles', info.fileName);
        assert.ok(fs.existsSync(bundlePath), `Eksik bundle (${key}): ${bundlePath}`);
        assert.ok(info.minBytes > 0, `Boş bundle (${key})`);
    }

    // 2. HTML CSP ve sıfır satır içi script kontrolü
    for (const htmlFile of [
        'index.html',
        '404.html',
        'privacy/index.html',
        'terms/index.html',
        'dist/index.html',
        'dist/404.html',
        'dist/privacy/index.html',
        'dist/terms/index.html'
    ]) {
        assertStrictCspHtml(htmlFile);
    }

    // 3. Kaynak + Dist JS dosyalarında sözdizimi denetimi
    const sourceJsFiles = walkJs(path.join(ROOT, 'js'));
    const distJsFiles = walkJs(path.join(DIST, 'bundles'));
    for (const f of [...sourceJsFiles, ...distJsFiles]) {
        execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    }

    // 4. Rota izolasyonu ve ana referans doğrulaması
    const { landingJs, profileJs, ownerJs, coreJs, mainJs, bootJs, landingCss, profileCss, ownerCss } = manifest.bundles;
    const distIndexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
    assert.ok(distIndexHtml.includes(`bundles/${bootJs.fileName}`));
    assert.ok(distIndexHtml.includes(`bundles/${coreJs.fileName}`));
    assert.ok(distIndexHtml.includes(`bundles/${mainJs.fileName}`));
    assert.equal(distIndexHtml.includes(landingJs.fileName), false, 'dist/index.html landing bundle\'ı statik yüklememeli');
    assert.equal(distIndexHtml.includes(profileJs.fileName), false, 'dist/index.html profile bundle\'ı statik yüklememeli');
    assert.equal(distIndexHtml.includes(ownerJs.fileName), false, 'dist/index.html owner bundle\'ı statik yüklememeli');

    const landingCode = fs.readFileSync(path.join(DIST, 'bundles', landingJs.fileName), 'utf8');
    for (const forbidden of ['TrophiesManager', 'AudioEngine', 'RenderEngine', 'EditManager']) {
        assert.equal(landingCode.includes(forbidden), false, `Landing bundle beklenmeyen sembol içeriyor: ${forbidden}`);
    }

    const profileCode = fs.readFileSync(path.join(DIST, 'bundles', profileJs.fileName), 'utf8');
    for (const forbidden of ['landingEkraniniBaslat', 'NookProfileCard', 'domElemanlariniOlustur', 'initPointerSortable', 'window.EditManager=']) {
        assert.equal(profileCode.includes(forbidden), false, `Profile bundle beklenmeyen sembol içeriyor: ${forbidden}`);
    }

    const versionInfo = JSON.parse(fs.readFileSync(path.join(DIST, 'version.json'), 'utf8'));
    assert.equal(typeof versionInfo.version, 'string', 'dist/version.json version string olmalı');
    assert.ok(versionInfo.version.length > 0, 'dist/version.json version boş olamaz');
    assert.equal(Number.isInteger(versionInfo.schemaVersion) && versionInfo.schemaVersion >= 1, true, 'dist/version.json schemaVersion pozitif tam sayı olmalı');
    assert.equal(versionInfo.buildId, manifest.buildId, 'dist/version.json buildId ile bundle-manifest.json eşleşmiyor');
    assert.equal(versionInfo.version, manifest.version, 'dist/version.json version ile bundle-manifest.json eşleşmiyor');
    assert.equal(typeof versionInfo.major, 'boolean', 'dist/version.json major boolean olmalı');
    assert.ok(versionInfo.title?.tr && versionInfo.title?.en, 'dist/version.json title.tr/en eksik');
    assert.equal(Array.isArray(versionInfo.notes?.tr) && Array.isArray(versionInfo.notes?.en), true, 'dist/version.json notes.tr/en dizi olmalı');

    const mainCode = fs.readFileSync(path.join(DIST, 'bundles', mainJs.fileName), 'utf8');
    for (const expectedRef of [landingJs.fileName, profileJs.fileName, ownerJs.fileName, ownerCss.fileName, manifest.buildId, manifest.version]) {
        assert.ok(mainCode.includes(expectedRef), `main bundle içinde eksik referans: ${expectedRef}`);
    }

    const bootCode = fs.readFileSync(path.join(DIST, 'bundles', bootJs.fileName), 'utf8');
    assert.ok(bootCode.includes(`bundles/${landingCss.fileName}`), 'boot bundle landingCss hash referansını içermiyor');
    assert.ok(bootCode.includes(`bundles/${profileCss.fileName}`), 'boot bundle profileCss hash referansını içermiyor');

    // 5. core.[hash].js global lexical scope testi (vm sandbox)
    const coreCode = fs.readFileSync(path.join(DIST, 'bundles', coreJs.fileName), 'utf8');
    const noopEl = {
        classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
        style: { setProperty() {}, removeProperty() {} },
        addEventListener() {},
        removeEventListener() {},
        setAttribute() {},
        getAttribute() { return null; },
        appendChild() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
    };
    const vmWindow = {
        location: { pathname: '/', search: '', origin: 'https://nookhub.space', hostname: 'nookhub.space' },
        addEventListener() {},
        removeEventListener() {},
        NOOK_THEME_REGISTRY: { default: { id: 'default', name: 'Nook Orijinal', font_url: 'https://fonts.googleapis.com/css2?family=Montserrat' } }
    };
    const sandbox = {
        window: vmWindow,
        self: vmWindow,
        document: {
            documentElement: { ...noopEl },
            head: { ...noopEl },
            body: { ...noopEl },
            getElementById() { return null; },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            createElement() { return { ...noopEl }; },
            addEventListener() {},
        },
        localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
        sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
        URLSearchParams,
        console,
        setTimeout,
        clearTimeout,
        Promise,
    };
    vm.createContext(sandbox);
    vm.runInContext(coreCode, sandbox, { filename: coreJs.fileName });
    const coreGlobalsOk = vm.runInContext(
        `typeof kartVerisi === 'object' && typeof isOwner === 'boolean' && typeof ThemeManager === 'object' && typeof ThemeMarket === 'object' && typeof NookShared === 'object' && typeof ProfileStore === 'object' && typeof authModaliniBaslat === 'function' && typeof oturumuKontrolEt === 'function'`,
        sandbox
    );
    assert.equal(coreGlobalsOk, true, 'core.[hash].js global lexical sembolleri eksik');

    // 6. Bundled ESM modüllerini Node içinde yükle ve window.AppState tekilliğini doğrula
    const origWin = globalThis.window;
    const origDoc = globalThis.document;
    const origLoc = globalThis.location;
    const hadWin = Object.prototype.hasOwnProperty.call(globalThis, 'window');
    const hadDoc = Object.prototype.hasOwnProperty.call(globalThis, 'document');
    const hadLoc = Object.prototype.hasOwnProperty.call(globalThis, 'location');

    const mockWin = {
        location: { pathname: '/', search: '', origin: 'https://nookhub.space', hostname: 'nookhub.space' },
        addEventListener() {},
        removeEventListener() {},
    };
    globalThis.window = mockWin;
    globalThis.document = {
        readyState: 'complete',
        documentElement: { ...noopEl },
        head: { ...noopEl },
        body: { ...noopEl },
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        createElement() { return { ...noopEl }; },
        addEventListener() {},
    };
    globalThis.location = mockWin.location;

    try {
        await import(pathToFileURL(path.join(DIST, 'bundles', landingJs.fileName)).href);
        assert.equal(typeof mockWin.NookProfileCard, 'object', 'landing bundle window.NookProfileCard eksik');
        assert.equal(typeof mockWin.createAuthFlipCardHtml, 'function', 'landing bundle window.createAuthFlipCardHtml eksik');
        assert.equal(typeof mockWin.landingEkraniniBaslat, 'function', 'landing bundle window.landingEkraniniBaslat eksik');
        const stateRefAfterLanding = mockWin.AppState;
        assert.ok(stateRefAfterLanding && stateRefAfterLanding.imagePreloadCache instanceof Map, 'AppState landing sonrası geçersiz');

        await import(pathToFileURL(path.join(DIST, 'bundles', profileJs.fileName)).href);
        for (const fnName of ['AudioEngine', 'TrophiesManager', 'RenderEngine', 'SectionManager', 'Router', 'TouchGestureManager', 'SpotlightEngine', 'Onboarding', 'ShareManager']) {
            assert.equal(typeof mockWin[fnName], 'object', `profile bundle window.${fnName} eksik`);
        }
        assert.equal(typeof mockWin.tumVerileriCek, 'function', 'profile bundle window.tumVerileriCek eksik');
        assert.equal(mockWin.AppState, stateRefAfterLanding, 'AppState singleton referansı profile bundle\'da korundu mu kontrolü başarısız');

        await import(pathToFileURL(path.join(DIST, 'bundles', ownerJs.fileName)).href);
        assert.equal(typeof mockWin.EditManager, 'object', 'owner bundle window.EditManager eksik');
        assert.equal(typeof mockWin.onayPopupiGoster, 'function', 'owner bundle window.onayPopupiGoster eksik');
        assert.equal(mockWin.AppState, stateRefAfterLanding, 'AppState singleton referansı owner bundle\'da korundu mu kontrolü başarısız');
    } finally {
        if (hadWin) globalThis.window = origWin; else delete globalThis.window;
        if (hadDoc) globalThis.document = origDoc; else delete globalThis.document;
        if (hadLoc) globalThis.location = origLoc; else delete globalThis.location;
    }

    const { routeTotals } = manifest;
    console.log('\n=== Nook Bundle & Payload Raporu ===');
    console.log(`Eski (unbundled kaynak CSS + JS toplamı): ${kb(routeTotals.legacyUnbundledRawBytes)}`);
    console.log(`Landing ilk yükleme (${bootJs.fileName} + ${landingCss.fileName} + ${coreJs.fileName} + ${mainJs.fileName} + ${landingJs.fileName}): ${kb(routeTotals.landingInitial.minBytes)} min (${kb(routeTotals.landingInitial.gzipBytes)} gzip)`);
    console.log(`Profil ilk yükleme  (${bootJs.fileName} + ${profileCss.fileName} + ${coreJs.fileName} + ${mainJs.fileName} + ${profileJs.fileName}): ${kb(routeTotals.profileInitial.minBytes)} min (${kb(routeTotals.profileInitial.gzipBytes)} gzip)`);
    console.log(`Owner ek yükleme    (${ownerCss.fileName} + ${ownerJs.fileName}): ${kb(routeTotals.ownerAddon.minBytes)} min (${kb(routeTotals.ownerAddon.gzipBytes)} gzip)`);
    console.log('PASS: Tüm dist/, CSP, sözdizimi, rota izolasyonu ve runtime doğrulamaları geçti.');
}

main().catch((err) => {
    console.error('Doğrulama başarısız:', err);
    process.exit(1);
});
