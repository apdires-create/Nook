import { AppState } from '../state.js';

export const audioPlayerPart = {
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
            audio.addEventListener('error', () => {
                this._cancelFade();
                this._isPlaying = false;
                this._isPausedByVisibility = false;
                this._bgmPausedByPreview = false;
                this._syncDockUI();
            });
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
        const attemptId = (this._bgmAttemptId = (this._bgmAttemptId || 0) + 1);
        const audio = this._ensureBgmAudio(track.src);
        this._cancelFade();
        audio.volume = 0;

        this._isPlaying = true;
        this._syncDockUI();

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    if (this._bgmAttemptId !== attemptId) return;
                    if (this._isPlaying && !this._isPausedByVisibility) {
                        this._fadeAudioTo(this._getBgmVolume(), 500);
                    }
                })
                .catch((err) => {
                    if (this._bgmAttemptId !== attemptId || err?.name === 'AbortError') return;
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
        const stopAttemptId = (this._bgmAttemptId = (this._bgmAttemptId || 0) + 1);
        this._isPlaying = false;
        this._isPausedByVisibility = false;
        this._bgmPausedByPreview = false;
        this._syncDockUI();

        if (this._bgmAudio) {
            const audio = this._bgmAudio;
            this._fadeAudioTo(0, 320, () => {
                if (this._bgmAttemptId === stopAttemptId && !this._isPlaying) {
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

            const _t = (k, fb) => (typeof I18n !== 'undefined' && typeof I18n.t === 'function') ? I18n.t(k, fb) : fb;
            const label = btnLoading
                ? _t('showcase.previewLoading', 'Yükleniyor...')
                : (btnPlaying ? _t('showcase.previewPause', 'Önizlemeyi Duraklat') : (btnPaused ? _t('showcase.previewResume', 'Devam Et') : _t('showcase.previewStart', '30 sn Önizle')));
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
                this._previewAudio.removeAttribute('src');
                this._previewAudio.load();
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
};
