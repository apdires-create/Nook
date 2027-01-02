import { AppState } from '../state.js';

export const renderTrophiesViewPart = {
    trophiesCiz(data) {
        const masterView = document.getElementById('trophiesMasterView');
        const detailView = document.getElementById('trophiesDetailView');
        const masterList = document.getElementById('trophiesMasterList');
        const masterTitle = document.getElementById('trophiesMasterTitle');
        const brandIcon = document.getElementById('trophiesBrandIcon');
        const detailTitle = document.getElementById('trophiesDetailTitle');
        const detailBody = document.getElementById('trophiesDetailBody');
        const detailFooter = document.getElementById('trophiesDetailFooter');
        const deleteActiveBtn = document.getElementById('trophiesDeleteActiveBtn');
        const backBtn = document.getElementById('trophiesBackBtn');

        if (!masterView || !masterList) return;

        const mode = AppState.activeLeftWingMode || 'gaming';
        const isWidgetsMode = (mode === 'widgets');
        const isAchievementsMode = (mode === 'achievements');

        const kart = (data && data.kullanici_adi) ? data : (typeof kartVerisi !== 'undefined' ? kartVerisi : {});

        // Sayfa açılışında aktif oyun/widget görsellerini ve canlı önbellekleri arka planda ısıt
        if (typeof TrophiesManager !== 'undefined') {
            TrophiesManager.prefetchTrophies?.(kart);
        }

        // Dinamik Üst Başlık ve İkon Güncellemesi (Gaming / Widgets / Trophies)
        if (masterTitle) {
            if (isAchievementsMode) {
                masterTitle.innerHTML = `Trophies <span class="picker-soon-badge" style="margin-left: 6px; font-size: 0.62rem; vertical-align: middle;">BETA</span>`;
            } else {
                masterTitle.textContent = isWidgetsMode
                    ? (typeof I18n !== 'undefined' ? I18n.t('wing.widgets', 'Widgetlar') : 'Widgetlar')
                    : (typeof I18n !== 'undefined' ? I18n.t('wing.gaming', 'Oyunlar') : 'Oyunlar');
            }
        }
        if (brandIcon) {
            if (isAchievementsMode) {
                brandIcon.style.color = '#fcc419';
                brandIcon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>`;
            } else if (isWidgetsMode) {
                brandIcon.style.color = '#20c997';
                brandIcon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>`;
            } else {
                brandIcon.style.color = '#5c7cfa';
                brandIcon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line><rect x="2" y="6" width="20" height="12" rx="4"></rect></svg>`;
            }
        }

        const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
        if (!kart._canli_trophies) kart._canli_trophies = {};
        if (kart.canli_monkeytype && !kart._canli_trophies.monkeytype) {
            kart._canli_trophies.monkeytype = kart.canli_monkeytype;
        }

        // Eğer Trophies (Başarılar) modundaysak (Beta Ekranı)
        const _tr = (k, fb) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(k, fb) : fb;
        if (isAchievementsMode) {
            masterView.style.display = 'flex';
            if (detailView) detailView.style.display = 'none';
            if (detailBody) detailBody._lastTrophyHtml = '';
            if (detailFooter) { detailFooter.innerHTML = ''; detailFooter.style.display = 'none'; }
            masterList.innerHTML = `
                <div class="companion-empty-state" style="padding: 4cqh 2cqw; text-align: center; flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 1cqh;">
                    <span class="picker-soon-badge" style="font-size: 0.72rem; padding: 4px 10px;">${this.escapeHtml(_tr('trophies.betaBadge', 'BETA SÜRECİNDE'))}</span>
                    <div class="companion-empty-title" style="margin-top: 0.4cqh; color: #fcc419;">${this.escapeHtml(_tr('trophies.betaTitle', 'Kişisel Başarılar & Kupalar'))}</div>
                    <p class="companion-empty-desc" style="color: var(--text-tertiary); max-width: 240px;">${this.escapeHtml(_tr('trophies.betaDesc', 'Ödüller, sertifikalar ve kişisel dönüm noktaları vitrini şu an geliştirme aşamasında.'))}</p>
                </div>
            `;
            return;
        }

        const aktifTrophyler = (typeof TrophiesManager !== 'undefined')
            ? (isWidgetsMode ? TrophiesManager.aktifWidgetlariAl(kart) : TrophiesManager.aktifOyunlariAl(kart))
            : [];

        const tekilIsim = isWidgetsMode ? _tr('wing.widget', 'Widget') : _tr('wing.game', 'Oyun');
        const ekleButonMetni = isWidgetsMode ? _tr('wing.addWidget', 'Widget Ekle') : _tr('wing.addGame', 'Oyun Ekle');
        const bosAciklamaSahip = isWidgetsMode
            ? _tr('wing.emptyOwnerWidgets', 'Monkeytype, Chess.com, Lichess ve Duolingo istatistiklerini ve serilerini profilinde sergile.')
            : _tr('wing.emptyOwnerGames', 'Rekabetçi oyun derecelerini, aktif ve zirve (peak) elolarını profilinde sergile.');
        const bosBaslikZiyaretci = isWidgetsMode
            ? _tr('wing.emptyVisitorWidgetsTitle', 'Henüz Widget Eklenmemiş')
            : _tr('wing.emptyVisitorGamesTitle', 'Henüz Oyun Eklenmemiş');
        const bosAciklamaZiyaretci = isWidgetsMode
            ? _tr('wing.emptyVisitorWidgetsDesc', "Kullanıcı bu vitrinde henüz bir yetenek veya alışkanlık widget'ı paylaşmamış.")
            : _tr('wing.emptyVisitorGamesDesc', 'Kullanıcı bu vitrinde henüz bir rekabetçi oyun profili paylaşmamış.');

        // Sadece 1 öğe varsa ve kullanıcı manuel olarak ana listeye dönmediyse doğrudan detayı aç
        if (aktifTrophyler.length === 1 && !AppState.manualTrophyMaster && !AppState.activeTrophyDetail) {
            AppState.activeTrophyDetail = aktifTrophyler[0].tur;
        }

        const activeTur = AppState.activeTrophyDetail || null;

        if (!activeTur) {
            // ==========================================
            // MASTER GÖRÜNÜMÜ: Kompakt Liste (Lazy Detail)
            // ==========================================
            masterView.style.display = 'flex';
            if (detailView) detailView.style.display = 'none';
            if (detailBody) detailBody._lastTrophyHtml = '';
            if (detailFooter) { detailFooter.innerHTML = ''; detailFooter.style.display = 'none'; }

            const trophiesCompanion = document.getElementById('trophiesCompanionCard');
            if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');

            let itemsHtml = '';

            if (aktifTrophyler.length > 0) {
                itemsHtml += aktifTrophyler.map(item => {
                    const rawLive = kart._canli_trophies?.[item.tur] || TrophiesManager._getCache(item.tur, item.kullanici, item.snap?.region || '') || null;
                    const norm = TrophiesManager.getNormalizedTrophyData(item.tur, item.kullanici, rawLive, item.snap);
                    const fallbackHarf = (norm.baslik || 'NK').substring(0, 2).toUpperCase();
                    const isPlaceholderHero = !norm.heroValue || norm.heroValue === '—' || norm.heroValue === 'Profil Bağlı' || norm.heroValue === 'Profile Linked' || norm.heroValue === 'FACEIT' || norm.heroValue === 'CS2';
                    const summaryPill = (!isPlaceholderHero && (rawLive || item.snap?.aktif))
                        ? `<span class="companion-row-live-pill">${this.escapeHtml(norm.heroValue)}</span>`
                        : '';

                    return `
                        <div class="companion-row-item" data-trophy-id="${this.escapeHtml(item.tur)}" role="button" tabindex="0">
                            <div class="companion-row-icon-wrap" style="background: rgba(255, 255, 255, 0.06); border: 1px solid ${this.escapeHtml(norm.accent)}44;">
                                <img src="${this.escapeHtml(norm.faviconUrl)}" class="companion-row-favicon" loading="lazy" alt="${this.escapeHtml(norm.baslik)}" data-img-fallback="next-inline-flex">
                                <span style="display:none; font-weight: 800; font-size: 0.75rem; color: var(--text-primary);">${this.escapeHtml(fallbackHarf)}</span>
                            </div>
                            <div class="companion-row-info">
                                <span class="companion-row-title">${this.escapeHtml(norm.baslik)}${this.renderVerifyBadge(norm, true)}</span>
                                <span class="companion-row-meta">${this.escapeHtml(norm.handle)}</span>
                            </div>
                            ${summaryPill}
                            ${isUserOwner ? `
                                <button type="button" class="companion-row-del-btn" data-del-trophy="${this.escapeHtml(item.tur)}" data-trophy-title="${this.escapeHtml(norm.baslik)}" title="${this.escapeHtml(_tr('trophies.removeTitle', '{name} {unit} Kaldır').replace('{name}', norm.baslik).replace('{unit}', tekilIsim))}">
                                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                </button>
                            ` : ''}
                        </div>
                    `;
                }).join('');

                if (isUserOwner) {
                    itemsHtml += `
                        <button type="button" class="companion-add-row-btn" id="trophiesMasterAddBtn" style="margin-top: 4px;">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            <span>${ekleButonMetni}</span>
                        </button>
                    `;
                }
            } else {
                if (isUserOwner) {
                    itemsHtml = `
                        <div class="companion-empty-state" style="padding: 4cqh 2cqw; text-align: center; flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                            <div class="companion-empty-title" style="margin-bottom: 0.8cqh;">${ekleButonMetni}</div>
                            <p class="companion-empty-desc" style="margin-bottom: 2.2cqh; color: var(--text-tertiary);">${bosAciklamaSahip}</p>
                            <button type="button" class="companion-add-row-btn" id="trophiesMasterAddBtn" style="width: auto; padding: 1.2cqh 5cqw;">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                                    <line x1="12" y1="5" x2="12" y2="19"></line>
                                    <line x1="5" y1="12" x2="19" y2="12"></line>
                                </svg>
                                <span>${ekleButonMetni}</span>
                            </button>
                        </div>
                    `;
                } else {
                    itemsHtml = `
                        <div class="companion-empty-state" style="padding: 4cqh 2cqw; text-align: center; flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                            <div class="companion-empty-title">${bosBaslikZiyaretci}</div>
                            <p class="companion-empty-desc" style="color: var(--text-tertiary);">${bosAciklamaZiyaretci}</p>
                        </div>
                    `;
                }
            }

            masterList.innerHTML = itemsHtml;

            // Master satır tıklamaları (Lazy Detail Render)
            masterList.querySelectorAll('.companion-row-item').forEach(item => {
                item.onclick = (e) => {
                    if (e.target.closest('.companion-row-del-btn')) return;
                    const trophyId = item.dataset.trophyId;
                    if (trophyId) {
                        AppState.activeTrophyDetail = trophyId;
                        if (typeof Router !== 'undefined' && typeof Router.pushNavState === 'function') {
                            Router.pushNavState('trophy-detail');
                        }
                        this.trophiesCiz(kart);
                    }
                };
                item.onkeydown = (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        if (e.target.closest('.companion-row-del-btn, button, a')) return;
                        e.preventDefault();
                        item.click();
                    }
                };
            });

            // Master satır silme tıklamaları
            masterList.querySelectorAll('.companion-row-del-btn').forEach(delBtn => {
                delBtn.onclick = async (e) => {
                    e.stopPropagation();
                    const trophyId = delBtn.dataset.delTrophy;
                    const trophyTitle = delBtn.dataset.trophyTitle || tekilIsim;
                    if (trophyId && typeof EditManager !== 'undefined' && EditManager.TrophiesView) {
                        await EditManager.TrophiesView.trophySil(trophyId, trophyTitle);
                    }
                };
            });

            // Master Add Buton
            const masterAddBtn = masterList.querySelector('#trophiesMasterAddBtn');
            if (masterAddBtn) {
                masterAddBtn.onclick = () => {
                    if (typeof EditManager !== 'undefined' && EditManager.TrophyPicker) {
                        EditManager.TrophyPicker.ac();
                    }
                };
            }

        } else {
            // ==========================================
            // DETAY GÖRÜNÜMÜ: Evrensel 4 Katmanlı Root Layout
            // ==========================================
            masterView.style.display = 'none';
            if (detailView) detailView.style.display = 'flex';

            const meta = (typeof TrophiesManager !== 'undefined' && TrophiesManager.katalogOgesiBul(activeTur)) || {
                id: activeTur,
                tur: activeTur,
                baslik: activeTur.toUpperCase(),
                domain: `${activeTur}.com`,
                accent: '#3b5bdb',
                girdiEtiket: 'Kullanıcı Adı'
            };

            if (detailTitle) detailTitle.textContent = meta.baslik;

            const trophiesCompanion = document.getElementById('trophiesCompanionCard');
            const isDetailEditing = trophiesCompanion && trophiesCompanion.classList.contains('is-detail-editing');

            // Oyun detayına özel atmosferik banner sınıfları
            if (trophiesCompanion) {
                trophiesCompanion.classList.remove('is-lol-view', 'is-valorant-view', 'is-cs2-view', 'is-brawlhalla-view', 'is-osu-view');
                if (activeTur === 'lol') trophiesCompanion.classList.add('is-lol-view');
                else if (activeTur === 'valorant') trophiesCompanion.classList.add('is-valorant-view');
                else if (activeTur === 'cs2' || activeTur === 'faceit') trophiesCompanion.classList.add('is-cs2-view');
                else if (activeTur === 'brawlhalla') trophiesCompanion.classList.add('is-brawlhalla-view');
                else if (activeTur === 'osu') trophiesCompanion.classList.add('is-osu-view');
            }

            const seciliOge = aktifTrophyler.find(t => t.tur === activeTur) || null;
            const draftForActive = (isDetailEditing && typeof EditManager !== 'undefined' && EditManager.BentoEditor?.isOpenFor?.(activeTur))
                ? EditManager.BentoEditor.draft
                : null;
            const kullanici = seciliOge ? seciliOge.kullanici : (draftForActive ? (draftForActive.kullanici || meta.baslik) : '');

            const editToggleBtn = document.getElementById('trophiesEditToggleBtn');
            if (editToggleBtn) {
                editToggleBtn.style.display = (isUserOwner && (seciliOge?.kullanici || draftForActive)) ? 'inline-flex' : 'none';
                editToggleBtn.classList.toggle('is-active', isDetailEditing);
                editToggleBtn.title = isDetailEditing
                    ? _tr('trophies.editFinishTitle', 'Düzenlemeyi Bitir')
                    : _tr('trophies.editItemTitle', '{unit} Düzenle').replace('{unit}', tekilIsim);
            }

            if (deleteActiveBtn) {
                deleteActiveBtn.style.display = (isUserOwner && isDetailEditing && seciliOge?.kullanici) ? 'inline-flex' : 'none';
            }

            // Geri butonu
            if (backBtn) {
                backBtn.title = isWidgetsMode
                    ? _tr('wing.backToWidgets', 'Widgetlara Geri Dön')
                    : _tr('wing.backToGames', 'Oyunlara Geri Dön');
                backBtn.onclick = () => {
                    AppState.activeTrophyDetail = null;
                    AppState.manualTrophyMaster = true;
                    if (trophiesCompanion) trophiesCompanion.classList.remove('is-detail-editing');
                    if (typeof EditManager !== 'undefined' && EditManager.BentoEditor?.draft) {
                        EditManager.BentoEditor.closeModal(false);
                        EditManager.BentoEditor._unbindApiMenuClose?.();
                        EditManager.BentoEditor._unbindEditorKeydown?.();
                        EditManager.BentoEditor.draft = null;
                        EditManager.BentoEditor.activeBlockId = null;
                        EditManager.BentoEditor._apiStatus = null;
                    }
                    if (typeof Router !== 'undefined' && typeof Router.popNavState === 'function') {
                        Router.popNavState('trophy-detail');
                    }
                    this.trophiesCiz(kart);
                };
            }

            if ((kullanici || draftForActive) && typeof TrophiesManager !== 'undefined') {
                let rawLive = kart._canli_trophies?.[activeTur] || (seciliOge ? TrophiesManager._getCache(activeTur, kullanici, seciliOge?.snap?.region || '') : null) || null;
                const baseNorm = TrophiesManager.getNormalizedTrophyData(activeTur, seciliOge?.kullanici || draftForActive?.kullanici || '', rawLive, seciliOge?.snap || null);
                const isBentoEdit = Boolean(draftForActive && baseNorm.useBento && typeof EditManager !== 'undefined' && EditManager.BentoEditor);
                const renderNorm = isBentoEdit ? EditManager.BentoEditor.getRenderNorm(activeTur, baseNorm) : baseNorm;

                if (detailBody) {
                    const nextHtml = this.renderTrophyRootLayout(renderNorm, {
                        isEditing: isBentoEdit,
                        isTemplated: isBentoEdit ? Boolean(EditManager.BentoEditor.draft?.isTemplated) : undefined,
                        setupStep: isBentoEdit ? (EditManager.BentoEditor.draft?.step || 2) : 2,
                        activeBlockId: isBentoEdit ? EditManager.BentoEditor.activeBlockId : null
                    });
                    if (isBentoEdit || detailBody._lastTrophyHtml !== nextHtml) {
                        const isSameRevealedTur = !isBentoEdit
                            && (
                                (detailBody._revealedTrophyTur === activeTur && Boolean(detailBody.querySelector('.bento-card.is-bento-ready')))
                                || (detailBody._activeTrophyTur === activeTur && Boolean(detailBody.querySelector('.bento-card.is-bento-loading')))
                            );
                        detailBody.innerHTML = nextHtml;
                        detailBody._lastTrophyHtml = isBentoEdit ? '' : nextHtml;
                        detailBody._activeTrophyTur = isBentoEdit ? '' : activeTur;

                        if (isBentoEdit) {
                            detailBody._bentoLoadToken = (detailBody._bentoLoadToken || 0) + 1;
                            detailBody._revealedTrophyTur = '';
                            EditManager.BentoEditor.bindDom(detailBody);
                        } else {
                            this._applyBentoReveal(detailBody, { activeTur, keepVisible: isSameRevealedTur });
                        }
                    }
                }

                // Eğer canlı veri henüz bellekte yoksa (ve tamamen manuel v2 oyun değilse) arka planda lazy olarak çek
                const isExplicitManualV2 = Boolean(
                    seciliOge?.snap?.v === 2 &&
                    seciliOge?.snap?.verification === 'manual' &&
                    (!Array.isArray(seciliOge?.snap?.blocks) || !seciliOge.snap.blocks.some(b => b && b.source === 'api'))
                );
                if (!isBentoEdit && !isExplicitManualV2 && seciliOge?.kullanici && !rawLive) {
                    if (typeof TrophiesManager._syncItemIfNeeded === 'function') {
                        TrophiesManager._syncItemIfNeeded(kart, seciliOge).then(updated => {
                            if (updated && AppState.activeTrophyDetail === activeTur) {
                                this.trophiesCiz(kart);
                            }
                        }).catch(() => {});
                    }
                }

                if (detailFooter) {
                    if (isBentoEdit || !baseNorm.profileUrl || !seciliOge?.kullanici) {
                        detailFooter.innerHTML = '';
                        detailFooter.style.display = 'none';
                    } else {
                        const fallbackHarf = (baseNorm.baslik || 'NK').substring(0, 2).toUpperCase();
                        const isLol = activeTur === 'lol';
                        const isVal = activeTur === 'valorant';
                        const isBh = seciliOge?.tur === 'brawlhalla';
                        const isOsu = activeTur === 'osu';
                        const footerLabel = isLol ? 'OP.GG' : (isVal ? 'TRACKER.GG' : (isBh ? 'COREHALLA' : (isOsu ? 'OSU!' : baseNorm.handle)));
                        detailFooter.innerHTML = `
                            <a href="${this.escapeHtml(this.safeUrl(baseNorm.profileUrl))}" target="_blank" rel="noopener noreferrer" class="companion-footer-link" title="${this.escapeHtml(_tr('trophies.viewProfileTitle', '{name} Profilini Gör').replace('{name}', baseNorm.baslik))}">
                                <span class="companion-link-favicon-wrap">
                                    <img src="${this.escapeHtml(baseNorm.faviconUrl)}" class="companion-row-favicon" loading="lazy" alt="${this.escapeHtml(baseNorm.baslik)}" data-img-fallback="next-inline-flex">
                                    <span class="mt-brand-icon" style="display:none;">${this.escapeHtml(fallbackHarf)}</span>
                                </span>
                                <span class="companion-link-domain">${this.escapeHtml(footerLabel)}</span>
                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" class="mt-link-icon">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                    <polyline points="15 3 21 3 21 9"></polyline>
                                    <line x1="10" y1="14" x2="21" y2="3"></line>
                                </svg>
                            </a>
                        `;
                        detailFooter.style.display = 'flex';
                    }
                }
            } else {
                if (detailBody) {
                    detailBody._lastTrophyHtml = '';
                    detailBody._revealedTrophyTur = '';
                    detailBody.innerHTML = `<p class="placeholder-text" style="text-align: center; color: var(--text-tertiary); padding: 3cqh 0;">${this.escapeHtml(_tr('trophies.notConnected', 'Henüz {name} hesabı bağlanmamış.').replace('{name}', meta.baslik))}</p>`;
                }
                if (detailFooter) {
                    detailFooter.innerHTML = '';
                    detailFooter.style.display = 'none';
                }
            }
        }

        if (isUserOwner && typeof EditManager !== 'undefined' && EditManager.TrophiesView) {
            EditManager.TrophiesView.init();
        }
    },

    renderVerifyBadge(norm, compact = false) {
        if (!norm) return '';
        const trust = norm.trustLevel || (norm.verified === true ? 'verified' : 'manual');
        if (typeof this.renderTrustBadge === 'function') {
            return this.renderTrustBadge(trust, compact);
        }
        return '';
    },

    /**
     * Gaming ve Widget Bento kartlarının parça parça yüklenmesi yerine
     * tüm görseller hazır olduğunda (veya kısa güvenlik zaman aşımında) tek seferde açılmasını sağlar.
     */
    _applyBentoReveal(detailBody, options = {}) {
        if (!detailBody) return;
        const activeTur = options.activeTur || '';
        const keepVisible = Boolean(options.keepVisible);
        if (!detailBody._dualRankBound) {
            detailBody._dualRankBound = true;
            const toggleDual = (el) => {
                if (!el || detailBody.querySelector('.bento-card.is-editing')) return;
                const flipped = el.classList.toggle('is-dual-flipped');
                el.setAttribute('aria-pressed', flipped ? 'true' : 'false');
            };
            detailBody.addEventListener('click', (e) => {
                if (e.target.closest('a[href]')) return;
                const dualEl = e.target.closest('.bento-block:is(.has-dual-rank, .has-dual-mode, .has-dual-gear, .has-dual-playtime)');
                if (dualEl) toggleDual(dualEl);
            });
            detailBody.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                if (e.target.closest('a[href]')) return;
                const dualEl = e.target.closest('.bento-block:is(.has-dual-rank, .has-dual-mode, .has-dual-gear, .has-dual-playtime)');
                if (dualEl) {
                    e.preventDefault();
                    toggleDual(dualEl);
                }
            });
        }
        const card = detailBody.querySelector('.bento-card');
        if (!card) return;

        const token = (detailBody._bentoLoadToken || 0) + 1;
        detailBody._bentoLoadToken = token;

        if (keepVisible) {
            card.classList.remove('is-bento-loading', 'is-bento-entering');
            card.classList.add('is-bento-ready');
            detailBody._revealedTrophyTur = activeTur;
            return;
        }

        const pendingImgs = Array.from(card.querySelectorAll('img')).filter(img => {
            if (!img.getAttribute('src')) return false;
            if (img.getAttribute('loading') === 'lazy') return false;
            return !img.complete;
        });

        if (pendingImgs.length === 0) {
            card.classList.remove('is-bento-loading', 'is-bento-ready');
            card.classList.add('is-bento-entering');
            requestAnimationFrame(() => {
                if (detailBody._bentoLoadToken !== token) return;
                card.classList.remove('is-bento-entering');
                card.classList.add('is-bento-ready');
                detailBody._revealedTrophyTur = activeTur;
            });
            return;
        }

        card.classList.remove('is-bento-ready', 'is-bento-entering');
        card.classList.add('is-bento-loading');

        let revealed = false;
        let timerId = null;
        const reveal = (timedOut = false) => {
            if (revealed || detailBody._bentoLoadToken !== token) return;
            revealed = true;
            if (timerId) {
                clearTimeout(timerId);
                timerId = null;
            }
            if (timedOut) {
                pendingImgs.forEach(img => {
                    if (!img.complete) {
                        img.classList.add('bento-img-pending');
                        const markLoaded = () => {
                            img.classList.add('is-loaded');
                        };
                        img.addEventListener('load', markLoaded, { once: true });
                        img.addEventListener('error', markLoaded, { once: true });
                    }
                });
            }
            requestAnimationFrame(() => {
                if (detailBody._bentoLoadToken !== token) return;
                card.classList.remove('is-bento-loading');
                card.classList.add('is-bento-ready');
                detailBody._revealedTrophyTur = activeTur;
            });
        };

        timerId = setTimeout(() => reveal(true), 850);

        const waitList = pendingImgs.map(img => new Promise(resolve => {
            const onError = () => {
                img.removeEventListener('load', onLoad);
                img.removeEventListener('error', onError);
                resolve();
            };
            const onLoad = () => {
                img.removeEventListener('load', onLoad);
                img.removeEventListener('error', onError);
                if (typeof img.decode === 'function') {
                    img.decode().catch(() => {}).then(resolve);
                } else {
                    resolve();
                }
            };
            img.addEventListener('load', onLoad, { once: true });
            img.addEventListener('error', onError, { once: true });
        }));

        Promise.all(waitList).then(() => reveal(false));
    },

    /**
     * Tüm Gaming oyunlarını ve Widget'ları ortak Modüler Bento kartı ile çizer.
     */
    renderTrophyRootLayout(norm, options = {}) {
        if (!norm || typeof this.renderGamingBentoCard !== 'function') return '';
        return this.renderGamingBentoCard(norm, options);
    }
};
