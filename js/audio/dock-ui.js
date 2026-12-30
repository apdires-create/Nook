import { AppState } from '../state.js';

const _adT = (key, fallback = '') => (typeof NookShared !== 'undefined' && typeof NookShared.t === 'function') ? NookShared.t(key, fallback) : fallback;

export const audioDockUiPart = {
// #region 7: ALT YATAY DAVET -> 2 AŞAMALI SAĞ ALT MİNİ BUTON DURUM MAKİNESİ
    _clearDockTimers() {
        if (this._idleTimer) {
            clearTimeout(this._idleTimer);
            this._idleTimer = null;
        }
        if (this._morphTimer) {
            clearTimeout(this._morphTimer);
            this._morphTimer = null;
        }
        if (this._cornerGlideAnim) {
            try { this._cornerGlideAnim.cancel(); } catch (_) {}
            this._cornerGlideAnim = null;
        }
        const dock = document.getElementById('nookAudioDock');
        if (dock) dock.classList.remove('is-gliding');
    },

    _scheduleInitialTimers() {
        this._clearDockTimers();
        this._inviteStartAt = Date.now();
        // 5 saniye içinde etkileşim olmazsa ortada küçülüp sağ alt köşeye çekil
        this._idleTimer = setTimeout(() => {
            this._idleTimer = null;
            this.collapseToCorner(true);
        }, 5000);
    },

    collapseToCorner(animate = true) {
        this._clearDockTimers();
        if (this._dockState === 'corner') return;
        if (this._dockState === 'morphing') {
            if (!animate) {
                this._dockState = 'corner';
                this._syncDockUI();
            }
            return;
        }

        const dock = document.getElementById('nookAudioDock');
        const inviteBar = document.getElementById('audioInviteBar');
        const cornerBtn = document.getElementById('audioCornerBtn');

        if (!animate || this._isReducedMotion() || this._dockState !== 'expanded' || !dock || !inviteBar || !cornerBtn) {
            this._dockState = 'corner';
            this._syncDockUI();
            return;
        }

        // Aşama 1: Alt ortada kendi merkezine doğru 42x42 butona dönüş
        this._dockState = 'morphing';
        this._syncDockUI();

        this._morphTimer = setTimeout(() => {
            this._morphTimer = null;
            const fromRect = inviteBar.getBoundingClientRect();

            // Aşama 2: Aynı piksel merkezinden sağ alt köşeye süzül
            this._dockState = 'corner';
            dock.classList.add('is-gliding');
            this._syncDockUI();

            const toRect = cornerBtn.getBoundingClientRect();
            const dx = (fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2);
            const dy = (fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2);

            if (typeof cornerBtn.animate === 'function' && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
                this._cornerGlideAnim = cornerBtn.animate([
                    { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1)` },
                    { transform: 'translate3d(0, 0, 0) scale(1)' }
                ], {
                    duration: 380,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
                });
                const clearGlide = () => {
                    dock.classList.remove('is-gliding');
                    this._cornerGlideAnim = null;
                };
                this._cornerGlideAnim.onfinish = clearGlide;
                this._cornerGlideAnim.oncancel = clearGlide;
            } else {
                dock.classList.remove('is-gliding');
            }
        }, 240);
    },

    setPopoverOpen(open) {
        const next = !!open;
        if (this._isPopoverOpen === next) return;
        this._isPopoverOpen = next;
        if (next && this._isOwner) {
            this._draftConfig = { ...this._audioConfig };
            this._renderOwnerSettings();
        }
        this._syncDockUI();
    },

    openOwnerSettings() {
        if (!this._isOwner) return;
        this.collapseToCorner(false);
        this._draftConfig = { ...this._audioConfig };
        this._renderOwnerSettings();
        this.setPopoverOpen(true);
    },
    // #endregion

    // #region 8: DOCK RENDER & SAHİP AYARLARI (SUPABASE KAYIT)
    _syncDockUI() {
        const dock = document.getElementById('nookAudioDock');
        if (!dock) return;

        const isVisible = this._dockState !== 'hidden';
        dock.hidden = !isVisible;
        if (!isVisible) return;

        dock.classList.toggle('is-expanded', this._dockState === 'expanded');
        dock.classList.toggle('is-morphing', this._dockState === 'morphing');
        dock.classList.toggle('is-corner', this._dockState === 'corner');
        dock.classList.toggle('is-playing', this._isPlaying);
        dock.classList.toggle('is-popover-open', this._isPopoverOpen);

        const activePreset = (this._isOwner && this._isPopoverOpen && this._draftConfig)
            ? this._draftConfig.preset
            : this._audioConfig.preset;
        const track = this.getActiveTrack(activePreset);

        const inviteCover = document.getElementById('audioInviteCover');
        const inviteTitle = document.getElementById('audioInviteTitle');
        const inviteActionText = document.getElementById('audioInviteActionText');
        const inviteBtn = document.getElementById('audioInviteMainBtn');
        if (inviteCover) inviteCover.src = track.coverUrl;
        if (inviteTitle) inviteTitle.textContent = track.title;
        if (inviteActionText) inviteActionText.textContent = this._isPlaying ? _adT('audio.playing', 'Çalıyor') : _adT('audio.listen', 'Dinle');
        if (inviteBtn) inviteBtn.setAttribute('aria-pressed', this._isPlaying ? 'true' : 'false');

        const popCover = document.getElementById('audioPopoverCover');
        const popTitle = document.getElementById('audioPopoverTitle');
        const popSub = document.getElementById('audioPopoverSubtitle');
        const popPlayBtn = document.getElementById('audioPopoverPlayBtn');
        const volInput = document.getElementById('audioVolumeSlider');
        const sfxBtn = document.getElementById('audioSfxToggleBtn');
        const cornerBtn = document.getElementById('audioCornerBtn');

        if (popCover) popCover.src = track.coverUrl;
        if (popTitle) popTitle.textContent = track.title;
        if (popSub) popSub.textContent = track.subtitle;
        if (popPlayBtn) {
            popPlayBtn.setAttribute('aria-pressed', this._isPlaying ? 'true' : 'false');
            const playLabel = this._isPlaying ? _adT('audio.pause', 'Duraklat') : _adT('audio.play', 'Oynat');
            popPlayBtn.title = playLabel;
            popPlayBtn.setAttribute('aria-label', playLabel);
        }
        if (volInput && document.activeElement !== volInput) {
            volInput.value = String(Math.round(this._volume * 100));
        }
        if (sfxBtn) {
            const on = !this._uiMuted;
            sfxBtn.setAttribute('aria-checked', on ? 'true' : 'false');
            sfxBtn.classList.toggle('is-active', on);
        }
        if (cornerBtn) {
            cornerBtn.setAttribute('aria-expanded', this._isPopoverOpen ? 'true' : 'false');
            const cornerTitle = this._isOwner
                ? _adT('audio.cornerOwnerTitle', 'Ses & Müzik Ayarları')
                : (this._isPlaying
                    ? _adT('audio.cornerPlayingTitle', '{title} — Çalıyor').replace('{title}', track.title)
                    : _adT('audio.cornerListenTitle', '{title} — Dinle').replace('{title}', track.title));
            cornerBtn.title = cornerTitle;
            cornerBtn.setAttribute('aria-label', cornerTitle);
        }

        const ownerSection = document.getElementById('audioOwnerSettings');
        if (ownerSection) {
            ownerSection.hidden = !this._isOwner;
        }
        const ownerFooter = document.getElementById('audioOwnerFooter');
        if (ownerFooter) {
            ownerFooter.hidden = !this._isOwner;
        }
    },

    _renderOwnerSettings() {
        const section = document.getElementById('audioOwnerSettings');
        if (!section || !this._isOwner) return;
        const draft = this._draftConfig || { ...this._audioConfig };
        const isAuto = (draft.preset || 'auto') === 'auto';
        const resolvedId = this.resolveTrackId(draft.preset);

        const enabledBtn = document.getElementById('audioOwnerEnabledToggle');
        if (enabledBtn) {
            enabledBtn.setAttribute('aria-checked', draft.enabled ? 'true' : 'false');
            enabledBtn.classList.toggle('is-active', !!draft.enabled);
        }

        const autoBtn = document.getElementById('audioOwnerAutoToggle');
        if (autoBtn) {
            autoBtn.setAttribute('aria-checked', isAuto ? 'true' : 'false');
            autoBtn.classList.toggle('is-active', isAuto);
        }

        const listEl = document.getElementById('audioOwnerPresetList');
        if (listEl) {
            listEl.classList.toggle('is-auto-mode', isAuto);

            listEl.innerHTML = Object.values(this.PRESET_TRACKS).map(t => {
                const isSel = resolvedId === t.id;
                const coverUrl = this.getCoverDataUri(t.id);
                const subText = _adT(`audio.track.${t.id}.sub`, t.subtitle);
                return `
                    <button type="button" class="audio-preset-item${isSel ? ' is-selected' : ''}" data-audio-preset="${t.id}">
                        <img src="${coverUrl}" alt="${t.title}" class="audio-preset-cover">
                        <span class="audio-preset-meta">
                            <span class="audio-preset-name">${t.title}</span>
                            <span class="audio-preset-sub">${subText}</span>
                        </span>
                        <span class="audio-preset-check" aria-hidden="true">${isSel ? '✓' : ''}</span>
                    </button>
                `;
            }).join('');

            listEl.querySelectorAll('[data-audio-preset]').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const chosen = btn.dataset.audioPreset;
                    // Manuel parça seçildiğinde "Temaya Göre Otomatik" anahtarını kapat
                    this._draftConfig = { ...(this._draftConfig || this._audioConfig), preset: chosen };
                    this._renderOwnerSettings();
                    if (this._draftConfig.enabled !== false) {
                        this.startAmbient(chosen);
                    } else {
                        this._syncDockUI();
                    }
                });
            });
        }
    },

    async saveOwnerSettings() {
        if (!this._isOwner || this._isSaving) return;
        if (typeof supabaseClient === 'undefined' || !supabaseClient || typeof kartVerisi === 'undefined' || !kartVerisi?.auth_id) {
            return;
        }

        const saveBtn = document.getElementById('audioOwnerSaveBtn');
        this._isSaving = true;
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = _adT('audio.saving', 'Kaydediliyor...');
        }

        const draft = this._draftConfig || this._audioConfig;
        const nextAudio = {
            enabled: draft.enabled !== false,
            preset: draft.preset || 'auto',
            volume: Number(this._volume.toFixed(2)),
            ui_sfx: !this._uiMuted
        };

        const orij = (typeof EditManager !== 'undefined' && EditManager.state?.orijinalVeri) ? EditManager.state.orijinalVeri : null;
        const tabanFront = (orij?.front_data && typeof orij.front_data === 'object')
            ? { ...orij.front_data }
            : { ...(kartVerisi.front_data || {}) };

        const prevKartAudio = kartVerisi.front_data?.audio ? { ...kartVerisi.front_data.audio } : undefined;
        const prevOrijAudio = orij?.front_data?.audio ? { ...orij.front_data.audio } : undefined;

        const payloadFront = { ...tabanFront, audio: nextAudio };

        if (!kartVerisi.front_data) kartVerisi.front_data = {};
        kartVerisi.front_data.audio = { ...nextAudio };
        if (orij) {
            if (!orij.front_data) orij.front_data = {};
            orij.front_data.audio = { ...nextAudio };
        }

        try {
            if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                await ProfileStore.save({ front_data: payloadFront }, { syncCache: false });
            } else {
                const { data, error } = await supabaseClient
                    .from('profiles')
                    .update({ front_data: payloadFront })
                    .eq('auth_id', kartVerisi.auth_id)
                    .select('id');

                if (error) throw error;
                if (!data || data.length === 0) throw new Error('Profil güncellenmedi.');
            }

            this._audioConfig = { ...nextAudio };
            if (!nextAudio.enabled && this._isPlaying) {
                this.stopAmbient();
            }
            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }

            if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                EditManager.Global.toastGoster(_adT('audio.saveSuccess', 'Müzik ayarları kaydedildi.'), 'success');
            }
            this.setPopoverOpen(false);
        } catch (err) {
            console.error('[AudioEngine] Müzik ayarları kaydedilemedi:', err);
            if (prevKartAudio === undefined) delete kartVerisi.front_data.audio;
            else kartVerisi.front_data.audio = prevKartAudio;
            if (orij) {
                if (prevOrijAudio === undefined) delete orij.front_data.audio;
                else orij.front_data.audio = prevOrijAudio;
            }
            if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                EditManager.Global.toastGoster(_adT('audio.saveError', 'Müzik ayarları kaydedilemedi.'), 'error');
            }
        } finally {
            this._isSaving = false;
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = _adT('audio.saveBtn', 'Ayarları Kaydet');
            }
            this._syncDockUI();
        }
    },
    // #endregion

    // #region 9: YAŞAM DÖNGÜSÜ & OLAY BAĞLANTILARI
    _bindGlobalEvents() {
        if (this._initialized) return;
        this._initialized = true;

        // İlk kullanıcı dokunuşunda Web Audio Context'i uyandır
        const unlock = () => {
            if (!this._ctx) {
                this._ensureContext(true);
            } else if (this._ctx.state === 'suspended') {
                this._ctx.resume().catch(() => {});
            }
        };
        document.addEventListener('pointerdown', unlock, { passive: true, capture: true, once: true });

        // Masaüstünde hover sesleri (büyük etkileşim alanlarında)
        const hoverCapable = typeof window.matchMedia === 'function'
            && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

        const interactiveHoverSelector = [
            '.top-nav-btn',
            '.card-flag-btn',
            '.tag-pill',
            '.nook-link-row',
            '.companion-row-item',
            '.top-item-card',
            '.trophy-card-unit',
            '.flip-trigger-btn',
            '.mobile-flip-hint',
            '.companion-back-btn',
            '.nook-icon-btn',
            '.audio-invite-bar',
            '.audio-corner-btn',
            '.audio-preset-item'
        ].join(', ');

        if (hoverCapable) {
            document.addEventListener('pointerover', (e) => {
                if (this._isEditingTarget(e.target)) return;
                const match = e.target.closest(interactiveHoverSelector);
                if (!match || match === this._lastHoveredEl) return;
                this._lastHoveredEl = match;
                this.playHover();
            }, { passive: true });

            document.addEventListener('pointerout', (e) => {
                if (this._lastHoveredEl && (!e.relatedTarget || !this._lastHoveredEl.contains(e.relatedTarget))) {
                    this._lastHoveredEl = null;
                }
            }, { passive: true });
        }

        const interactiveClickSelector = [
            'button',
            'a',
            '.tag-pill',
            '.companion-row-item',
            '.top-item-card',
            '.trophy-card-unit',
            '[role="button"]'
        ].join(', ');

        document.addEventListener('click', (e) => {
            const target = e.target;
            if (this._isEditingTarget(target)) return;

            const dock = document.getElementById('nookAudioDock');
            if (this._isPopoverOpen && dock && !dock.contains(target)) {
                this.setPopoverOpen(false);
            }

            if (target.closest(interactiveClickSelector)) {
                if (!target.closest('#flipToFrontBtn, #cardFlipHintBtn')) {
                    this.playClick();
                }
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this._isPopoverOpen) {
                this.setPopoverOpen(false);
            }
        });

        // Tema değişiminde ses kimliğini ve otomatik seçili parçayı senkronize et
        const onThemeChange = () => {
            const activePreset = (this._isOwner && this._isPopoverOpen && this._draftConfig)
                ? this._draftConfig.preset
                : this._audioConfig.preset;
            if (this._isPlaying && (activePreset === 'auto' || !activePreset)) {
                this.startAmbient('auto');
            }
            if (this._isOwner && this._isPopoverOpen) {
                this._renderOwnerSettings();
            }
            this._syncDockUI();
        };
        window.addEventListener('nook:theme-applied', onThemeChange);
        window.addEventListener('nook:theme-cleared', onThemeChange);
        window.addEventListener('nook:langchange', () => {
            if (this._isOwner && this._isPopoverOpen) {
                this._renderOwnerSettings();
            }
            this._syncDockUI();
            if (typeof this._syncPreviewButtons === 'function') {
                this._syncPreviewButtons();
            }
        });

        window.addEventListener('pagehide', () => {
            this._cancelFade();
            this._isPlaying = false;
            if (this._bgmAudio) {
                try { this._bgmAudio.pause(); } catch (_) {}
            }
            if (this._previewAudio) {
                try { this._previewAudio.pause(); } catch (_) {}
            }
            if (this._ctx && typeof this._ctx.close === 'function' && this._ctx.state !== 'closed') {
                this._ctx.close().catch(() => {});
            }
            this._ctx = null;
            this._sfxGain = null;
            this._noiseBuffer = null;
        });

        // Sekme arka plana alınınca MP3'ü, Web Audio Context'i ve varsa önizlemeyi duraklat, geri gelince devam ettir
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                const wasBgmActive = this._isPlaying && (this._bgmPausedByPreview || (this._bgmAudio && !this._bgmAudio.paused));
                if (this._previewUrl && !this._previewPaused) {
                    this.pausePreview({ resumeBgm: false });
                }
                if (wasBgmActive) {
                    this._isPausedByVisibility = true;
                    if (this._bgmAudio && !this._bgmAudio.paused) {
                        this._cancelFade();
                        this._bgmAudio.pause();
                    }
                }
                if (this._ctx && this._ctx.state === 'running') {
                    this._ctx.suspend().catch(() => {});
                }
                return;
            }

            if (this._ctx && this._ctx.state === 'suspended' && !this._uiMuted) {
                this._ctx.resume().catch(() => {});
            }

            if (this._bgmAudio && this._isPausedByVisibility) {
                this._isPausedByVisibility = false;
                if (this._isPlaying && !this._bgmPausedByPreview) {
                    this._bgmAudio.volume = 0;
                    const p = this._bgmAudio.play();
                    if (p && typeof p.then === 'function') {
                        p.then(() => {
                            if (this._isPlaying && !this._isPausedByVisibility && !this._bgmPausedByPreview) {
                                this._fadeAudioTo(this._getBgmVolume(), 350);
                            }
                        }).catch(() => {});
                    } else {
                        this._fadeAudioTo(this._getBgmVolume(), 350);
                    }
                }
            }
        });
    },

    _bindDockDOM() {
        const inviteMainBtn = document.getElementById('audioInviteMainBtn');
        const inviteCloseBtn = document.getElementById('audioInviteCloseBtn');
        const cornerBtn = document.getElementById('audioCornerBtn');
        const popPlayBtn = document.getElementById('audioPopoverPlayBtn');
        const popCloseBtn = document.getElementById('audioPopoverCloseBtn');
        const volInput = document.getElementById('audioVolumeSlider');
        const sfxToggleBtn = document.getElementById('audioSfxToggleBtn');
        const ownerEnabledBtn = document.getElementById('audioOwnerEnabledToggle');
        const ownerAutoBtn = document.getElementById('audioOwnerAutoToggle');
        const customUploadBtn = document.getElementById('audioOwnerCustomUploadBtn');
        const ownerSaveBtn = document.getElementById('audioOwnerSaveBtn');

        if (inviteMainBtn && !inviteMainBtn.dataset.bound) {
            inviteMainBtn.dataset.bound = '1';
            inviteMainBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!this._isPlaying) {
                    this.togglePlayback(true);
                } else {
                    this.collapseToCorner();
                }
            });
        }

        if (inviteCloseBtn && !inviteCloseBtn.dataset.bound) {
            inviteCloseBtn.dataset.bound = '1';
            inviteCloseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.collapseToCorner();
            });
        }

        if (cornerBtn && !cornerBtn.dataset.bound) {
            cornerBtn.dataset.bound = '1';
            cornerBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setPopoverOpen(!this._isPopoverOpen);
            });
        }

        if (popPlayBtn && !popPlayBtn.dataset.bound) {
            popPlayBtn.dataset.bound = '1';
            popPlayBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const targetPreset = (this._isOwner && this._draftConfig) ? this._draftConfig.preset : null;
                if (this._isPlaying) {
                    this.stopAmbient();
                } else {
                    this.startAmbient(targetPreset);
                }
            });
        }

        if (popCloseBtn && !popCloseBtn.dataset.bound) {
            popCloseBtn.dataset.bound = '1';
            popCloseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setPopoverOpen(false);
            });
        }

        if (volInput && !volInput.dataset.bound) {
            volInput.dataset.bound = '1';
            volInput.addEventListener('input', (e) => {
                e.stopPropagation();
                this.setVolume(Number(e.target.value) / 100);
            });
        }

        if (sfxToggleBtn && !sfxToggleBtn.dataset.bound) {
            sfxToggleBtn.dataset.bound = '1';
            sfxToggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setUiMuted(!this._uiMuted);
            });
        }

        if (ownerEnabledBtn && !ownerEnabledBtn.dataset.bound) {
            ownerEnabledBtn.dataset.bound = '1';
            ownerEnabledBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const current = this._draftConfig || { ...this._audioConfig };
                this._draftConfig = { ...current, enabled: !current.enabled };
                this._renderOwnerSettings();
            });
        }

        if (ownerAutoBtn && !ownerAutoBtn.dataset.bound) {
            ownerAutoBtn.dataset.bound = '1';
            ownerAutoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const current = this._draftConfig || { ...this._audioConfig };
                const currentlyAuto = (current.preset || 'auto') === 'auto';
                const nextPreset = currentlyAuto ? this.resolveTrackId('auto') : 'auto';
                this._draftConfig = { ...current, preset: nextPreset };
                this._renderOwnerSettings();
                if (!currentlyAuto && this._draftConfig.enabled !== false) {
                    this.startAmbient('auto');
                } else {
                    this._syncDockUI();
                }
            });
        }

        if (ownerSaveBtn && !ownerSaveBtn.dataset.bound) {
            ownerSaveBtn.dataset.bound = '1';
            ownerSaveBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.saveOwnerSettings();
            });
        }

        if (customUploadBtn && !customUploadBtn.dataset.bound) {
            customUploadBtn.dataset.bound = '1';
            customUploadBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const msg = _adT('audio.customToast', 'Kendi fon müziğini yükleme özelliği depolama altyapısı nedeniyle yakında Nook Pro ile eklenecek.');
                if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                    EditManager.Global.toastGoster(msg, 'warning');
                } else if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(msg, 3500, 'warning');
                }
            });
        }
    },

    initProfile(profilVerisi, options = {}) {
        this._bindGlobalEvents();
        this._bindDockDOM();

        this._isOwner = (typeof options.isOwner === 'boolean')
            ? options.isOwner
            : (typeof isOwner !== 'undefined' && !!isOwner);

        const rawAudio = (profilVerisi && profilVerisi.front_data && typeof profilVerisi.front_data.audio === 'object')
            ? profilVerisi.front_data.audio
            : {};

        this._audioConfig = {
            enabled: rawAudio.enabled !== false,
            preset: rawAudio.preset || 'auto',
            volume: typeof rawAudio.volume === 'number' ? rawAudio.volume : 0.70,
            ui_sfx: rawAudio.ui_sfx !== false
        };

        try {
            const savedMute = localStorage.getItem(this.STORAGE_KEYS.UI_MUTED);
            if (savedMute === '1' || savedMute === '0') {
                this._uiMuted = savedMute === '1';
            } else {
                this._uiMuted = !this._audioConfig.ui_sfx;
            }
            const savedVol = localStorage.getItem(this.STORAGE_KEYS.VOLUME);
            if (savedVol !== null && !Number.isNaN(parseFloat(savedVol))) {
                this._volume = Math.max(0, Math.min(1, parseFloat(savedVol)));
            } else {
                this._volume = this._audioConfig.volume;
            }
        } catch (_) {
            this._volume = this._audioConfig.volume;
        }

        this._profileInited = true;

        if (this._audioConfig.enabled) {
            this._dockState = 'expanded';
            this._scheduleInitialTimers();
        } else if (this._isOwner) {
            this._dockState = 'corner';
        } else {
            this._dockState = 'hidden';
        }

        this._syncDockUI();
    },

    syncOwnerState(ownerFlag) {
        this._isOwner = !!ownerFlag;
        if (!this._profileInited) return;
        if (this._isOwner && this._dockState === 'hidden') {
            this._dockState = 'corner';
        }
        if (this._isOwner && this._isPopoverOpen) {
            this._draftConfig = this._draftConfig || { ...this._audioConfig };
            this._renderOwnerSettings();
        }
        this._syncDockUI();
    }
    // #endregion
};
