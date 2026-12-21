import { AppState } from '../state.js';
import { ownerT } from './i18n-owner.js';

const DRAFT_ALLOWED_KEYS = ['front_data', 'links', 'tops', 'gaming', 'trophies', 'widgets', 'kullanici_notlari'];
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export const Global = {
    _isSaving: false,
    _pendingResave: false,
    _hasFailedSave: false,
    _failedPatch: null,
    _reorderTimer: null,
    _indicatorDelayTimer: null,
    _indicatorHideTimer: null,
    _indicatorShownAt: 0,
    _indicatorVisible: false,
    _undoTimer: null,
    _undoGraceTimer: null,
    _undoCallback: null,
    _undoPointerHandler: null,
    _undoKeyHandler: null,
    _firstSaveNotified: false,
    _unsubscribeStore: null,

    init() {
        if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.subscribe === 'function' && !this._unsubscribeStore) {
            this._unsubscribeStore = ProfileStore.subscribe((status) => {
                if (status === 'saving') {
                    if (!this._hasFailedSave) {
                        this._setIndicatorState('saving');
                    }
                } else if (status === 'idle') {
                    if (!this._hasFailedSave && !this._isSaving) {
                        this._setIndicatorState('idle');
                    }
                }
            });
        }

        const retryBtn = document.getElementById('nook-autosave-retry-btn');
        if (retryBtn && !retryBtn._retryBound) {
            retryBtn._retryBound = true;
            retryBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.retryFailedSave();
            });
        }

        if (!this._windowEventsBound) {
            this._windowEventsBound = true;
            window.addEventListener('online', () => {
                if (this._hasFailedSave) {
                    this.retryFailedSave();
                }
            });

            window.addEventListener('beforeunload', (e) => {
                const storeBusy = (typeof ProfileStore !== 'undefined' && typeof ProfileStore.isSaving === 'function')
                    ? ProfileStore.isSaving()
                    : false;
                if (this._isSaving || this._pendingResave || this._hasFailedSave || Boolean(this._reorderTimer) || storeBusy || this._hasActiveDirtyInlineEdit()) {
                    e.preventDefault();
                    e.returnValue = '';
                }
            });

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden' && this._reorderTimer) {
                    this.degisiklikYapildi();
                }
            });
        }

        this._recoverPendingDraft();
    },

    _hasActiveDirtyInlineEdit() {
        if (AppState.frontEditingActive) {
            const activeEl = document.querySelector('.editable-hover.is-input-active');
            if (activeEl) {
                const currentText = (activeEl.innerText ?? activeEl.textContent ?? '').trim();
                const origFront = EditManager.state?.orijinalVeri?.front_data || {};
                if (activeEl.id === 'profileName') {
                    const origName = (origFront.gorunen_isim || kartVerisi?.kullanici_adi || '').trim();
                    if (currentText !== origName) return true;
                } else if (activeEl.id === 'profileTitle') {
                    const origTitle = (origFront.unvan || '').trim();
                    if (currentText !== (origTitle === 'Nook Üyesi' ? '' : origTitle)) return true;
                } else if (activeEl.id === 'profileBio') {
                    const origBio = (origFront.aciklama || '').trim();
                    if (currentText !== origBio) return true;
                }
            }
        }
        const openLinkRow = document.querySelector('.nook-link-row.is-expanded');
        if (openLinkRow) {
            const idx = Number(openLinkRow.dataset.index);
            const origLink = EditManager.state?.orijinalVeri?.links?.[idx] || null;
            const urlVal = (openLinkRow.querySelector('.edit-url-input')?.value || '').trim();
            const nameVal = (openLinkRow.querySelector('.edit-isim-input')?.value || '').trim();
            if (urlVal && (!origLink || urlVal !== (origLink.url || '').trim() || nameVal !== (origLink.baslik || origLink.isim || '').trim())) {
                return true;
            }
        }
        return false;
    },

    _getDraftKey() {
        const username = (typeof kartVerisi !== 'undefined' && kartVerisi?.kullanici_adi)
            || (typeof KULLANICI_ADI !== 'undefined' && KULLANICI_ADI)
            || '';
        const clean = String(username).trim().toLowerCase();
        return clean ? `nook_pending_draft_${clean}` : '';
    },

    _savePendingDraft(patch) {
        const key = this._getDraftKey();
        if (!key || !patch || typeof patch !== 'object') return;
        const safePatch = {};
        DRAFT_ALLOWED_KEYS.forEach((col) => {
            if (col in patch) {
                safePatch[col] = JSON.parse(JSON.stringify(patch[col]));
            }
        });
        if (Object.keys(safePatch).length === 0) return;
        try {
            localStorage.setItem(key, JSON.stringify({
                ts: Date.now(),
                patch: safePatch
            }));
        } catch (_) {}
    },

    _clearPendingDraft() {
        const key = this._getDraftKey();
        if (!key) return;
        try {
            localStorage.removeItem(key);
        } catch (_) {}
    },

    _recoverPendingDraft() {
        if (typeof isOwner === 'undefined' || !isOwner || typeof kartVerisi === 'undefined' || !kartVerisi?.auth_id) return;
        const key = this._getDraftKey();
        if (!key) return;

        let parsed = null;
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return;
            parsed = JSON.parse(raw);
        } catch (_) {
            this._clearPendingDraft();
            return;
        }

        if (!parsed || typeof parsed !== 'object' || !parsed.ts || (Date.now() - Number(parsed.ts) > DRAFT_TTL_MS) || !parsed.patch || typeof parsed.patch !== 'object') {
            this._clearPendingDraft();
            return;
        }

        let applied = false;
        const currentClean = this.getTemizVeri(kartVerisi);
        DRAFT_ALLOWED_KEYS.forEach((col) => {
            if (!(col in parsed.patch)) return;
            const draftVal = parsed.patch[col];
            const curVal = currentClean ? currentClean[col] : undefined;
            if (JSON.stringify(draftVal) !== JSON.stringify(curVal)) {
                kartVerisi[col] = JSON.parse(JSON.stringify(draftVal));
                applied = true;
            }
        });

        if (!applied) {
            this._clearPendingDraft();
            return;
        }

        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            if (kartVerisi.tops) RenderEngine.companionCiz(kartVerisi.tops);
            if (typeof RenderEngine.trophiesCiz === 'function') RenderEngine.trophiesCiz(kartVerisi);
        }
        if (typeof SectionManager !== 'undefined') {
            SectionManager.flaglariGuncelle(kartVerisi);
        }

        this.toastGoster(ownerT('owner.autosave.draftRecovered', 'Kaydedilmemiş değişikliklerin kurtarıldı.'), 'info');
        this.degisiklikYapildi();
    },

    _guvenliObje(v) {
        if (!v) return {};
        if (typeof v === 'string') {
            try {
                const parsed = JSON.parse(v);
                return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
            } catch {
                return {};
            }
        }
        return (typeof v === 'object' && !Array.isArray(v)) ? v : {};
    },

    _temizListeDizi(rawList) {
        if (Array.isArray(rawList)) {
            return rawList.flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
        }
        if (rawList && typeof rawList === 'object') {
            return Object.values(rawList).flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
        }
        return [];
    },

    getTemizVeri(veri) {
        if (!veri) return null;
        const front = JSON.parse(JSON.stringify(this._guvenliObje(veri.front_data)));
        const links = (Array.isArray(veri.links) ? veri.links : [])
            .filter(l => l && typeof l === 'object' && l.url && typeof l.url === 'string' && l.url.trim() !== '')
            .map(l => {
                const fallbackName = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.extractDomainName === 'function')
                    ? RenderEngine.extractDomainName(l.url)
                    : ownerT('owner.common.linkFallback', 'Bağlantı');
                const temizIsim = (l.baslik || l.isim || fallbackName).trim().slice(0, 15);
                return {
                    baslik: temizIsim,
                    isim: temizIsim,
                    url: l.url.trim()
                };
            });

        let tops = { aktifListeId: null, listeler: [] };
        if (veri.tops && Array.isArray(veri.tops.listeler) && veri.tops.listeler.length > 0) {
            const temizListeler = veri.tops.listeler.map((l, lIdx) => {
                const ogeler = Array.isArray(l.ogeler) ? l.ogeler : [];
                return {
                    id: l.id || ('list_' + (lIdx + 1)),
                    kategori: l.kategori || 'Favorilerim',
                    tur: l.tur || 'film',
                    harici_link: (l.harici_link && l.harici_link.url) ? {
                        baslik: l.harici_link.baslik || 'Harici Profil →',
                        url: l.harici_link.url
                    } : null,
                    ogeler: ogeler.slice(0, 3).map((item, idx) => ({
                        id: item.id || item.kimlik || ('top_' + (idx + 1)),
                        baslik: item.baslik || '',
                        aciklama: item.aciklama || '',
                        afis_url: item.afis_url || item.gorsel_url || null,
                        yil: item.yil || null,
                        skor: item.skor || null,
                        yonetmen: item.yonetmen || null,
                        yayinci: item.yayinci || null,
                        studyo: item.studyo || null,
                        seri: item.seri || null,
                        yazar: item.yazar || null,
                        sanatci: item.sanatci || null,
                        album: item.album || null,
                        sure: item.sure || null,
                        onizleme_url: item.onizleme_url || null,
                        parca_linki: item.parca_linki || null
                    }))
                };
            });

            tops = {
                aktifListeId: veri.tops.aktifListeId || temizListeler[0]?.id || null,
                listeler: temizListeler
            };
        }

        const gaming = this._temizListeDizi(veri.gaming);
        const trophies = this._temizListeDizi(veri.trophies);
        const widgets = this._temizListeDizi(veri.widgets);
        const theme_config = JSON.parse(JSON.stringify(this._guvenliObje(veri.theme_config)));
        const kullanici_notlari = JSON.parse(JSON.stringify(this._guvenliObje(veri.kullanici_notlari)));

        return {
            front_data: front,
            links,
            tops,
            gaming,
            trophies,
            widgets,
            theme_config,
            kullanici_notlari
        };
    },

    _buildDirtyPatch() {
        if (typeof kartVerisi === 'undefined' || !kartVerisi) return {};
        const guncel = this.getTemizVeri(kartVerisi);
        const orij = EditManager.state?.orijinalVeri ? this.getTemizVeri(EditManager.state.orijinalVeri) : null;
        if (!guncel) return {};
        if (!orij) return guncel;

        const patch = {};
        const cols = ['front_data', 'links', 'tops', 'gaming', 'trophies', 'widgets', 'theme_config', 'kullanici_notlari'];

        cols.forEach((col) => {
            if (col === 'tops') {
                const gTops = { ...(guncel.tops || { listeler: [] }), aktifListeId: null };
                const oTops = { ...(orij.tops || { listeler: [] }), aktifListeId: null };
                if (JSON.stringify(gTops) !== JSON.stringify(oTops)) {
                    patch.tops = JSON.parse(JSON.stringify(guncel.tops));
                }
                return;
            }
            if (JSON.stringify(guncel[col]) !== JSON.stringify(orij[col])) {
                patch[col] = JSON.parse(JSON.stringify(guncel[col]));
            }
        });

        return patch;
    },

    autoSave() {
        return this.degisiklikYapildi();
    },

    scheduleReorderSave(delay = 800) {
        clearTimeout(this._reorderTimer);
        this._reorderTimer = setTimeout(() => {
            this._reorderTimer = null;
            this.degisiklikYapildi();
        }, delay);
    },

    degisiklikYapildi() {
        clearTimeout(this._reorderTimer);
        this._reorderTimer = null;
        if (typeof isOwner === 'undefined' || !isOwner || EditManager.Appearance?.isPreviewActive) return Promise.resolve(false);
        if (typeof supabaseClient === 'undefined' || !supabaseClient || !kartVerisi?.auth_id) return Promise.resolve(false);

        const patch = this._buildDirtyPatch();
        if (Object.keys(patch).length === 0) {
            EditManager.state.hasUnsavedChanges = false;
            document.querySelectorAll('.is-reordered').forEach(el => el.classList.remove('is-reordered'));
            return Promise.resolve(true);
        }

        EditManager.state.hasUnsavedChanges = true;
        if (this._isSaving) {
            this._pendingResave = true;
            return Promise.resolve(true);
        }

        return this._flushSave();
    },

    async _flushSave() {
        if (this._isSaving) return false;
        const initialPatch = this._buildDirtyPatch();
        if (Object.keys(initialPatch).length === 0) {
            EditManager.state.hasUnsavedChanges = false;
            return true;
        }

        this._isSaving = true;
        this._pendingResave = false;
        this._hasFailedSave = false;
        this._setIndicatorState('saving');

        let activePatch = initialPatch;
        try {
            const attemptSave = async (patchPayload) => {
                if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                    await ProfileStore.save(patchPayload, { syncCache: false });
                } else {
                    const { data: guncellenen, error } = await supabaseClient
                        .from('profiles')
                        .update(patchPayload)
                        .eq('auth_id', kartVerisi.auth_id)
                        .select('id');
                    if (error) throw error;
                    if (!guncellenen || guncellenen.length === 0) {
                        throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');
                    }
                }
            };

            try {
                await attemptSave(activePatch);
            } catch (firstErr) {
                const isAuthErr = Boolean(firstErr?.isAuthError) || (typeof ProfileStore !== 'undefined' && ProfileStore._isAuthError?.(firstErr));
                if (isAuthErr) throw firstErr;

                // Geçici ağ/sunucu kesintisinde 1200ms sonra güncel dirty patch ile tek seferlik sessiz yeniden deneme
                await new Promise(resolve => setTimeout(resolve, 1200));
                if (typeof isOwner === 'undefined' || !isOwner || EditManager.Appearance?.isPreviewActive) {
                    throw firstErr;
                }
                const refreshedPatch = this._buildDirtyPatch();
                if (Object.keys(refreshedPatch).length > 0) {
                    activePatch = refreshedPatch;
                }
                await attemptSave(activePatch);
            }

            if (EditManager.state?.orijinalVeri) {
                Object.keys(activePatch).forEach((col) => {
                    EditManager.state.orijinalVeri[col] = JSON.parse(JSON.stringify(activePatch[col]));
                });
            }

            this._hasFailedSave = false;
            this._failedPatch = null;
            this._clearPendingDraft();

            const remainingPatch = this._buildDirtyPatch();
            const stillDirty = Object.keys(remainingPatch).length > 0;
            EditManager.state.hasUnsavedChanges = stillDirty;
            if (!stillDirty) {
                document.querySelectorAll('.is-reordered').forEach(el => el.classList.remove('is-reordered'));
            }

            this._setIndicatorState('idle');

            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(kartVerisi);
            }
            if ((activePatch.front_data || activePatch.tops) && typeof tumGorselleriPreloadEt === 'function') {
                tumGorselleriPreloadEt(kartVerisi);
            }

            if (!this._firstSaveNotified) {
                this._firstSaveNotified = true;
                if (typeof Onboarding !== 'undefined' && typeof Onboarding.onFirstProfileSaved === 'function') {
                    Onboarding.onFirstProfileSaved();
                }
            }
            if (typeof Onboarding !== 'undefined' && typeof Onboarding.refreshChecklist === 'function') {
                Onboarding.refreshChecklist();
            }
            return true;
        } catch (err) {
            console.error('Otomatik kaydetme hatası:', err);
            this._hasFailedSave = true;
            this._failedPatch = activePatch;
            this._savePendingDraft(activePatch);

            const isAuthErr = Boolean(err?.isAuthError) || (typeof ProfileStore !== 'undefined' && ProfileStore._isAuthError?.(err));
            if (isAuthErr) {
                this._setIndicatorState('error', ownerT('owner.autosave.sessionExpiredRetry', 'Oturum doldu · Tekrar Dene'));
                if (typeof oturumSuresiDolduUyarisi === 'function') {
                    oturumSuresiDolduUyarisi(ownerT('owner.autosave.sessionExpiredModal', 'Oturum süreniz dolduğu için değişiklikler kaydedilemedi. Lütfen tekrar giriş yapın; değişiklikleriniz yerel olarak korundu.'));
                } else {
                    this.toastGoster(ownerT('owner.autosave.sessionExpiredToast', 'Oturum süreniz doldu. Değişiklikleriniz yerel olarak korundu.'), 'warning');
                }
            } else {
                this._setIndicatorState('error', ownerT('owner.autosave.retry', 'Kaydedilemedi · Tekrar Dene'));
            }
            return false;
        } finally {
            this._isSaving = false;
            if (this._pendingResave && !this._hasFailedSave) {
                this.degisiklikYapildi();
            }
        }
    },

    retryFailedSave() {
        if (!this._hasFailedSave || this._isSaving) return;
        this._hasFailedSave = false;
        this._setIndicatorState('saving');
        this.degisiklikYapildi();
    },

    _setIndicatorState(state, errorLabel = ownerT('owner.autosave.retry', 'Kaydedilemedi · Tekrar Dene')) {
        const indicator = document.getElementById('nook-autosave-indicator');
        if (!indicator) return;
        const retryBtn = indicator.querySelector('.autosave-error-btn');

        if (state === 'saving') {
            clearTimeout(this._indicatorHideTimer);
            this._indicatorHideTimer = null;
            indicator.classList.remove('is-error');
            if (this._indicatorVisible) return;
            if (!this._indicatorDelayTimer) {
                this._indicatorDelayTimer = setTimeout(() => {
                    this._indicatorDelayTimer = null;
                    this._indicatorVisible = true;
                    this._indicatorShownAt = Date.now();
                    indicator.classList.add('is-saving');
                }, 100);
            }
            return;
        }

        if (state === 'error') {
            clearTimeout(this._indicatorDelayTimer);
            this._indicatorDelayTimer = null;
            clearTimeout(this._indicatorHideTimer);
            this._indicatorHideTimer = null;
            this._indicatorVisible = false;
            indicator.classList.remove('is-saving');
            if (retryBtn) retryBtn.textContent = errorLabel;
            indicator.classList.add('is-error');
            return;
        }

        // state === 'idle'
        clearTimeout(this._indicatorDelayTimer);
        this._indicatorDelayTimer = null;
        indicator.classList.remove('is-error');

        if (!this._indicatorVisible) {
            indicator.classList.remove('is-saving');
            return;
        }

        const elapsed = Date.now() - this._indicatorShownAt;
        const remaining = Math.max(0, 360 - elapsed);
        clearTimeout(this._indicatorHideTimer);
        this._indicatorHideTimer = setTimeout(() => {
            this._indicatorHideTimer = null;
            this._indicatorVisible = false;
            indicator.classList.remove('is-saving');
        }, remaining);
    },

    showUndoToast(mesaj, onUndo, duration = 4000) {
        const toast = document.getElementById('nook-undo-toast');
        const msgEl = document.getElementById('nook-undo-msg');
        const btnEl = document.getElementById('nook-undo-btn');
        const progressEl = document.getElementById('nook-undo-progress');
        if (!toast || !msgEl || !btnEl || typeof onUndo !== 'function') return;

        this.dismissUndoToast();

        this._undoCallback = onUndo;
        msgEl.textContent = mesaj || ownerT('owner.undo.defaultMsg', 'Öğe silindi');

        btnEl.onclick = (e) => {
            e.stopPropagation();
            const cb = this._undoCallback;
            this.dismissUndoToast();
            if (typeof cb === 'function') cb();
        };

        if (progressEl) {
            progressEl.style.transition = 'none';
            progressEl.style.transform = 'scaleX(1)';
            void progressEl.offsetWidth;
            progressEl.style.transition = `transform ${duration}ms linear`;
            requestAnimationFrame(() => {
                progressEl.style.transform = 'scaleX(0)';
            });
        }

        toast.classList.add('is-visible');

        this._undoTimer = setTimeout(() => {
            this.dismissUndoToast();
        }, duration);

        // Kullanıcı başka bir özellikle etkileşime girerse Geri Al bildirimini hemen kapat
        this._undoGraceTimer = setTimeout(() => {
            this._undoGraceTimer = null;
            this._undoPointerHandler = (evt) => {
                if (evt.target && evt.target.closest && evt.target.closest('#nook-undo-toast')) return;
                this.dismissUndoToast();
            };
            this._undoKeyHandler = (evt) => {
                if (evt.key === 'Escape') {
                    this.dismissUndoToast();
                    return;
                }
                if ((evt.ctrlKey || evt.metaKey) && !evt.shiftKey && String(evt.key || '').toLowerCase() === 'z') {
                    const active = document.activeElement;
                    const isTextFocused = active && (
                        active.tagName === 'INPUT'
                        || active.tagName === 'TEXTAREA'
                        || active.isContentEditable
                    );
                    if (!isTextFocused && typeof this._undoCallback === 'function') {
                        evt.preventDefault();
                        const cb = this._undoCallback;
                        this.dismissUndoToast();
                        cb();
                    }
                }
            };
            document.addEventListener('pointerdown', this._undoPointerHandler, true);
            document.addEventListener('keydown', this._undoKeyHandler, true);
        }, 120);
    },

    dismissUndoToast() {
        clearTimeout(this._undoTimer);
        this._undoTimer = null;
        clearTimeout(this._undoGraceTimer);
        this._undoGraceTimer = null;
        this._undoCallback = null;

        if (this._undoPointerHandler) {
            document.removeEventListener('pointerdown', this._undoPointerHandler, true);
            this._undoPointerHandler = null;
        }
        if (this._undoKeyHandler) {
            document.removeEventListener('keydown', this._undoKeyHandler, true);
            this._undoKeyHandler = null;
        }

        const toast = document.getElementById('nook-undo-toast');
        const btnEl = document.getElementById('nook-undo-btn');
        const progressEl = document.getElementById('nook-undo-progress');
        if (btnEl) btnEl.onclick = null;
        if (toast) toast.classList.remove('is-visible');
        if (progressEl) {
            progressEl.style.transition = 'none';
            progressEl.style.transform = 'scaleX(0)';
        }
    },

    toastGoster(mesaj, tip = 'success') {
        if (typeof window.toastBildirimiGoster === 'function') {
            window.toastBildirimiGoster(mesaj, 3500, tip);
            return;
        }
        const toast = document.getElementById('nook-toast');
        if (!toast) return;

        toast.textContent = mesaj;
        toast.className = `nook-toast nook-toast-${tip}`;
        toast.classList.add('is-visible');
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(() => {
            toast.classList.remove('is-visible');
        }, 3500);
    },

    confirmGoster(secenekler = {}) {
        if (typeof NookShared !== 'undefined' && typeof NookShared.confirmDialog === 'function') {
            return NookShared.confirmDialog({ ...secenekler, variant: 'block-delete' });
        }
        return Promise.resolve(window.confirm(secenekler?.aciklama || ownerT('owner.confirm.default', 'Emin misiniz?')));
    }
};

export const Media = {
    init() {
        this.overlayleriYerlestir();

        const bannerInput = document.getElementById('banner-file-input');
        const pfpInput = document.getElementById('pfp-file-input');
        const modalCancelBtn = document.getElementById('cropper-cancel-btn');
        const modalSaveBtn = document.getElementById('cropper-save-btn');
        const backdrop = document.getElementById('cropper-modal-backdrop');

        const rotateBtn = document.getElementById('cropper-rotate-btn');
        const flipXBtn = document.getElementById('cropper-flip-x');
        const resetBtn = document.getElementById('cropper-reset-btn');

        let isFlippedX = false;

        const modaliKapat = () => {
            const modal = document.getElementById('cropper-modal');
            if (modal) {
                modal.classList.remove('is-open');
                modal.classList.remove('is-pfp-crop');
            }
            if (EditManager.state.cropperInstance) {
                EditManager.state.cropperInstance.destroy();
                EditManager.state.cropperInstance = null;
            }
            isFlippedX = false;
            if (bannerInput) bannerInput.value = '';
            if (pfpInput) pfpInput.value = '';
        };

        if (rotateBtn) {
            rotateBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    EditManager.state.cropperInstance.rotate(90);
                }
            });
        }

        if (flipXBtn) {
            flipXBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    isFlippedX = !isFlippedX;
                    EditManager.state.cropperInstance.scaleX(isFlippedX ? -1 : 1);
                }
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (EditManager.state.cropperInstance) {
                    EditManager.state.cropperInstance.reset();
                    isFlippedX = false;
                }
            });
        }

        if (modalCancelBtn) modalCancelBtn.addEventListener('click', modaliKapat);
        if (backdrop) backdrop.addEventListener('click', modaliKapat);

        if (bannerInput) {
            bannerInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.cropModaliniAc(file, 'banner');
            });
        }

        if (pfpInput) {
            pfpInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.cropModaliniAc(file, 'pfp');
            });
        }

        if (modalSaveBtn) {
            modalSaveBtn.addEventListener('click', () => {
                if (!EditManager.state.cropperInstance) return;

                modalSaveBtn.disabled = true;
                modalSaveBtn.textContent = ownerT('owner.cropper.uploading', 'Yükleniyor...');

                const isPfp = (EditManager.state.guncelHedefTur === 'pfp');
                const canvas = EditManager.state.cropperInstance.getCroppedCanvas({
                    width: isPfp ? 400 : 1200,
                    imageSmoothingEnabled: true,
                    imageSmoothingQuality: 'high'
                });

                if (!canvas) {
                    EditManager.Global.toastGoster(ownerT('owner.media.processError', 'Görsel işlenemedi, lütfen tekrar deneyin.'), "error");
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = ownerT('owner.cropper.upload', 'Yükle');
                    return;
                }

                // Kademeli sıkıştırma: önce 0.85 kalite, eğer 1 MB üzerindeyse 0.65'e indir
                canvas.toBlob(async (blob) => {
                    let sonBlob = blob;

                    if (sonBlob && sonBlob.size > 1024 * 1024) {
                        // 1 MB'tan büyükse kaliteyi düşürerek optimize et
                        sonBlob = await new Promise((res) => {
                            canvas.toBlob((b2) => res(b2 || sonBlob), 'image/webp', 0.65);
                        });
                    }

                    // En uç senaryoda optimize görsel hala 2 MB üzerindeyse veya WebP değilse yüklemeyi durdur
                    if (!sonBlob || sonBlob.type !== 'image/webp' || sonBlob.size > 2 * 1024 * 1024) {
                        EditManager.Global.toastGoster(ownerT('owner.media.webpError', 'Görsel WebP formatında optimize edilemedi, lütfen farklı bir görsel seçin.'), "error");
                        modalSaveBtn.disabled = false;
                        modalSaveBtn.textContent = ownerT('owner.cropper.upload', 'Yükle');
                        return;
                    }

                    await this.yukleVeGuncelle(sonBlob, EditManager.state.guncelHedefTur);
                    modaliKapat();
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = ownerT('owner.cropper.upload', 'Yükle');
                }, 'image/webp', 0.85);
            });
        }
    },

    overlayleriYerlestir() {
        if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
        const bannerBox = document.querySelector('.banner-box');
        const avatarBox = document.querySelector('.avatar-box');

        const cameraIconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
            </svg>
        `;

        if (bannerBox) {
            let overlay = bannerBox.querySelector('.image-edit-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'image-edit-overlay';
                overlay.innerHTML = `${cameraIconSvg}<span data-i18n="owner.media.changeBanner">${ownerT('owner.media.changeBanner', 'Kapağı Değiştir')}</span>`;
                bannerBox.appendChild(overlay);
            } else {
                const spanEl = overlay.querySelector('span');
                if (spanEl) spanEl.textContent = ownerT('owner.media.changeBanner', 'Kapağı Değiştir');
            }
            if (!bannerBox._bannerClickBound) {
                bannerBox._bannerClickBound = true;
                bannerBox.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    if (e.target.closest('a, button')) return;
                    e.stopPropagation();
                    const input = document.getElementById('banner-file-input');
                    if (input) input.click();
                });
            }
        }

        if (avatarBox) {
            let overlay = avatarBox.querySelector('.image-edit-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'image-edit-overlay';
                overlay.innerHTML = `${cameraIconSvg}`;
                avatarBox.appendChild(overlay);
            }
            if (!avatarBox._avatarClickBound) {
                avatarBox._avatarClickBound = true;
                avatarBox.addEventListener('click', (e) => {
                    if (typeof isOwner === 'undefined' || !isOwner || (typeof EditManager !== 'undefined' && EditManager.Appearance?.isPreviewActive)) return;
                    if (e.target.closest('a, button')) return;
                    e.stopPropagation();
                    const input = document.getElementById('pfp-file-input');
                    if (input) input.click();
                });
            }
        }
    },

    cropModaliniAc(file, tur) {
        const inputEl = document.getElementById(tur === 'pfp' ? 'pfp-file-input' : 'banner-file-input');
        if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
            EditManager.Global.toastGoster(ownerT('owner.media.invalidFile', 'Lütfen yalnızca geçerli bir görsel dosyası seçin.'), "error");
            if (inputEl) inputEl.value = '';
            return;
        }
        // Tarayıcı çökmesini önlemek için yalnızca aşırı büyük (25 MB+) dosyalar için üst sınır
        if (file.size > 25 * 1024 * 1024) {
            EditManager.Global.toastGoster(ownerT('owner.media.tooLarge', "Görsel çok büyük! Lütfen 25 MB'tan küçük bir dosya seçin."), "error");
            if (inputEl) inputEl.value = '';
            return;
        }

        EditManager.state.guncelHedefTur = tur;
        const reader = new FileReader();

        reader.onload = (e) => {
            const modal = document.getElementById('cropper-modal');
            const image = document.getElementById('cropper-image');
            const title = document.getElementById('cropper-title');

            if (!modal || !image) return;

            image.src = e.target.result;
            if (title) title.textContent = (tur === 'pfp' ? ownerT('owner.cropper.titlePfp', 'Profil Fotoğrafı') : ownerT('owner.cropper.titleBanner', 'Kapak Görseli'));

            modal.classList.toggle('is-pfp-crop', tur === 'pfp');
            modal.classList.add('is-open');

            if (EditManager.state.cropperInstance) {
                EditManager.state.cropperInstance.destroy();
            }

            const oran = (tur === 'pfp' ? 1 : 2.5);

            if (typeof Cropper !== 'undefined') {
                EditManager.state.cropperInstance = new Cropper(image, {
                    aspectRatio: oran,
                    viewMode: 1,
                    background: false,
                    autoCropArea: 1,
                    highlight: false,
                    guides: false,
                    center: false,
                    responsive: true,
                    restore: false
                });
            }
        };

        reader.readAsDataURL(file);
    },

    async yukleVeGuncelle(blob, tur) {
        if (!kartVerisi?.auth_id || typeof supabaseClient === 'undefined' || !supabaseClient) return false;
        if (tur !== 'pfp' && tur !== 'banner') return false;
        if (!blob || blob.type !== 'image/webp' || blob.size > 2 * 1024 * 1024) {
            EditManager.Global.toastGoster(ownerT('owner.media.invalidFormat', 'Geçersiz görsel formatı veya boyutu (yalnızca 2 MB altı WebP desteklenir).'), "error");
            return false;
        }

        const fieldKey = tur === 'pfp' ? 'pfp_url' : 'banner_url';
        const imgEl = document.getElementById(tur === 'pfp' ? 'avatarImg' : 'bannerImg');
        if (!kartVerisi.front_data) kartVerisi.front_data = {};
        const prevUrl = kartVerisi.front_data[fieldKey] ?? null;

        EditManager.Global._setIndicatorState('saving');

        try {
            let authId = kartVerisi.auth_id;
            const uploadBlob = async (targetAuthId) => {
                const dosyaYolu = `${targetAuthId}/${tur}.webp`;
                return supabaseClient.storage
                    .from('avatars-and-banners')
                    .upload(dosyaYolu, blob, { contentType: 'image/webp', upsert: true });
            };

            let { error: uploadErr } = await uploadBlob(authId);
            if (uploadErr && typeof ProfileStore !== 'undefined' && ProfileStore._isAuthError?.(uploadErr) && supabaseClient.auth?.refreshSession) {
                const { data: refData, error: refErr } = await supabaseClient.auth.refreshSession();
                if (!refErr && refData?.session?.user?.id) {
                    if (typeof aktifKullaniciOturumu !== 'undefined') aktifKullaniciOturumu = refData.session;
                    authId = refData.session.user.id;
                    kartVerisi.auth_id = authId;
                    ({ error: uploadErr } = await uploadBlob(authId));
                }
            }
            if (uploadErr) {
                throw uploadErr;
            }

            const { data: publicUrlData } = supabaseClient.storage
                .from('avatars-and-banners')
                .getPublicUrl(`${authId}/${tur}.webp`);

            const yeniUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;
            kartVerisi.front_data[fieldKey] = yeniUrl;
            if (imgEl) imgEl.src = yeniUrl;
            imgEl?.closest(tur === 'pfp' ? '.avatar-box' : '.banner-box')?.classList.remove('is-default-media');

            const saved = await EditManager.Global.degisiklikYapildi();
            if (!saved) {
                kartVerisi.front_data[fieldKey] = prevUrl;
                if (typeof RenderEngine !== 'undefined') RenderEngine.vitrinCiz(kartVerisi);
                return false;
            }
            return true;
        } catch (err) {
            console.error("Görsel yükleme hatası:", err);
            kartVerisi.front_data[fieldKey] = prevUrl;
            if (typeof RenderEngine !== 'undefined') RenderEngine.vitrinCiz(kartVerisi);
            EditManager.Global._setIndicatorState('idle');
            const isAuthErr = typeof ProfileStore !== 'undefined' && ProfileStore._isAuthError?.(err);
            if (isAuthErr && typeof oturumSuresiDolduUyarisi === 'function') {
                oturumSuresiDolduUyarisi(ownerT('owner.media.sessionExpiredUpload', 'Oturum süreniz dolduğu için görsel yüklenemedi. Lütfen tekrar giriş yapın.'));
            } else {
                const errMsg = err?.message || ownerT('owner.common.connectionError', 'Bağlantı hatası');
                EditManager.Global.toastGoster(ownerT('owner.media.uploadFailed', { msg: errMsg }, `Görsel yüklenemedi: ${errMsg}`), 'error');
            }
            return false;
        }
    }
};
// #endregion
