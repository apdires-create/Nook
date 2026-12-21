import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

export const Appearance = {
    previewPicker: null,
    previewBarEl: null,
    previewCallbacks: null,
    isPreviewActive: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;

        this.previewBarEl = document.getElementById('theme-preview-bar');
        this._bindPreviewControls();
    },

    ac() {
        if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.ac === 'function') {
            ThemeMarket.ac();
        }
    },

    kapat() {
        if (typeof ThemeMarket !== 'undefined' && typeof ThemeMarket.kapat === 'function') {
            ThemeMarket.kapat({ force: true });
        }
    },

    // 7 İmza Renk ve Küratör İsim Lookup Haritası
    CURATED_COLORS: {
        '#a855f7': 'Void Violet',
        '#e03131': 'Blood Obsidian',
        '#2f9e44': 'Cyber Emerald',
        '#f59f00': 'Amber Gold',
        '#3b5bdb': 'Sapphire Abyss',
        '#1098ad': 'Electric Cyan',
        '#f4f4f5': 'Titanium Monocle'
    },

    _createColorPicker({ svPad, svThumb, hueBar, hueThumb, hexInput, previewDot, onColorChange }) {
        if (!svPad || !hueBar) return null;

        let hsv = { h: 270, s: 0.65, v: 0.97 };

        const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

        const hsvToHex = (h, s, v) => {
            const c = v * s;
            const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            const m = v - c;
            let r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; }
            else if (h < 120) { r = x; g = c; }
            else if (h < 180) { g = c; b = x; }
            else if (h < 240) { g = x; b = c; }
            else if (h < 300) { r = x; b = c; }
            else { r = c; b = x; }
            const toHex = n => Math.round((n + m) * 255).toString(16).padStart(2, '0');
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        };

        const hexToHsv = (hex) => {
            if (!hex || typeof hex !== 'string') return null;
            const clean = hex.trim().replace(/^#/, '');
            if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
            const r = parseInt(clean.slice(0, 2), 16) / 255;
            const g = parseInt(clean.slice(2, 4), 16) / 255;
            const b = parseInt(clean.slice(4, 6), 16) / 255;
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const d = max - min;
            let h = 0;
            if (d !== 0) {
                if (max === r) h = ((g - b) / d) % 6;
                else if (max === g) h = (b - r) / d + 2;
                else h = (r - g) / d + 4;
                h *= 60;
                if (h < 0) h += 360;
            }
            const s = max === 0 ? 0 : d / max;
            return { h, s, v: max };
        };

        const renderUI = (hexOverride = null) => {
            const hex = hexOverride || hsvToHex(hsv.h, hsv.s, hsv.v);
            svPad.style.backgroundColor = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;
            if (svThumb) {
                svThumb.style.left = `${(hsv.s * 100).toFixed(2)}%`;
                svThumb.style.top = `${((1 - hsv.v) * 100).toFixed(2)}%`;
            }
            if (hueThumb) {
                hueThumb.style.left = `${((hsv.h / 360) * 100).toFixed(2)}%`;
            }
            if (previewDot) {
                previewDot.style.background = hex;
            }
            if (hexInput && document.activeElement !== hexInput) {
                hexInput.value = hex.toUpperCase();
            }
            return hex;
        };

        // Adaptive Throttle: hızlı sürüklemede ~36ms, yavaş ince ayarda anlık rAF tepkisi
        let rafId = null;
        let throttleTimer = null;
        let lastEmitTime = 0;
        let lastPointer = { x: 0, y: 0, t: 0 };
        let pendingHex = null;

        const flushEmit = () => {
            if (pendingHex && typeof onColorChange === 'function') {
                const hex = pendingHex;
                pendingHex = null;
                lastEmitTime = performance.now();
                onColorChange(hex);
            }
        };

        const scheduleEmit = (hex, clientX, clientY, immediate = false) => {
            pendingHex = hex;
            if (immediate) {
                if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
                if (throttleTimer) { clearTimeout(throttleTimer); throttleTimer = null; }
                flushEmit();
                return;
            }

            const now = performance.now();
            const dt = Math.max(1, now - lastPointer.t);
            const dist = Math.hypot(clientX - lastPointer.x, clientY - lastPointer.y);
            const speed = dist / dt;
            lastPointer = { x: clientX, y: clientY, t: now };

            const elapsed = now - lastEmitTime;
            if (speed > 0.35 && elapsed < 36) {
                if (!throttleTimer) {
                    throttleTimer = setTimeout(() => {
                        throttleTimer = null;
                        flushEmit();
                    }, 36 - elapsed);
                }
                return;
            }

            if (throttleTimer) { clearTimeout(throttleTimer); throttleTimer = null; }
            if (!rafId) {
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    flushEmit();
                });
            }
        };

        const bindDrag = (el, onMove) => {
            let activePointerId = null;

            el.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.preventDefault();
                e.stopPropagation();
                activePointerId = e.pointerId;
                try { el.setPointerCapture(e.pointerId); } catch (_) {}
                lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
                onMove(e, true);
            });
            el.addEventListener('pointermove', (e) => {
                if (activePointerId === null || e.pointerId !== activePointerId) return;
                e.preventDefault();
                onMove(e, false);
            });
            const endDrag = (e) => {
                if (activePointerId === null || e.pointerId !== activePointerId) return;
                activePointerId = null;
                try {
                    if (el.hasPointerCapture(e.pointerId)) {
                        el.releasePointerCapture(e.pointerId);
                    }
                } catch (_) {}
                onMove(e, true);
            };
            el.addEventListener('pointerup', endDrag);
            el.addEventListener('pointercancel', endDrag);
        };

        bindDrag(svPad, (e, immediate) => {
            const rect = svPad.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            hsv.s = clamp((e.clientX - rect.left) / rect.width, 0, 1);
            hsv.v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
            const hex = renderUI();
            scheduleEmit(hex, e.clientX, e.clientY, immediate);
        });

        bindDrag(hueBar, (e, immediate) => {
            const rect = hueBar.getBoundingClientRect();
            if (!rect.width) return;
            hsv.h = clamp((e.clientX - rect.left) / rect.width, 0, 1) * 360;
            const hex = renderUI();
            scheduleEmit(hex, e.clientX, e.clientY, immediate);
        });

        if (hexInput) {
            hexInput.addEventListener('input', () => {
                const raw = hexInput.value.trim();
                const normalized = raw.startsWith('#') ? raw : `#${raw}`;
                const parsed = hexToHsv(normalized);
                if (parsed) {
                    hsv = parsed;
                    const hex = renderUI(normalized.toLowerCase());
                    if (typeof onColorChange === 'function') onColorChange(hex);
                }
            });
            hexInput.addEventListener('blur', () => {
                hexInput.value = hsvToHex(hsv.h, hsv.s, hsv.v).toUpperCase();
            });
        }

        renderUI();

        return {
            setHex(hex) {
                const parsed = hexToHsv(hex);
                if (!parsed) return;
                hsv = parsed;
                renderUI(hex.trim().toLowerCase());
            }
        };
    },

    _bindPreviewControls() {
        const modeBtn = document.getElementById('preview-mode-toggle');
        const colorBtn = document.getElementById('preview-color-btn');
        const popover = document.getElementById('preview-color-popover');
        const swatchesEl = document.getElementById('preview-popover-swatches');

        if (modeBtn) {
            modeBtn.onclick = (e) => {
                e.stopPropagation();
                if (!this.previewCallbacks) return;
                const nextMode = this.previewCallbacks.mode === 'light' ? 'dark' : 'light';
                this.previewCallbacks.mode = nextMode;
                this._syncPreviewControlsUI();
                this.previewCallbacks.onModeChange?.(nextMode);
            };
        }

        if (colorBtn && popover) {
            colorBtn.onclick = (e) => {
                e.stopPropagation();
                const isOpen = popover.classList.toggle('is-open');
                colorBtn.setAttribute('aria-expanded', String(isOpen));
                popover.setAttribute('aria-hidden', String(!isOpen));
            };

            document.addEventListener('pointerdown', (e) => {
                if (!popover.classList.contains('is-open')) return;
                if (e.button === 2 || (!popover.contains(e.target) && !colorBtn.contains(e.target))) {
                    this.closePreviewColorPopover();
                }
            });

            document.addEventListener('contextmenu', () => {
                if (popover.classList.contains('is-open')) {
                    this.closePreviewColorPopover();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && popover.classList.contains('is-open')) {
                    this.closePreviewColorPopover();
                }
            });
        }

        if (swatchesEl) {
            swatchesEl.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    if (!this.previewCallbacks) return;
                    const c = btn.dataset.color;
                    this.previewCallbacks.color = c;
                    this._syncPreviewControlsUI();
                    this.previewCallbacks.onColorChange?.(c, btn.dataset.name);
                };
            });
        }

        this.previewPicker = this._createColorPicker({
            svPad: document.getElementById('preview-sv-pad'),
            svThumb: document.getElementById('preview-sv-thumb'),
            hueBar: document.getElementById('preview-hue-bar'),
            hueThumb: document.getElementById('preview-hue-thumb'),
            hexInput: document.getElementById('preview-hex-input'),
            previewDot: document.getElementById('preview-picker-dot'),
            onColorChange: (hex) => {
                if (!this.previewCallbacks) return;
                this.previewCallbacks.color = hex;
                this._syncPreviewControlsUI(false);
                this.previewCallbacks.onColorChange?.(hex, null);
            }
        });

        const eyedropperBtn = document.getElementById('preview-eyedropper-btn');
        const nativeColorInput = document.getElementById('preview-native-color-input');
        const applyPickedColor = (hex) => {
            if (!hex || !this.previewCallbacks) return;
            this.previewCallbacks.color = hex;
            this.previewPicker?.setHex(hex);
            this._syncPreviewControlsUI(false);
            this.previewCallbacks.onColorChange?.(hex, null);
        };

        if (nativeColorInput) {
            const syncNativeValue = (e) => {
                e.stopPropagation();
                this.closePreviewColorPopover();
                nativeColorInput.value = (this.previewCallbacks?.color || '#a855f7').slice(0, 7);
            };
            nativeColorInput.addEventListener('pointerdown', syncNativeValue);
            nativeColorInput.addEventListener('click', syncNativeValue);
        }

        if (eyedropperBtn) {
            eyedropperBtn.onclick = async (e) => {
                e.stopPropagation();
                if (typeof window.EyeDropper === 'function') {
                    let showedEscHint = false;
                    const escHintKey = 'nook_eyedropper_esc_hint_shown';
                    try {
                        if (!sessionStorage.getItem(escHintKey) && typeof window.toastBildirimiGoster === 'function') {
                            sessionStorage.setItem(escHintKey, '1');
                            window.toastBildirimiGoster(ownerT('owner.appearance.eyedropperEsc', 'Çıkmak için ESC tuşuna basabilirsin.'), 2600, 'info');
                            showedEscHint = true;
                        }
                    } catch (_) {
                        if (typeof window.toastBildirimiGoster === 'function') {
                            window.toastBildirimiGoster(ownerT('owner.appearance.eyedropperEsc', 'Çıkmak için ESC tuşuna basabilirsin.'), 2600, 'info');
                            showedEscHint = true;
                        }
                    }
                    try {
                        const result = await new window.EyeDropper().open();
                        if (result?.sRGBHex) applyPickedColor(result.sRGBHex);
                    } catch (_) {
                        // Kullanıcı ESC ile iptal ettiğinde sessizce çık
                    } finally {
                        if (showedEscHint) {
                            const toast = document.getElementById('nook-toast');
                            if (toast) {
                                clearTimeout(toast._timeout);
                                toast.classList.remove('is-visible');
                            }
                        }
                    }
                    return;
                }
                if (nativeColorInput) {
                    nativeColorInput.value = (this.previewCallbacks?.color || '#a855f7').slice(0, 7);
                    nativeColorInput.click();
                }
            };
        }

        if (nativeColorInput) {
            const onNativeColorPicked = (e) => {
                applyPickedColor(e.target.value);
            };
            nativeColorInput.addEventListener('input', onNativeColorPicked);
            nativeColorInput.addEventListener('change', onNativeColorPicked);
        }
    },

    _syncPreviewControlsUI(syncPicker = true) {
        if (!this.previewCallbacks) return;
        const { mode, color } = this.previewCallbacks;
        const modeIcon = document.getElementById('preview-mode-icon');
        if (modeIcon) modeIcon.textContent = mode === 'light' ? '☀️' : '🌙';

        const colorDot = document.getElementById('preview-color-dot');
        if (colorDot && color) colorDot.style.background = color;

        const normalized = (color || '').trim().toLowerCase();
        const swatchesEl = document.getElementById('preview-popover-swatches');
        if (swatchesEl) {
            swatchesEl.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.color.toLowerCase() === normalized);
            });
        }

        if (syncPicker && this.previewPicker && color) {
            this.previewPicker.setHex(color);
        }
    },

    setupPreviewControls({ mode = 'dark', color = '#a855f7', onModeChange, onColorChange }) {
        this.previewCallbacks = { mode, color, onModeChange, onColorChange };
        this.closePreviewColorPopover();
        this._syncPreviewControlsUI(true);
    },

    closePreviewColorPopover() {
        const popover = document.getElementById('preview-color-popover');
        const colorBtn = document.getElementById('preview-color-btn');
        if (popover) {
            popover.classList.remove('is-open');
            popover.setAttribute('aria-hidden', 'true');
        }
        if (colorBtn) {
            colorBtn.setAttribute('aria-expanded', 'false');
        }
    },

    freezeEditMode() {
        this.isPreviewActive = true;
        this._actualOwner = (typeof isOwner !== 'undefined' && isOwner);

        // Açık satır içi düzenleme ve geri al bildirimini temizle
        const activeInlineEdit = document.querySelector('.editable-hover.is-input-active');
        if (activeInlineEdit && typeof activeInlineEdit.blur === 'function') {
            activeInlineEdit.blur();
        }
        if (typeof EditManager !== 'undefined' && EditManager.Global?.dismissUndoToast) {
            EditManager.Global.dismissUndoToast();
        }

        // Global isOwner'ı false yap (ziyaretçi moduna geç)
        if (typeof isOwner !== 'undefined') {
            isOwner = false;
        }

        // Body'den owner ve düzenleme sınıflarını temizle
        document.body.classList.remove('is-owner', 'global-edit-mode');

        // Vitrindeki hover sınıflarını ve başlıkları temizle
        const nameEl = document.getElementById('profileName');
        const titleEl = document.getElementById('profileTitle');
        const bioEl = document.getElementById('profileBio');
        if (nameEl) {
            nameEl.classList.remove('editable-hover', 'is-input-active');
            nameEl.removeAttribute('title');
        }
        if (titleEl) {
            titleEl.classList.remove('editable-hover', 'is-input-active');
            titleEl.removeAttribute('title');
        }
        if (bioEl) {
            bioEl.classList.remove('editable-hover', 'is-input-active');
            bioEl.removeAttribute('title');
        }

        // Sahnedeki kamera butonlarını ve tüm ekleme butonlarını kaldır
        document.querySelectorAll('.image-edit-overlay, .view-add-btn, .tag-add-pill, .tag-remove-btn').forEach(ov => ov.remove());

        // RenderEngine'i saf ziyaretçi modunda çiz (isOwner=false olduğu için tüm düzenleme UI'ı temizlenir)
        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            if (kartVerisi?.tops) RenderEngine.companionCiz(kartVerisi.tops);
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }
        if (typeof Onboarding !== 'undefined' && typeof Onboarding.refreshChecklist === 'function') {
            Onboarding.refreshChecklist();
        }
    },

    unfreezeEditMode() {
        this.isPreviewActive = false;

        // Önizleme bitince sahibe özel "+" alan flag'ini yeniden değerlendir
        setTimeout(() => { if (typeof SectionManager !== 'undefined') SectionManager.flaglariGuncelle(kartVerisi); }, 0);

        // Global isOwner'ı eski durumuna getir
        if (this._actualOwner) {
            isOwner = true;
        }

        if (typeof isOwner !== 'undefined' && isOwner) {
            document.body.classList.add('is-owner', 'global-edit-mode');

            const userDropdown = document.getElementById('profile-user-dropdown');
            if (userDropdown) {
                userDropdown.style.display = '';
            }

            // Sahip modunda RenderEngine ve EditManager'ı yeniden bağla
            if (typeof RenderEngine !== 'undefined') {
                RenderEngine.vitrinCiz(kartVerisi);
                RenderEngine.linklerCiz(kartVerisi);
                if (kartVerisi?.tops) RenderEngine.companionCiz(kartVerisi.tops);
                if (typeof RenderEngine.trophiesCiz === 'function') {
                    RenderEngine.trophiesCiz(kartVerisi);
                }
            }

            if (typeof EditManager !== 'undefined') {
                EditManager.Vitrin?.init();
                EditManager.Media?.overlayleriYerlestir();
            }
        }
        if (typeof Onboarding !== 'undefined' && typeof Onboarding.refreshChecklist === 'function') {
            Onboarding.refreshChecklist();
        }
    }
};
