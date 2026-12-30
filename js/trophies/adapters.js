import { AppState } from '../state.js';

const _taT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;
const _taLocale = () => (typeof I18n !== 'undefined' && I18n.getLang?.() === 'en') ? 'en-US' : 'tr-TR';

export const trophiesAdaptersPart = {
ADAPTERS: {
        // 1. MONKEYTYPE (Doğrudan Açık API)
        monkeytype: {
            async fetch(kullanici) {
                const res = await fetch(`https://api.monkeytype.com/users/${encodeURIComponent(kullanici)}/profile`, {
                    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                });
                if (!res.ok) return null;
                const json = await res.json();
                if (!json?.data) return null;
                const pb = json.data.personalBests || {};
                const pickBest = (mode, amount) => {
                    const item = Array.isArray(pb?.[mode]?.[amount]) ? pb[mode][amount][0] : null;
                    if (!item || !item.wpm) return undefined;
                    return [{ wpm: Math.round(item.wpm), acc: Math.round(item.acc || 0) }];
                };
                const time = {};
                for (const k of ['15', '30', '60']) {
                    const v = pickBest('time', k);
                    if (v) time[k] = v;
                }
                const words = {};
                for (const k of ['10', '25', '50']) {
                    const v = pickBest('words', k);
                    if (v) words[k] = v;
                }
                return {
                    personalBests: {
                        ...(Object.keys(time).length ? { time } : {}),
                        ...(Object.keys(words).length ? { words } : {})
                    },
                    typingStats: json.data.typingStats?.completedTests !== undefined
                        ? { completedTests: json.data.typingStats.completedTests }
                        : null,
                    streak: json.data.streak || 0,
                    maxStreak: json.data.maxStreak || 0
                };
            },
            map(d, kullanici) {
                // Mod: 'time' (Saniye) veya 'words' (Kelime)
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'time';
                const isWords = secilenMod === 'words';

                const getBest = (mode, amount) => {
                    const pBests = d?.personalBests || d || {};
                    const arr = pBests?.[mode]?.[amount];
                    const item = Array.isArray(arr) ? arr[0] : null;
                    if (!item || !item.wpm) return { wpm: null, acc: null, raw: null };
                    return { wpm: Math.round(item.wpm), acc: Math.round(item.acc || 0), raw: Math.round(item.raw || item.wpm) };
                };

                // Süre Modları (15s & 30s)
                const t15 = getBest('time', '15');
                const t30 = getBest('time', '30');
                const t60 = getBest('time', '60');

                // Kelime Modları (10w & 25w)
                const w10 = getBest('words', '10');
                const w25 = getBest('words', '25');
                const w50 = getBest('words', '50');

                // Tüm rekorlar içindeki zirve (Peak)
                const allWpms = [t15.wpm, t30.wpm, t60.wpm, w10.wpm, w25.wpm, w50.wpm].filter(Boolean);
                const peakWpm = allWpms.length > 0 ? Math.max(...allWpms) : null;

                // Hero alanı: Saniye modundaysa 15s öncelikli (yoksa 30s), Kelime modundaysa 10w öncelikli (yoksa 25w)
                const heroScore = isWords ? (w10.wpm ? w10 : w25) : (t15.wpm ? t15 : t30);
                const heroLabel = isWords ? _taT('ta.mt.10wLabel', '10 KELİME HIZI') : _taT('ta.mt.15sLabel', '15 SANİYE HIZI');
                const heroVal = heroScore.wpm ? `${heroScore.wpm} WPM` : '—';
                const modeLabel = isWords ? _taT('ta.mt.wordsMode', 'Kelime Modu') : _taT('ta.mt.timeMode', 'Süre Modu');
                const heroSub = heroScore.acc
                    ? _taT('ta.mt.accSub', '%{acc} doğruluk • {mode}').replace('{acc}', String(heroScore.acc)).replace('{mode}', modeLabel)
                    : (isWords ? _taT('ta.mt.wordsTest', 'Kelime Testi') : _taT('ta.mt.timeTest', 'Süre Testi'));

                const tests = d?.typingStats?.completedTests;
                const streak = d?.streak || 0;
                const maxStreak = d?.maxStreak || streak;

                // Alt stat kutuları: Mod'a göre değişen 1. ve 2. kutu
                const stat1 = isWords
                    ? { label: _taT('ta.mt.10w', '10 KELİME'), value: w10.wpm ? `${w10.wpm} WPM` : '—', sub: w10.acc ? _taT('ta.mt.accOnly', '%{acc} doğruluk').replace('{acc}', String(w10.acc)) : _taT('ta.mt.fastWord', 'Hızlı kelime') }
                    : { label: _taT('ta.mt.15s', '15 SANİYE'), value: t15.wpm ? `${t15.wpm} WPM` : '—', sub: t15.acc ? _taT('ta.mt.accOnly', '%{acc} doğruluk').replace('{acc}', String(t15.acc)) : _taT('ta.mt.shortSprint', 'Kısa sprint') };

                const stat2 = isWords
                    ? { label: _taT('ta.mt.25w', '25 KELİME'), value: w25.wpm ? `${w25.wpm} WPM` : '—', sub: w25.acc ? _taT('ta.mt.accOnly', '%{acc} doğruluk').replace('{acc}', String(w25.acc)) : _taT('ta.mt.stdWord', 'Standart kelime') }
                    : { label: _taT('ta.mt.30s', '30 SANİYE'), value: t30.wpm ? `${t30.wpm} WPM` : '—', sub: t30.acc ? _taT('ta.mt.accOnly', '%{acc} doğruluk').replace('{acc}', String(t30.acc)) : _taT('ta.mt.midPace', 'Orta tempo') };

                return {
                    handle: `@${kullanici}`,
                    badge: streak ? _taT('ta.mt.badgeStreak', '🔥 {streak} GÜN').replace('{streak}', String(streak)) : _taT('ta.mt.badgeDefault', 'KLAVYE'),
                    heroLabel,
                    heroValue: heroVal,
                    heroSub,
                    peakLabel: _taT('ta.mt.peakLabel', 'EN YÜKSEK (PEAK)'),
                    peakValue: peakWpm ? `${peakWpm} WPM` : '—',
                    summaryText: heroVal !== '—' ? heroVal : `@${kullanici}`,
                    activeMode: isWords ? 'words' : 'time',
                    modes: [
                        { id: 'time', label: _taT('ta.mt.modeTime', 'Saniye') },
                        { id: 'words', label: _taT('ta.mt.modeWords', 'Kelime') }
                    ],
                    stats: [
                        stat1,
                        stat2,
                        { label: _taT('ta.mt.testsLabel', 'BİTEN TEST'), value: tests !== undefined ? Number(tests).toLocaleString(_taLocale()) : '—', sub: maxStreak ? _taT('ta.mt.maxStreakSub', 'Rekor seri: {max} gün').replace('{max}', String(maxStreak)) : _taT('ta.mt.totalTestsSub', 'Toplam test') },
                        { label: _taT('ta.mt.activeStreakLabel', 'AKTİF SERİ'), value: streak ? _taT('ta.mt.daysUnit', '{n} Gün').replace('{n}', String(streak)) : '—', sub: _taT('ta.mt.dailyHabit', 'Günlük Alışkanlık') }
                    ],
                    profileUrl: `https://monkeytype.com/profile/${encodeURIComponent(kullanici)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const pb = rawData?.personalBests || {};
                const getBest = (mode, amount) => {
                    const item = Array.isArray(pb?.[mode]?.[amount]) ? pb[mode][amount][0] : null;
                    if (!item || !item.wpm) return null;
                    return { wpm: Math.round(item.wpm), acc: item.acc ? Math.round(item.acc) : null };
                };
                const t15 = getBest('time', '15');
                const t30 = getBest('time', '30');
                const t60 = getBest('time', '60');
                const w10 = getBest('words', '10');
                const w25 = getBest('words', '25');
                const w50 = getBest('words', '50');
                const allWpms = [t15?.wpm, t30?.wpm, t60?.wpm, w10?.wpm, w25?.wpm, w50?.wpm].filter(Boolean);
                const peakWpm = allWpms.length ? Math.max(...allWpms) : null;
                const streak = Number(rawData?.streak) || 0;
                const maxStreak = Number(rawData?.maxStreak) || streak;
                const tests = rawData?.typingStats?.completedTests;
                const hasLive = Boolean(peakWpm || streak || tests !== undefined);
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const accSub = (obj) => (obj?.acc ? _taT('ta.mt.accOnly', '%{acc} doğruluk').replace('{acc}', String(obj.acc)) : '');
                if (t15) {
                    blocks.push({ id: 'b_mt_t15', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.15s', '15 SANİYE'), value: `${t15.wpm} WPM`, sub: accSub(t15), meta: { variant: 'emblem', icon: 'keyboard', metricKey: 'time_15' } });
                } else if (!liveOnly && t30) {
                    blocks.push({ id: 'b_mt_t30', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.30s', '30 SANİYE'), value: `${t30.wpm} WPM`, sub: accSub(t30), meta: { variant: 'emblem', icon: 'keyboard', metricKey: 'time_30' } });
                } else if (!liveOnly && snap?.aktif && snap.aktif !== '—') {
                    blocks.push({ id: 'b_mt_t15', type: 'metric', span: 3, source: 'manual', label: _taT('ta.mt.15s', '15 SANİYE'), value: snap.aktif, sub: snap.aktifAlt || '', meta: { variant: 'emblem', icon: 'keyboard', metricKey: 'time_15' } });
                }

                if (peakWpm) {
                    blocks.push({ id: 'b_mt_peak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.peakLabel', 'PEAK WPM'), value: `${peakWpm} WPM`, meta: { variant: 'peak', icon: 'star', metricKey: 'peak_wpm' } });
                } else if (!liveOnly && snap?.peak && snap.peak !== '—') {
                    blocks.push({ id: 'b_mt_peak', type: 'metric', span: 3, source: 'manual', label: _taT('ta.mt.peakLabel', 'PEAK WPM'), value: snap.peak, meta: { variant: 'peak', icon: 'star', metricKey: 'peak_wpm' } });
                }

                if (liveOnly) {
                    if (t30) blocks.push({ id: 'b_mt_t30', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.30s', '30 SANİYE'), value: `${t30.wpm} WPM`, sub: accSub(t30), meta: { variant: 'default', icon: 'bolt', metricKey: 'time_30' } });
                    if (t60) blocks.push({ id: 'b_mt_t60', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.60s', '60 SANİYE'), value: `${t60.wpm} WPM`, sub: accSub(t60), meta: { variant: 'default', icon: 'clock', metricKey: 'time_60' } });
                    if (streak > 0) {
                        blocks.push({ id: 'b_mt_streak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.activeStreakLabel', 'AKTİF SERİ'), value: _taT('ta.mt.daysUnit', '{n} Gün').replace('{n}', String(streak)), sub: maxStreak ? _taT('ta.mt.maxStreakSub', 'Rekor: {max} gün').replace('{max}', String(maxStreak)) : '', meta: { variant: 'default', icon: 'flame', metricKey: 'streak' } });
                    }
                    if (w10) blocks.push({ id: 'b_mt_w10', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.10w', '10 KELİME'), value: `${w10.wpm} WPM`, sub: accSub(w10), meta: { variant: 'default', metricKey: 'words_10' } });
                    if (w25) blocks.push({ id: 'b_mt_w25', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.25w', '25 KELİME'), value: `${w25.wpm} WPM`, sub: accSub(w25), meta: { variant: 'default', metricKey: 'words_25' } });
                    if (w50) blocks.push({ id: 'b_mt_w50', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.50w', '50 KELİME'), value: `${w50.wpm} WPM`, sub: accSub(w50), meta: { variant: 'default', metricKey: 'words_50' } });
                    if (tests !== undefined) blocks.push({ id: 'b_mt_tests', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.testsLabel', 'BİTEN TEST'), value: Number(tests).toLocaleString(_taLocale()), meta: { variant: 'default', icon: 'bar', metricKey: 'tests' } });
                } else {
                    if (t60) {
                        blocks.push({ id: 'b_mt_t60', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.60s', '60 SANİYE'), value: `${t60.wpm} WPM`, sub: accSub(t60), meta: { variant: 'default', icon: 'clock', metricKey: 'time_60' } });
                    } else if (t30 && !blocks.some(b => b.id === 'b_mt_t30')) {
                        blocks.push({ id: 'b_mt_t30', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.30s', '30 SANİYE'), value: `${t30.wpm} WPM`, sub: accSub(t30), meta: { variant: 'default', icon: 'bolt', metricKey: 'time_30' } });
                    }
                    if (streak > 0) {
                        blocks.push({ id: 'b_mt_streak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.activeStreakLabel', 'AKTİF SERİ'), value: _taT('ta.mt.daysUnit', '{n} Gün').replace('{n}', String(streak)), sub: maxStreak ? _taT('ta.mt.maxStreakSub', 'Rekor: {max} gün').replace('{max}', String(maxStreak)) : '', meta: { variant: 'default', icon: 'flame', metricKey: 'streak' } });
                    } else if (tests !== undefined) {
                        blocks.push({ id: 'b_mt_tests', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.testsLabel', 'BİTEN TEST'), value: Number(tests).toLocaleString(_taLocale()), meta: { variant: 'default', icon: 'bar', metricKey: 'tests' } });
                    } else if (t30 && !blocks.some(b => b.id === 'b_mt_t30')) {
                        blocks.push({ id: 'b_mt_t30', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.30s', '30 SANİYE'), value: `${t30.wpm} WPM`, sub: accSub(t30), meta: { variant: 'default', icon: 'bolt', metricKey: 'time_30' } });
                    } else if (w25) {
                        blocks.push({ id: 'b_mt_w25', type: 'metric', span: 3, source: apiSource, label: _taT('ta.mt.25w', '25 KELİME'), value: `${w25.wpm} WPM`, sub: accSub(w25), meta: { variant: 'default', metricKey: 'words_25' } });
                    }
                }

                return blocks;
            }
        },

        // 2. CHESS.COM (Doğrudan Açık Pub API)
        chess: {
            async fetch(kullanici) {
                const clean = String(kullanici).trim().toLowerCase();
                const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(clean)}/stats`, {
                    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                });
                if (!res.ok) return null;
                return await res.json();
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'rapid';

                const rapid = d?.chess_rapid?.last?.rating || null;
                const rapidPeak = d?.chess_rapid?.best?.rating || rapid || null;
                const blitz = d?.chess_blitz?.last?.rating || null;
                const blitzPeak = d?.chess_blitz?.best?.rating || blitz || null;
                const bullet = d?.chess_bullet?.last?.rating || null;
                const bulletPeak = d?.chess_bullet?.best?.rating || bullet || null;
                const puzzlePeak = d?.tactics?.highest?.rating || null;

                // Mod Seçimine göre Hero belirleme
                let heroMode = 'RAPID ELO';
                let heroRating = rapid;
                let activePeak = rapidPeak;
                let modeSub = _taT('ta.chess.rapidSub', '10+ dakikalık standart tempo');

                if (secilenMod === 'blitz') {
                    heroMode = 'BLITZ ELO';
                    heroRating = blitz;
                    activePeak = blitzPeak;
                    modeSub = _taT('ta.chess.blitzSub', '3-5 dakikalık hızlı tempo');
                } else if (secilenMod === 'bullet') {
                    heroMode = 'BULLET ELO';
                    heroRating = bullet;
                    activePeak = bulletPeak;
                    modeSub = _taT('ta.chess.bulletSub', '1-2 dakikalık hiper tempo');
                }

                // Kariyer zirvesi: Tüm modlar içindeki en yüksek best rating
                const peaks = [rapidPeak, blitzPeak, bulletPeak].filter(Boolean);
                const maxPeak = peaks.length > 0 ? Math.max(...peaks) : null;

                // Toplam galibiyet ve kazanma oranı
                const w = (d?.chess_rapid?.record?.win || 0) + (d?.chess_blitz?.record?.win || 0) + (d?.chess_bullet?.record?.win || 0);
                const l = (d?.chess_rapid?.record?.loss || 0) + (d?.chess_blitz?.record?.loss || 0) + (d?.chess_bullet?.record?.loss || 0);
                const dr = (d?.chess_rapid?.record?.draw || 0) + (d?.chess_blitz?.record?.draw || 0) + (d?.chess_bullet?.record?.draw || 0);
                const totalGames = w + l + dr;
                const winRate = totalGames > 0 ? Math.round((w / totalGames) * 100) : null;

                return {
                    handle: `@${kullanici}`,
                    badge: d?.fide ? `FIDE ${d.fide}` : 'CHESS.COM',
                    heroLabel: heroMode,
                    heroValue: heroRating ? `${heroRating} ELO` : '—',
                    heroSub: activePeak ? _taT('ta.chess.peakPrefix', 'Zirve: {val} • {sub}').replace('{val}', String(activePeak)).replace('{sub}', modeSub) : modeSub,
                    peakLabel: _taT('ta.chess.careerPeak', 'KARİYER ZİRVESİ'),
                    peakValue: maxPeak ? `${maxPeak} ELO` : '—',
                    summaryText: heroRating ? `${heroRating} ELO` : `@${kullanici}`,
                    activeMode: secilenMod,
                    modes: [
                        { id: 'rapid', label: 'Rapid' },
                        { id: 'blitz', label: 'Blitz' },
                        { id: 'bullet', label: 'Bullet' }
                    ],
                    stats: [
                        { label: 'RAPID ELO', value: rapid ? `${rapid} ELO` : '—', sub: rapidPeak ? `Peak: ${rapidPeak}` : _taT('ta.chess.rapidTempo', '10m+ Tempo') },
                        { label: 'BLITZ ELO', value: blitz ? `${blitz} ELO` : '—', sub: blitzPeak ? `Peak: ${blitzPeak}` : _taT('ta.chess.blitzTempo', '3m-5m Tempo') },
                        { label: 'BULLET ELO', value: bullet ? `${bullet} ELO` : '—', sub: bulletPeak ? `Peak: ${bulletPeak}` : _taT('ta.chess.bulletTempo', '1m-2m Tempo') },
                        { label: _taT('ta.chess.winsLabel', 'GALİBİYET'), value: totalGames > 0 ? `${w.toLocaleString(_taLocale())}` : (puzzlePeak ? `${puzzlePeak}` : '—'), sub: winRate !== null ? _taT('ta.chess.winRateSub', '%{wr} kazanma ({total} maç)').replace('{wr}', String(winRate)).replace('{total}', String(totalGames)) : _taT('ta.chess.puzzlePeak', 'Taktik Zirvesi') }
                    ],
                    profileUrl: `https://www.chess.com/member/${encodeURIComponent(kullanici)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const rapid = rawData?.chess_rapid?.last?.rating || null;
                const rapidPeak = rawData?.chess_rapid?.best?.rating || null;
                const blitz = rawData?.chess_blitz?.last?.rating || null;
                const blitzPeak = rawData?.chess_blitz?.best?.rating || null;
                const bullet = rawData?.chess_bullet?.last?.rating || null;
                const bulletPeak = rawData?.chess_bullet?.best?.rating || null;
                const puzzlePeak = rawData?.tactics?.highest?.rating || null;
                const peaks = [rapidPeak, blitzPeak, bulletPeak, rapid, blitz, bullet].filter(Boolean);
                const maxPeak = peaks.length ? Math.max(...peaks) : null;
                const w = (rawData?.chess_rapid?.record?.win || 0) + (rawData?.chess_blitz?.record?.win || 0) + (rawData?.chess_bullet?.record?.win || 0);
                const l = (rawData?.chess_rapid?.record?.loss || 0) + (rawData?.chess_blitz?.record?.loss || 0) + (rawData?.chess_bullet?.record?.loss || 0);
                const dr = (rawData?.chess_rapid?.record?.draw || 0) + (rawData?.chess_blitz?.record?.draw || 0) + (rawData?.chess_bullet?.record?.draw || 0);
                const totalGames = w + l + dr;
                const winRate = totalGames > 0 ? Math.round((w / totalGames) * 100) : null;
                const hasLive = Boolean(rapid || blitz || bullet || puzzlePeak || totalGames > 0);
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                if (rapid) {
                    blocks.push({ id: 'b_chess_rapid', type: 'metric', span: 3, source: apiSource, label: 'RAPID', value: `${rapid} ELO`, sub: rapidPeak ? `Peak: ${rapidPeak}` : '', meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } });
                } else if (!liveOnly && snap?.aktif && snap.aktif !== '—') {
                    blocks.push({ id: 'b_chess_rapid', type: 'metric', span: 3, source: 'manual', label: 'RAPID', value: snap.aktif, meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } });
                }

                if (maxPeak) {
                    blocks.push({ id: 'b_chess_peak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.chess.careerPeak', 'KARİYER ZİRVESİ'), value: `${maxPeak} ELO`, meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } });
                } else if (!liveOnly && snap?.peak && snap.peak !== '—') {
                    blocks.push({ id: 'b_chess_peak', type: 'metric', span: 3, source: 'manual', label: _taT('ta.chess.careerPeak', 'KARİYER ZİRVESİ'), value: snap.peak, meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } });
                }

                if (liveOnly) {
                    if (blitz) blocks.push({ id: 'b_chess_blitz', type: 'metric', span: 3, source: apiSource, label: 'BLITZ', value: `${blitz} ELO`, sub: blitzPeak ? `Peak: ${blitzPeak}` : '', meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } });
                    if (bullet) blocks.push({ id: 'b_chess_bullet', type: 'metric', span: 3, source: apiSource, label: 'BULLET', value: `${bullet} ELO`, sub: bulletPeak ? `Peak: ${bulletPeak}` : '', meta: { variant: 'default', icon: 'bolt', metricKey: 'bullet' } });
                    if (totalGames > 0) {
                        blocks.push({ id: 'b_chess_wins', type: 'metric', span: 3, source: apiSource, label: _taT('ta.chess.winsLabel', 'GALİBİYET'), value: w.toLocaleString(_taLocale()), sub: winRate !== null ? `%${winRate} WR` : '', meta: { variant: 'default', icon: 'trophy', metricKey: 'wins' } });
                    }
                    if (puzzlePeak) {
                        blocks.push({ id: 'b_chess_puzzle', type: 'metric', span: 3, source: apiSource, label: 'PUZZLE', value: String(puzzlePeak), meta: { variant: 'default', icon: 'target', metricKey: 'puzzle' } });
                    }
                    if (rawData?.fide) {
                        blocks.push({ id: 'b_chess_fide', type: 'metric', span: 3, source: apiSource, label: 'FIDE', value: String(rawData.fide), meta: { variant: 'default', icon: 'trophy', metricKey: 'fide' } });
                    }
                } else {
                    if (blitz) {
                        blocks.push({ id: 'b_chess_blitz', type: 'metric', span: 3, source: apiSource, label: 'BLITZ', value: `${blitz} ELO`, sub: blitzPeak ? `Peak: ${blitzPeak}` : '', meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } });
                    } else if (bullet) {
                        blocks.push({ id: 'b_chess_bullet', type: 'metric', span: 3, source: apiSource, label: 'BULLET', value: `${bullet} ELO`, sub: bulletPeak ? `Peak: ${bulletPeak}` : '', meta: { variant: 'default', icon: 'bolt', metricKey: 'bullet' } });
                    }
                    if (totalGames > 0) {
                        blocks.push({ id: 'b_chess_wins', type: 'metric', span: 3, source: apiSource, label: _taT('ta.chess.winsLabel', 'GALİBİYET'), value: w.toLocaleString(_taLocale()), sub: winRate !== null ? `%${winRate} WR` : '', meta: { variant: 'default', icon: 'trophy', metricKey: 'wins' } });
                    } else if (puzzlePeak) {
                        blocks.push({ id: 'b_chess_puzzle', type: 'metric', span: 3, source: apiSource, label: 'PUZZLE', value: String(puzzlePeak), meta: { variant: 'default', icon: 'target', metricKey: 'puzzle' } });
                    }
                }
                return blocks;
            }
        },

        // 2.1 LICHESS (Doğrudan Açık REST API - Sıfır Auth)
        lichess: {
            async fetch(kullanici) {
                const clean = String(kullanici).trim().toLowerCase().replace(/^@/, '');
                try {
                    const res = await fetch(`https://lichess.org/api/user/${encodeURIComponent(clean)}`, {
                        signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
                    });
                    if (!res.ok) return null;
                    return await res.json();
                } catch {
                    return null;
                }
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'rapid';
                const clean = String(kullanici).trim().replace(/^@/, '');
                const perfs = d?.perfs || {};
                const rapid = perfs.rapid?.rating || null;
                const blitz = perfs.blitz?.rating || null;
                const bullet = perfs.bullet?.rating || null;
                const puzzle = perfs.puzzle?.rating || null;

                let heroMode = 'RAPID ELO';
                let heroRating = rapid;
                let modeSub = _taT('ta.lichess.rapidSub', 'Standart Lichess Modu');

                if (secilenMod === 'blitz') {
                    heroMode = 'BLITZ ELO';
                    heroRating = blitz;
                    modeSub = _taT('ta.lichess.blitzSub', 'Hızlı Blitz Modu');
                } else if (secilenMod === 'bullet') {
                    heroMode = 'BULLET ELO';
                    heroRating = bullet;
                    modeSub = _taT('ta.lichess.bulletSub', 'Yıldırım Bullet Modu');
                }

                const ratings = [rapid, blitz, bullet].filter(Boolean);
                const maxRating = ratings.length > 0 ? Math.max(...ratings) : null;
                const totalGames = d?.count?.all || 0;

                return {
                    handle: `@${d?.username || clean}`,
                    badge: d?.title ? `${d.title} • LICHESS` : 'LICHESS',
                    heroLabel: heroMode,
                    heroValue: heroRating ? `${heroRating} ELO` : '—',
                    heroSub: modeSub,
                    peakLabel: _taT('ta.lichess.highest', 'EN YÜKSEK'),
                    peakValue: maxRating ? `${maxRating} ELO` : '—',
                    summaryText: heroRating ? `${heroRating} ELO` : `@${clean}`,
                    activeMode: secilenMod,
                    modes: [
                        { id: 'rapid', label: 'Rapid' },
                        { id: 'blitz', label: 'Blitz' },
                        { id: 'bullet', label: 'Bullet' }
                    ],
                    stats: [
                        { label: 'RAPID ELO', value: rapid ? `${rapid} ELO` : '—', sub: perfs.rapid?.games ? _taT('ta.lichess.matchesSub', '{n} maç').replace('{n}', String(perfs.rapid.games)) : _taT('ta.lichess.ranked', 'Dereceli') },
                        { label: 'BLITZ ELO', value: blitz ? `${blitz} ELO` : '—', sub: perfs.blitz?.games ? _taT('ta.lichess.matchesSub', '{n} maç').replace('{n}', String(perfs.blitz.games)) : _taT('ta.lichess.ranked', 'Dereceli') },
                        { label: 'BULLET ELO', value: bullet ? `${bullet} ELO` : '—', sub: perfs.bullet?.games ? _taT('ta.lichess.matchesSub', '{n} maç').replace('{n}', String(perfs.bullet.games)) : _taT('ta.lichess.ranked', 'Dereceli') },
                        { label: _taT('ta.lichess.puzzleLabel', 'BULMACA (PUZZLE)'), value: puzzle ? `${puzzle}` : '—', sub: totalGames > 0 ? _taT('ta.lichess.playedSub', '{n} maç oynandı').replace('{n}', String(totalGames)) : _taT('ta.lichess.tactics', 'Taktik') }
                    ],
                    profileUrl: `https://lichess.org/@/${encodeURIComponent(d?.username || clean)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const perfs = rawData?.perfs || {};
                const rapid = perfs.rapid?.rating || null;
                const blitz = perfs.blitz?.rating || null;
                const bullet = perfs.bullet?.rating || null;
                const puzzle = perfs.puzzle?.rating || null;
                const ratings = [rapid, blitz, bullet].filter(Boolean);
                const maxRating = ratings.length ? Math.max(...ratings) : null;
                const hasLive = Boolean(rapid || blitz || bullet || puzzle);
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const liMatches = (n) => (n ? _taT('ta.lichess.matchesSub', '{n} maç').replace('{n}', String(n)) : '');
                if (rapid) {
                    blocks.push({ id: 'b_li_rapid', type: 'metric', span: 3, source: apiSource, label: 'RAPID', value: `${rapid} ELO`, sub: liMatches(perfs.rapid?.games), meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } });
                } else if (!liveOnly && snap?.aktif && snap.aktif !== '—') {
                    blocks.push({ id: 'b_li_rapid', type: 'metric', span: 3, source: 'manual', label: 'RAPID', value: snap.aktif, meta: { variant: 'emblem', icon: 'chess', metricKey: 'rapid' } });
                }

                if (maxRating) {
                    blocks.push({ id: 'b_li_peak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.lichess.highest', 'EN YÜKSEK'), value: `${maxRating} ELO`, meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } });
                } else if (!liveOnly && snap?.peak && snap.peak !== '—') {
                    blocks.push({ id: 'b_li_peak', type: 'metric', span: 3, source: 'manual', label: _taT('ta.lichess.highest', 'EN YÜKSEK'), value: snap.peak, meta: { variant: 'peak', icon: 'star', metricKey: 'peak' } });
                }

                if (liveOnly) {
                    if (blitz) blocks.push({ id: 'b_li_blitz', type: 'metric', span: 3, source: apiSource, label: 'BLITZ', value: `${blitz} ELO`, sub: liMatches(perfs.blitz?.games), meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } });
                    if (bullet) blocks.push({ id: 'b_li_bullet', type: 'metric', span: 3, source: apiSource, label: 'BULLET', value: `${bullet} ELO`, sub: liMatches(perfs.bullet?.games), meta: { variant: 'default', icon: 'bolt', metricKey: 'bullet' } });
                    if (puzzle) blocks.push({ id: 'b_li_puzzle', type: 'metric', span: 3, source: apiSource, label: 'PUZZLE', value: String(puzzle), meta: { variant: 'default', icon: 'target', metricKey: 'puzzle' } });
                    if (rawData?.count?.all > 0) {
                        blocks.push({ id: 'b_li_games', type: 'metric', span: 3, source: apiSource, label: _taT('ta.lichess.totalGames', 'TOPLAM MAÇ'), value: Number(rawData.count.all).toLocaleString(_taLocale()), meta: { variant: 'default', icon: 'bar', metricKey: 'total_games' } });
                    }
                    if (rawData?.title) {
                        blocks.push({ id: 'b_li_title', type: 'metric', span: 3, source: apiSource, label: _taT('ta.lichess.titleLabel', 'ÜNVAN'), value: String(rawData.title), meta: { variant: 'default', icon: 'trophy', metricKey: 'title' } });
                    }
                } else {
                    if (blitz) {
                        blocks.push({ id: 'b_li_blitz', type: 'metric', span: 3, source: apiSource, label: 'BLITZ', value: `${blitz} ELO`, sub: liMatches(perfs.blitz?.games), meta: { variant: 'default', icon: 'bolt', metricKey: 'blitz' } });
                    } else if (bullet) {
                        blocks.push({ id: 'b_li_bullet', type: 'metric', span: 3, source: apiSource, label: 'BULLET', value: `${bullet} ELO`, sub: liMatches(perfs.bullet?.games), meta: { variant: 'default', icon: 'bolt', metricKey: 'bullet' } });
                    }
                    if (puzzle) {
                        blocks.push({ id: 'b_li_puzzle', type: 'metric', span: 3, source: apiSource, label: 'PUZZLE', value: String(puzzle), meta: { variant: 'default', icon: 'target', metricKey: 'puzzle' } });
                    } else if (bullet && !blocks.some(b => b.id === 'b_li_bullet')) {
                        blocks.push({ id: 'b_li_bullet', type: 'metric', span: 3, source: apiSource, label: 'BULLET', value: `${bullet} ELO`, sub: liMatches(perfs.bullet?.games), meta: { variant: 'default', icon: 'bolt', metricKey: 'bullet' } });
                    }
                }
                return blocks;
            }
        },

        // 3. CS2 & FACEIT (Evrensel Counter-Strike Motoru)
        cs2: {
            async fetch(kullanici) {
                const nick = String(kullanici).trim();
                const url = `https://www.faceit.com/api/users/v1/nicknames/${encodeURIComponent(nick)}`;
                const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                const payload = json?.payload || null;
                if (payload?.id) {
                    try {
                        const sUrl = `https://www.faceit.com/api/stats/v1/stats/users/${encodeURIComponent(payload.id)}/games/cs2`;
                        const sJson = await TrophiesManager.fetchJsonWithCorsFallback(sUrl);
                        const lt = sJson?.lifetime || {};
                        payload.kd = lt.k5 || lt['Average K/D Ratio'] || null;
                        payload.hs = lt.k8 || lt['Average Headshots %'] || null;
                        payload.winrate = lt.k6 || lt['Win Rate %'] || null;
                        payload.matches = lt.m1 || lt['Matches'] || null;
                    } catch {}
                }
                return payload;
            },
            map(d, kullanici) {
                const secilenMod = d?.secilenKuyruk || d?.kuyruk || 'faceit';
                const cs2 = d?.games?.cs2 || d?.games?.csgo || null;
                const parseBoundedInt = (val, min, max) => {
                    if (val === null || val === undefined || val === '') return null;
                    const parsed = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
                    if (!Number.isFinite(parsed)) return null;
                    const intVal = Math.trunc(parsed);
                    if (min !== null && intVal < min) return null;
                    if (max !== null && intVal > max) return null;
                    return intVal;
                };
                const elo = parseBoundedInt(d?.elo ?? cs2?.faceit_elo, 1, null);
                const lvl = parseBoundedInt(d?.level ?? cs2?.skill_level, 1, 10);
                const region = (d?.country || d?.region || cs2?.region || 'EU').toUpperCase();
                const nick = d?.nickname || d?.name || kullanici;

                const premierRaw = (d?.premierPeak || d?.premierRating) ? String(d.premierPeak || d.premierRating).trim() : '';
                const premierNum = premierRaw ? parseInt(premierRaw.replace(/[^\d]/g, ''), 10) : 0;
                const premierFormatted = premierNum ? premierNum.toLocaleString('en-US') : premierRaw;

                const faceitPeakRaw = d?.faceitPeak ? parseInt(String(d.faceitPeak).replace(/[^\d]/g, ''), 10) : null;
                const faceitPeak = (Number.isFinite(faceitPeakRaw) && faceitPeakRaw > 0) ? faceitPeakRaw : (elo || null);
                const faceitPeakLevel = faceitPeak ? (TrophiesManager.getFaceitLevelFromElo(faceitPeak) || lvl) : lvl;

                const kd = d?.kd ? String(d.kd).trim() : null;
                const hsRaw = d?.hs ? String(d.hs).replace(/%/g, '').trim() : null;
                const wrRaw = d?.winrate ? String(d.winrate).replace(/%/g, '').trim() : null;
                const matches = d?.matches ? String(d.matches).trim() : null;

                const playstyle = d?.playstyle || d?.rol || _taT('trophies.playstyle.aggressive', 'Agresif');
                const silah = d?.silah || 'AK-47';
                const skin = d?.skin || '';
                const skinRarityColor = TrophiesManager.sanitizeHexColor(d?.skinRarityColor);
                const silahGorsel = TrophiesManager.sanitizeHttpsUrl(d?.silahGorsel) || TrophiesManager.getCS2WeaponImage(silah);

                const isPremier = secilenMod === 'premier' && Boolean(premierFormatted);
                const heroLabel = isPremier ? 'PREMIER CS RATING' : 'FACEIT ELO';
                const heroValue = isPremier ? premierFormatted : (elo ? `${elo} ELO` : (lvl ? `Level ${lvl}` : _taT('ta.cs2.faceitActive', 'FACEIT Aktif')));
                const heroSub = isPremier ? 'Valve Premier' : (lvl ? `Level ${lvl} • FACEIT` : 'FACEIT Matchmaking');
                const peakLabel = isPremier ? 'PREMIER PEAK' : 'FACEIT PEAK';
                const peakValue = isPremier ? premierFormatted : (faceitPeak ? `${faceitPeak} ELO` : (lvl ? `Level ${lvl}` : '—'));

                return {
                    handle: nick,
                    badge: `FACEIT • ${region}`,
                    region,
                    level: lvl,
                    elo,
                    faceitPeak,
                    faceitPeakLevel,
                    premierPeak: premierFormatted || null,
                    premierRating: premierFormatted || null,
                    kd,
                    hs: hsRaw,
                    winrate: wrRaw,
                    matches,
                    playstyle,
                    silah,
                    skin,
                    skinRarityColor,
                    silahGorsel,
                    heroLabel,
                    heroValue,
                    heroSub,
                    peakLabel,
                    peakValue,
                    summaryText: elo ? `Lvl ${lvl || '?'} • ${elo} ELO` : (premierFormatted ? `${premierFormatted} CS Rating` : nick),
                    activeMode: secilenMod,
                    stats: [
                        { label: 'FACEIT', value: elo ? `${elo} ELO` : '—', sub: lvl ? `Level ${lvl} / 10` : _taT('ta.cs2.competitive', 'Rekabetçi') },
                        { label: _taT('ta.cs2.kdLabel', 'K/D ORANI'), value: kd || '—', sub: matches ? _taT('ta.cs2.matchesSub', '{n} Maç').replace('{n}', matches) : _taT('ta.cs2.average', 'Ortalama') },
                        { label: 'HEADSHOT', value: hsRaw ? `%${hsRaw}` : '—', sub: _taT('ta.cs2.accuracySub', 'İsabet Oranı') }
                    ],
                    profileUrl: `https://www.faceit.com/en/players/${encodeURIComponent(nick)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const isPlaceholder = (v) => !v || v === '—' || v === 'Profil Bağlı' || v === 'Profile Linked' || v === 'FACEIT' || v === 'CS2' || v === 'Belirtilmedi' || String(v).includes('Derecesiz') || String(v).includes('Unranked');
                const hasLive = Boolean(rawData && (rawData.elo || rawData.level || rawData.kd || rawData.hs || rawData.winrate || rawData.nickname));
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const activeRank = mapped?.elo
                    ? `${mapped.elo} ELO`
                    : (mapped?.level ? `Level ${mapped.level}` : (!isPlaceholder(snap?.aktif) ? snap.aktif : ''));
                if (activeRank || !liveOnly) {
                    blocks.push({
                        id: 'b_cs2_faceit',
                        type: 'rank',
                        span: 3,
                        source: (mapped?.elo || mapped?.level) ? apiSource : 'manual',
                        label: 'FACEIT',
                        value: activeRank || '—',
                        sub: mapped?.level ? `Level ${mapped.level} / 10` : '',
                        meta: { queue: 'faceit' }
                    });
                }

                const peakVal = mapped?.faceitPeak
                    ? `${mapped.faceitPeak} ELO`
                    : (mapped?.premierPeak
                        ? `${mapped.premierPeak} CS`
                        : (!isPlaceholder(snap?.peak) ? snap.peak : ''));
                if (peakVal || !liveOnly) {
                    blocks.push({
                        id: 'b_cs2_peak',
                        type: 'peak',
                        span: 3,
                        source: (snap?.faceitPeak || snap?.premierPeak) ? 'manual' : apiSource,
                        label: mapped?.premierPeak && !mapped?.faceitPeak ? 'Premier Peak' : _taT('bento.mod.peak', 'Zirve'),
                        value: peakVal || '—',
                        sub: (mapped?.faceitPeak && mapped?.premierPeak) ? `Premier: ${mapped.premierPeak}` : ''
                    });
                }

                if (mapped?.kd || !liveOnly) {
                    blocks.push({ id: 'b_cs2_kd', type: 'stat', span: 2, source: mapped?.kd ? apiSource : 'manual', label: 'K/D', value: mapped?.kd || '—' });
                }
                if (mapped?.hs || !liveOnly) {
                    blocks.push({ id: 'b_cs2_hs', type: 'stat', span: 2, source: mapped?.hs ? apiSource : 'manual', label: 'HS %', value: mapped?.hs ? `%${mapped.hs}` : '—' });
                }
                if (mapped?.winrate || !liveOnly) {
                    blocks.push({ id: 'b_cs2_wr', type: 'stat', span: 2, source: mapped?.winrate ? apiSource : 'manual', label: 'Winrate', value: mapped?.winrate ? `%${mapped.winrate}` : '—' });
                }

                if (!liveOnly) {
                    const weapon = snap?.silah || mapped?.silah || 'AK-47';
                    const skin = snap?.skin || mapped?.skin || '';
                    const image = TrophiesManager.sanitizeHttpsUrl(snap?.silahGorsel || mapped?.silahGorsel || '') || TrophiesManager.getCS2WeaponImage(weapon);
                    const rarityColor = TrophiesManager.sanitizeHexColor(snap?.skinRarityColor || mapped?.skinRarityColor || '');
                    const playstyle = snap?.playstyle || snap?.rol || mapped?.playstyle || '';
                    blocks.push({
                        id: 'b_cs2_weapon',
                        type: 'cs2_weapon',
                        span: 6,
                        source: 'manual',
                        label: _taT('trophies.cs2.favWeapon', 'Favori Silah'),
                        value: weapon,
                        sub: skin,
                        meta: {
                            weapon,
                            ...(skin ? { skin } : {}),
                            ...(image ? { image } : {}),
                            ...(rarityColor ? { rarityColor } : {}),
                            ...(playstyle ? { playstyle } : {})
                        }
                    });
                }

                return blocks;
            }
        },

        // Geriye dönük uyumluluk için faceit adaptörü cs2 motoruna yönlendirir
        faceit: {
            async fetch(kullanici) {
                return await TrophiesManager.ADAPTERS.cs2.fetch(kullanici);
            },
            map(d, kullanici) {
                return TrophiesManager.ADAPTERS.cs2.map(d, kullanici);
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                return TrophiesManager.ADAPTERS.cs2.toBlocks(mapped, rawData, snap, liveOnly);
            }
        },

        // 5. VALORANT (Edge Function veya HenrikDev v2 API)
        valorant: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                if (!parsed.name || !parsed.tag) return null;
                const url = `https://api.henrikdev.xyz/valorant/v2/mmr/${parsed.valRegion}/${encodeURIComponent(parsed.name)}/${encodeURIComponent(parsed.tag)}`;
                const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                return json?.data || null;
            },
            map(d, kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                // Hem Edge Function formatı ({ currentRank, currentRR, peakRank, elo })
                // hem de doğrudan HenrikDev API formatı ({ current_data, highest_rank })
                const curTier = d?.currentRank || d?.current_data?.currenttierpatched || null;
                const rr = d?.currentRR !== undefined ? d.currentRR : d?.current_data?.ranking_in_tier;
                const mmr = d?.elo !== undefined ? d.elo : (d?.current_data?.elo || null);
                const lastChange = d?.current_data?.mmr_change_to_last_game;
                const peakTier = d?.peakRank || d?.highest_rank?.patched_tier || curTier || null;
                const peakSeason = d?.peakSeason || (d?.highest_rank?.season ? d.highest_rank.season.toUpperCase() : null);

                const riotLinked = _taT('ta.val.riotLinked', 'Riot ID Bağlı');
                const tierWithRr = curTier ? (rr !== undefined && rr !== null ? `${curTier} (${rr} RR)` : curTier) : riotLinked;

                return {
                    handle: parsed.full,
                    badge: `${(d?.region || parsed.valRegion).toUpperCase()} • RIOT`,
                    region: (d?.region || parsed.displayRegion || parsed.valRegion || 'EU').toUpperCase(),
                    rr: (rr !== undefined && rr !== null) ? rr : null,
                    winrate: d?.winrate || null,
                    agents: [
                        d?.ajan1 || '',
                        d?.ajan2 || '',
                        d?.ajan3 || ''
                    ],
                    heroLabel: _taT('ta.val.heroLabel', 'GÜNCEL KADEME (RANK)'),
                    heroValue: curTier || riotLinked,
                    heroSub: rr !== undefined && rr !== null ? `${rr} RR` : _taT('ta.val.comp', 'Valorant Rekabetçi'),
                    peakLabel: _taT('ta.val.careerPeak', 'KARİYER ZİRVESİ'),
                    peakValue: peakTier || `#${parsed.tag}`,
                    summaryText: curTier ? `${curTier}${rr !== undefined ? ` (${rr} RR)` : ''}` : parsed.full,
                    stats: [
                        { label: _taT('ta.val.rrLabel', 'KADEME PUANI'), value: rr !== undefined && rr !== null ? `${rr} RR` : '—', sub: curTier || _taT('ta.val.compMode', 'Rekabetçi Mod') },
                        { label: _taT('ta.val.careerPeak', 'KARİYER ZİRVESİ'), value: peakTier || '—', sub: peakSeason ? _taT('ta.val.seasonPrefix', 'Sezon: {s}').replace('{s}', peakSeason) : _taT('ta.val.allTime', 'Tüm Zamanlar') },
                        { label: _taT('ta.val.mmrLabel', 'TOPLAM MMR / ELO'), value: mmr ? `${mmr}` : '—', sub: _taT('ta.val.mmrSub', 'Eşleştirme Puanı') },
                        { label: _taT('ta.val.lastChangeLabel', 'SON MAÇ DEĞİŞİMİ'), value: lastChange !== undefined && lastChange !== null ? `${lastChange > 0 ? '+' : ''}${lastChange} RR` : (d?.region || parsed.displayRegion), sub: _taT('ta.val.compUpdate', 'Rekabetçi Güncelleme') }
                    ],
                    profileUrl: `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(parsed.full)}/overview`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const isPlaceholder = (v) => !v || v === '—' || String(v).includes('Riot ID Bağlı') || String(v).includes('Riot Linked') || String(v).includes('Derecesiz') || String(v).includes('Unranked') || String(v).startsWith('#');
                const hasLive = Boolean(rawData && (rawData.currentRank || rawData.current_data || rawData.peakRank || rawData.highest_rank));
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const curRank = !isPlaceholder(mapped?.heroValue) ? mapped.heroValue : (!isPlaceholder(snap?.aktif) ? snap.aktif : '');
                if (curRank || !liveOnly) {
                    blocks.push({
                        id: 'b_val_rank',
                        type: 'rank',
                        span: 3,
                        source: (hasLive && !isPlaceholder(mapped?.heroValue)) ? 'api' : 'manual',
                        label: _taT('bento.mod.rank', 'Derece'),
                        value: curRank || '—',
                        sub: (mapped?.rr !== undefined && mapped?.rr !== null) ? `${mapped.rr} RR` : (snap?.aktifAlt && !isPlaceholder(snap.aktifAlt) ? snap.aktifAlt : '')
                    });
                }

                const peakVal = !isPlaceholder(mapped?.peakValue) ? mapped.peakValue : (!isPlaceholder(snap?.peak) ? snap.peak : '');
                if (peakVal || !liveOnly) {
                    blocks.push({
                        id: 'b_val_peak',
                        type: 'peak',
                        span: 3,
                        source: (hasLive && !isPlaceholder(mapped?.peakValue)) ? 'api' : 'manual',
                        label: _taT('bento.mod.peak', 'Zirve'),
                        value: peakVal || '—'
                    });
                }

                if (mapped?.winrate && liveOnly === false) {
                    blocks.push({
                        id: 'b_val_wr',
                        type: 'stat',
                        span: 3,
                        source: apiSource,
                        label: 'Winrate',
                        value: `%${String(mapped.winrate).replace(/%/g, '').trim()}`
                    });
                }

                if (!liveOnly) {
                    const rawAgents = Array.isArray(mapped?.agents) ? mapped.agents : [snap?.ajan1, snap?.ajan2, snap?.ajan3];
                    const agents = rawAgents.map(a => String(a || '').trim()).filter(Boolean).slice(0, 3);
                    blocks.push({
                        id: 'b_val_agents',
                        type: 'val_agents',
                        span: 6,
                        source: 'manual',
                        label: _taT('bento.mod.val_agents', 'Vitrin Ajanları'),
                        value: agents.join(', '),
                        meta: { agents }
                    });
                }

                return blocks;
            }
        },

        // 6. LEAGUE OF LEGENDS (Riot ID -> Tek/Çift & Esnek Ayrımı)
        lol: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                return { parsed };
            },
            map(d, kullanici) {
                const parsed = d?.parsed || TrophiesManager.parseRiotId(kullanici);
                const region = d?.region || parsed.displayRegion || 'TR';

                // Solo ve Flex verileri
                const solo = d?.solo || (d?.activeQueue === 'solo' ? d : null);
                const flex = d?.flex || (d?.activeQueue === 'flex' ? d : null);

                // Kullanıcının tercihi (snap.secilenKuyruk) veya otomatik öncelik
                const secilen = d?.secilenKuyruk || d?.kuyruk || (solo?.tier ? 'solo' : (flex?.tier ? 'flex' : 'solo'));
                const activeQueue = (secilen === 'flex' && flex) ? flex : (solo || flex || d);
                const isFlex = secilen === 'flex' && Boolean(flex);

                const unrankedFull = _taT('ta.lol.unrankedFull', 'Derecesiz (Unranked)');
                const unrankedShort = _taT('ta.lol.unranked', 'Derecesiz');
                const displayRank = activeQueue?.tier || d?.tier || unrankedFull;
                const lp = activeQueue?.lp || d?.lp || null;
                const wr = activeQueue?.winrate || d?.winrate || null;
                const peak = d?.peak || (displayRank !== unrankedFull ? displayRank : `#${parsed.tag}`);

                // Stat kutucuklarında hem Solo hem Flex aynı anda sergilenir!
                const soloText = solo?.tier ? `${solo.tier}${solo.lp ? ` (${solo.lp})` : ''}` : unrankedShort;
                const flexText = flex?.tier ? `${flex.tier}${flex.lp ? ` (${flex.lp})` : ''}` : unrankedShort;

                // Şampiyon, kostüm ve rol bilgisi (varsayılan Morgana - Destek)
                const sampiyonId = d?.sampiyon || 'Morgana';
                const sampiyonGosterim = TrophiesManager.formatChampionName(sampiyonId);
                const kostumNo = Number(d?.kostumNo || 0);
                const rol = d?.rol || 'support';
                const rolEtiketMap = {
                    top: 'Top',
                    jungle: 'Jungle',
                    mid: 'Mid',
                    adc: 'ADC',
                    support: 'Support'
                };
                const rolEtiket = rolEtiketMap[rol.toLowerCase()] || 'Support';

                // DDragon dikey kart görseli (Loading Screen Art)
                const champLoadingUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${encodeURIComponent(sampiyonId)}_${kostumNo}.jpg`;

                // Rank amblemi
                const rankEmblemUrl = TrophiesManager.getRankEmblemUrl('lol', displayRank);

                // Win rate temizleme (çift yüzdeyi önlemek için)
                let cleanWr = '56';
                if (wr && wr !== '—') {
                    cleanWr = String(wr).replace(/%/g, '').trim();
                } else if (activeQueue?.winrate && activeQueue.winrate !== '—') {
                    cleanWr = String(activeQueue.winrate).replace(/%/g, '').trim();
                }

                return {
                    handle: parsed.full,
                    badge: `${region} • RIOT`,
                    heroLabel: isFlex ? _taT('ta.lol.flexLabel', 'ESNEK (FLEX) DERECELİ') : _taT('ta.lol.soloLabel', 'TEK / ÇİFT DERECELİ'),
                    heroValue: displayRank,
                    heroSub: lp ? `${lp}${cleanWr && cleanWr !== '—' ? ` • %${cleanWr} WR` : ''}` : 'League of Legends',
                    peakLabel: _taT('ta.lol.peakLabel', 'ZİRVE (PEAK)'),
                    peakValue: peak,
                    summaryText: displayRank !== unrankedFull ? `${displayRank}${lp ? ` (${lp})` : ''}` : parsed.full,
                    activeMode: secilen,
                    region,
                    winrate: cleanWr,
                    sampiyon: sampiyonGosterim,
                    sampiyonId,
                    kostumNo,
                    champLoadingUrl,
                    rankEmblemUrl,
                    rol,
                    rolEtiket,
                    soloTier: solo?.tier || (secilen === 'solo' ? displayRank : 'Silver I'),
                    flexTier: flex?.tier || (secilen === 'flex' ? displayRank : 'Silver II'),
                    modes: [
                        { id: 'solo', label: 'Solo/Duo' },
                        { id: 'flex', label: 'Flex' }
                    ],
                    stats: [
                        { label: _taT('ta.lol.soloStat', 'TEK / ÇİFT (SOLO)'), value: soloText, sub: solo?.winrate && solo.winrate !== '—' ? _taT('ta.lol.winSub', '%{wr} galibiyet').replace('{wr}', String(solo.winrate)) : _taT('ta.lol.soloQueue', 'Solo/Duo Kuyruğu') },
                        { label: _taT('ta.lol.flexStat', 'ESNEK (FLEX)'), value: flexText, sub: flex?.winrate && flex.winrate !== '—' ? _taT('ta.lol.winSub', '%{wr} galibiyet').replace('{wr}', String(flex.winrate)) : _taT('ta.lol.flexQueue', 'Flex 5v5 Kuyruğu') },
                        { label: _taT('ta.lol.serverLabel', 'SUNUCU BÖLGESİ'), value: region, sub: _taT('ta.lol.officialServer', 'Resmi Riot Sunucusu') },
                        { label: _taT('ta.lol.summonerLabel', 'SİHİRDAR KİMLİĞİ'), value: parsed.name, sub: _taT('ta.lol.tagPrefix', 'Etiket: #{tag}').replace('{tag}', parsed.tag) }
                    ],
                    profileUrl: `https://www.op.gg/summoners/${region.toLowerCase().replace(/[0-9]/g, '') || 'tr'}/${encodeURIComponent(parsed.name)}-${encodeURIComponent(parsed.tag)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const isPlaceholder = (v) => !v || v === '—' || String(v).includes('Derecesiz') || String(v).includes('Unranked') || String(v).startsWith('#');
                const hasLive = Boolean(rawData && (rawData.solo || rawData.flex || rawData.tier));
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const soloTier = (rawData?.solo?.tier || (!isPlaceholder(mapped?.soloTier) ? mapped.soloTier : (!isPlaceholder(snap?.aktif) ? snap.aktif : '')));
                const soloSub = rawData?.solo?.lp || (rawData?.activeQueue === 'solo' ? rawData?.lp : '') || '';
                if (soloTier || !liveOnly) {
                    blocks.push({
                        id: 'b_lol_solo',
                        type: 'rank',
                        span: 3,
                        source: (rawData?.solo?.tier || (hasLive && !isPlaceholder(soloTier))) ? apiSource : 'manual',
                        label: 'Solo / Duo',
                        value: soloTier || '—',
                        sub: soloSub ? String(soloSub) : '',
                        meta: { queue: 'solo' }
                    });
                }

                const peakVal = !isPlaceholder(mapped?.peakValue) ? mapped.peakValue : (!isPlaceholder(snap?.peak) ? snap.peak : '');
                if (peakVal || !liveOnly) {
                    blocks.push({
                        id: 'b_lol_peak',
                        type: 'peak',
                        span: 3,
                        source: (hasLive && !isPlaceholder(mapped?.peakValue)) ? apiSource : 'manual',
                        label: _taT('bento.mod.peak', 'Zirve'),
                        value: peakVal || '—'
                    });
                }

                const wrVal = rawData?.solo?.winrate || rawData?.winrate || snap?.winrate || '';
                if ((wrVal && wrVal !== '—') || !liveOnly) {
                    const cleanWr = String(wrVal || '').replace(/%/g, '').trim();
                    if (cleanWr) {
                        blocks.push({
                            id: 'b_lol_wr',
                            type: 'stat',
                            span: 3,
                            source: (rawData?.solo?.winrate || rawData?.winrate) ? apiSource : 'manual',
                            label: 'Winrate',
                            value: `%${cleanWr}`
                        });
                    }
                }

                const flexTier = rawData?.flex?.tier || (!isPlaceholder(mapped?.flexTier) ? mapped.flexTier : '');
                if (flexTier || !liveOnly) {
                    blocks.push({
                        id: 'b_lol_flex',
                        type: 'rank',
                        span: 3,
                        source: rawData?.flex?.tier ? apiSource : 'manual',
                        label: 'Flex 5v5',
                        value: flexTier || '—',
                        sub: rawData?.flex?.lp ? String(rawData.flex.lp) : '',
                        meta: { queue: 'flex' }
                    });
                }

                if (!liveOnly) {
                    const champId = String(snap?.sampiyon || mapped?.sampiyonId || 'Morgana').trim();
                    const skinNum = String(snap?.kostumNo ?? mapped?.kostumNo ?? 0).replace(/[^\d]/g, '') || '0';
                    const role = String(snap?.rol || mapped?.rol || 'support').trim();
                    const roleMap = { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' };
                    blocks.push({
                        id: 'b_lol_champ',
                        type: 'lol_champion',
                        span: 6,
                        source: 'manual',
                        label: _taT('bento.mod.lol_champion', 'Vitrin Şampiyonu'),
                        value: TrophiesManager.formatChampionName(champId),
                        sub: roleMap[role.toLowerCase()] || role,
                        meta: { champId, skinNum, role }
                    });
                }

                return blocks;
            }
        },

        // 7. TEAMFIGHT TACTICS (TFT - Standart & Muhteşem İkili)
        tft: {
            async fetch(kullanici) {
                const parsed = TrophiesManager.parseRiotId(kullanici);
                return { parsed };
            },
            map(d, kullanici) {
                const parsed = d?.parsed || TrophiesManager.parseRiotId(kullanici);
                const region = d?.region || parsed.displayRegion || 'TR';

                const standard = d?.standard || (d?.activeQueue === 'standard' ? d : null);
                const doubleUp = d?.doubleUp || (d?.activeQueue === 'double' ? d : null);

                const secilen = d?.secilenKuyruk || d?.kuyruk || (standard?.tier ? 'standard' : (doubleUp?.tier ? 'double' : 'standard'));
                const activeQueue = (secilen === 'double' && doubleUp) ? doubleUp : (standard || doubleUp || d);
                const isDouble = secilen === 'double' && Boolean(doubleUp);

                const unrankedFull = _taT('ta.lol.unrankedFull', 'Derecesiz (Unranked)');
                const unrankedShort = _taT('ta.lol.unranked', 'Derecesiz');
                const displayRank = activeQueue?.tier || d?.tier || unrankedFull;
                const lp = activeQueue?.lp || d?.lp || null;
                const wr = activeQueue?.winrate || d?.winrate || null;
                const peak = d?.peak || (displayRank !== unrankedFull ? displayRank : `#${parsed.tag}`);

                const standardText = standard?.tier ? `${standard.tier}${standard.lp ? ` (${standard.lp})` : ''}` : unrankedShort;
                const doubleText = doubleUp?.tier ? `${doubleUp.tier}${doubleUp.lp ? ` (${doubleUp.lp})` : ''}` : unrankedShort;

                return {
                    handle: parsed.full,
                    badge: `TFT • ${region}`,
                    heroLabel: isDouble ? _taT('ta.tft.doubleLabel', 'MUHTEŞEM İKİLİ (DOUBLE UP)') : _taT('ta.tft.stdLabel', 'TFT DERECELİ KADEME'),
                    heroValue: displayRank,
                    heroSub: lp ? `${lp}${wr && wr !== '—' ? ` • %${wr} WR` : ''}` : _taT('ta.tft.strategyMode', 'Strateji Modu'),
                    peakLabel: _taT('ta.lol.peakLabel', 'ZİRVE (PEAK)'),
                    peakValue: peak,
                    summaryText: displayRank !== unrankedFull ? `${displayRank}${lp ? ` (${lp})` : ''}` : parsed.full,
                    activeMode: secilen,
                    modes: [
                        { id: 'standard', label: _taT('ta.tft.modeStd', 'Standart') },
                        { id: 'double', label: 'Double Up' }
                    ],
                    stats: [
                        { label: _taT('ta.tft.stdStat', 'STANDART DERECELİ'), value: standardText, sub: standard?.winrate && standard.winrate !== '—' ? _taT('ta.lol.winSub', '%{wr} galibiyet').replace('{wr}', String(standard.winrate)) : 'TFT Ranked Solo' },
                        { label: _taT('ta.tft.doubleStat', 'İKİLİ (DOUBLE UP)'), value: doubleText, sub: doubleUp?.winrate && doubleUp.winrate !== '—' ? _taT('ta.lol.winSub', '%{wr} galibiyet').replace('{wr}', String(doubleUp.winrate)) : _taT('ta.tft.doubleSub', 'TFT 2v2 Modu') },
                        { label: _taT('ta.lol.serverLabel', 'SUNUCU BÖLGESİ'), value: region, sub: _taT('ta.tft.riotOfficial', 'Riot Resmi') }
                    ],
                    profileUrl: `https://lolchess.gg/profile/${region.toLowerCase().replace(/[0-9]/g, '') || 'tr'}/${encodeURIComponent(parsed.name)}-${encodeURIComponent(parsed.tag)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const isPlaceholder = (v) => !v || v === '—' || String(v).includes('Derecesiz') || String(v).includes('Unranked') || String(v).startsWith('#');
                const hasLive = Boolean(rawData && (rawData.standard || rawData.doubleUp || rawData.tier));
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const stdTier = rawData?.standard?.tier || (!isPlaceholder(mapped?.heroValue) ? mapped.heroValue : (!isPlaceholder(snap?.aktif) ? snap.aktif : ''));
                if (stdTier || !liveOnly) {
                    blocks.push({
                        id: 'b_tft_std',
                        type: 'rank',
                        span: 3,
                        source: (rawData?.standard?.tier || (hasLive && !isPlaceholder(stdTier))) ? apiSource : 'manual',
                        label: _taT('ta.tft.modeStd', 'Standart'),
                        value: stdTier || '—',
                        sub: rawData?.standard?.lp ? String(rawData.standard.lp) : '',
                        meta: { queue: 'standard' }
                    });
                }

                const peakVal = !isPlaceholder(mapped?.peakValue) ? mapped.peakValue : (!isPlaceholder(snap?.peak) ? snap.peak : '');
                if (peakVal || !liveOnly) {
                    blocks.push({
                        id: 'b_tft_peak',
                        type: 'peak',
                        span: 3,
                        source: (hasLive && !isPlaceholder(mapped?.peakValue)) ? apiSource : 'manual',
                        label: _taT('bento.mod.peak', 'Zirve'),
                        value: peakVal || '—'
                    });
                }

                const dblTier = rawData?.doubleUp?.tier || '';
                if (dblTier || !liveOnly) {
                    blocks.push({
                        id: 'b_tft_dbl',
                        type: 'rank',
                        span: 3,
                        source: dblTier ? apiSource : 'manual',
                        label: 'Double Up',
                        value: dblTier || '—',
                        sub: rawData?.doubleUp?.lp ? String(rawData.doubleUp.lp) : '',
                        meta: { queue: 'double' }
                    });
                }

                const wrVal = rawData?.standard?.winrate || rawData?.winrate || snap?.winrate || '';
                if (wrVal && wrVal !== '—') {
                    blocks.push({
                        id: 'b_tft_wr',
                        type: 'stat',
                        span: 3,
                        source: (rawData?.standard?.winrate || rawData?.winrate) ? apiSource : 'manual',
                        label: 'Winrate',
                        value: `%${String(wrVal).replace(/%/g, '').trim()}`
                    });
                }

                return blocks;
            }
        },

        // 8. BRAWLHALLA
        brawlhalla: {
            async fetch(kullanici) {
                // İstemci tarafında doğrudan çekim yapılmaz; bright-task üzerinden döner.
                // Ulaşılamazsa null döner, böylece snapshot / snap.raw kullanılır.
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici).trim();
                const isNumericId = /^\d+$/.test(clean);

                // Gelen ham canlı verideki alanları normalize et (API veya Corehalla formatı)
                const games1v1 = Number(d?.games ?? 0) || 0;
                const rawPeak = (games1v1 > 0 && d?.peakRating != null && Number(d.peakRating) > 0)
                    ? Number(d.peakRating)
                    : ((games1v1 > 0 && d?.peak_rating != null && Number(d.peak_rating) > 0) ? Number(d.peak_rating) : null);
                const games2v2 = Number(d?.games2v2 ?? 0) || 0;
                const rawPeak2v2 = (games2v2 > 0 && d?.peak2v2 != null && Number(d.peak2v2) > 0)
                    ? Number(d.peak2v2)
                    : null;
                const rawTier = (rawPeak && d?.tier) ? d.tier : null;
                const rawName = d?.name ?? d?.username ?? null;
                const rawWins = d?.wins ?? null;
                const bhId = d?.brawlhalla_id ?? (isNumericId && !/^7656119\d{10}$/.test(clean) ? clean : null);

                // Aktif Elo yerine yalnızca bu sezonun Peak'i; oynamadıysa Unranked
                const season1v1Val = rawPeak ? `${rawPeak} ELO` : 'Unranked';
                const season2v2Val = rawPeak2v2 ? `${rawPeak2v2} ELO` : 'Unranked';
                const manualPeakHint = _taT('ta.bh.unspecified', 'Belirtilmedi');

                const stats = [
                    { label: _taT('ta.bh.season1v1', '1v1 Sezon Zirve').toUpperCase(), value: season1v1Val, sub: rawTier || (rawPeak ? _taT('ta.bh.solo1v1', '1v1 Solo Dereceli') : _taT('ta.bh.notPlayed', 'Bu sezon oynanmadı')) },
                    { label: _taT('ta.bh.season2v2', '2v2 Sezon Zirve').toUpperCase(), value: season2v2Val, sub: rawPeak2v2 ? _taT('ta.bh.best2v2', 'En İyi 2v2 Takım') : _taT('ta.bh.notPlayed', 'Bu sezon oynanmadı') },
                    { label: _taT('ta.bh.playerId', 'OYUNCU KİMLİĞİ'), value: rawName || clean, sub: bhId ? `ID #${bhId}` : _taT('ta.bh.playerName', 'Oyuncu Adı') },
                    { label: _taT('ta.bh.rankLabel', 'SIRALAMA'), value: d?.globalRank ? `#${d.globalRank}` : (d?.region ? `${d.region}` : (rawWins != null && games1v1 > 0 ? `%${Math.round((rawWins / games1v1) * 100)} WR` : 'Corehalla')), sub: rawWins != null && games1v1 > 0 ? _taT('trophies.winRate', 'Kazanma Oranı') : _taT('ta.bh.globalSub', 'Bölge / Küresel Sıralama') }
                ];

                const cleanHandle = rawName
                    ? String(rawName).trim()
                    : ((isNumericId && !/^7656119\d{10}$/.test(clean)) ? `ID #${clean}` : 'Brawlhalla');
                return {
                    handle: cleanHandle,
                    badge: rawTier ? String(rawTier).toUpperCase() : (rawPeak ? '1V1 RANKED' : 'UNRANKED'),
                    heroLabel: _taT('ta.bh.season1v1', '1v1 Sezon Zirve').toUpperCase(),
                    heroValue: season1v1Val,
                    peakLabel: _taT('ta.lol.peakLabel', 'ZİRVE (PEAK)'),
                    peakValue: manualPeakHint,
                    summaryText: season1v1Val,
                    stats: stats,
                    profileUrl: bhId
                        ? `https://corehalla.com/stats/player/${encodeURIComponent(bhId)}`
                        : `https://corehalla.com/`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const isPlaceholder = (v) => !v || v === '—' || v === 'Belirtilmedi' || v === 'Not specified';
                const hasLive = Boolean(rawData && (rawData.brawlhalla_id || rawData.name || rawData.games != null || rawData.peakRating != null || rawData.peak2v2 != null));
                const apiSource = hasLive ? 'api' : 'manual';
                const blocks = [];

                const games1v1 = Number(rawData?.games ?? 0) || 0;
                if (liveOnly) {
                    if (hasLive && rawData?.wins != null && Number(rawData.wins) >= 0) {
                        blocks.push({
                            id: 'b_bh_wins',
                            type: 'stat',
                            span: 3,
                            source: apiSource,
                            label: _taT('ta.chess.winsLabel', 'GALİBİYET'),
                            value: String(rawData.wins),
                            sub: games1v1 > 0 ? `%${Math.round((Number(rawData.wins) / games1v1) * 100)} WR` : ''
                        });
                    }
                    return blocks;
                }

                const season1v1Peak = (games1v1 > 0 && rawData?.peakRating) ? `${rawData.peakRating} ELO` : 'Unranked';
                blocks.push({
                    id: 'b_bh_rank',
                    type: 'rank',
                    span: 3,
                    source: apiSource,
                    label: _taT('ta.bh.season1v1', '1v1 Sezon Zirve'),
                    value: hasLive ? season1v1Peak : 'Unranked',
                    sub: (hasLive && games1v1 > 0 && rawData?.tier) ? String(rawData.tier) : ''
                });

                const manualPeakVal = (snap?.manualPeak && !isPlaceholder(snap?.peak)) ? snap.peak : '';
                blocks.push({
                    id: 'b_bh_peak',
                    type: 'peak',
                    span: 3,
                    source: 'manual',
                    label: '1v1 Zirve',
                    value: manualPeakVal || '—'
                });

                return blocks;
            }
        },

        // 9. DUOLINGO
        duolingo: {
            async fetch(kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                try {
                    const url = `https://www.duolingo.com/2017-06-30/users?username=${encodeURIComponent(clean)}`;
                    const json = await TrophiesManager.fetchJsonWithCorsFallback(url);
                    const u = Array.isArray(json?.users) ? json.users[0] : null;
                    if (u) {
                        const courses = Array.isArray(u.courses) ? u.courses : [];
                        const topCourse = courses.sort((a, b) => (b.xp || 0) - (a.xp || 0))[0];
                        return {
                            username: u.username || clean,
                            streak: u.streak ?? 0,
                            totalXp: u.totalXp ?? 0,
                            topLang: topCourse?.title || u.learningLanguage || _taT('ta.duo.langFallback', 'Dil'),
                            topLangXp: topCourse?.xp ?? 0,
                            coursesCount: courses.length
                        };
                    }
                } catch {}
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                const streakStr = (d && d.streak != null) ? _taT('ta.duo.streakVal', '{n} Gün 🔥').replace('{n}', String(d.streak)) : '—';
                const xpStr = (d && d.totalXp != null) ? `${Number(d.totalXp).toLocaleString(_taLocale())} XP` : '—';
                return {
                    handle: `@${clean}`,
                    badge: 'STREAK',
                    heroLabel: _taT('ta.duo.dailyStreak', 'GÜNLÜK SERİ'),
                    heroValue: streakStr,
                    heroSub: d?.topLang ? _taT('ta.duo.activePrefix', 'Aktif: {lang}').replace('{lang}', d.topLang) : _taT('ta.duo.practice', 'Dil Pratiği'),
                    peakLabel: _taT('ta.duo.totalXp', 'TOPLAM XP'),
                    peakValue: xpStr,
                    peakSub: d?.coursesCount ? _taT('ta.duo.coursesSub', '{n} Dil Kursu').replace('{n}', String(d.coursesCount)) : _taT('ta.duo.careerXp', 'Kariyer XP'),
                    summaryText: streakStr !== '—' ? streakStr : `@${clean}`,
                    stats: [
                        { label: _taT('ta.duo.activeStreak', 'AKTİF SERİ'), value: streakStr, sub: _taT('ta.duo.consecutive', 'Kesintisiz Gün') },
                        { label: _taT('ta.duo.totalXp', 'TOPLAM XP'), value: xpStr, sub: _taT('ta.duo.allTime', 'Tüm Zamanlar') },
                        { label: _taT('ta.duo.mainCourse', 'ANA DİL KURSU'), value: d?.topLang || '—', sub: d?.topLangXp ? `${Number(d.topLangXp).toLocaleString(_taLocale())} XP` : _taT('ta.duo.learning', 'Öğreniliyor') },
                        { label: _taT('ta.duo.courseCount', 'KURS SAYISI'), value: d?.coursesCount ? _taT('ta.duo.langUnit', '{n} Dil').replace('{n}', String(d.coursesCount)) : '—', sub: _taT('ta.duo.profile', 'Duolingo Profili') }
                    ],
                    profileUrl: `https://www.duolingo.com/profile/${encodeURIComponent(clean)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const hasLive = Boolean(rawData && (rawData.streak != null || rawData.totalXp != null || rawData.topLang));
                const apiSource = hasLive ? 'api' : 'manual';
                const loc = _taLocale();
                const blocks = [];

                if (rawData?.streak != null) {
                    const streakVal = _taT('ta.duo.streakVal', '{n} Gün').replace('{n}', String(rawData.streak)).replace(/\s*🔥\s*/g, '').trim();
                    blocks.push({ id: 'b_duo_streak', type: 'metric', span: 3, source: apiSource, label: _taT('ta.duo.dailyStreak', 'GÜNLÜK SERİ'), value: streakVal, sub: rawData.topLang || '', meta: { variant: 'emblem', icon: 'flame', metricKey: 'streak' } });
                } else if (!liveOnly && snap?.aktif && snap.aktif !== '—') {
                    blocks.push({ id: 'b_duo_streak', type: 'metric', span: 3, source: 'manual', label: _taT('ta.duo.dailyStreak', 'GÜNLÜK SERİ'), value: String(snap.aktif).replace(/\s*🔥\s*/g, '').trim(), meta: { variant: 'emblem', icon: 'flame', metricKey: 'streak' } });
                }

                if (rawData?.totalXp != null) {
                    blocks.push({ id: 'b_duo_xp', type: 'metric', span: 3, source: apiSource, label: _taT('ta.duo.totalXp', 'TOPLAM XP'), value: `${Number(rawData.totalXp).toLocaleString(loc)} XP`, meta: { variant: 'peak', icon: 'star', metricKey: 'total_xp' } });
                } else if (!liveOnly && snap?.peak && snap.peak !== '—') {
                    blocks.push({ id: 'b_duo_xp', type: 'metric', span: 3, source: 'manual', label: _taT('ta.duo.totalXp', 'TOPLAM XP'), value: snap.peak, meta: { variant: 'peak', icon: 'star', metricKey: 'total_xp' } });
                }

                if (rawData?.topLang) {
                    blocks.push({ id: 'b_duo_lang', type: 'metric', span: 3, source: apiSource, label: _taT('ta.duo.mainCourse', 'ANA DİL KURSU'), value: String(rawData.topLang), sub: rawData.topLangXp ? `${Number(rawData.topLangXp).toLocaleString(loc)} XP` : '', meta: { variant: 'default', icon: 'globe', metricKey: 'top_lang' } });
                }
                if (rawData?.coursesCount) {
                    blocks.push({ id: 'b_duo_courses', type: 'metric', span: 3, source: apiSource, label: _taT('ta.duo.courseCount', 'KURS SAYISI'), value: _taT('ta.duo.langUnit', '{n} Dil').replace('{n}', String(rawData.coursesCount)), meta: { variant: 'default', icon: 'book', metricKey: 'courses' } });
                }
                return blocks;
            }
        },

        // 10. OSU!
        osu: {
            async fetch(kullanici) {
                return null;
            },
            map(d, kullanici) {
                const clean = String(kullanici || '').trim().replace(/^@/, '');
                const loc = _taLocale();
                const playmode = d?.playmode || d?.secilenKuyruk || 'osu';
                const modeLabel = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuPlaymodeLabel)
                    ? TrophiesManager.getOsuPlaymodeLabel(playmode)
                    : 'osu!standard';
                const modeShort = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuPlaymodeShort)
                    ? TrophiesManager.getOsuPlaymodeShort(playmode)
                    : 'STD';
                const ppStr = d?.pp ? `${Number(d.pp).toLocaleString(loc)} PP` : '—';
                const rankStr = d?.globalRank ? `#${Number(d.globalRank).toLocaleString(loc)}` : ppStr;
                const peakStr = d?.peakRank ? `#${Number(d.peakRank).toLocaleString(loc)}` : rankStr;
                const country = d?.country ? String(d.country).toUpperCase() : '';
                const regionBadge = country ? `${country} · ${modeShort}` : modeShort;
                return {
                    handle: `@${d?.username || clean}`,
                    badge: modeLabel.toUpperCase(),
                    region: regionBadge,
                    heroLabel: _taT('ta.osu.heroLabel', 'PERFORMANS / RANK'),
                    heroValue: ppStr !== '—' ? ppStr : rankStr,
                    heroSub: d?.globalRank ? `Global ${rankStr}` : _taT('ta.osu.rhythmAim', 'Ritim & Aim'),
                    peakLabel: _taT('ta.osu.peakRank', 'ZİRVE SIRALAMA'),
                    peakValue: peakStr,
                    peakSub: d?.peakDate ? String(d.peakDate).slice(0, 7) : (d?.countryRank ? `${country || _taT('ta.osu.countryFallback', 'Ülke')} #${Number(d.countryRank).toLocaleString(loc)}` : _taT('ta.osu.careerPeak', 'Kariyer Zirvesi')),
                    summaryText: ppStr !== '—' ? ppStr : `@${clean}`,
                    stats: [
                        { label: _taT('ta.osu.ppLabel', 'PERFORMANS (PP)'), value: ppStr, sub: _taT('ta.osu.totalPp', 'Toplam PP') },
                        { label: 'GLOBAL RANK', value: rankStr, sub: peakStr !== '—' ? `Peak: ${peakStr}` : _taT('ta.osu.worldRank', 'Dünya Sıralaması') },
                        { label: _taT('ta.osu.accLabel', 'DOĞRULUK (ACC)'), value: d?.accuracy || '—', sub: 'Hit Accuracy' },
                        { label: _taT('ta.osu.playCount', 'OYUN SAYISI'), value: d?.playCount ? Number(d.playCount).toLocaleString(loc) : '—', sub: 'Play Count' }
                    ],
                    profileUrl: `https://osu.ppy.sh/users/${encodeURIComponent(clean)}`
                };
            },
            toBlocks(mapped, rawData, snap, liveOnly = false) {
                const loc = _taLocale();
                const isEn = loc === 'en-US';
                const hasLive = Boolean(rawData && (rawData.pp != null || rawData.globalRank != null || rawData.peakRank != null || rawData.accuracy || rawData.bestPlay));
                const apiSource = hasLive ? 'api' : 'manual';
                const playmode = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuPlaymodeId)
                    ? TrophiesManager.getOsuPlaymodeId(rawData?.playmode || snap?.kuyruk || 'osu')
                    : 'osu';
                const modeLabel = (typeof TrophiesManager !== 'undefined' && TrophiesManager.getOsuPlaymodeLabel)
                    ? TrophiesManager.getOsuPlaymodeLabel(playmode)
                    : 'osu!standard';
                const country = rawData?.country ? String(rawData.country).toUpperCase() : '';
                const blocks = [];

                const ppText = rawData?.pp != null
                    ? `${Number(Math.round(Number(rawData.pp))).toLocaleString(loc)} PP`
                    : (!liveOnly && snap?.aktif && snap.aktif !== '—' ? snap.aktif : '');
                if (ppText || !liveOnly) {
                    const gSub = rawData?.globalRank ? `Global #${Number(rawData.globalRank).toLocaleString(loc)}` : '';
                    blocks.push({
                        id: 'b_osu_rank',
                        type: 'rank',
                        span: 3,
                        source: rawData?.pp != null ? apiSource : 'manual',
                        label: _taT('bento.slot.osuPp', 'Toplam PP'),
                        value: ppText,
                        ...(gSub ? { sub: gSub } : {}),
                        meta: { variant: 'dual', metricKey: 'osu_rank' }
                    });
                }

                const peakVal = rawData?.peakRank
                    ? `#${Number(rawData.peakRank).toLocaleString(loc)}`
                    : (!liveOnly && snap?.peak && snap.peak !== '—' ? snap.peak : '');
                if (peakVal) {
                    const pDate = rawData?.peakDate ? String(rawData.peakDate).slice(0, 7) : '';
                    blocks.push({
                        id: 'b_osu_peak',
                        type: 'peak',
                        span: 3,
                        source: rawData?.peakRank ? apiSource : 'manual',
                        label: _taT('ta.osu.peakRank', 'Zirve Sıralama'),
                        value: peakVal,
                        ...(pDate ? { sub: pDate } : {})
                    });
                }

                const hrsVal = (rawData?.playTime && Number(rawData.playTime) > 0)
                    ? `${Math.round(Number(rawData.playTime) / 3600).toLocaleString(loc)}${isEn ? 'h' : 's'}`
                    : '';
                const playsVal = rawData?.playCount != null ? Number(rawData.playCount).toLocaleString(loc) : '';
                if (hrsVal || playsVal) {
                    blocks.push({
                        id: 'b_osu_hours',
                        type: 'playtime',
                        span: 3,
                        source: apiSource,
                        label: hrsVal ? _taT('bento.slot.playtime', 'Oynama Süresi') : _taT('bento.slot.osuPlayCount', 'Oyun Sayısı'),
                        value: hrsVal || playsVal,
                        meta: {
                            variant: 'dual',
                            metricKey: 'osu_hours',
                            ...(hrsVal && playsVal ? {
                                peakValue: playsVal,
                                peakLabel: _taT('bento.slot.osuPlayCount', 'Oyun Sayısı')
                            } : {})
                        }
                    });
                }

                if (rawData?.accuracy && rawData.accuracy !== '—') {
                    blocks.push({
                        id: 'b_osu_acc',
                        type: 'stat',
                        span: 3,
                        source: apiSource,
                        label: _taT('bento.slot.osuAcc', 'Doğruluk'),
                        value: String(rawData.accuracy),
                        meta: { metricKey: 'osu_acc' }
                    });
                }
                if (rawData?.globalRank) {
                    const cSub = rawData.countryRank ? `${country ? `${country} ` : ''}#${Number(rawData.countryRank).toLocaleString(loc)}` : '';
                    blocks.push({
                        id: 'b_osu_global_rank',
                        type: 'stat',
                        span: 3,
                        source: apiSource,
                        label: _taT('bento.slot.osuGlobalRank', 'Global Rank'),
                        value: `#${Number(rawData.globalRank).toLocaleString(loc)}`,
                        ...(cSub ? { sub: cSub } : {}),
                        meta: { metricKey: 'osu_global_rank' }
                    });
                }
                if (rawData?.countryRank) {
                    blocks.push({
                        id: 'b_osu_country',
                        type: 'stat',
                        span: 3,
                        source: apiSource,
                        label: _taT('bento.slot.osuCountryRank', 'Ülke Sırası'),
                        value: `#${Number(rawData.countryRank).toLocaleString(loc)}`,
                        ...(country ? { sub: country } : {}),
                        meta: { metricKey: 'osu_country' }
                    });
                }
                if (rawData?.gradeCounts && typeof rawData.gradeCounts === 'object') {
                    const gc = rawData.gradeCounts;
                    const ssTotal = (Number(gc.ssh) || 0) + (Number(gc.ss) || 0);
                    const sTotal = (Number(gc.sh) || 0) + (Number(gc.s) || 0);
                    if (ssTotal > 0 || sTotal > 0) {
                        blocks.push({
                            id: 'b_osu_grades',
                            type: 'stat',
                            span: 3,
                            source: apiSource,
                            label: _taT('bento.slot.osuGrades', 'SS / S Sayısı'),
                            value: `SS ${ssTotal} · S ${sTotal}`,
                            meta: { metricKey: 'osu_grades' }
                        });
                    }
                }
                if (rawData?.maxCombo && Number(rawData.maxCombo) > 0) {
                    blocks.push({
                        id: 'b_osu_combo',
                        type: 'stat',
                        span: 3,
                        source: apiSource,
                        label: _taT('bento.slot.osuMaxCombo', 'Max Kombo'),
                        value: `${Number(rawData.maxCombo).toLocaleString(loc)}x`,
                        meta: { metricKey: 'osu_combo' }
                    });
                }
                if (rawData?.playmode) {
                    blocks.push({
                        id: 'b_osu_mode',
                        type: 'mode',
                        span: 3,
                        source: apiSource,
                        label: _taT('bento.slot.osuMode', 'Oyun Modu'),
                        value: modeLabel,
                        meta: { metricKey: 'osu_mode' }
                    });
                }
                if (rawData?.bestPlay && typeof rawData.bestPlay === 'object' && rawData.bestPlay.title) {
                    const bp = rawData.bestPlay;
                    const bpSub = [bp.artist, bp.version].filter(Boolean).join(' · ');
                    blocks.push({
                        id: 'b_osu_best_play',
                        type: 'osu_beatmap',
                        span: 6,
                        source: apiSource,
                        label: _taT('bento.slot.osuBestPlay', 'Best Play'),
                        value: String(bp.title).slice(0, 80),
                        ...(bpSub ? { sub: bpSub.slice(0, 60) } : {}),
                        meta: {
                            variant: 'best_play',
                            metricKey: 'osu_best_play',
                            playmode: bp.playmode || playmode,
                            ...(bp.beatmapsetId ? { beatmapsetId: String(bp.beatmapsetId) } : {}),
                            ...(bp.beatmapId ? { beatmapId: String(bp.beatmapId) } : {}),
                            ...(bp.stars ? { stars: String(bp.stars) } : {}),
                            ...(bp.bpm ? { bpm: String(bp.bpm) } : {}),
                            ...(bp.pp ? { pp: String(bp.pp) } : {}),
                            ...(bp.acc ? { acc: String(bp.acc) } : {}),
                            ...(bp.grade ? { grade: String(bp.grade) } : {}),
                            ...(bp.combo ? { combo: String(bp.combo) } : {}),
                            ...(Array.isArray(bp.mods) && bp.mods.length > 0 ? { items: bp.mods.slice(0, 4) } : {})
                        }
                    });
                } else if (!liveOnly) {
                    blocks.push({
                        id: 'b_osu_best_play',
                        type: 'osu_beatmap',
                        span: 6,
                        source: 'manual',
                        label: _taT('bento.slot.osuBestPlay', 'Best Play'),
                        value: '',
                        meta: { variant: 'best_play', metricKey: 'osu_best_play' }
                    });
                }
                return blocks;
            }
        }
    },

    /**
     * Herhangi bir oyun için ham veriyi ve kaydedilmiş mikro-snapshot'ı (snap)
     * Evrensel Root Layout şemasına dönüştürür.
     */
    getNormalizedTrophyData(tur, kullanici, rawData = null, snap = null) {
        const meta = this.katalogOgesiBul(tur) || {
            id: tur,
            tur: tur,
            baslik: tur.toUpperCase(),
            domain: `${tur}.com`,
            accent: '#3b5bdb'
        };
        const adapter = this.ADAPTERS[tur];
        let mergedRaw = rawData || snap?.raw || null;
        if (snap && typeof snap === 'object') {
            mergedRaw = {
                ...(mergedRaw || {}),
                ...(snap.kuyruk ? { secilenKuyruk: snap.kuyruk } : {}),
                ...(snap.sampiyon ? { sampiyon: snap.sampiyon } : {}),
                ...(snap.kostumNo !== undefined ? { kostumNo: snap.kostumNo } : {}),
                ...(snap.rol ? { rol: snap.rol } : {}),
                ...(snap.playstyle ? { playstyle: snap.playstyle } : {}),
                ...(snap.silah ? { silah: snap.silah } : {}),
                ...(snap.skin ? { skin: snap.skin } : {}),
                ...(this.sanitizeHexColor(snap.skinRarityColor) ? { skinRarityColor: this.sanitizeHexColor(snap.skinRarityColor) } : {}),
                ...(this.sanitizeHttpsUrl(snap.silahGorsel) ? { silahGorsel: this.sanitizeHttpsUrl(snap.silahGorsel) } : {}),
                ...(snap.faceitPeak ? { faceitPeak: snap.faceitPeak } : {}),
                ...(snap.premierPeak ? { premierPeak: snap.premierPeak } : {}),
                ...(snap.premierRating ? { premierRating: snap.premierRating } : {}),
                ...(snap.ajan1 ? { ajan1: snap.ajan1 } : {}),
                ...(snap.ajan2 ? { ajan2: snap.ajan2 } : {}),
                ...(snap.ajan3 ? { ajan3: snap.ajan3 } : {}),
                ...(snap.winrate ? { winrate: snap.winrate } : {})
            };
        }
        const mapped = adapter && typeof adapter.map === 'function'
            ? adapter.map(mergedRaw, kullanici)
            : {
                handle: `@${kullanici}`,
                badge: _taT('ta.default.badge', 'AKTİF'),
                heroLabel: _taT('ta.default.heroLabel', 'DERECE'),
                heroValue: '—',
                peakLabel: _taT('ta.default.peakLabel', 'ZİRVE'),
                peakValue: '—',
                summaryText: `@${kullanici}`,
                stats: [],
                profileUrl: `https://${meta.domain}`
            };

        const isPlaceholderVal = (v) => !v || v === '—' || v === 'Profil Bağlı' || v === 'Profile Linked' || v === 'FACEIT' || v === 'CS2' || v === 'Ranked 1v1' || v === 'Belirtilmedi' || v === 'Not specified' || String(v).includes('Derecesiz') || String(v).includes('Unranked') || String(v).startsWith('#');

        // Snapshot (veya kullanıcı tarafından onaylanmış Aktif/Peak kademesi) birleştirmesi
        const hasMultipleModes = Array.isArray(mapped.modes) && mapped.modes.length > 1;
        if (snap && typeof snap === 'object') {
            const shouldApplySnapAktif = snap.aktif && (
                snap.manualAktif ||
                isPlaceholderVal(mapped.heroValue) ||
                (!hasMultipleModes && !snap.raw)
            );
            if (shouldApplySnapAktif) {
                mapped.heroValue = snap.aktif;
            }
            if (snap.aktifAlt && isPlaceholderVal(mapped.heroSub)) {
                mapped.heroSub = snap.aktifAlt;
            }
            if (snap.peak && (snap.manualPeak || isPlaceholderVal(mapped.peakValue) || mapped.peakValue === mapped.heroValue)) {
                mapped.peakValue = snap.peak;
            }
            // Stat grid içindeki eksik ilk kademe ve zirve kutularını da doldur
            if (Array.isArray(mapped.stats)) {
                if (mapped.stats[0] && isPlaceholderVal(mapped.stats[0].value) && mapped.heroValue && !isPlaceholderVal(mapped.heroValue)) {
                    mapped.stats[0] = { ...mapped.stats[0], value: mapped.heroValue };
                }
                if (mapped.stats[1] && isPlaceholderVal(mapped.stats[1].value) && mapped.peakValue && !isPlaceholderVal(mapped.peakValue)) {
                    mapped.stats[1] = { ...mapped.stats[1], value: mapped.peakValue };
                }
            }
        }

        // Eğer Peak hâlâ boşsa ama Aktif derece biliniyorsa Peak olarak en azından Aktif dereceyi göster
        if (isPlaceholderVal(mapped.peakValue) && !isPlaceholderVal(mapped.heroValue)) {
            mapped.peakValue = mapped.heroValue;
        }

        const useBento = Boolean(this.katalogOgesiBul?.(tur) || this.gamingKatalogOgesiBul?.(tur));
        const blocks = useBento && typeof this.migrateLegacySnapToBlocks === 'function'
            ? this.migrateLegacySnapToBlocks(tur, kullanici, mergedRaw, snap, mapped)
            : [];
        const trustLevel = useBento && typeof this.deriveTrustLevel === 'function'
            ? this.deriveTrustLevel(snap, blocks)
            : (snap?.verified === true ? 'verified' : 'manual');
        const verified = trustLevel === 'verified';

        if (useBento && blocks.length > 0 && typeof this.deriveSummaryFromBlocks === 'function') {
            const summary = this.deriveSummaryFromBlocks(blocks, mapped.heroValue, mapped.peakValue);
            if (summary.aktif && isPlaceholderVal(mapped.heroValue)) {
                mapped.heroValue = summary.aktif;
            } else if (summary.aktif && snap?.v === 2) {
                mapped.heroValue = summary.aktif;
            }
            if (summary.peak && (isPlaceholderVal(mapped.peakValue) || snap?.v === 2)) {
                mapped.peakValue = summary.peak;
            }
        }

        return {
            tur: meta.tur,
            baslik: meta.baslik,
            alt: meta.alt,
            domain: meta.domain,
            accent: meta.accent || '#3b5bdb',
            faviconUrl: this.getFaviconUrl(meta.domain, 128),
            kullanici,
            verified,
            trustLevel,
            useBento,
            blocks,
            raw: mergedRaw,
            region: mapped.region || (snap?.region ? String(snap.region).toUpperCase() : ''),
            ...mapped
        };
    },

    _compactRawSnapshot(rawData) {
        if (!rawData || typeof rawData !== 'object') return null;
        const KEEP_KEYS = [
            'tier', 'lp', 'rr', 'winrate', 'activeQueue', 'region', 'peak', 'peakTier',
            'rating', 'peakRating', 'elo', 'level', 'kd', 'hs', 'matches', 'nickname', 'country',
            'pp', 'globalRank', 'countryRank', 'peakRank', 'accuracy', 'playCount',
            'userId', 'playmode', 'playTime', 'maxCombo', 'peakDate', 'gradeCounts', 'bestPlay',
            'streak', 'maxStreak', 'xp', 'wpm', 'name', 'username', 'tag',
            'brawlhalla_id', 'wins', 'games', 'peak2v2', 'games2v2', 'wins2v2', 'teams2v2', 'followers', 'public_repos', 'stars',
            'solo', 'flex', 'standard', 'doubleUp', 'turbo',
            'rapid', 'blitz', 'bullet', 'chess_rapid', 'chess_blitz', 'chess_bullet',
            'perfs', 'personalBests', 'typingStats', 'totalXp', 'topLang', 'topLangXp', 'coursesCount', 'tactics', 'count'
        ];
        const compact = {};
        for (const k of KEEP_KEYS) {
            const v = rawData[k];
            if (v === undefined || v === null) continue;
            if (typeof v !== 'object') {
                compact[k] = typeof v === 'string' ? v.slice(0, 120) : v;
            } else if (k === 'teams2v2' && Array.isArray(v)) {
                const cleanTeams = v
                    .filter(t => t && typeof t === 'object' && Number(t.peak_rating) > 0)
                    .slice(0, 8)
                    .map(t => ({
                        partnerName: String(t.partnerName || '').slice(0, 40),
                        peak_rating: Number(t.peak_rating) || 0,
                        games: Number(t.games) || 0,
                        wins: Number(t.wins) || 0
                    }));
                if (cleanTeams.length > 0) compact[k] = cleanTeams;
            } else if (!Array.isArray(v)) {
                try {
                    const serialized = JSON.stringify(v);
                    if (serialized && serialized.length <= 1200) {
                        compact[k] = JSON.parse(serialized);
                    }
                } catch {}
            }
        }
        return Object.keys(compact).length > 0 ? compact : null;
    },

    /**
     * Canlı veriden ve opsiyonel manuel kademe seçimlerinden hafif bir snapshot üretir.
     */
    buildSnapshot(tur, kullanici, rawData = null, manualAktif = '', manualPeak = '', kuyruk = '') {
        const norm = this.getNormalizedTrophyData(tur, kullanici, rawData, null);
        const isPlaceholderVal = (v) => !v || v === '—' || v === 'Profil Bağlı' || v === 'Profile Linked' || v === 'FACEIT' || v === 'CS2' || v === 'Ranked 1v1' || v === 'Belirtilmedi' || v === 'Not specified' || String(v).includes('Derecesiz') || String(v).includes('Unranked') || String(v).startsWith('#');

        const cleanManualAktif = String(manualAktif || '').trim();
        const cleanManualPeak = String(manualPeak || '').trim();

        const aktif = cleanManualAktif || (!isPlaceholderVal(norm.heroValue) ? norm.heroValue : '');
        const peak = tur === 'brawlhalla'
            ? cleanManualPeak
            : (cleanManualPeak || (!isPlaceholderVal(norm.peakValue) ? norm.peakValue : aktif));

        const snap = { ts: Date.now() };
        if (aktif) snap.aktif = aktif;
        if (norm.heroSub) snap.aktifAlt = norm.heroSub;
        if (peak) snap.peak = peak;
        if (cleanManualAktif) snap.manualAktif = true;
        if (cleanManualPeak) snap.manualPeak = true;
        if (kuyruk) snap.kuyruk = kuyruk;
        if (rawData?.region) snap.region = String(rawData.region).toUpperCase();
        const compacted = this._compactRawSnapshot(rawData);
        if (compacted) snap.raw = compacted;
        if (norm.useBento && Array.isArray(norm.blocks)) {
            snap.v = 2;
            snap.verification = rawData ? 'api' : 'manual';
            if (rawData) snap.apiSyncedAt = Date.now();
            snap.blocks = norm.blocks;
        }
        return snap;
    }
};
