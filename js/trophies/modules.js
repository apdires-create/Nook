const _modT = (key, fallback = '') => (typeof window !== 'undefined' && typeof window.I18n?.t === 'function')
    ? window.I18n.t(key, fallback)
    : fallback;

const MODULE_META_TEXT_KEYS = [
    'champId', 'role', 'weapon', 'skin', 'queue', 'playstyle',
    'myLegend', 'mySkin', 'partnerName', 'partnerLegend', 'partnerSkin', 'duoPeak'
];

export const trophiesModulesPart = {
    MAX_BENTO_BLOCKS: 8,
    ALLOWED_SPANS: [2, 3, 4, 6],

    GAMING_MODULE_DEFS: {
        rank: {
            type: 'rank',
            labelKey: 'bento.mod.rank',
            defaultLabel: 'Derece',
            descKey: 'bento.modDesc.rank',
            defaultDesc: 'Güncel lig ve LP bilgisi',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 3,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'shield'
        },
        peak: {
            type: 'peak',
            labelKey: 'bento.mod.peak',
            defaultLabel: 'Zirve',
            descKey: 'bento.modDesc.peak',
            defaultDesc: 'Ulaşılan en yüksek kademe',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'star'
        },
        stat: {
            type: 'stat',
            labelKey: 'bento.mod.stat',
            defaultLabel: 'İstatistik',
            descKey: 'bento.modDesc.stat',
            defaultDesc: 'Winrate, KDA, süre gibi tek değer',
            defaultSpan: 2,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 4,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'bar'
        },
        main: {
            type: 'main',
            labelKey: 'bento.mod.main',
            defaultLabel: 'Ana Karakter',
            descKey: 'bento.modDesc.main',
            defaultDesc: 'En çok oynanan karakter',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'user'
        },
        playtime: {
            type: 'playtime',
            labelKey: 'bento.mod.playtime',
            defaultLabel: 'Oynama Süresi',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'clock'
        },
        mode: {
            type: 'mode',
            labelKey: 'bento.mod.mode',
            defaultLabel: 'Oyun Modu',
            descKey: 'bento.modDesc.mode',
            defaultDesc: 'Sık oynanan oyun modu',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'tag'
        },
        status: {
            type: 'status',
            labelKey: 'bento.mod.status',
            defaultLabel: 'Durum',
            defaultSpan: 6,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'dot'
        },
        note: {
            type: 'note',
            labelKey: 'bento.mod.note',
            defaultLabel: 'Not',
            descKey: 'bento.modDesc.note',
            defaultDesc: 'Kısa durum veya kişisel not',
            defaultSpan: 6,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 180,
            supportsSub: false,
            supportsLabel: true,
            icon: 'note'
        },
        lol_champion: {
            type: 'lol_champion',
            labelKey: 'bento.mod.lol_champion',
            defaultLabel: 'Vitrin Şampiyonu',
            descKey: 'bento.modDesc.lol_champion',
            defaultDesc: 'Kostümlü splash art kartı',
            defaultSpan: 6,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['lol'],
            icon: 'spark'
        },
        val_agents: {
            type: 'val_agents',
            labelKey: 'bento.mod.val_agents',
            defaultLabel: 'Vitrin Ajanları',
            descKey: 'bento.modDesc.val_agents',
            defaultDesc: 'En fazla 3 ajan vitrini',
            defaultSpan: 6,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['valorant'],
            icon: 'users'
        },
        cs2_weapon: {
            type: 'cs2_weapon',
            labelKey: 'bento.mod.cs2_weapon',
            defaultLabel: 'Favori Silah',
            descKey: 'bento.modDesc.cs2_weapon',
            defaultDesc: 'Skin ve oyun tarzı kartı',
            defaultSpan: 6,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['cs2', 'faceit'],
            icon: 'target'
        },
        bh_duo: {
            type: 'bh_duo',
            labelKey: 'bento.mod.bh_duo',
            defaultLabel: '2v2 Duo Vitrini',
            descKey: 'bento.modDesc.bh_duo',
            defaultDesc: 'Takım arkadaşı, Legend ve 2v2 Peak vitrini',
            defaultSpan: 6,
            allowedSpans: [6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['brawlhalla'],
            icon: 'users'
        },
        bh_solo: {
            type: 'bh_solo',
            labelKey: 'bento.mod.bh_solo',
            defaultLabel: '1v1 Vitrini',
            descKey: 'bento.modDesc.bh_solo',
            defaultDesc: 'Ana Legend, 1v1 Peak afişi ve sezonluk zirve vitrini',
            defaultSpan: 6,
            allowedSpans: [6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['brawlhalla'],
            icon: 'shield'
        },
        bh_weapons: {
            type: 'bh_weapons',
            labelKey: 'bento.mod.bh_weapons',
            defaultLabel: 'Favori Silahlar',
            descKey: 'bento.modDesc.bh_weapons',
            defaultDesc: 'En fazla 3 favori silah ikonu',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 1,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: false,
            onlyGames: ['brawlhalla'],
            icon: 'target'
        }
    },

    getModuleDef(type) {
        if (!type || typeof type !== 'string') return null;
        return this.GAMING_MODULE_DEFS[type] || null;
    },

    getModuleLabel(type) {
        const def = this.getModuleDef(type);
        if (!def) return String(type || '');
        return _modT(def.labelKey, def.defaultLabel);
    },

    getModuleDesc(type) {
        const def = this.getModuleDef(type);
        if (!def || !def.defaultDesc) return '';
        return _modT(def.descKey, def.defaultDesc);
    },

    getAvailableModulesForGame(tur) {
        const normTur = String(tur || '').toLowerCase().trim();
        const meta = this.gamingKatalogOgesiBul?.(normTur);
        const list = Array.isArray(meta?.availableModules) && meta.availableModules.length > 0
            ? meta.availableModules
            : ['rank', 'peak', 'stat', 'main', 'playtime', 'mode', 'status', 'note'];
        return list
            .map(t => this.GAMING_MODULE_DEFS[t])
            .filter(def => def && (!def.onlyGames || def.onlyGames.includes(normTur)));
    },

    createBlockId(type = 'blk') {
        const cleanType = String(type || 'blk').replace(/[^a-z0-9_]/gi, '').slice(0, 12) || 'blk';
        return `b_${cleanType}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 40);
    },

    sanitizeBentoBlock(block) {
        if (!block || typeof block !== 'object') return null;
        const type = String(block.type || '').trim();
        const def = this.GAMING_MODULE_DEFS[type];
        if (!def) return null;

        const rawId = String(block.id || '').trim();
        const id = rawId ? rawId.slice(0, 40) : this.createBlockId(type);

        const parsedSpan = Number(block.span);
        const allowed = Array.isArray(def.allowedSpans) && def.allowedSpans.length > 0
            ? def.allowedSpans
            : this.ALLOWED_SPANS;
        const span = allowed.includes(parsedSpan)
            ? parsedSpan
            : (this.ALLOWED_SPANS.includes(parsedSpan) ? parsedSpan : (def.defaultSpan || 3));

        const source = block.source === 'api' ? 'api' : 'manual';
        const label = String(block.label ?? '').trim().slice(0, 32);
        const value = String(block.value ?? '').trim().slice(0, def.valueMaxLen || 80);
        const sub = String(block.sub ?? '').trim().slice(0, 60);

        const out = { id, type, span, source };
        if (label) out.label = label;
        if (value) out.value = value;
        if (sub) out.sub = sub;

        if (block.meta && typeof block.meta === 'object' && !Array.isArray(block.meta)) {
            const cleanMeta = {};
            const m = block.meta;

            if (m.image !== undefined && m.image !== null && m.image !== '') {
                const safeImg = this.sanitizeHttpsUrl ? this.sanitizeHttpsUrl(String(m.image)) : '';
                if (safeImg && safeImg.length <= 500) cleanMeta.image = safeImg;
            }
            if (m.myImg !== undefined && m.myImg !== null && m.myImg !== '') {
                const safeMyImg = this.sanitizeHttpsUrl ? this.sanitizeHttpsUrl(String(m.myImg)) : '';
                if (safeMyImg && safeMyImg.length <= 500) cleanMeta.myImg = safeMyImg;
            }
            if (m.partnerImg !== undefined && m.partnerImg !== null && m.partnerImg !== '') {
                const safePartnerImg = this.sanitizeHttpsUrl ? this.sanitizeHttpsUrl(String(m.partnerImg)) : '';
                if (safePartnerImg && safePartnerImg.length <= 500) cleanMeta.partnerImg = safePartnerImg;
            }
            if (m.rarityColor !== undefined && m.rarityColor !== null && m.rarityColor !== '') {
                const safeColor = this.sanitizeHexColor ? this.sanitizeHexColor(String(m.rarityColor)) : '';
                if (safeColor) cleanMeta.rarityColor = safeColor;
            }
            if (m.skinNum !== undefined && m.skinNum !== null && String(m.skinNum).trim() !== '') {
                const sNum = String(m.skinNum).replace(/[^\d]/g, '').slice(0, 5);
                if (sNum) cleanMeta.skinNum = sNum;
            }
            if (Array.isArray(m.agents)) {
                const agents = m.agents
                    .map(a => String(a || '').trim().slice(0, 40))
                    .filter(Boolean)
                    .slice(0, 3);
                if (agents.length > 0) cleanMeta.agents = agents;
            }
            MODULE_META_TEXT_KEYS.forEach(k => {
                if (m[k] !== undefined && m[k] !== null && String(m[k]).trim() !== '') {
                    cleanMeta[k] = String(m[k]).trim().slice(0, 60);
                }
            });

            if (Object.keys(cleanMeta).length > 0) {
                out.meta = cleanMeta;
            }
        }

        return out;
    },

    isBentoBlockEmpty(block) {
        if (!block || typeof block !== 'object') return true;
        const type = String(block.type || '').trim();
        const val = String(block.value ?? '').trim();
        if (type === 'val_agents') {
            const agents = Array.isArray(block.meta?.agents)
                ? block.meta.agents.filter(a => String(a || '').trim())
                : [];
            return agents.length === 0 && !val;
        }
        if (type === 'lol_champion') {
            return !String(block.meta?.champId || '').trim() && !val;
        }
        if (type === 'cs2_weapon') {
            return !String(block.meta?.weapon || '').trim() && !val;
        }
        if (type === 'bh_duo') {
            const m = block.meta || {};
            return !String(m.myLegend || '').trim() && !String(m.partnerLegend || '').trim() && !String(m.partnerName || '').trim() && !String(m.duoPeak || '').trim() && !val;
        }
        if (type === 'bh_solo') {
            const m = block.meta || {};
            return !String(m.myLegend || '').trim() && !val;
        }
        if (type === 'bh_weapons') {
            const list = Array.isArray(block.meta?.agents)
                ? block.meta.agents.filter(w => String(w || '').trim())
                : [];
            return list.length === 0 && !val;
        }
        return !val;
    },

    sanitizeBentoBlocks(blocks) {
        if (!Array.isArray(blocks)) return [];
        const result = [];
        const seenIds = new Set();
        for (const item of blocks) {
            if (result.length >= this.MAX_BENTO_BLOCKS) break;
            const clean = this.sanitizeBentoBlock(item);
            if (!clean) continue;
            if (seenIds.has(clean.id)) {
                clean.id = this.createBlockId(clean.type);
            }
            seenIds.add(clean.id);
            result.push(clean);
        }
        return result;
    },

    deriveTrustLevel(snap, blocks = []) {
        if (snap?.verification === 'verified' || snap?.verified === true) return 'verified';
        if (snap?.verification === 'api') return 'api';
        if (Array.isArray(blocks) && blocks.some(b => b && b.source === 'api')) return 'api';
        return 'manual';
    },

    deriveSummaryFromBlocks(blocks, fallbackAktif = '', fallbackPeak = '') {
        const list = Array.isArray(blocks) ? blocks : [];
        const firstRank = list.find(b => b && b.type === 'rank' && b.value);
        const firstStat = list.find(b => b && (b.type === 'stat' || b.type === 'main') && b.value);
        const firstPeak = list.find(b => b && b.type === 'peak' && b.value);
        return {
            aktif: (firstRank?.value || firstStat?.value || fallbackAktif || '').trim().slice(0, 120),
            peak: (firstPeak?.value || fallbackPeak || '').trim().slice(0, 120)
        };
    },

    syncApiBlocksIntoExisting(existingBlocks, apiBlocks, { appendMissing = true } = {}) {
        const base = this.sanitizeBentoBlocks(existingBlocks);
        const incoming = this.sanitizeBentoBlocks(apiBlocks).map(b => ({ ...b, source: 'api' }));
        if (incoming.length === 0) return base;

        const matchKey = (b) => {
            if (!b) return '';
            const q = b.meta?.queue ? `:${String(b.meta.queue).toLowerCase()}` : '';
            const lbl = (b.type === 'stat' && b.label) ? `:${b.label.toLowerCase()}` : '';
            return `${b.type}${q}${lbl}`;
        };

        const out = base.map(b => ({ ...b, ...(b.meta ? { meta: { ...b.meta } } : {}) }));
        const usedIncoming = new Set();

        for (let i = 0; i < out.length; i++) {
            const cur = out[i];
            const curKey = matchKey(cur);
            const idx = incoming.findIndex((inc, incIdx) => {
                if (usedIncoming.has(incIdx)) return false;
                return (inc.id && inc.id === cur.id) || (curKey && matchKey(inc) === curKey);
            });
            if (idx > -1) {
                const inc = incoming[idx];
                usedIncoming.add(idx);
                out[i] = {
                    ...inc,
                    id: cur.id,
                    span: cur.span,
                    label: cur.label || inc.label,
                    source: 'api'
                };
            }
        }

        // Kullanıcının zaten aynı anahtarda manuel bloğu varsa üstüne yazma; pasif yenilemede silinmiş blokları geri ekleme
        if (appendMissing) {
            const existingKeys = new Set(out.map(matchKey));
            const existingIds = new Set(out.map(b => b.id));
            for (let incIdx = 0; incIdx < incoming.length; incIdx++) {
                if (usedIncoming.has(incIdx)) continue;
                if (out.length >= this.MAX_BENTO_BLOCKS) break;
                const inc = incoming[incIdx];
                if (existingIds.has(inc.id) || existingKeys.has(matchKey(inc))) continue;
                out.push(inc);
                existingIds.add(inc.id);
                existingKeys.add(matchKey(inc));
            }
        }

        return this.sanitizeBentoBlocks(out);
    },

    buildDefaultBlocksForGame(tur) {
        const meta = this.gamingKatalogOgesiBul?.(tur);
        if (Array.isArray(meta?.defaultBlocks) && meta.defaultBlocks.length > 0) {
            return this.sanitizeBentoBlocks(meta.defaultBlocks.map(b => ({
                ...b,
                id: b.id || this.createBlockId(b.type),
                source: 'manual',
                ...(b.meta ? { meta: { ...b.meta } } : {})
            })));
        }
        return this.sanitizeBentoBlocks([
            { id: this.createBlockId('rank'), type: 'rank', span: 3, source: 'manual', label: _modT('bento.mod.rank', 'Derece'), value: '' },
            { id: this.createBlockId('peak'), type: 'peak', span: 3, source: 'manual', label: _modT('bento.mod.peak', 'Zirve'), value: '' },
            { id: this.createBlockId('stat'), type: 'stat', span: 3, source: 'manual', label: _modT('bento.mod.stat', 'İstatistik'), value: '' },
            { id: this.createBlockId('main'), type: 'main', span: 3, source: 'manual', label: _modT('bento.mod.main', 'Ana Karakter'), value: '' }
        ]);
    },

    migrateLegacySnapToBlocks(tur, kullanici, rawData = null, snap = null, mapped = null) {
        const adapter = this.ADAPTERS?.[tur];
        const hasV2Blocks = Boolean(snap?.v === 2 && Array.isArray(snap?.blocks));

        if (hasV2Blocks) {
            let blocks = this.sanitizeBentoBlocks(snap.blocks);
            // Canlı API verisi sonradan geldiyse yalnızca source === 'api' bloklarını sessizce tazele
            if (rawData && typeof adapter?.toBlocks === 'function') {
                const liveBlocks = adapter.toBlocks(mapped, rawData, null, true);
                if (Array.isArray(liveBlocks) && liveBlocks.length > 0) {
                    const hasApiBlock = blocks.some(b => b.source === 'api');
                    if (hasApiBlock) {
                        blocks = this.syncApiBlocksIntoExisting(blocks, liveBlocks.filter(b => b.source === 'api'), { appendMissing: false });
                    }
                }
            }
            return blocks;
        }

        if (typeof adapter?.toBlocks === 'function') {
            const generated = adapter.toBlocks(mapped, rawData, snap, false);
            return this.sanitizeBentoBlocks(generated);
        }

        // Genel fallback (adaptörde toBlocks yoksa)
        const fallback = [];
        const isPlaceholder = (v) => !v || v === '—' || String(v).includes('Derecesiz') || String(v).includes('Unranked');
        if (mapped?.heroValue && !isPlaceholder(mapped.heroValue)) {
            fallback.push({
                id: 'b_rank',
                type: 'rank',
                span: 3,
                source: rawData ? 'api' : 'manual',
                label: mapped.heroLabel || _modT('bento.mod.rank', 'Derece'),
                value: mapped.heroValue,
                sub: mapped.heroSub || ''
            });
        }
        if (mapped?.peakValue && !isPlaceholder(mapped.peakValue)) {
            fallback.push({
                id: 'b_peak',
                type: 'peak',
                span: 3,
                source: rawData ? 'api' : 'manual',
                label: mapped.peakLabel || _modT('bento.mod.peak', 'Zirve'),
                value: mapped.peakValue
            });
        }
        return this.sanitizeBentoBlocks(fallback);
    }
};
