const OCEAN_TRACK_SRC = 'assets/audio/ocean.mp3';
const VOLUME_STORAGE_KEY = 'nook_audio_bgm_volume';
const INTERACTED_STORAGE_KEY = 'nook_landing_audio_interacted';
const DEFAULT_VOLUME = 0.38;

function getTargetVolume() {
    try {
        const raw = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
        if (Number.isFinite(raw) && raw > 0) {
            return Math.max(0.08, Math.min(0.85, raw));
        }
    } catch {}
    return DEFAULT_VOLUME;
}

export function initLandingAudio() {
    const toggleBtn = document.getElementById('landing-audio-toggle');
    let audioEl = null;
    let fadeRaf = null;
    let fadeTimer = null;
    let isPlaying = false;
    let pausedByVisibility = false;
    let attemptId = 0;
    let hasInteracted = false;
    try {
        hasInteracted = sessionStorage.getItem(INTERACTED_STORAGE_KEY) === '1';
    } catch {}

    let audioCtx = null;
    let sfxNoiseBuffer = null;

    const cancelFade = () => {
        if (fadeRaf !== null) {
            cancelAnimationFrame(fadeRaf);
            fadeRaf = null;
        }
        if (fadeTimer !== null) {
            clearInterval(fadeTimer);
            fadeTimer = null;
        }
    };

    const fadeToTimer = (targetVol, durationMs = 260, onDone = null) => {
        cancelFade();
        if (!audioEl) {
            if (onDone) onDone();
            return;
        }
        const startVol = audioEl.volume;
        const clamped = Math.max(0, Math.min(1, targetVol));
        if (durationMs <= 0 || Math.abs(startVol - clamped) < 0.005) {
            audioEl.volume = clamped;
            if (onDone) onDone();
            return;
        }
        const startTime = Date.now();
        fadeTimer = setInterval(() => {
            const p = Math.min(1, (Date.now() - startTime) / durationMs);
            const eased = p * p * (3 - 2 * p);
            if (audioEl) {
                audioEl.volume = startVol + (clamped - startVol) * eased;
            }
            if (p >= 1) {
                clearInterval(fadeTimer);
                fadeTimer = null;
                if (audioEl) audioEl.volume = clamped;
                if (onDone) onDone();
            }
        }, 25);
    };

    const fadeTo = (targetVol, durationMs = 450, onDone = null) => {
        cancelFade();
        if (!audioEl) {
            if (onDone) onDone();
            return;
        }
        const startVol = audioEl.volume;
        const clamped = Math.max(0, Math.min(1, targetVol));
        if (durationMs <= 0 || Math.abs(startVol - clamped) < 0.005) {
            audioEl.volume = clamped;
            if (onDone) onDone();
            return;
        }
        const startTime = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - startTime) / durationMs);
            const eased = p * p * (3 - 2 * p);
            audioEl.volume = startVol + (clamped - startVol) * eased;
            if (p < 1) {
                fadeRaf = requestAnimationFrame(step);
            } else {
                fadeRaf = null;
                audioEl.volume = clamped;
                if (onDone) onDone();
            }
        };
        fadeRaf = requestAnimationFrame(step);
    };

    const syncButtonUI = () => {
        if (!toggleBtn) return;
        toggleBtn.classList.toggle('is-playing', isPlaying);
        toggleBtn.classList.toggle('is-interacted', hasInteracted);
        toggleBtn.setAttribute('aria-pressed', String(isPlaying));
        const key = isPlaying ? 'landing.audio.close' : 'landing.audio.open';
        const fallback = isPlaying ? 'Okyanus ambiyansını durdur' : 'Okyanus ambiyansını başlat';
        const label = (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
            ? I18n.t(key, fallback)
            : fallback;
        toggleBtn.setAttribute('aria-label', label);
        toggleBtn.setAttribute('title', label);
    };

    const ensureAudioEl = () => {
        if (audioEl) return audioEl;
        const audio = new Audio();
        audio.src = OCEAN_TRACK_SRC;
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0;
        audio.addEventListener('error', () => {
            cancelFade();
            isPlaying = false;
            pausedByVisibility = false;
            syncButtonUI();
        });
        audioEl = audio;
        return audioEl;
    };

    const ensureAudioContext = () => {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!audioCtx) {
            try {
                audioCtx = new Ctx();
            } catch {
                return null;
            }
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    };

    const getNoiseBuffer = (ctx) => {
        if (sfxNoiseBuffer) return sfxNoiseBuffer;
        const len = Math.floor(ctx.sampleRate * 0.25);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        sfxNoiseBuffer = buffer;
        return sfxNoiseBuffer;
    };

    const playSfx = (type = 'click') => {
        if (!isPlaying) return;
        const ctx = ensureAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        if (type === 'flip') {
            const src = ctx.createBufferSource();
            src.buffer = getNoiseBuffer(ctx);
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(1.4, now);
            filter.frequency.setValueAtTime(420, now);
            filter.frequency.exponentialRampToValueAtTime(1100, now + 0.08);
            filter.frequency.exponentialRampToValueAtTime(360, now + 0.16);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            src.start(now);
            src.stop(now + 0.18);
            return;
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';

        if (type === 'tab') {
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.1);
            return;
        }

        // 'click'
        osc.frequency.setValueAtTime(460, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
    };

    const start = () => {
        const audio = ensureAudioEl();
        const id = ++attemptId;
        cancelFade();
        pausedByVisibility = false;
        isPlaying = true;
        syncButtonUI();
        ensureAudioContext();

        const target = getTargetVolume();
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    if (id !== attemptId) return;
                    if (isPlaying && !pausedByVisibility) {
                        fadeTo(target, 500);
                    }
                })
                .catch((err) => {
                    if (id !== attemptId || err?.name === 'AbortError') return;
                    console.warn('[LandingAudio] Ses başlatılamadı:', err?.message || err);
                    isPlaying = false;
                    syncButtonUI();
                });
        } else {
            fadeTo(target, 500);
        }
    };

    const stop = () => {
        const id = ++attemptId;
        isPlaying = false;
        pausedByVisibility = false;
        syncButtonUI();
        if (!audioEl) return;
        fadeTo(0, 500, () => {
            if (id === attemptId && audioEl) {
                audioEl.pause();
            }
        });
    };

    const toggle = () => {
        if (!hasInteracted) {
            hasInteracted = true;
            try {
                sessionStorage.setItem(INTERACTED_STORAGE_KEY, '1');
            } catch {}
        }
        if (isPlaying) {
            playSfx('click');
            stop();
        } else {
            start();
            playSfx('click');
        }
    };

    if (toggleBtn) {
        toggleBtn.addEventListener('click', toggle);
    }

    document.addEventListener('visibilitychange', () => {
        if (!audioEl || !isPlaying) return;
        if (document.hidden) {
            pausedByVisibility = true;
            const id = ++attemptId;
            fadeToTimer(0, 260, () => {
                if (id === attemptId && pausedByVisibility && audioEl) {
                    audioEl.pause();
                }
            });
        } else if (pausedByVisibility) {
            pausedByVisibility = false;
            const id = ++attemptId;
            audioEl.volume = 0;
            const playPromise = audioEl.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise
                    .then(() => {
                        if (id !== attemptId || !isPlaying || pausedByVisibility) return;
                        fadeTo(getTargetVolume(), 500);
                    })
                    .catch(() => {});
            } else {
                fadeTo(getTargetVolume(), 500);
            }
        }
    });

    window.addEventListener('pagehide', () => {
        if (!audioEl || !isPlaying) return;
        fadeToTimer(0, 180, () => {
            if (audioEl) audioEl.pause();
        });
    });

    window.addEventListener('nook:langchange', syncButtonUI);
    syncButtonUI();

    return {
        toggle,
        isPlaying: () => isPlaying,
        playSfx
    };
}
