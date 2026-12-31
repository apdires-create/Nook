const _modT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

const MODULE_META_TEXT_KEYS = [
    'champId', 'role', 'weapon', 'skin', 'queue', 'playstyle',
    'myLegend', 'mySkin', 'partnerName', 'partnerLegend', 'partnerSkin', 'duoPeak',
    'variant', 'icon', 'metricKey',
    'size', 'slotId', 'peakValue', 'peakLabel', 'peakSub', 'peakSource', 'hidden',
    'extraRow', 'optional',
    'beatmapsetId', 'beatmapId', 'playmode', 'stars', 'bpm', 'grade', 'pp', 'acc', 'combo'
];

const DEFAULT_GAME_TEMPLATES = {
    valorant: [
        {
            id: 'competitive',
            labelKey: 'bento.tpl.competitive',
            defaultLabel: 'Rekabetçi',
            slots: [
                { slotId: 'val_rank', type: 'rank', span: 3, size: 'md', variant: 'dual', labelKey: 'bento.slot.rank', label: 'Derece' },
                { slotId: 'val_mode', type: 'mode', span: 3, size: 'md', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Rekabetçi' },
                { slotId: 'val_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_role', type: 'main', span: 3, size: 'sm', variant: 'val_role', extraRow: '1', labelKey: 'bento.slot.mainRole', label: 'Ana Rol', defaultValue: 'Düellocu', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_matches', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.matches', label: 'Maç Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_kd', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'K/D', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_hs', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'HS %', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_hero_1', type: 'val_agents', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroAgent1', label: '1. Vitrin Ajanı', defaultAgent: 'Jett' },
                { slotId: 'val_hero_2', type: 'val_agents', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroAgent2', label: '2. Vitrin Ajanı', defaultAgent: 'Omen', optionalHero: true },
                { slotId: 'val_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'casual',
            labelKey: 'bento.tpl.casual',
            defaultLabel: 'Casual / Vitrin',
            slots: [
                { slotId: 'val_hero_1', type: 'val_agents', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroAgent1', label: '1. Vitrin Ajanı', defaultAgent: 'Jett' },
                { slotId: 'val_hero_2', type: 'val_agents', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroAgent2', label: '2. Vitrin Ajanı', defaultAgent: 'Omen', optionalHero: true },
                { slotId: 'val_mode', type: 'mode', span: 3, size: 'md', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Tam Gaz' },
                { slotId: 'val_rank', type: 'rank', span: 3, size: 'md', variant: 'dual', labelKey: 'bento.slot.rank', label: 'Derece' },
                { slotId: 'val_role', type: 'main', span: 3, size: 'sm', variant: 'val_role', extraRow: '1', labelKey: 'bento.slot.mainRole', label: 'Ana Rol', defaultValue: 'Düellocu', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_matches', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.matches', label: 'Maç Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'val_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ],
    lol: [
        {
            id: 'competitive',
            labelKey: 'bento.tpl.competitive',
            defaultLabel: 'Rekabetçi',
            slots: [
                { slotId: 'lol_solo', type: 'rank', span: 3, size: 'md', variant: 'dual', queue: 'solo', label: 'Solo/Duo' },
                { slotId: 'lol_flex', type: 'rank', span: 3, size: 'md', queue: 'flex', label: 'Flex 5v5' },
                { slotId: 'lol_wr', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'Winrate', apiAutoShow: true, optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_role', type: 'main', span: 3, size: 'sm', variant: 'lol_role', extraRow: '1', labelKey: 'bento.slot.mainRole', label: 'Ana Rol', defaultValue: 'Mid', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_mastery', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.mastery', label: 'Ustalık', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_kda', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'KDA', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_matches', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.matches', label: 'Maç Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_hero_1', type: 'lol_champion', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroChamp1', label: '1. Vitrin Şampiyonu', defaultChamp: 'Morgana', defaultRole: 'support' },
                { slotId: 'lol_hero_2', type: 'lol_champion', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroChamp2', label: '2. Vitrin Şampiyonu', defaultChamp: 'Ahri', defaultRole: 'mid', optionalHero: true },
                { slotId: 'lol_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'casual',
            labelKey: 'bento.tpl.casual',
            defaultLabel: 'Casual / Vitrin',
            slots: [
                { slotId: 'lol_hero_1', type: 'lol_champion', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroChamp1', label: '1. Vitrin Şampiyonu', defaultChamp: 'Morgana', defaultRole: 'support' },
                { slotId: 'lol_hero_2', type: 'lol_champion', span: 6, size: 'hero-pair-lg', labelKey: 'bento.slot.heroChamp2', label: '2. Vitrin Şampiyonu', defaultChamp: 'Ahri', defaultRole: 'mid', optionalHero: true },
                { slotId: 'lol_mode', type: 'mode', span: 3, size: 'md', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'ARAM' },
                { slotId: 'lol_solo', type: 'rank', span: 3, size: 'md', variant: 'dual', queue: 'solo', label: 'Solo/Duo' },
                { slotId: 'lol_role', type: 'main', span: 3, size: 'sm', variant: 'lol_role', extraRow: '1', labelKey: 'bento.slot.mainRole', label: 'Ana Rol', defaultValue: 'Mid', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_mastery', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.mastery', label: 'Ustalık', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'lol_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ],
    cs2: [
        {
            id: 'faceit',
            labelKey: 'bento.tpl.faceit',
            defaultLabel: 'FACEIT',
            slots: [
                { slotId: 'cs2_faceit', type: 'rank', span: 3, size: 'md', variant: 'dual', queue: 'faceit', label: 'FACEIT' },
                { slotId: 'cs2_wr', type: 'stat', span: 3, size: 'md', label: 'Winrate' },
                { slotId: 'cs2_kd', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'K/D', apiAutoShow: true, optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_hs', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'HS %', apiAutoShow: true, optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'FACEIT', optionalExtra: true },
                { slotId: 'cs2_map', type: 'main', span: 3, size: 'sm', variant: 'cs2_map', extraRow: '1', labelKey: 'bento.slot.favMap', label: 'Favori Harita', defaultValue: 'Mirage', optionalExtra: true },
                { slotId: 'cs2_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_weapon', type: 'cs2_weapon', span: 6, size: 'hero-lg', labelKey: 'bento.slot.favWeapon', label: 'Favori Silah' },
                { slotId: 'cs2_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'premier',
            labelKey: 'bento.tpl.premier',
            defaultLabel: 'Premier',
            slots: [
                { slotId: 'cs2_premier', type: 'rank', span: 6, size: 'md', variant: 'dual', queue: 'premier', label: 'Premier Rating' },
                { slotId: 'cs2_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Premier', optionalExtra: true },
                { slotId: 'cs2_map', type: 'main', span: 3, size: 'sm', variant: 'cs2_map', extraRow: '1', labelKey: 'bento.slot.favMap', label: 'Favori Harita', defaultValue: 'Mirage', optionalExtra: true },
                { slotId: 'cs2_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_manual_wr', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'Winrate', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_manual_kd', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'K/D', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_matches', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.matches', label: 'Maç Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_weapon', type: 'cs2_weapon', span: 6, size: 'hero-lg', labelKey: 'bento.slot.favWeapon', label: 'Favori Silah' },
                { slotId: 'cs2_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'casual',
            labelKey: 'bento.tpl.casual',
            defaultLabel: 'Casual / Vitrin',
            slots: [
                { slotId: 'cs2_weapon', type: 'cs2_weapon', span: 6, size: 'hero-xl', labelKey: 'bento.slot.favWeapon', label: 'Favori Silah' },
                { slotId: 'cs2_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Yoldaş', optionalExtra: true },
                { slotId: 'cs2_map', type: 'main', span: 3, size: 'sm', variant: 'cs2_map', extraRow: '1', labelKey: 'bento.slot.favMap', label: 'Favori Harita', defaultValue: 'Dust II', optionalExtra: true },
                { slotId: 'cs2_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_server', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.server', label: 'Sunucu', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_matches', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.matches', label: 'Maç Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'cs2_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ],
    brawlhalla: [
        {
            id: 'default',
            labelKey: 'bento.tpl.default',
            defaultLabel: 'Vitrin',
            slots: [
                { slotId: 'bh_solo', type: 'bh_solo', span: 6, size: 'hero-lg', variant: 'ranked', labelKey: 'bento.slot.bh1v1', label: '1v1 Vitrini' },
                { slotId: 'bh_duo', type: 'bh_duo', span: 6, size: 'hero-lg', variant: 'ranked', labelKey: 'bento.slot.bh2v2', label: '2v2 Duo Vitrini', optionalHero: true, defaultHidden: true },
                { slotId: 'bh_mode', type: 'mode', span: 3, size: 'md', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: '1v1 Ranked' },
                { slotId: 'bh_weapons', type: 'bh_weapons', span: 3, size: 'md', labelKey: 'bento.slot.bhWeapons', label: 'Favori Silahlar' },
                { slotId: 'bh_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'bh_level', type: 'stat', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.level', label: 'Seviye', optionalExtra: true, defaultHidden: true },
                { slotId: 'bh_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ],
    tft: [
        {
            id: 'competitive',
            labelKey: 'bento.tpl.competitive',
            defaultLabel: 'Rekabetçi',
            slots: [
                { slotId: 'tft_std', type: 'rank', span: 3, size: 'md', variant: 'dual', queue: 'standard', labelKey: 'bento.slot.tftStd', label: 'Standart' },
                { slotId: 'tft_dbl', type: 'rank', span: 3, size: 'md', queue: 'double', label: 'Double Up' },
                { slotId: 'tft_wr', type: 'stat', span: 3, size: 'sm', extraRow: '1', label: 'Winrate', apiAutoShow: true, optionalExtra: true, defaultHidden: true },
                { slotId: 'tft_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Dereceli', optionalExtra: true, defaultHidden: true },
                { slotId: 'tft_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'tft_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'casual',
            labelKey: 'bento.tpl.casual',
            defaultLabel: 'Casual / Vitrin',
            slots: [
                { slotId: 'tft_mode', type: 'mode', span: 3, size: 'md', labelKey: 'bento.slot.favMode', label: 'Favori Mod', defaultValue: 'Muhteşem İkili' },
                { slotId: 'tft_comp', type: 'main', span: 3, size: 'md', labelKey: 'bento.slot.tftComp', label: 'Favori Kompozisyon' },
                { slotId: 'tft_std', type: 'rank', span: 6, size: 'md', variant: 'dual', queue: 'standard', labelKey: 'bento.slot.tftStd', label: 'Standart' },
                { slotId: 'tft_hours', type: 'playtime', span: 3, size: 'sm', extraRow: '1', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'tft_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ],
    osu: [
        {
            id: 'competitive',
            labelKey: 'bento.tpl.competitive',
            defaultLabel: 'Rekabetçi',
            slots: [
                { slotId: 'osu_rank', type: 'rank', span: 3, size: 'md', variant: 'dual', metricKey: 'osu_rank', labelKey: 'bento.slot.osuPp', label: 'Toplam PP' },
                { slotId: 'osu_hours', type: 'playtime', span: 3, size: 'md', variant: 'dual', metricKey: 'osu_hours', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi' },
                { slotId: 'osu_gear', type: 'main', span: 3, size: 'sm', variant: 'osu_gear', extraRow: '1', labelKey: 'bento.slot.osuGear', label: 'Ekipman', defaultValue: 'Tablet + KB', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_acc', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_acc', labelKey: 'bento.slot.osuAcc', label: 'Doğruluk', optionalExtra: true },
                { slotId: 'osu_skin', type: 'main', span: 3, size: 'sm', variant: 'osu_skin', extraRow: '1', labelKey: 'bento.slot.osuSkin', label: 'Kullandığın Skin', optionalExtra: true },
                { slotId: 'osu_country', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_country', labelKey: 'bento.slot.osuCountryRank', label: 'Ülke Sırası', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_grades', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_grades', labelKey: 'bento.slot.osuGrades', label: 'SS / S Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_combo', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_combo', labelKey: 'bento.slot.osuMaxCombo', label: 'Max Kombo', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_mode', labelKey: 'bento.slot.osuMode', label: 'Oyun Modu', defaultValue: 'osu!', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_best_play', type: 'osu_beatmap', span: 6, size: 'hero-lg', variant: 'best_play', metricKey: 'osu_best_play', labelKey: 'bento.slot.osuBestPlay', label: 'Beatmap Vitrini' },
                { slotId: 'osu_fav_map', type: 'osu_beatmap', span: 6, size: 'hero-pair-lg', variant: 'fav_beatmap', metricKey: 'osu_fav_map', labelKey: 'bento.slot.osuFavMap', label: 'Beatmap Vitrini', optionalHero: true, defaultHidden: true },
                { slotId: 'osu_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        },
        {
            id: 'casual',
            labelKey: 'bento.tpl.casual',
            defaultLabel: 'Casual / Vitrin',
            slots: [
                { slotId: 'osu_fav_map', type: 'osu_beatmap', span: 6, size: 'hero-lg', variant: 'fav_beatmap', metricKey: 'osu_fav_map', labelKey: 'bento.slot.osuFavMap', label: 'Beatmap Vitrini' },
                { slotId: 'osu_best_play', type: 'osu_beatmap', span: 6, size: 'hero-pair-lg', variant: 'best_play', metricKey: 'osu_best_play', labelKey: 'bento.slot.osuBestPlay', label: 'Beatmap Vitrini', optionalHero: true, defaultHidden: true },
                { slotId: 'osu_gear', type: 'main', span: 3, size: 'sm', variant: 'osu_gear', extraRow: '1', labelKey: 'bento.slot.osuGear', label: 'Ekipman', defaultValue: 'Tablet + KB', optionalExtra: true },
                { slotId: 'osu_mode', type: 'mode', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_mode', labelKey: 'bento.slot.osuMode', label: 'Oyun Modu', defaultValue: 'osu!', optionalExtra: true },
                { slotId: 'osu_skin', type: 'main', span: 3, size: 'sm', variant: 'osu_skin', extraRow: '1', labelKey: 'bento.slot.osuSkin', label: 'Kullandığın Skin', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_hours', type: 'playtime', span: 3, size: 'sm', variant: 'dual', extraRow: '1', metricKey: 'osu_hours', labelKey: 'bento.slot.playtime', label: 'Oynama Süresi', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_rank', type: 'rank', span: 3, size: 'sm', variant: 'dual', extraRow: '1', metricKey: 'osu_rank', labelKey: 'bento.slot.osuPp', label: 'Toplam PP', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_acc', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_acc', labelKey: 'bento.slot.osuAcc', label: 'Doğruluk', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_country', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_country', labelKey: 'bento.slot.osuCountryRank', label: 'Ülke Sırası', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_grades', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_grades', labelKey: 'bento.slot.osuGrades', label: 'SS / S Sayısı', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_combo', type: 'stat', span: 3, size: 'sm', extraRow: '1', metricKey: 'osu_combo', labelKey: 'bento.slot.osuMaxCombo', label: 'Max Kombo', optionalExtra: true, defaultHidden: true },
                { slotId: 'osu_note', type: 'note', span: 6, size: 'sm', labelKey: 'bento.slot.note', label: 'Not', optionalExtra: true, defaultHidden: true }
            ]
        }
    ]
};

export const trophiesModulesPart = {
    MAX_BENTO_BLOCKS: 8,
    MAX_TEMPLATED_BENTO_BLOCKS: 12,
    ALLOWED_SPANS: [2, 3, 4, 6],

    getMaxExtraRowBlocks(tur) {
        return String(tur || '').toLowerCase().trim() === 'osu' ? 6 : 3;
    },

    GAMING_MODULE_DEFS: {
        metric: {
            type: 'metric',
            labelKey: 'bento.mod.metric',
            defaultLabel: 'Gösterge',
            descKey: 'bento.modDesc.metric',
            defaultDesc: 'Başlık, değer ve isteğe bağlı vurgu/alt bilgi',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 6,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: true,
            icon: 'bar'
        },
        chips: {
            type: 'chips',
            labelKey: 'bento.mod.chips',
            defaultLabel: 'Etiket Grubu',
            descKey: 'bento.modDesc.chips',
            defaultDesc: 'En fazla 4 kısa etiket veya öğe',
            defaultSpan: 3,
            allowedSpans: [2, 3, 4, 6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: false,
            supportsLabel: true,
            icon: 'tag'
        },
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
            defaultLabel: 'Favori Mod',
            descKey: 'bento.modDesc.mode',
            defaultDesc: 'Favori ve aktif oyun modları',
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
            allowedSpans: [6],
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
            allowedSpans: [6],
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
            allowedSpans: [6],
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
        },
        osu_beatmap: {
            type: 'osu_beatmap',
            labelKey: 'bento.mod.osu_beatmap',
            defaultLabel: 'Beatmap Vitrini',
            descKey: 'bento.modDesc.osu_beatmap',
            defaultDesc: 'Best Play veya Favori Beatmap afiş kartı',
            defaultSpan: 6,
            allowedSpans: [6],
            maxPerCard: 2,
            valueMaxLen: 80,
            supportsSub: true,
            supportsLabel: false,
            onlyGames: ['osu'],
            icon: 'star'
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
        return this.getAvailableModulesForItem(tur);
    },

    getAvailableModulesForItem(tur) {
        const normTur = String(tur || '').toLowerCase().trim();
        const meta = this.katalogOgesiBul?.(normTur) || this.gamingKatalogOgesiBul?.(normTur);
        const list = Array.isArray(meta?.availableModules) && meta.availableModules.length > 0
            ? meta.availableModules
            : ['metric', 'chips', 'note'];
        return list
            .map(t => this.GAMING_MODULE_DEFS[t])
            .filter(def => def && (!def.onlyGames || def.onlyGames.includes(normTur)));
    },

    createBlockId(type = 'blk') {
        const cleanType = String(type || 'blk').replace(/[^a-z0-9_]/gi, '').slice(0, 12) || 'blk';
        return `b_${cleanType}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 40);
    },

    getIdealSpanForBlock(block) {
        if (!block || typeof block !== 'object') return 3;
        const type = String(block.type || '').trim();
        const variant = String(block.meta?.variant || '').toLowerCase();
        if (['lol_champion', 'val_agents', 'cs2_weapon', 'bh_duo', 'bh_solo', 'osu_beatmap'].includes(type)) {
            return 6;
        }
        if (type === 'note' || type === 'status') {
            return 6;
        }
        if (type === 'stat') return 2;
        if (type === 'metric') {
            if (variant === 'emblem' || variant === 'peak' || variant === 'badge') return 3;
            return 2;
        }
        return 3;
    },

    getBlockSortPriority(block) {
        if (!block || typeof block !== 'object') return 2;
        const type = String(block.type || '').trim();
        const variant = String(block.meta?.variant || '').toLowerCase();
        if (type === 'rank' || (type === 'metric' && variant === 'emblem')) return 0;
        if (type === 'peak' || (type === 'metric' && variant === 'peak')) return 1;
        if (['lol_champion', 'val_agents', 'cs2_weapon', 'bh_duo', 'bh_solo', 'osu_beatmap'].includes(type)) return 3;
        if (type === 'status' || type === 'note') return 4;
        return 2;
    },

    sortBlocksByPriority(blocks) {
        if (!Array.isArray(blocks)) return [];
        return blocks
            .map((b, idx) => ({ b, idx, prio: this.getBlockSortPriority(b) }))
            .sort((a, b) => (a.prio - b.prio) || (a.idx - b.idx))
            .map(entry => entry.b);
    },

    balanceGridSpans(blocks) {
        if (!Array.isArray(blocks) || blocks.length === 0) return [];
        const items = blocks.map(b => ({ ...b, span: this.getIdealSpanForBlock(b) }));
        const rows = [];
        let currentRow = [];
        let rowSum = 0;

        for (const item of items) {
            if (currentRow.length > 0 && rowSum + item.span > 6) {
                rows.push(currentRow);
                currentRow = [];
                rowSum = 0;
            }
            currentRow.push(item);
            rowSum += item.span;
        }
        if (currentRow.length > 0) rows.push(currentRow);

        for (const row of rows) {
            if (row.length === 1 && row[0].span < 6) {
                row[0].span = 6;
            } else if (row.length === 2 && row[0].span + row[1].span < 6) {
                row[0].span = 3;
                row[1].span = 3;
            }
        }

        return rows.flat();
    },

    sanitizeBentoBlock(block) {
        if (!block || typeof block !== 'object') return null;
        const type = String(block.type || '').trim();
        const def = this.GAMING_MODULE_DEFS[type];
        if (!def) return null;

        const rawId = String(block.id || '').trim();
        const id = rawId ? rawId.slice(0, 40) : this.createBlockId(type);

        const rawSpan = Number(block.span);
        const span = (block.meta && block.meta.slotId && this.ALLOWED_SPANS.includes(rawSpan))
            ? rawSpan
            : this.getIdealSpanForBlock(block);

        const source = block.source === 'api' ? 'api' : 'manual';
        const label = String(block.label ?? '').trim().slice(0, 32);
        const rawValue = (type === 'note' || type === 'status')
            ? String(block.value ?? '').replace(/\s*[\r\n]+\s*/g, ' ')
            : String(block.value ?? '');
        const value = rawValue.trim().slice(0, def.valueMaxLen || 80);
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
            if (m.link !== undefined && m.link !== null && m.link !== '') {
                const safeLink = this.sanitizeHttpsUrl ? this.sanitizeHttpsUrl(String(m.link)) : '';
                if (safeLink && safeLink.length <= 300) cleanMeta.link = safeLink;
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
            if (Array.isArray(m.items)) {
                const items = m.items
                    .map(a => String(a || '').trim().slice(0, 40))
                    .filter(Boolean)
                    .slice(0, 4);
                if (items.length > 0) cleanMeta.items = items;
            }
            MODULE_META_TEXT_KEYS.forEach(k => {
                if (m[k] !== undefined && m[k] !== null && String(m[k]).trim() !== '') {
                    cleanMeta[k] = String(m[k]).trim().slice(0, 60);
                }
            });
            if (cleanMeta.beatmapsetId && !/^\d{1,12}$/.test(cleanMeta.beatmapsetId)) delete cleanMeta.beatmapsetId;
            if (cleanMeta.beatmapId && !/^\d{1,12}$/.test(cleanMeta.beatmapId)) delete cleanMeta.beatmapId;
            if (cleanMeta.playmode && !['osu', 'taiko', 'fruits', 'mania'].includes(cleanMeta.playmode.toLowerCase())) {
                delete cleanMeta.playmode;
            } else if (cleanMeta.playmode) {
                cleanMeta.playmode = cleanMeta.playmode.toLowerCase();
            }
            if (cleanMeta.grade) {
                const gUp = cleanMeta.grade.toUpperCase();
                if (['SSH', 'SS', 'SH', 'S', 'A', 'B', 'C', 'D'].includes(gUp)) cleanMeta.grade = gUp;
                else delete cleanMeta.grade;
            }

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
        if (type === 'osu_beatmap') {
            return !val && !String(block.meta?.beatmapsetId || '').trim();
        }
        if (type === 'main' && block.meta?.variant === 'osu_skin') {
            return !val && !String(block.meta?.link || '').trim();
        }
        if (type === 'chips') {
            const items = Array.isArray(block.meta?.items)
                ? block.meta.items.filter(x => String(x || '').trim())
                : [];
            return items.length === 0 && !val;
        }
        return !val;
    },

    sanitizeBentoBlocks(blocks, options = {}) {
        if (!Array.isArray(blocks)) return [];
        const allowDraftHidden = Boolean(options.allowDraftHidden);
        const isFixedHint = Boolean(options.fixedLayout) || blocks.some(b => Boolean(b?.meta?.slotId));
        const maxBlocks = Number(options.maxBlocks) || (isFixedHint ? this.MAX_TEMPLATED_BENTO_BLOCKS : this.MAX_BENTO_BLOCKS);
        const result = [];
        const seenIds = new Set();
        let visibleCount = 0;
        for (const item of blocks) {
            const clean = this.sanitizeBentoBlock(item);
            if (!clean) continue;
            const isHidden = clean.meta?.hidden === '1';
            if (!isHidden) {
                if (visibleCount >= maxBlocks) continue;
                visibleCount += 1;
            } else if (!allowDraftHidden) {
                continue;
            }
            if (seenIds.has(clean.id)) {
                clean.id = this.createBlockId(clean.type);
            }
            seenIds.add(clean.id);
            result.push(clean);
        }
        const isFixed = Boolean(options.fixedLayout) || result.some(b => Boolean(b?.meta?.slotId));
        return isFixed ? result : this.balanceGridSpans(result);
    },

    deriveTrustLevel(snap, blocks = []) {
        if (snap?.verification === 'verified' || snap?.verified === true) return 'verified';
        if (snap?.verification === 'api') return 'api';
        if (Array.isArray(blocks) && blocks.some(b => b && b.source === 'api')) return 'api';
        return 'manual';
    },

    deriveSummaryFromBlocks(blocks, fallbackAktif = '', fallbackPeak = '') {
        const list = Array.isArray(blocks) ? blocks : [];
        const firstRank = list.find(b => b && b.value && (b.type === 'rank' || (b.type === 'metric' && b.meta?.variant === 'emblem')));
        const firstStat = list.find(b => b && b.value && (b.type === 'stat' || b.type === 'main' || (b.type === 'metric' && b.meta?.variant !== 'peak')));
        const firstPeak = list.find(b => b && b.value && (b.type === 'peak' || (b.type === 'metric' && b.meta?.variant === 'peak')));
        const dualRank = list.find(b => b && b.type === 'rank' && b.meta?.peakValue);
        return {
            aktif: (firstRank?.value || firstStat?.value || fallbackAktif || '').trim().slice(0, 120),
            peak: (firstPeak?.value || dualRank?.meta?.peakValue || fallbackPeak || '').trim().slice(0, 120)
        };
    },

    _capVisibleExtraRowBlocks(blocks, maxExtra = 3) {
        if (!Array.isArray(blocks)) return blocks;
        const getVisibleExtras = () => blocks.filter(b => b && b.meta?.extraRow === '1' && b.meta?.hidden !== '1');
        let extras = getVisibleExtras();
        if (extras.length <= maxExtra) return blocks;

        // 1. Önce içi boş manuel optional blokları gizle
        for (let i = extras.length - 1; i >= 0 && extras.length > maxExtra; i--) {
            const blk = extras[i];
            if (blk.source !== 'api' && blk.meta?.optional === '1' && this.isBentoBlockEmpty(blk)) {
                blk.meta = { ...(blk.meta || {}), hidden: '1' };
                extras = getVisibleExtras();
            }
        }
        // 2. Hâlâ fazlaysa sondan başa doğru optional blokları gizle (osu! API extraRow dahil)
        for (let i = extras.length - 1; i >= 0 && extras.length > maxExtra; i--) {
            const blk = extras[i];
            if (blk.meta?.optional === '1' && (blk.source !== 'api' || String(blk.meta?.slotId || '').startsWith('osu_'))) {
                blk.meta = { ...(blk.meta || {}), hidden: '1' };
                extras = getVisibleExtras();
            }
        }
        return blocks;
    },

    syncApiBlocksIntoExisting(existingBlocks, apiBlocks, { appendMissing = true } = {}) {
        const allowDraftHidden = existingBlocks?.some(b => b?.meta?.hidden === '1');
        const base = this.sanitizeBentoBlocks(existingBlocks, { allowDraftHidden });
        const isTemplated = base.some(b => Boolean(b?.meta?.slotId));
        const shouldAppend = isTemplated ? false : appendMissing;
        const incoming = this.sanitizeBentoBlocks(apiBlocks, { fixedLayout: true }).map(b => ({ ...b, source: 'api' }));
        if (incoming.length === 0) return base;

        const matchKey = (b) => {
            if (!b) return '';
            const mk = b.meta?.metricKey ? `:${String(b.meta.metricKey).toLowerCase()}` : '';
            const q = b.meta?.queue ? `:${String(b.meta.queue).toLowerCase()}` : '';
            const lbl = ((b.type === 'stat' || (b.type === 'metric' && !mk)) && b.label) ? `:${b.label.toLowerCase()}` : '';
            return `${b.type}${mk}${q}${lbl}`;
        };

        const out = base.map(b => ({ ...b, ...(b.meta ? { meta: { ...b.meta } } : {}) }));
        const usedIncoming = new Set();

        for (let i = 0; i < out.length; i++) {
            const cur = out[i];
            const isOsuDualRank = cur.type === 'rank' && cur.meta?.variant === 'dual' && String(cur.meta?.slotId || '').startsWith('osu_');
            if (cur.type === 'rank' && cur.meta?.variant === 'dual') {
                const curQueue = String(cur.meta?.queue || '').toLowerCase();
                const rIdx = incoming.findIndex((inc, incIdx) => {
                    if (usedIncoming.has(incIdx) || inc.type !== 'rank') return false;
                    const incQueue = String(inc.meta?.queue || '').toLowerCase();
                    return curQueue ? (incQueue === curQueue) : true;
                });
                const nextMeta = { ...cur.meta };
                let nextVal = cur.value;
                let nextSub = cur.sub;
                let nextSource = cur.source;
                if (rIdx > -1) {
                    const incRank = incoming[rIdx];
                    usedIncoming.add(rIdx);
                    nextVal = incRank.value || nextVal;
                    nextSub = incRank.sub !== undefined ? incRank.sub : nextSub;
                    nextSource = 'api';
                }
                const pIdx = incoming.findIndex((inc, incIdx) => !usedIncoming.has(incIdx) && inc.type === 'peak');
                if (pIdx > -1) {
                    const incPeak = incoming[pIdx];
                    usedIncoming.add(pIdx);
                    if (nextMeta.peakSource !== 'manual' || !nextMeta.peakValue) {
                        if (incPeak.value) nextMeta.peakValue = String(incPeak.value).slice(0, 60);
                        if (incPeak.sub) nextMeta.peakSub = String(incPeak.sub).slice(0, 60);
                        nextMeta.peakSource = 'api';
                    }
                }
                if (isOsuDualRank && cur.meta?.hidden === '1') nextMeta.hidden = '1';
                out[i] = {
                    ...cur,
                    value: nextVal,
                    ...(nextSub ? { sub: nextSub } : {}),
                    source: nextSource,
                    meta: nextMeta
                };
                continue;
            }

            const curKey = matchKey(cur);
            const idx = incoming.findIndex((inc, incIdx) => {
                if (usedIncoming.has(incIdx)) return false;
                return (inc.id && inc.id === cur.id) || (curKey && matchKey(inc) === curKey);
            });
            if (idx > -1) {
                const inc = incoming[idx];
                usedIncoming.add(idx);
                // Kullanıcı bir osu_beatmap vitrinini elle seçtiyse, "Verileri Güncelle" üzerine yazmasın
                const isManualOsuMap = cur.type === 'osu_beatmap'
                    && cur.source !== 'api'
                    && Boolean(cur.meta?.beatmapsetId || cur.meta?.beatmapId || (String(cur.value || '').trim() && cur.value !== '—'));
                if (isManualOsuMap) {
                    continue;
                }
                const mergedMeta = {
                    ...(inc.meta || {}),
                    ...(cur.meta?.slotId ? { slotId: cur.meta.slotId } : {}),
                    ...(cur.meta?.metricKey ? { metricKey: cur.meta.metricKey } : {}),
                    ...(cur.meta?.size ? { size: cur.meta.size } : {}),
                    ...(cur.meta?.variant ? { variant: cur.meta.variant } : {}),
                    ...(cur.meta?.extraRow ? { extraRow: cur.meta.extraRow } : {})
                };
                const isOsuOptionalExtra = String(cur.meta?.slotId || '').startsWith('osu_') && cur.meta?.extraRow === '1';
                // API verisi gelen optionalExtra slotunu otomatik aç; kapalı osu_beatmap 2. afişi ve osu! ikincil satır bloklarında kullanıcının seçimi korunur
                if (isOsuOptionalExtra) {
                    if (cur.meta?.hidden === '1') mergedMeta.hidden = '1';
                    if (cur.meta?.optional === '1') mergedMeta.optional = '1';
                } else if (cur.type === 'osu_beatmap' && cur.meta?.hidden === '1') {
                    mergedMeta.hidden = '1';
                } else {
                    delete mergedMeta.hidden;
                    delete mergedMeta.optional;
                }
                out[i] = {
                    ...inc,
                    id: cur.id,
                    span: cur.span,
                    label: cur.label || inc.label,
                    source: 'api',
                    ...(Object.keys(mergedMeta).length ? { meta: mergedMeta } : {})
                };
            }
        }

        // Kullanıcının zaten aynı anahtarda manuel bloğu varsa üstüne yazma; şablonlu veya pasif yenilemede ekstra blok ekleme
        if (shouldAppend) {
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

        if (isTemplated) {
            const isOsu = out.some(b => String(b?.meta?.slotId || '').startsWith('osu_'));
            const maxExtras = typeof this.getMaxExtraRowBlocks === 'function'
                ? this.getMaxExtraRowBlocks(isOsu ? 'osu' : '')
                : (isOsu ? 6 : 3);
            this._capVisibleExtraRowBlocks(out, maxExtras);
        }

        return this.sanitizeBentoBlocks(out, { fixedLayout: isTemplated, allowDraftHidden });
    },

    hasTemplatesForItem(tur) {
        const normTur = String(tur || '').toLowerCase().trim();
        if (!normTur) return false;
        if (this.widgetKatalogOgesiBul?.(normTur)) return false;
        const meta = this.katalogOgesiBul?.(normTur) || this.gamingKatalogOgesiBul?.(normTur);
        if (Array.isArray(meta?.templates) && meta.templates.length > 0) return true;
        const key = normTur === 'faceit' ? 'cs2' : normTur;
        return Boolean(DEFAULT_GAME_TEMPLATES[key]);
    },

    getTemplatesForItem(tur) {
        const normTur = String(tur || '').toLowerCase().trim();
        if (!normTur || this.widgetKatalogOgesiBul?.(normTur)) return [];
        const meta = this.katalogOgesiBul?.(normTur) || this.gamingKatalogOgesiBul?.(normTur);
        if (Array.isArray(meta?.templates) && meta.templates.length > 0) return meta.templates;
        const key = normTur === 'faceit' ? 'cs2' : normTur;
        return DEFAULT_GAME_TEMPLATES[key] || [];
    },

    getTemplateLabel(tpl) {
        if (!tpl) return '';
        return _modT(tpl.labelKey, tpl.defaultLabel || tpl.id || '');
    },

    applyTemplateToBlocks(tur, templateId, poolBlocks = [], options = {}) {
        const templates = this.getTemplatesForItem(tur);
        if (!templates.length) return this.sanitizeBentoBlocks(poolBlocks);
        const tpl = templates.find(t => t.id === templateId) || templates[0];
        const pool = Array.isArray(poolBlocks) ? poolBlocks.filter(Boolean) : [];
        const preserveSavedVisibility = Boolean(options.preserveSavedVisibility);
        const resetVisibility = Boolean(options.resetVisibility);
        const peakFallback = pool.find(b => b.type === 'peak' && String(b.value || '').trim())
            || pool.find(b => b.type === 'rank' && b.meta?.peakValue)
            || (tur === 'osu' ? pool.find(b => b.type === 'metric' && b.meta?.variant === 'peak' && String(b.value || '').trim()) : null);
        const OSU_LEGACY_METRIC_MAP = {
            osu_pp: 'pp',
            osu_rank: 'global_rank',
            osu_acc: 'accuracy',
            osu_plays: 'play_count',
            osu_country: 'country_rank'
        };
        const legacyValAgentsBlock = pool.find(b => b.type === 'val_agents' && !b.meta?.slotId && Array.isArray(b.meta?.agents) && b.meta.agents.length > 0);
        const legacyAgents = legacyValAgentsBlock ? legacyValAgentsBlock.meta.agents.map(a => String(a || '').trim()).filter(Boolean) : [];
        const isPh = (v) => !v || v === '—' || v === 'Belirtilmedi' || v === 'Not specified';
        const usedHeroBlocks = new Set();

        const nextBlocks = (tpl.slots || []).map(slot => {
            const slotQueue = String(slot.queue || '').toLowerCase();
            const slotLabel = String(slot.label || '').toLowerCase();
            const slotMetricKey = String(slot.metricKey || '').toLowerCase();
            let found = pool.find(b => {
                if (['lol_champion', 'val_agents', 'osu_beatmap'].includes(slot.type) && usedHeroBlocks.has(b)) return false;
                return b.meta?.slotId && b.meta.slotId === slot.slotId;
            }) || null;
            if (!found && slotMetricKey) {
                found = pool.find(b => {
                    if (['lol_champion', 'val_agents', 'osu_beatmap'].includes(slot.type) && usedHeroBlocks.has(b)) return false;
                    return String(b.meta?.metricKey || '').toLowerCase() === slotMetricKey;
                }) || null;
            }
            if (!found && tur === 'osu' && slotMetricKey && OSU_LEGACY_METRIC_MAP[slotMetricKey]) {
                const legacyKey = OSU_LEGACY_METRIC_MAP[slotMetricKey];
                found = pool.find(b => b.type === 'metric' && String(b.meta?.metricKey || '').toLowerCase() === legacyKey) || null;
            }
            if (!found && tur === 'brawlhalla') {
                if (slot.slotId === 'bh_solo') found = pool.find(b => b.meta?.slotId === 'bh_casual_solo' || b.type === 'bh_solo') || null;
                else if (slot.slotId === 'bh_duo') found = pool.find(b => b.meta?.slotId === 'bh_casual_duo' || b.type === 'bh_duo') || null;
            }
            if (!found) {
                found = pool.find(b => {
                    if (b.type !== slot.type) return false;
                    if (['lol_champion', 'val_agents', 'osu_beatmap'].includes(slot.type) && usedHeroBlocks.has(b)) return false;
                    if (slot.type === 'osu_beatmap' && slot.variant && String(b.meta?.variant || '') !== String(slot.variant)) return false;
                    const bQueue = String(b.meta?.queue || '').toLowerCase();
                    if (slotQueue) return bQueue === slotQueue;
                    if (slot.type === 'stat') return String(b.label || '').toLowerCase() === slotLabel;
                    if (slot.type === 'main' && slot.variant) return String(b.meta?.variant || '') === String(slot.variant);
                    return true;
                }) || null;
            }
            if (!found && slot.type === 'rank' && !slotQueue) {
                found = pool.find(b => b.type === 'rank') || null;
            }
            if (found && ['lol_champion', 'val_agents', 'osu_beatmap'].includes(slot.type)) {
                usedHeroBlocks.add(found);
            }

            const baseMeta = {
                ...(found?.meta ? { ...found.meta } : {}),
                slotId: slot.slotId,
                size: slot.size || 'md'
            };
            if (slot.metricKey) baseMeta.metricKey = slot.metricKey;
            // Brawlhalla 1v1 / 2v2: kullanıcı seçtiği ranked/casual görünümünü koru
            if (tur === 'brawlhalla' && (slot.type === 'bh_solo' || slot.type === 'bh_duo')) {
                const prevVar = found?.meta?.variant;
                if (prevVar === 'casual' || prevVar === 'ranked') {
                    baseMeta.variant = prevVar;
                } else if (found?.meta?.slotId === 'bh_casual_solo' || found?.meta?.slotId === 'bh_casual_duo') {
                    baseMeta.variant = 'casual';
                } else {
                    baseMeta.variant = slot.variant || 'ranked';
                }
            } else if (slot.variant) {
                baseMeta.variant = slot.variant;
            }
            if (slot.queue) baseMeta.queue = slot.queue;
            if (slot.extraRow) baseMeta.extraRow = slot.extraRow;
            else delete baseMeta.extraRow;

            const isApiAuto = Boolean(slot.apiAutoShow && found?.source === 'api' && String(found?.value || '').trim() && found.value !== '—');
            const isOptionalExtra = Boolean(slot.optionalExtra && !isApiAuto);
            if (isOptionalExtra) baseMeta.optional = '1';
            else delete baseMeta.optional;

            // Görünürlük kararı: optionalHero ve optionalExtra
            if (isApiAuto) {
                delete baseMeta.hidden;
            } else if (slot.optionalHero) {
                if (resetVisibility) {
                    if (slot.defaultHidden) baseMeta.hidden = '1';
                    else delete baseMeta.hidden;
                } else if (preserveSavedVisibility && !pool.some(b => b.meta?.slotId === slot.slotId)) {
                    baseMeta.hidden = '1';
                } else if (found?.meta?.hidden === '1') {
                    baseMeta.hidden = '1';
                } else if (found?.meta?.hidden === '0') {
                    delete baseMeta.hidden;
                } else if (slot.defaultHidden && !found) {
                    baseMeta.hidden = '1';
                } else {
                    delete baseMeta.hidden;
                }
            } else if (isOptionalExtra) {
                const hasSavedValue = Boolean(found && ((String(found.value || '').trim() && found.value !== '—') || String(found.meta?.link || '').trim()));
                if (resetVisibility) {
                    if (slot.defaultHidden) baseMeta.hidden = '1';
                    else delete baseMeta.hidden;
                } else if (preserveSavedVisibility) {
                    if (found && found.meta?.hidden !== '1') delete baseMeta.hidden;
                    else baseMeta.hidden = '1';
                } else if (found?.meta?.hidden === '1') {
                    baseMeta.hidden = '1';
                } else if (found?.meta?.hidden === '0' || (hasSavedValue && !slot.defaultHidden)) {
                    delete baseMeta.hidden;
                } else if (slot.defaultHidden) {
                    baseMeta.hidden = '1';
                } else {
                    delete baseMeta.hidden;
                }
            } else {
                delete baseMeta.hidden;
            }

            // CS2 Premier hiçbir zaman FACEIT API verisinden beslenmez
            const isPremierSlot = (tur === 'cs2' || tur === 'faceit') && slot.queue === 'premier';
            if (slot.type === 'rank' && slot.variant === 'dual' && !isPremierSlot) {
                const curPeak = !isPh(baseMeta.peakValue) ? baseMeta.peakValue : '';
                if (!curPeak && peakFallback) {
                    const pVal = (peakFallback.type === 'peak' || peakFallback.type === 'metric') ? peakFallback.value : peakFallback.meta?.peakValue;
                    const pSub = (peakFallback.type === 'peak' || peakFallback.type === 'metric') ? (peakFallback.sub || '') : (peakFallback.meta?.peakSub || '');
                    const pSrc = (peakFallback.type === 'peak' || peakFallback.type === 'metric') ? (peakFallback.source || 'manual') : (peakFallback.meta?.peakSource || 'manual');
                    if (!isPh(pVal)) {
                        baseMeta.peakValue = String(pVal).slice(0, 60);
                        if (pSub) baseMeta.peakSub = String(pSub).slice(0, 60);
                        baseMeta.peakSource = pSrc;
                    }
                }
            }

            const out = {
                id: (found?.meta?.slotId === slot.slotId && found?.id) ? found.id : this.createBlockId(slot.type),
                type: slot.type,
                span: slot.span,
                source: (!isPremierSlot && found?.source === 'api') ? 'api' : 'manual',
                label: (slot.labelKey ? _modT(slot.labelKey, slot.label) : slot.label) || found?.label || this.getModuleLabel(slot.type),
                value: isPremierSlot && found?.meta?.queue !== 'premier' ? '' : (found?.value ?? ''),
                ...(found?.sub && !(isPremierSlot && found?.meta?.queue !== 'premier') ? { sub: found.sub } : {}),
                meta: baseMeta
            };

            // Valorant: her afiş satırı tek ajan taşır; eski çoklu ajanı 1. ve 2. satıra böl
            if (slot.type === 'val_agents') {
                let agent = '';
                if (found && Array.isArray(found.meta?.agents) && found.meta.agents[0]) {
                    agent = String(found.meta.agents[0]).trim();
                } else if (slot.slotId === 'val_hero_1' && legacyAgents[0]) {
                    agent = legacyAgents[0];
                } else if (slot.slotId === 'val_hero_2' && legacyAgents[1]) {
                    agent = legacyAgents[1];
                } else if (slot.defaultAgent && !found) {
                    agent = slot.defaultAgent;
                }
                out.meta.agents = agent ? [agent] : [];
                out.value = agent;
            }

            if (slot.type === 'lol_champion' && !out.value) {
                const champId = slot.defaultChamp || 'Morgana';
                const role = slot.defaultRole || 'support';
                const roleMap = { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' };
                out.value = this.formatChampionName ? this.formatChampionName(champId) : champId;
                out.sub = roleMap[role] || role;
                out.meta = { champId, skinNum: '0', role, ...out.meta };
            }

            if (slot.type === 'cs2_weapon' && !out.value) {
                out.value = 'AK-47';
                out.meta = { weapon: 'AK-47', skin: '', playstyle: 'Agresif', ...out.meta };
            }

            if (!out.value && slot.defaultValue && baseMeta.hidden !== '1') {
                out.value = slot.defaultValue;
            }

            return out;
        });

        if (tur === 'osu' && !preserveSavedVisibility) {
            const hasOsuBeatmapData = (b) => Boolean(
                b && b.type === 'osu_beatmap' && (
                    String(b.meta?.beatmapsetId || '').trim()
                    || String(b.meta?.beatmapId || '').trim()
                    || (String(b.value || '').trim() && b.value !== '—')
                )
            );
            const osuMaps = nextBlocks.filter(b => b && b.type === 'osu_beatmap');
            const hiddenFilled = osuMaps.find(b => b.meta?.hidden === '1' && hasOsuBeatmapData(b));
            if (hiddenFilled) {
                delete hiddenFilled.meta.hidden;
                const visibleEmpty = osuMaps.find(b => b !== hiddenFilled && b.meta?.hidden !== '1' && !hasOsuBeatmapData(b));
                if (visibleEmpty) {
                    visibleEmpty.meta = { ...(visibleEmpty.meta || {}), hidden: '1' };
                }
            }
        }

        const maxExtras = typeof this.getMaxExtraRowBlocks === 'function' ? this.getMaxExtraRowBlocks(tur) : 3;
        this._capVisibleExtraRowBlocks(nextBlocks, maxExtras);

        return this.sanitizeBentoBlocks(nextBlocks, { fixedLayout: true, allowDraftHidden: true });
    },

    buildDefaultBlocksForGame(tur) {
        return this.buildDefaultBlocksForItem(tur);
    },

    buildDefaultBlocksForItem(tur) {
        const meta = this.katalogOgesiBul?.(tur) || this.gamingKatalogOgesiBul?.(tur);
        if (Array.isArray(meta?.defaultBlocks) && meta.defaultBlocks.length > 0) {
            return this.sanitizeBentoBlocks(this.sortBlocksByPriority(meta.defaultBlocks.map(b => ({
                ...b,
                id: b.id || this.createBlockId(b.type),
                source: 'manual',
                ...(b.meta ? { meta: { ...b.meta } } : {})
            }))));
        }
        return this.sanitizeBentoBlocks(this.sortBlocksByPriority([
            { id: this.createBlockId('metric'), type: 'metric', span: 3, source: 'manual', label: _modT('bento.mod.rank', 'Gösterge'), value: '', meta: { variant: 'emblem' } },
            { id: this.createBlockId('metric'), type: 'metric', span: 3, source: 'manual', label: _modT('bento.mod.peak', 'Zirve'), value: '', meta: { variant: 'peak' } },
            { id: this.createBlockId('metric'), type: 'metric', span: 2, source: 'manual', label: _modT('bento.mod.stat', 'İstatistik'), value: '', meta: { variant: 'default' } },
            { id: this.createBlockId('note'), type: 'note', span: 6, source: 'manual', label: _modT('bento.mod.note', 'Not'), value: '' }
        ]));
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
            return this.sanitizeBentoBlocks(this.sortBlocksByPriority(generated));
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
