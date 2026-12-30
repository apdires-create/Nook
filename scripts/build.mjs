import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const BUNDLES_DIR = path.join(DIST, 'bundles');

function sha256Short(buf) {
    return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function gzipBytes(buf) {
    return zlib.gzipSync(buf, { level: 9 }).length;
}

function copyDirRecursive(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirRecursive(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

function sumRawBytes(relFiles) {
    let total = 0;
    for (const rel of relFiles) {
        total += fs.statSync(path.join(ROOT, rel)).size;
    }
    return total;
}

function walkFiles(relDir, ext) {
    const out = [];
    const abs = path.join(ROOT, relDir);
    if (!fs.existsSync(abs)) return out;
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
        const rel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
        if (entry.isDirectory()) out.push(...walkFiles(rel, ext));
        else if (!ext || entry.name.endsWith(ext)) out.push(rel);
    }
    return out;
}

async function bundleCss(baseName, relCssFiles) {
    const rawBytes = sumRawBytes(relCssFiles);
    const stdinContents = relCssFiles
        .map((rel) => `@import "./${rel.replace(/\\/g, '/')}";`)
        .join('\n');

    const res = await esbuild.build({
        stdin: {
            contents: stdinContents,
            resolveDir: ROOT,
            sourcefile: `${baseName}.css`,
            loader: 'css'
        },
        bundle: true,
        minify: true,
        legalComments: 'none',
        external: ['../assets/*'],
        write: false
    });

    const code = res.outputFiles[0].contents;
    const hash = sha256Short(code);
    const fileName = `${baseName}.${hash}.css`;
    fs.writeFileSync(path.join(BUNDLES_DIR, fileName), code);

    return {
        fileName,
        rawBytes,
        minBytes: code.length,
        gzipBytes: gzipBytes(code)
    };
}

async function buildEsbuildJs(baseName, entryRel, options = {}) {
    const {
        format = 'esm',
        define = {},
        rawSourceFiles = [entryRel]
    } = options;

    const rawBytes = sumRawBytes(rawSourceFiles);
    const res = await esbuild.build({
        entryPoints: [path.join(ROOT, entryRel)],
        bundle: true,
        minify: true,
        format,
        target: 'es2020',
        legalComments: 'none',
        define,
        write: false
    });

    const code = res.outputFiles[0].contents;
    const hash = sha256Short(code);
    const fileName = `${baseName}.${hash}.js`;
    fs.writeFileSync(path.join(BUNDLES_DIR, fileName), code);

    return {
        fileName,
        rawBytes,
        minBytes: code.length,
        gzipBytes: gzipBytes(code)
    };
}

async function buildClassicCoreJs(baseName, relFiles) {
    const rawBytes = sumRawBytes(relFiles);
    const combined = relFiles
        .map((rel) => `/* ${rel} */\n${fs.readFileSync(path.join(ROOT, rel), 'utf8')}`)
        .join(';\n');

    const res = await esbuild.transform(combined, {
        loader: 'js',
        minify: true,
        target: 'es2020',
        legalComments: 'none'
    });

    const code = Buffer.from(res.code, 'utf8');
    const hash = sha256Short(code);
    const fileName = `${baseName}.${hash}.js`;
    fs.writeFileSync(path.join(BUNDLES_DIR, fileName), code);

    return {
        fileName,
        rawBytes,
        minBytes: code.length,
        gzipBytes: gzipBytes(code)
    };
}

async function buildThemes() {
    const themesRoot = path.join(ROOT, 'themes');
    const distThemes = path.join(DIST, 'themes');
    fs.mkdirSync(distThemes, { recursive: true });
    const built = {};

    for (const entry of fs.readdirSync(themesRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
        const srcCss = path.join(themesRoot, entry.name, 'theme.css');
        if (!fs.existsSync(srcCss)) continue;
        const raw = fs.readFileSync(srcCss, 'utf8');
        const res = await esbuild.transform(raw, {
            loader: 'css',
            minify: true,
            legalComments: 'none'
        });
        const outDir = path.join(distThemes, entry.name);
        fs.mkdirSync(outDir, { recursive: true });
        const outBuf = Buffer.from(res.code, 'utf8');
        fs.writeFileSync(path.join(outDir, 'theme.css'), outBuf);
        built[entry.name] = {
            rawBytes: Buffer.byteLength(raw, 'utf8'),
            minBytes: outBuf.length,
            gzipBytes: gzipBytes(outBuf)
        };
    }
    return built;
}

function replaceBlock(html, markerName, replacement) {
    const rx = new RegExp(`<!-- BUILD:${markerName} -->[\\s\\S]*?<!-- /BUILD:${markerName} -->`);
    if (!rx.test(html)) {
        throw new Error(`Missing <!-- BUILD:${markerName} --> marker block in HTML`);
    }
    return html.replace(rx, replacement);
}

function loadChangelog() {
    const changelogPath = path.join(ROOT, 'changelog.json');
    if (!fs.existsSync(changelogPath)) {
        throw new Error('Missing changelog.json in project root');
    }
    const raw = JSON.parse(fs.readFileSync(changelogPath, 'utf8'));
    const version = typeof raw.version === 'string' ? raw.version.trim() : '';
    const schemaVersion = raw.schemaVersion;
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';

    if (!version) throw new Error('changelog.json: version boş olamaz');
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
        throw new Error('changelog.json: schemaVersion pozitif bir tam sayı olmalı');
    }
    if (!date) throw new Error('changelog.json: date boş olamaz');
    if (!raw.title?.tr || !raw.title?.en) {
        throw new Error('changelog.json: title.tr ve title.en zorunludur');
    }
    if (!Array.isArray(raw.notes?.tr) || !Array.isArray(raw.notes?.en)) {
        throw new Error('changelog.json: notes.tr ve notes.en dizi olmalıdır');
    }

    return {
        version,
        schemaVersion,
        major: Boolean(raw.major),
        date,
        title: { tr: String(raw.title.tr), en: String(raw.title.en) },
        summary: {
            tr: typeof raw.summary?.tr === 'string' ? raw.summary.tr.trim() : '',
            en: typeof raw.summary?.en === 'string' ? raw.summary.en.trim() : ''
        },
        notes: {
            tr: raw.notes.tr.map(String),
            en: raw.notes.en.map(String)
        }
    };
}

async function main() {
    fs.rmSync(DIST, { recursive: true, force: true });
    fs.mkdirSync(BUNDLES_DIR, { recursive: true });

    const changelog = loadChangelog();

    // 1. Rota CSS Paketleri
    const landingCssFiles = ['css/tokens.css', 'css/base.css', 'css/landing.css', 'css/modal.css', 'css/auth.css'];
    const profileCssFiles = ['css/tokens.css', 'css/base.css', 'css/front.css', 'css/back.css', 'css/bento.css', 'css/modal.css', 'css/auth.css', 'css/onboarding.css'];
    const ownerCssFiles = ['css/owner.css'];

    const [landingCss, profileCss, ownerCss] = await Promise.all([
        bundleCss('landing', landingCssFiles),
        bundleCss('profile', profileCssFiles),
        bundleCss('owner', ownerCssFiles)
    ]);

    // 2. Temalar (minify -> dist/themes/<id>/theme.css)
    const themes = await buildThemes();

    // 3. JS Paketleri
    const coreFiles = ['js/config.js', 'js/i18n.js', 'js/shared.js', 'js/theme.js', 'js/auth.js', 'js/market.js', 'js/updater.js'];
    const landingSourceFiles = ['js/landing.js', ...walkFiles('js/landing', '.js')];
    const profileSourceFiles = [
        'js/entries/profile.js',
        'js/state.js',
        'js/audio.js', ...walkFiles('js/audio', '.js'),
        'js/trophies.js', ...walkFiles('js/trophies', '.js'),
        'js/data.js',
        'js/render.js', ...walkFiles('js/render', '.js'),
        'js/sections.js',
        'js/router.js', ...walkFiles('js/router', '.js'),
        'js/spotlight.js',
        'js/onboarding.js',
        'js/share.js'
    ];
    const ownerSourceFiles = ['js/edit.js', ...walkFiles('js/edit', '.js')];

    const [coreJs, landingJs, profileJs, ownerJs, redirect404Js] = await Promise.all([
        buildClassicCoreJs('core', coreFiles),
        buildEsbuildJs('landing', 'js/landing.js', { format: 'esm', rawSourceFiles: landingSourceFiles }),
        buildEsbuildJs('profile', 'js/entries/profile.js', { format: 'esm', rawSourceFiles: profileSourceFiles }),
        buildEsbuildJs('owner', 'js/edit.js', { format: 'esm', rawSourceFiles: ownerSourceFiles }),
        buildEsbuildJs('404-redirect', 'js/404-redirect.js', { format: 'iife', rawSourceFiles: ['js/404-redirect.js'] })
    ]);

    const buildIdInput = [
        changelog.version,
        String(changelog.schemaVersion),
        landingCss.fileName,
        profileCss.fileName,
        ownerCss.fileName,
        coreJs.fileName,
        landingJs.fileName,
        profileJs.fileName,
        ownerJs.fileName,
        redirect404Js.fileName
    ].join('|');
    const buildId = sha256Short(Buffer.from(buildIdInput, 'utf8'));

    const [bootJs, mainJs] = await Promise.all([
        buildEsbuildJs('boot', 'js/boot.js', {
            format: 'iife',
            rawSourceFiles: ['js/boot.js'],
            define: {
                __NOOK_LANDING_CSS__: JSON.stringify([`bundles/${landingCss.fileName}`]),
                __NOOK_PROFILE_CSS__: JSON.stringify([`bundles/${profileCss.fileName}`])
            }
        }),
        buildEsbuildJs('main', 'js/main.js', {
            format: 'esm',
            rawSourceFiles: ['js/main.js', 'js/state.js'],
            define: {
                __NOOK_LANDING_JS__: JSON.stringify(`./${landingJs.fileName}`),
                __NOOK_PROFILE_JS__: JSON.stringify(`./${profileJs.fileName}`),
                __NOOK_OWNER_JS__: JSON.stringify(`./${ownerJs.fileName}`),
                __NOOK_OWNER_CSS__: JSON.stringify(`bundles/${ownerCss.fileName}`),
                __NOOK_APP_VERSION__: JSON.stringify(changelog.version),
                __NOOK_SCHEMA_VERSION__: JSON.stringify(changelog.schemaVersion),
                __NOOK_BUILD_ID__: JSON.stringify(buildId)
            }
        })
    ]);

    // 4. Statik varlıklar -> dist/
    for (const staticFile of ['CNAME', '.nojekyll', 'favicon.svg', 'og-image.png', 'robots.txt', 'sitemap.xml']) {
        const src = path.join(ROOT, staticFile);
        if (fs.existsSync(src)) {
            fs.copyFileSync(src, path.join(DIST, staticFile));
        }
    }
    copyDirRecursive(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));

    // Statik yasal sayfalar, css/legal.css ve js/legal.js (minify)
    const legalCssSrc = path.join(ROOT, 'css', 'legal.css');
    if (fs.existsSync(legalCssSrc)) {
        const rawLegalCss = fs.readFileSync(legalCssSrc, 'utf8');
        const minLegalCss = await esbuild.transform(rawLegalCss, {
            loader: 'css',
            minify: true,
            legalComments: 'none'
        });
        fs.mkdirSync(path.join(DIST, 'css'), { recursive: true });
        fs.writeFileSync(path.join(DIST, 'css', 'legal.css'), Buffer.from(minLegalCss.code, 'utf8'));
    }
    const legalJsSrc = path.join(ROOT, 'js', 'legal.js');
    if (fs.existsSync(legalJsSrc)) {
        const rawLegalJs = fs.readFileSync(legalJsSrc, 'utf8');
        const minLegalJs = await esbuild.transform(rawLegalJs, {
            loader: 'js',
            minify: true,
            target: 'es2020',
            legalComments: 'none'
        });
        fs.mkdirSync(path.join(DIST, 'js'), { recursive: true });
        fs.writeFileSync(path.join(DIST, 'js', 'legal.js'), Buffer.from(minLegalJs.code, 'utf8'));
    }
    for (const legalDir of ['privacy', 'terms']) {
        const srcLegalHtml = path.join(ROOT, legalDir, 'index.html');
        if (fs.existsSync(srcLegalHtml)) {
            fs.mkdirSync(path.join(DIST, legalDir), { recursive: true });
            fs.copyFileSync(srcLegalHtml, path.join(DIST, legalDir, 'index.html'));
        }
    }

    // 5. dist/index.html & dist/404.html
    const srcIndexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    let distIndexHtml = replaceBlock(
        srcIndexHtml,
        'BOOT',
        `<script src="bundles/${bootJs.fileName}"></script>\n` +
        `    <noscript>\n` +
        `        <link rel="stylesheet" href="bundles/${landingCss.fileName}">\n` +
        `    </noscript>`
    );
    distIndexHtml = replaceBlock(
        distIndexHtml,
        'SCRIPTS',
        `<script src="bundles/${coreJs.fileName}" defer></script>\n` +
        `    <script type="module" src="bundles/${mainJs.fileName}"></script>`
    );
    fs.writeFileSync(path.join(DIST, 'index.html'), distIndexHtml, 'utf8');

    const src404Html = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
    const dist404Html = replaceBlock(
        src404Html,
        '404_SCRIPT',
        `<script src="/bundles/${redirect404Js.fileName}"></script>`
    );
    fs.writeFileSync(path.join(DIST, '404.html'), dist404Html, 'utf8');

    // 6. Manifest ve yük özetleri
    const legacyCssFiles = [...new Set([...landingCssFiles, ...profileCssFiles])];
    const legacyJsFiles = walkFiles('js', '.js').filter(
        (f) => f !== 'js/boot.js' && f !== 'js/404-redirect.js' && !f.startsWith('js/entries/')
    );
    const legacyTotalRaw = sumRawBytes(legacyCssFiles) + sumRawBytes(legacyJsFiles);

    const routeTotals = {
        legacyUnbundledRawBytes: legacyTotalRaw,
        landingInitial: {
            rawBytes: bootJs.rawBytes + landingCss.rawBytes + coreJs.rawBytes + mainJs.rawBytes + landingJs.rawBytes,
            minBytes: bootJs.minBytes + landingCss.minBytes + coreJs.minBytes + mainJs.minBytes + landingJs.minBytes,
            gzipBytes: bootJs.gzipBytes + landingCss.gzipBytes + coreJs.gzipBytes + mainJs.gzipBytes + landingJs.gzipBytes
        },
        profileInitial: {
            rawBytes: bootJs.rawBytes + profileCss.rawBytes + coreJs.rawBytes + mainJs.rawBytes + profileJs.rawBytes,
            minBytes: bootJs.minBytes + profileCss.minBytes + coreJs.minBytes + mainJs.minBytes + profileJs.minBytes,
            gzipBytes: bootJs.gzipBytes + profileCss.gzipBytes + coreJs.gzipBytes + mainJs.gzipBytes + profileJs.gzipBytes
        },
        ownerAddon: {
            rawBytes: ownerCss.rawBytes + ownerJs.rawBytes,
            minBytes: ownerCss.minBytes + ownerJs.minBytes,
            gzipBytes: ownerCss.gzipBytes + ownerJs.gzipBytes
        }
    };

    const generatedAt = new Date().toISOString();
    const versionInfo = {
        version: changelog.version,
        schemaVersion: changelog.schemaVersion,
        major: changelog.major,
        buildId,
        generatedAt,
        date: changelog.date,
        title: changelog.title,
        summary: changelog.summary,
        notes: changelog.notes
    };
    fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify(versionInfo, null, 2), 'utf8');

    const manifest = {
        version: changelog.version,
        schemaVersion: changelog.schemaVersion,
        buildId,
        generatedAt,
        bundles: {
            landingCss,
            profileCss,
            ownerCss,
            bootJs,
            coreJs,
            mainJs,
            landingJs,
            profileJs,
            ownerJs,
            redirect404Js
        },
        themes,
        routeTotals
    };

    fs.writeFileSync(path.join(DIST, 'bundle-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`Build tamamlandı -> dist/ (v${changelog.version} #${buildId}, manifest: dist/bundle-manifest.json)`);
}

main().catch((err) => {
    console.error('Build başarısız:', err);
    process.exit(1);
});
