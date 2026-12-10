/**
 * Nook — AudioEngine (Tema Ambiyans Oynatıcısı, UI Ses Kimliği & Alt Ses Kapsülü)
 * - Ambiyans müzikleri: assets/audio/*.mp3 (lazy yükleme, loop, yumuşak fade-in/out)
 * - Arayüz sesleri (UI SFX): Web Audio API tabanlı hafif dokunsal sentez
 */

const AudioEngine = {
    STORAGE_KEYS: {
        UI_MUTED: 'nook_audio_ui_muted',
        VOLUME: 'nook_audio_bgm_volume'
    },

    // #region 1: PARÇA KATALOĞU & TEMA UI SES PROFİLLERİ
    PRESET_TRACKS: {
        'nook-drift': {
            id: 'nook-drift',
            title: 'Nook Drift',
            subtitle: 'Sıcak Ambient',
            accent: '#4f7cff',
            src: 'assets/audio/original.mp3'
        },
        'obsidian-rain': {
            id: 'obsidian-rain',
            title: 'Obsidian Rain',
            subtitle: 'Gece Yağmuru',
            accent: '#a855f7',
            src: 'assets/audio/obsidian.mp3',
            gain: 0.78
        },
        'paper-hearth': {
            id: 'paper-hearth',
            title: 'Paper & Hearth',
            subtitle: 'Sakin Şömine',
            accent: '#e08b36',
            src: 'assets/audio/paper.mp3'
        },
        'grid-pulse': {
            id: 'grid-pulse',
            title: 'Grid Pulse',
            subtitle: 'Analog Synth',
            accent: '#1098ad',
            src: 'assets/audio/grid.mp3'
        }
    },

    THEME_DEFAULT_TRACK: {
        'default': 'nook-drift',
        'obsidian-minimal': 'obsidian-rain',
        'paper-minimal': 'paper-hearth',
        'grid-minimal': 'grid-pulse'
    },

    THEME_SFX_PROFILES: {
        'default': {
            material: 'glass',
            hoverFreq: 420, hoverDur: 0.068, hoverGain: 0.16,
            clickFreq: 540, clickEndFreq: 270, clickOvertone: 1320, clickDur: 0.072, clickGain: 0.42, clickTickHz: 2250, clickTickGain: 0.22,
            flipGain: 0.24, flipNoise: 0.21,
            wingGain: 0.24
        },
        'obsidian-minimal': {
            material: 'matte',
            hoverFreq: 660, hoverDur: 0.044, hoverGain: 0.080,
            clickGain: 0.30, clickTickGain: 0.14
        },
        'paper-minimal': {
            material: 'paper',
            hoverFreq: 520, hoverDur: 0.038, hoverGain: 0.080,
            clickGain: 0.24
        },
        'grid-minimal': {
            material: 'tactile',
            hoverFreq: 860, hoverDur: 0.038, hoverGain: 0.090,
            clickFreq: 540, clickEndFreq: 210, clickOvertone: 1320, clickDur: 0.046, clickGain: 0.26, clickTickHz: 2400, clickTickGain: 0.17,
            flipGain: 0.18, flipNoise: 0.12,
            wingGain: 0.17
        }
    },
    _SFX_MASTER_GAIN: 1.25,
    // #endregion

    // #region 2: DURUM (STATE)
    _ctx: null,
    _sfxGain: null,
    _noiseBuffer: null,
    _bgmAudio: null,
    _currentTrackSrc: '',
    _currentTrackGain: 1,
    _fadeRaf: null,
    _isPlaying: false,
    _isPausedByVisibility: false,
    _previewAudio: null,
    _previewUrl: '',
    _previewLoading: false,
    _previewPaused: false,
    _previewFallbackUsed: false,
    _preferPreviewProxy: false,
    _previewAttemptId: 0,
    _handledFailureAttemptId: 0,
    _bgmPausedByPreview: false,
    _uiMuted: false,
    _volume: 0.70,
    _dockState: 'hidden', // 'hidden' | 'expanded' | 'morphing' | 'corner'
    _isPopoverOpen: false,
    _inviteStartAt: 0,
    _idleTimer: null,
    _morphTimer: null,
    _cornerGlideAnim: null,
    _lastHoverAt: 0,
    _lastHoveredEl: null,
    _initialized: false,
    _profileInited: false,
    _isOwner: false,
    _isSaving: false,

    _audioConfig: {
        enabled: true,
        preset: 'auto',
        volume: 0.70,
        ui_sfx: true
    },

    _draftConfig: null,
    // #endregion

    // #region 3: SVG AFİŞ ÜRETİCİ & YARDIMCILAR
    getCoverDataUri(trackId) {
        const track = this.PRESET_TRACKS[trackId] || this.PRESET_TRACKS['nook-drift'];
        const c = track.accent || '#4f7cff';
        let motif = '';
        if (track.id === 'obsidian-rain') {
            motif = `<polygon points="32,12 52,32 32,52 12,32" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity="0.85"/>
                     <line x1="22" y1="24" x2="18" y2="38" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round"/>
                     <line x1="34" y1="19" x2="29" y2="41" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.5" stroke-linecap="round"/>
                     <line x1="44" y1="26" x2="40" y2="39" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.5" stroke-linecap="round"/>`;
        } else if (track.id === 'paper-hearth') {
            motif = `<circle cx="32" cy="34" r="14" fill="${c}" fill-opacity="0.22"/>
                     <path d="M32 16 C37 24, 42 29, 39 38 C37 44, 27 44, 25 38 C22 30, 28 24, 32 16 Z" fill="${c}" fill-opacity="0.9"/>
                     <path d="M32 25 C35 30, 36 33, 34 38 C33 41, 30 41, 29 38 C28 34, 30 30, 32 25 Z" fill="#fde68a" fill-opacity="0.9"/>`;
        } else if (track.id === 'grid-pulse') {
            motif = `<path d="M12 22 H52 M12 32 H52 M12 42 H52 M22 12 V52 M32 12 V52 M42 12 V52" stroke="${c}" stroke-opacity="0.28" stroke-width="1"/>
                     <polyline points="12,34 22,34 27,22 33,44 38,28 43,34 52,34" fill="none" stroke="#67e8f9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else {
            motif = `<circle cx="32" cy="32" r="17" fill="none" stroke="${c}" stroke-opacity="0.45" stroke-width="1.5"/>
                     <circle cx="32" cy="32" r="10" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.4"/>
                     <circle cx="32" cy="32" r="3.5" fill="${c}"/>`;
        }

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
            <defs>
                <radialGradient id="g" cx="35%" cy="30%" r="80%">
                    <stop offset="0%" stop-color="${c}" stop-opacity="0.45"/>
                    <stop offset="100%" stop-color="#090b10" stop-opacity="1"/>
                </radialGradient>
            </defs>
            <rect width="64" height="64" rx="12" fill="#090b10"/>
            <rect width="64" height="64" rx="12" fill="url(#g)"/>
            ${motif}
        </svg>`;
        return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
    },

    getActiveThemeId() {
        const attr = document.documentElement.getAttribute('data-theme');
        if (attr && this.THEME_SFX_PROFILES[attr]) return attr;
        return 'default';
    },

    resolveTrackId(preset = null) {
        const target = preset || this._audioConfig?.preset || 'auto';
        if (target && target !== 'auto' && this.PRESET_TRACKS[target]) {
            return target;
        }
        const themeId = this.getActiveThemeId();
        return this.THEME_DEFAULT_TRACK[themeId] || 'nook-drift';
    },

    getActiveTrack(presetOverride = null) {
        const id = this.resolveTrackId(presetOverride);
        const track = this.PRESET_TRACKS[id] || this.PRESET_TRACKS['nook-drift'];
        return {
            ...track,
            coverUrl: this.getCoverDataUri(track.id)
        };
    },

    _isReducedMotion() {
        return typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    },

    _isEditingTarget(el) {
        if (!el || typeof el.closest !== 'function') return false;
        return !!el.closest('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"], .is-input-active');
    },

    _toPerceptualVolume(linearVal = this._volume) {
        const v = Math.max(0, Math.min(1, Number(linearVal) || 0));
        return Math.pow(v, 1.6);
    },

    _getBgmVolume() {
        const trackGain = (typeof this._currentTrackGain === 'number' && this._currentTrackGain > 0)
            ? this._currentTrackGain
            : 1;
        return Math.max(0, Math.min(1, this._toPerceptualVolume(this._volume) * trackGain));
    },

    _getPreviewVolume() {
        const base = this._toPerceptualVolume(this._volume);
        if (base <= 0) return 0;
        return Math.min(0.78, Math.max(0.04, base * 0.80));
    },

    _jitter(base, pct = 0.035) {
        return base * (1 + (Math.random() * 2 - 1) * pct);
    },
    // #endregion

    // #region 4: WEB AUDIO CONTEXT (UI SFX + SOFT LIMITER)
    _ensureContext(createIfMissing = true) {
        if (!this._ctx && createIfMissing) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            try {
                this._ctx = new AudioCtx();
                this._sfxGain = this._ctx.createGain();
                this._sfxGain.gain.value = this._uiMuted ? 0 : this._SFX_MASTER_GAIN;

                if (typeof this._ctx.createDynamicsCompressor === 'function') {
                    const comp = this._ctx.createDynamicsCompressor();
                    comp.threshold.value = -5;
                    comp.knee.value = 6;
                    comp.ratio.value = 6;
                    comp.attack.value = 0.002;
                    comp.release.value = 0.06;
                    this._sfxGain.connect(comp);
                    comp.connect(this._ctx.destination);
                } else {
                    this._sfxGain.connect(this._ctx.destination);
                }
            } catch (err) {
                console.warn('[AudioEngine] AudioContext başlatılamadı:', err);
                return null;
            }
        }
        if (this._ctx && this._ctx.state === 'suspended' && createIfMissing) {
            this._ctx.resume().catch(() => {});
        }
        return this._ctx;
    },

    _getNoiseBuffer(ctx) {
        if (this._noiseBuffer && this._noiseBuffer.sampleRate === ctx.sampleRate) {
            return this._noiseBuffer;
        }
        const length = Math.floor(ctx.sampleRate * 0.5);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this._noiseBuffer = buffer;
        return buffer;
    },
    // #endregion

    // #region 5: TEMA BAZLI ÇOK KATMANLI FİZİKSEL UI SES KİMLİĞİ (YÖNTEM A)
    _canPlaySfx() {
        if (this._uiMuted || this._isReducedMotion()) return false;
        const stage = document.getElementById('profileStage');
        if (!stage || stage.style.display === 'none') return false;
        return true;
    },

    _playNoiseBurst(ctx, t, { freq, q = 1.4, dur = 0.02, peak = 0.08, endFreq = null, type = 'bandpass' }) {
        const src = ctx.createBufferSource();
        src.buffer = this._getNoiseBuffer(ctx);

        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(freq, t);
        if (endFreq && endFreq !== freq) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t + dur);
        }
        filter.Q.value = q;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + Math.min(0.008, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this._sfxGain);

        const offset = Math.random() * 0.25;
        src.start(t, offset, dur + 0.02);
    },

    _playTone(ctx, t, { type = 'sine', startFreq, endFreq, dur = 0.04, peak = 0.1, attack = 0.003, lowpassHz = null }) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, t);
        if (endFreq && endFreq !== startFreq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), t + dur);
        }

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        if (lowpassHz) {
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = lowpassHz;
            lp.Q.value = 0.7;
            osc.connect(lp);
            lp.connect(gain);
        } else {
            osc.connect(gain);
        }
        gain.connect(this._sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.015);
    },

    playHover() {
        if (!this._canPlaySfx()) return;
        if (!this._ctx || this._ctx.state !== 'running') return;

        const nowMs = Date.now();
        if (nowMs - this._lastHoverAt < 75) return;
        this._lastHoverAt = nowMs;

        const ctx = this._ctx;
        const profile = this.THEME_SFX_PROFILES[this.getActiveThemeId()] || this.THEME_SFX_PROFILES.default;
        const t = ctx.currentTime;
        const f = this._jitter(profile.hoverFreq, 0.035);

        if (profile.material === 'paper') {
            // Kuru kâğıt fırça dokunuşu + hafif ahşap gövde
            this._playNoiseBurst(ctx, t, { freq: 1850, q: 1.2, dur: profile.hoverDur, peak: profile.hoverGain });
            this._playTone(ctx, t, { type: 'sine', startFreq: f, endFreq: f * 0.88, dur: profile.hoverDur, peak: profile.hoverGain * 0.65, attack: 0.004 });
        } else if (profile.material === 'matte') {
            // Eski Orijinal'in cam/armonik üst tonlu hover dokunuşu (Obsidian Minimal)
            this._playTone(ctx, t, { type: 'sine', startFreq: f, endFreq: f * 1.07, dur: profile.hoverDur, peak: profile.hoverGain, attack: 0.005 });
            this._playTone(ctx, t, { type: 'sine', startFreq: f * 2, endFreq: f * 2.08, dur: profile.hoverDur * 0.8, peak: profile.hoverGain * 0.3, attack: 0.004 });
        } else if (profile.material === 'tactile') {
            // Hassas teknik mikro-tık (Grid Minimal)
            this._playTone(ctx, t, { type: 'triangle', startFreq: f, endFreq: f * 1.12, dur: profile.hoverDur, peak: profile.hoverGain, attack: 0.002 });
            this._playNoiseBurst(ctx, t, { freq: 2300, q: 1.3, dur: 0.018, peak: profile.hoverGain * 0.7 });
        } else {
            // Sıcak, düşük geçiren filtreli kremsi (creamy) hover dokunuşu (Nook Orijinal)
            this._playTone(ctx, t, { type: 'triangle', startFreq: f, endFreq: f * 1.04, dur: profile.hoverDur, peak: profile.hoverGain, attack: 0.006, lowpassHz: 1400 });
            this._playTone(ctx, t, { type: 'sine', startFreq: f * 1.5, endFreq: f * 1.55, dur: profile.hoverDur * 0.85, peak: profile.hoverGain * 0.32, attack: 0.007 });
        }
    },

    playClick() {
        if (!this._canPlaySfx()) return;
        const ctx = this._ensureContext(true);
        if (!ctx) return;

        const profile = this.THEME_SFX_PROFILES[this.getActiveThemeId()] || this.THEME_SFX_PROFILES.default;
        const t = ctx.currentTime;
        const f1 = this._jitter(profile.clickFreq, 0.04);
        const f2 = this._jitter(profile.clickEndFreq, 0.04);
        const over = this._jitter(profile.clickOvertone, 0.04);

        if (profile.material === 'matte') {
            // Obsidian Minimal: Ağır, koyu mat taş / deklanşör tok'u
            this._playTone(ctx, t, {
                type: 'sine',
                startFreq: this._jitter(200, 0.04),
                endFreq: this._jitter(72, 0.04),
                dur: 0.072,
                peak: profile.clickGain,
                attack: 0.002,
                lowpassHz: 620
            });
            this._playTone(ctx, t, {
                type: 'triangle',
                startFreq: this._jitter(310, 0.04),
                endFreq: 115,
                dur: 0.036,
                peak: 0.16,
                attack: 0.0015,
                lowpassHz: 760
            });
            this._playNoiseBurst(ctx, t, {
                freq: this._jitter(820, 0.08),
                q: 1.6,
                dur: 0.016,
                peak: profile.clickTickGain
            });
            return;
        }

        if (profile.material === 'paper') {
            // Paper Minimal: Kuru ahşap masa vuruşu + keskin kâğıt/kalem ucu teması
            this._playTone(ctx, t, {
                type: 'sine',
                startFreq: this._jitter(440, 0.04),
                endFreq: this._jitter(280, 0.04),
                dur: 0.038,
                peak: profile.clickGain,
                attack: 0.0015,
                lowpassHz: 1150
            });
            this._playNoiseBurst(ctx, t, {
                freq: this._jitter(2650, 0.07),
                endFreq: 1500,
                q: 0.95,
                dur: 0.028,
                peak: 0.22
            });
            return;
        }

        // Default & Grid Minimal: Gövde + Üst Tını + İlk Temas Darbesi
        const bodyType = (profile.material === 'glass') ? 'sine' : 'triangle';
        this._playTone(ctx, t, {
            type: bodyType,
            startFreq: f1,
            endFreq: f2,
            dur: profile.clickDur,
            peak: profile.clickGain,
            attack: 0.0025
        });

        this._playTone(ctx, t, {
            type: 'sine',
            startFreq: over,
            endFreq: over * 0.76,
            dur: profile.clickDur * 0.6,
            peak: profile.clickGain * (profile.material === 'glass' ? 0.42 : 0.34),
            attack: 0.002
        });

        this._playNoiseBurst(ctx, t, {
            freq: this._jitter(profile.clickTickHz, 0.08),
            q: profile.material === 'tactile' ? 1.3 : 1.6,
            dur: profile.material === 'tactile' ? 0.018 : 0.016,
            peak: profile.clickTickGain
        });

        // Grid Minimal için 2 aşamalı mekanik switch geri tepme (up-stroke) tıklaması
        if (profile.material === 'tactile') {
            const t2 = t + 0.024;
            this._playTone(ctx, t2, {
                type: 'triangle',
                startFreq: f1 * 1.28,
                endFreq: f2 * 1.4,
                dur: 0.026,
                peak: profile.clickGain * 0.56,
                attack: 0.0015
            });
            this._playNoiseBurst(ctx, t2, {
                freq: 2700,
                q: 1.4,
                dur: 0.014,
                peak: profile.clickTickGain * 0.65
            });
        }
    },

    playFlip(toBack = true) {
        if (!this._canPlaySfx()) return;
        const ctx = this._ensureContext(true);
        if (!ctx) return;

        const profile = this.THEME_SFX_PROFILES[this.getActiveThemeId()] || this.THEME_SFX_PROFILES.default;
        const t = ctx.currentTime;

        if (profile.material === 'matte') {
            // Obsidian Minimal: Koyu kadife dönüşü + sonda tok manyetik kilit oturması
            this._playNoiseBurst(ctx, t, {
                freq: toBack ? 520 : 780,
                endFreq: toBack ? 860 : 460,
                q: 1.0,
                dur: 0.13,
                peak: 0.16
            });
            this._playTone(ctx, t, {
                type: 'triangle',
                startFreq: toBack ? 150 : 200,
                endFreq: toBack ? 210 : 135,
                dur: 0.115,
                peak: 0.13,
                attack: 0.015,
                lowpassHz: 560
            });
            // Sonda tok oturma darbesi
            const tLock = t + 0.105;
            this._playTone(ctx, tLock, {
                type: 'sine',
                startFreq: this._jitter(155, 0.04),
                endFreq: 62,
                dur: 0.07,
                peak: 0.25,
                attack: 0.002,
                lowpassHz: 480
            });
            this._playNoiseBurst(ctx, tLock, { freq: 920, q: 1.6, dur: 0.015, peak: 0.12 });
            return;
        }

        if (profile.material === 'paper') {
            // Paper Minimal: Tek, kesintisiz kuru sayfa çevirme hareketi
            this._playNoiseBurst(ctx, t, {
                freq: this._jitter(toBack ? 1350 : 2350, 0.04),
                endFreq: this._jitter(toBack ? 2450 : 1150, 0.04),
                q: 0.85,
                dur: 0.14,
                peak: 0.23
            });
            return;
        }

        if (profile.material === 'tactile') {
            // Grid Minimal: 3 adımlı mekanik ray / blueprint kademe tıkırtısı
            const freqs = toBack ? [460, 640, 880] : [840, 610, 420];
            freqs.forEach((f, idx) => {
                const ts = t + idx * 0.034;
                const jf = this._jitter(f, 0.03);
                this._playTone(ctx, ts, {
                    type: 'triangle',
                    startFreq: jf,
                    endFreq: jf * 0.72,
                    dur: 0.034,
                    peak: profile.flipGain,
                    attack: 0.0015
                });
                this._playNoiseBurst(ctx, ts, {
                    freq: 2350,
                    q: 1.4,
                    dur: 0.016,
                    peak: profile.flipNoise
                });
            });
            return;
        }

        // Default (Nook Orijinal): Kremsi iki notalı cam dönüş kayması + ipeksi hava
        const fA = this._jitter(toBack ? 330 : 495, 0.03);
        const fB = this._jitter(toBack ? 495 : 330, 0.03);
        this._playTone(ctx, t, {
            type: 'triangle',
            startFreq: fA,
            endFreq: fB,
            dur: 0.13,
            peak: profile.flipGain,
            attack: 0.01,
            lowpassHz: 1450
        });
        this._playTone(ctx, t + 0.028, {
            type: 'sine',
            startFreq: fA * 1.5,
            endFreq: fB * 1.5,
            dur: 0.12,
            peak: profile.flipGain * 0.6,
            attack: 0.01,
            lowpassHz: 1700
        });
        this._playNoiseBurst(ctx, t, {
            freq: toBack ? 860 : 1250,
            endFreq: toBack ? 1250 : 820,
            q: 1.0,
            dur: 0.135,
            peak: profile.flipNoise
        });
    },

    playWing(isOpening = true) {
        if (!this._canPlaySfx()) return;
        const ctx = this._ensureContext(true);
        if (!ctx) return;

        const profile = this.THEME_SFX_PROFILES[this.getActiveThemeId()] || this.THEME_SFX_PROFILES.default;
        const t = ctx.currentTime;

        if (profile.material === 'matte') {
            // Obsidian Minimal: Açılışta kilit çözülmesi + sürtünme; kapanışta sürtünme + ağır kilit kapanışı
            if (isOpening) {
                this._playTone(ctx, t, { type: 'sine', startFreq: 210, endFreq: 340, dur: 0.04, peak: 0.17, attack: 0.002, lowpassHz: 680 });
                this._playNoiseBurst(ctx, t + 0.01, { freq: 440, endFreq: 940, q: 1.0, dur: 0.135, peak: 0.16 });
            } else {
                this._playNoiseBurst(ctx, t, { freq: 860, endFreq: 380, q: 1.0, dur: 0.105, peak: 0.15 });
                this._playTone(ctx, t + 0.085, { type: 'sine', startFreq: 162, endFreq: 64, dur: 0.068, peak: 0.25, attack: 0.002, lowpassHz: 500 });
            }
            return;
        }

        if (profile.material === 'paper') {
            // Paper Minimal: Açılışta sayfa/dosya kalkışı; kapanışta dosya kapanıp oturması
            if (isOpening) {
                this._playNoiseBurst(ctx, t, { freq: 1150, endFreq: 2550, q: 0.9, dur: 0.125, peak: 0.22 });
                this._playTone(ctx, t + 0.015, { type: 'sine', startFreq: 420, endFreq: 510, dur: 0.042, peak: 0.12, attack: 0.003, lowpassHz: 1050 });
            } else {
                this._playNoiseBurst(ctx, t, { freq: 2150, endFreq: 850, q: 0.9, dur: 0.10, peak: 0.21 });
                this._playTone(ctx, t + 0.068, { type: 'sine', startFreq: 310, endFreq: 175, dur: 0.048, peak: 0.18, attack: 0.002, lowpassHz: 860 });
            }
            return;
        }

        if (profile.material === 'tactile') {
            // Grid Minimal: Açılışta 3 yükselen panel adımı; kapanışta 2 inen kilit adımı
            const notes = isOpening ? [440, 660, 980] : [760, 390];
            notes.forEach((f, idx) => {
                const ts = t + idx * 0.032;
                const jf = this._jitter(f, 0.03);
                this._playTone(ctx, ts, { type: 'triangle', startFreq: jf, endFreq: jf * 0.82, dur: 0.038, peak: profile.wingGain, attack: 0.002 });
                this._playNoiseBurst(ctx, ts, { freq: 2400, q: 1.4, dur: 0.015, peak: 0.11 });
            });
            return;
        }

        // Default (Nook Orijinal): Açılışta yükselen 2 notalı sıcak cam arpej; kapanışta inen yumuşak 2 nota
        if (isOpening) {
            this._playTone(ctx, t, { type: 'triangle', startFreq: 350, endFreq: 385, dur: 0.085, peak: profile.wingGain, attack: 0.008, lowpassHz: 1400 });
            this._playTone(ctx, t + 0.045, { type: 'sine', startFreq: 525, endFreq: 560, dur: 0.115, peak: profile.wingGain * 1.1, attack: 0.008, lowpassHz: 1650 });
            this._playNoiseBurst(ctx, t, { freq: 920, endFreq: 1450, q: 1.1, dur: 0.115, peak: 0.15 });
        } else {
            this._playTone(ctx, t, { type: 'triangle', startFreq: 465, endFreq: 420, dur: 0.075, peak: profile.wingGain * 0.95, attack: 0.007, lowpassHz: 1300 });
            this._playTone(ctx, t + 0.04, { type: 'sine', startFreq: 330, endFreq: 280, dur: 0.11, peak: profile.wingGain * 1.05, attack: 0.007, lowpassHz: 1150 });
            this._playNoiseBurst(ctx, t, { freq: 1220, endFreq: 780, q: 1.1, dur: 0.105, peak: 0.14 });
        }
    },
    // #endregion

    // #region 6: MP3 FON MÜZİĞİ OYNATICISI (LAZY LOAD + FADE IN/OUT)
    _cancelFade() {
        if (this._fadeRaf) {
            cancelAnimationFrame(this._fadeRaf);
            this._fadeRaf = null;
        }
    },

    _fadeAudioTo(targetVol, durationMs = 450, onDone = null) {
        this._cancelFade();
        const audio = this._bgmAudio;
        if (!audio) {
            if (onDone) onDone();
            return;
        }

        const startVol = audio.volume;
        const clampedTarget = Math.max(0, Math.min(1, targetVol));
        if (durationMs <= 0 || Math.abs(startVol - clampedTarget) < 0.005) {
            audio.volume = clampedTarget;
            if (onDone) onDone();
            return;
        }

        const startTime = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - startTime) / durationMs);
            // Smoothstep easing
            const eased = p * p * (3 - 2 * p);
            audio.volume = startVol + (clampedTarget - startVol) * eased;
            if (p < 1) {
                this._fadeRaf = requestAnimationFrame(step);
            } else {
                this._fadeRaf = null;
                audio.volume = clampedTarget;
                if (onDone) onDone();
            }
        };
        this._fadeRaf = requestAnimationFrame(step);
    },

    _ensureBgmAudio(trackSrc) {
        if (!this._bgmAudio) {
            const audio = new Audio();
            audio.loop = true;
            audio.preload = 'auto';
            audio.volume = 0;
            this._bgmAudio = audio;
        }
        if (this._currentTrackSrc !== trackSrc) {
            this._cancelFade();
            this._bgmAudio.pause();
            this._bgmAudio.src = trackSrc;
            this._bgmAudio.currentTime = 0;
            this._currentTrackSrc = trackSrc;
        }
        return this._bgmAudio;
    },

    startAmbient(presetOverride = null) {
        const track = this.getActiveTrack(presetOverride);
        if (!track || !track.src) return false;

        this.stopPreview({ resumeBgm: false });
        this._currentTrackGain = typeof track.gain === 'number' ? track.gain : 1;
        const audio = this._ensureBgmAudio(track.src);
        this._cancelFade();
        audio.volume = 0;

        this._isPlaying = true;
        this._syncDockUI();

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    if (this._isPlaying && !this._isPausedByVisibility) {
                        this._fadeAudioTo(this._getBgmVolume(), 500);
                    }
                })
                .catch((err) => {
                    console.warn('[AudioEngine] Ses başlatılamadı:', err?.message || err);
                    this._isPlaying = false;
                    this._syncDockUI();
                });
        } else {
            this._fadeAudioTo(this._getBgmVolume(), 500);
        }
        return true;
    },

    stopAmbient() {
        this._isPlaying = false;
        this._isPausedByVisibility = false;
        this._bgmPausedByPreview = false;
        this._syncDockUI();

        if (this._bgmAudio) {
            const audio = this._bgmAudio;
            this._fadeAudioTo(0, 320, () => {
                if (!this._isPlaying) {
                    audio.pause();
                }
            });
        }
    },

    togglePlayback(fromInvite = false) {
        if (this._isPlaying) {
            this.stopAmbient();
            return false;
        }
        const ok = this.startAmbient();
        if (ok && fromInvite && this._dockState === 'expanded') {
            this.collapseToCorner(true);
        }
        return ok;
    },

    setVolume(val) {
        const num = Math.max(0, Math.min(1, Number(val)));
        if (Number.isNaN(num)) return;
        this._volume = num;
        try { localStorage.setItem(this.STORAGE_KEYS.VOLUME, String(num)); } catch (_) {}

        if (this._bgmAudio && this._isPlaying && !this._isPausedByVisibility && !this._bgmPausedByPreview) {
            this._cancelFade();
            this._bgmAudio.volume = this._getBgmVolume();
        }
        if (this._previewAudio && !this._previewAudio.paused) {
            this._previewAudio.volume = this._getPreviewVolume();
        }
        this._syncDockUI();
    },

    // #region 6.5: SHOWCASE MÜZİK 30 SN ÖNİZLEME OYNATICISI
    isPreviewPlaying(url) {
        return !!(url && this._previewUrl === url && !this._previewPaused && (this._previewLoading || (this._previewAudio && !this._previewAudio.paused)));
    },

    _syncPreviewButtons() {
        const hasTarget = !!this._previewUrl;
        const isPlayingNow = !!(hasTarget && !this._previewPaused && !this._previewLoading && this._previewAudio && !this._previewAudio.paused);
        const isLoadingNow = !!(hasTarget && !this._previewPaused && this._previewLoading);
        const isPausedNow = !!(hasTarget && this._previewPaused);

        document.querySelectorAll('[data-preview-url]').forEach(btn => {
            const isMatch = !!(hasTarget && btn.dataset.previewUrl === this._previewUrl);
            const btnPlaying = isMatch && isPlayingNow;
            const btnLoading = isMatch && isLoadingNow;
            const btnPaused = isMatch && isPausedNow;

            btn.classList.toggle('is-playing', btnPlaying);
            btn.classList.toggle('is-loading', btnLoading);
            btn.classList.toggle('is-paused', btnPaused);
            btn.setAttribute('aria-pressed', (btnPlaying || btnLoading) ? 'true' : 'false');

            const label = btnLoading
                ? 'Yükleniyor...'
                : (btnPlaying ? 'Önizlemeyi Duraklat' : (btnPaused ? 'Devam Et' : '30 sn Önizle'));
            btn.title = label;
            btn.setAttribute('aria-label', label);

            const card = btn.closest('.top-item-card');
            if (card) {
                card.classList.toggle('is-preview-playing', isMatch && (btnPlaying || btnLoading));
                card.classList.toggle('is-preview-paused', btnPaused);
                if (!isMatch) {
                    card.style.removeProperty('--preview-progress');
                }
            }
        });

        if (!hasTarget) {
            document.querySelectorAll('.top-item-card.is-preview-playing, .top-item-card.is-preview-paused').forEach(card => {
                card.classList.remove('is-preview-playing', 'is-preview-paused');
                card.style.removeProperty('--preview-progress');
            });
        } else if (isPlayingNow || isPausedNow) {
            this._syncPreviewProgress();
        }
    },

    _syncPreviewProgress() {
        const audio = this._previewAudio;
        if (!audio || !this._previewUrl) return;
        const activeCards = document.querySelectorAll('.top-item-card.is-preview-playing, .top-item-card.is-preview-paused');
        if (!activeCards.length) return;
        const dur = (Number.isFinite(audio.duration) && audio.duration > 0) ? audio.duration : 30;
        const pct = `${Math.max(0, Math.min(100, (audio.currentTime / dur) * 100)).toFixed(1)}%`;
        activeCards.forEach(card => {
            card.style.setProperty('--preview-progress', pct);
        });
    },

    _getPreviewProxyUrl(rawUrl) {
        const encoded = encodeURIComponent(rawUrl);
        const host = window.location.hostname;
        if (host === 'nookhub.space' || host.endsWith('.nookhub.space') || host.endsWith('.workers.dev')) {
            return `/api/audio-preview?url=${encoded}`;
        }
        return `https://nookhub.space/api/audio-preview?url=${encoded}`;
    },

    _ensurePreviewAudio() {
        if (!this._previewAudio) {
            const audio = new Audio();
            audio.preload = 'none';
            audio.addEventListener('playing', () => {
                if (!this._previewUrl) return;
                this._previewPaused = false;
                this._previewLoading = false;
                this._syncPreviewButtons();
            });
            audio.addEventListener('waiting', () => {
                if (!this._previewUrl || this._previewPaused) return;
                this._previewLoading = true;
                this._syncPreviewButtons();
            });
            audio.addEventListener('canplay', () => {
                if (!this._previewUrl || audio.paused) return;
                this._previewLoading = false;
                this._syncPreviewButtons();
            });
            audio.addEventListener('timeupdate', () => {
                this._syncPreviewProgress();
            });
            audio.addEventListener('ended', () => {
                this.stopPreview({ resumeBgm: true });
            });
            audio.addEventListener('error', () => {
                const attemptId = Number(audio.dataset.attemptId || 0);
                this._handlePreviewFailure(attemptId);
            });
            this._previewAudio = audio;
        }
        return this._previewAudio;
    },

    _handlePreviewFailure(attemptId, err = null) {
        if (!this._previewUrl || attemptId !== this._previewAttemptId) return;
        if (this._handledFailureAttemptId === attemptId) return;
        this._handledFailureAttemptId = attemptId;

        if (err && err.name === 'NotAllowedError') {
            this.stopPreview({ resumeBgm: true });
            return;
        }

        if (!this._previewFallbackUsed && this._previewUrl.startsWith('https://audio-ssl.itunes.apple.com/')) {
            this._previewFallbackUsed = true;
            this._preferPreviewProxy = true;
            this._previewLoading = true;
            this._syncPreviewButtons();
            this._startPreviewSource(this._getPreviewProxyUrl(this._previewUrl));
            return;
        }

        console.warn('[AudioEngine] Önizleme oynatılamadı:', err?.message || err);
        this.stopPreview({ resumeBgm: true });
    },

    _startPreviewSource(srcUrl) {
        const audio = this._ensurePreviewAudio();
        const attemptId = ++this._previewAttemptId;
        this._handledFailureAttemptId = 0;

        audio.pause();
        audio.src = srcUrl;
        audio.dataset.attemptId = String(attemptId);
        audio.currentTime = 0;
        audio.volume = this._getPreviewVolume();

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    if (attemptId === this._previewAttemptId && this._previewUrl) {
                        this._previewLoading = false;
                        this._syncPreviewButtons();
                    }
                })
                .catch((err) => {
                    this._handlePreviewFailure(attemptId, err);
                });
        }
    },

    _resumeAmbientAfterPreview() {
        if (this._bgmPausedByPreview) {
            this._bgmPausedByPreview = false;
            if (this._bgmAudio && this._isPlaying && !this._isPausedByVisibility && !document.hidden) {
                this._bgmAudio.volume = 0;
                const p = this._bgmAudio.play();
                if (p && typeof p.then === 'function') {
                    p.then(() => {
                        if (this._isPlaying && !this._isPausedByVisibility && !this._bgmPausedByPreview) {
                            this._fadeAudioTo(this._getBgmVolume(), 400);
                        }
                    }).catch(() => {});
                } else {
                    this._fadeAudioTo(this._getBgmVolume(), 400);
                }
            }
        }
    },

    playPreview(url) {
        if (!url || !/^https:\/\/[^"'\s<>]+$/i.test(url)) return false;

        if (this.isPreviewPlaying(url)) {
            this.pausePreview({ resumeBgm: true });
            return false;
        }

        if (this._bgmAudio && this._isPlaying && !this._bgmAudio.paused) {
            this._bgmPausedByPreview = true;
            this._cancelFade();
            this._bgmAudio.pause();
        }

        if (this._previewUrl === url && this._previewPaused && this._previewAudio && this._previewAudio.src) {
            const attemptId = this._previewAttemptId;
            this._previewPaused = false;
            this._previewLoading = this._previewAudio.readyState < 3;
            this._previewAudio.volume = this._getPreviewVolume();
            this._syncPreviewButtons();

            const playPromise = this._previewAudio.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise
                    .then(() => {
                        if (attemptId === this._previewAttemptId && this._previewUrl === url && !this._previewPaused) {
                            this._previewLoading = false;
                            this._syncPreviewButtons();
                        }
                    })
                    .catch((err) => {
                        this._handlePreviewFailure(attemptId, err);
                    });
            }
            return true;
        }

        const useProxyDirectly = this._preferPreviewProxy && url.startsWith('https://audio-ssl.itunes.apple.com/');
        this._previewUrl = url;
        this._previewPaused = false;
        this._previewLoading = true;
        this._previewFallbackUsed = useProxyDirectly;
        this._syncPreviewButtons();
        this._startPreviewSource(useProxyDirectly ? this._getPreviewProxyUrl(url) : url);
        return true;
    },

    pausePreview({ resumeBgm = true } = {}) {
        if (!this._previewUrl) return;
        this._previewLoading = false;
        this._previewPaused = true;

        if (this._previewAudio) {
            try {
                this._previewAudio.pause();
            } catch (_) {}
        }
        this._syncPreviewButtons();

        if (resumeBgm) {
            this._resumeAmbientAfterPreview();
        } else {
            this._bgmPausedByPreview = false;
        }
    },

    stopPreview({ resumeBgm = true } = {}) {
        this._previewAttemptId++;
        this._previewUrl = '';
        this._previewLoading = false;
        this._previewPaused = false;
        this._previewFallbackUsed = false;
        this._handledFailureAttemptId = 0;

        if (this._previewAudio) {
            try {
                this._previewAudio.pause();
                this._previewAudio.currentTime = 0;
            } catch (_) {}
        }
        this._syncPreviewButtons();

        if (resumeBgm) {
            this._resumeAmbientAfterPreview();
        } else {
            this._bgmPausedByPreview = false;
        }
    },

    togglePreview(url) {
        if (this.isPreviewPlaying(url)) {
            this.pausePreview({ resumeBgm: true });
            return false;
        }
        return this.playPreview(url);
    },
    // #endregion

    setUiMuted(muted) {
        this._uiMuted = !!muted;
        try { localStorage.setItem(this.STORAGE_KEYS.UI_MUTED, this._uiMuted ? '1' : '0'); } catch (_) {}
        if (this._ctx && this._sfxGain) {
            this._sfxGain.gain.setValueAtTime(this._uiMuted ? 0 : this._SFX_MASTER_GAIN, this._ctx.currentTime);
        }
        this._syncDockUI();
    },
    // #endregion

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
        if (inviteActionText) inviteActionText.textContent = this._isPlaying ? 'Çalıyor' : 'Dinle';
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
            popPlayBtn.title = this._isPlaying ? 'Duraklat' : 'Oynat';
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
            cornerBtn.title = this._isOwner
                ? 'Ses & Müzik Ayarları'
                : (this._isPlaying ? `${track.title} — Çalıyor` : `${track.title} — Dinle`);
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
                return `
                    <button type="button" class="audio-preset-item${isSel ? ' is-selected' : ''}" data-audio-preset="${t.id}">
                        <img src="${coverUrl}" alt="${t.title}" class="audio-preset-cover">
                        <span class="audio-preset-meta">
                            <span class="audio-preset-name">${t.title}</span>
                            <span class="audio-preset-sub">${t.subtitle}</span>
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
            saveBtn.textContent = 'Kaydediliyor...';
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
            const { data, error } = await supabaseClient
                .from('profiles')
                .update({ front_data: payloadFront })
                .eq('auth_id', kartVerisi.auth_id)
                .select('id');

            if (error) throw error;
            if (!data || data.length === 0) throw new Error('Profil güncellenmedi.');

            this._audioConfig = { ...nextAudio };
            if (!nextAudio.enabled && this._isPlaying) {
                this.stopAmbient();
            }
            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }

            if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                EditManager.Global.toastGoster('Müzik ayarları kaydedildi.', 'success');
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
                EditManager.Global.toastGoster('Müzik ayarları kaydedilemedi.', 'error');
            }
        } finally {
            this._isSaving = false;
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Ayarları Kaydet';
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
        document.addEventListener('pointerdown', unlock, { passive: true, capture: true });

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
            if (this._isPopoverOpen && dock && !dock.contains(target) && !target.closest('#nav-item-audio')) {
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

        // Sekme arka plana alınınca MP3'ü ve varsa önizlemeyi duraklat, geri gelince BGM'i yumuşakça devam ettir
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
                return;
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
        const navAudioBtn = document.getElementById('nav-item-audio');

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
                const msg = 'Kendi fon müziğini yükleme özelliği depolama altyapısı nedeniyle yakında Nook Pro ile eklenecek.';
                if (typeof EditManager !== 'undefined' && EditManager.Global?.toastGoster) {
                    EditManager.Global.toastGoster(msg, 'warning');
                } else if (typeof window.toastBildirimiGoster === 'function') {
                    window.toastBildirimiGoster(msg, 3500, 'warning');
                }
            });
        }

        if (navAudioBtn && !navAudioBtn.dataset.bound) {
            navAudioBtn.dataset.bound = '1';
            navAudioBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const userDropdown = document.getElementById('profile-user-dropdown');
                if (userDropdown) {
                    userDropdown.classList.remove('is-open');
                    userDropdown.style.display = '';
                }
                this.openOwnerSettings();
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

window.AudioEngine = AudioEngine;
