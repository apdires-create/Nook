import { AppState } from '../state.js';

export const audioCatalogSfxPart = {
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
        const subtitle = (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
            ? I18n.t(`audio.track.${track.id}.sub`, track.subtitle)
            : track.subtitle;
        return {
            ...track,
            subtitle,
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
};
