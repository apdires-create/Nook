import { AppState } from '../state.js';

export const Global = {
    init() {
        const cancelBtn = document.getElementById('edit-cancel-btn');
        const saveBtn = document.getElementById('edit-save-btn');

        if (cancelBtn) cancelBtn.addEventListener('click', () => this.sifirla());
        if (saveBtn) saveBtn.addEventListener('click', () => this.kaydet());

        window.addEventListener('beforeunload', (e) => {
            if (EditManager.state.hasUnsavedChanges) {
                e.preventDefault();
                e.returnValue = '';
            }
        });
    },

    getTemizVeri(veri) {
        if (!veri) return null;
        const front = veri.front_data || {};
        const links = (Array.isArray(veri.links) && veri.links.length > 0)
            ? veri.links
                .filter(l => l && typeof l === 'object' && l.url && typeof l.url === 'string' && l.url.trim() !== '')
                .map(l => {
                    const fallbackName = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.extractDomainName === 'function')
                        ? RenderEngine.extractDomainName(l.url)
                        : 'Bağlantı';
                    const temizIsim = (l.baslik || l.isim || fallbackName).trim().slice(0, 15);
                    return {
                        baslik: temizIsim,
                        isim: temizIsim,
                        url: l.url.trim()
                    };
                })
            : null;
        let tops = null;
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
        const gaming = (Array.isArray(veri.gaming) && veri.gaming.length > 0) ? veri.gaming : null;
        let trophies = null;
        if (Array.isArray(veri.trophies) && veri.trophies.length > 0) {
            trophies = veri.trophies;
        } else if (veri.trophies && typeof veri.trophies === 'object' && Object.keys(veri.trophies).length > 0) {
            trophies = veri.trophies;
        }
        const widgets = (Array.isArray(veri.widgets) && veri.widgets.length > 0) ? veri.widgets : null;
        const theme_config = veri.theme_config || {};
        const kullanici_notlari = (veri.kullanici_notlari && typeof veri.kullanici_notlari === 'object') ? veri.kullanici_notlari : {};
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

    _degisiklikTimer: null,

    degisiklikYapildiDebounced(delay = 200) {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = setTimeout(() => {
            this._degisiklikTimer = null;
            this.degisiklikYapildi();
        }, delay);
    },

    degisiklikYapildi() {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = null;

        if (EditManager.state.orijinalVeri) {
            const guncelVeri = this.getTemizVeri(kartVerisi);
            const orijVeri = this.getTemizVeri(EditManager.state.orijinalVeri);

            // aktifListeId sadece görüntülenen sekmedir; içerik karşılaştırmasında fark yaratmasın
            if (guncelVeri?.tops && orijVeri?.tops) {
                orijVeri.tops.aktifListeId = guncelVeri.tops.aktifListeId;
            }

            const guncelStr = JSON.stringify(guncelVeri);
            const orijStr = JSON.stringify(orijVeri);
            const hasPendingMedia = Boolean(EditManager.Media?._pendingBlobs?.pfp || EditManager.Media?._pendingBlobs?.banner);
            EditManager.state.hasUnsavedChanges = hasPendingMedia || (guncelStr !== orijStr);
        } else {
            const hasPendingMedia = Boolean(EditManager.Media?._pendingBlobs?.pfp || EditManager.Media?._pendingBlobs?.banner);
            EditManager.state.hasUnsavedChanges = hasPendingMedia;
        }

        document.body.classList.toggle('has-unsaved-changes', EditManager.state.hasUnsavedChanges);
        if (!EditManager.state.hasUnsavedChanges) {
            document.querySelectorAll('.is-reordered').forEach(el => el.classList.remove('is-reordered'));
        }

        // Herhangi bir değişiklik olduğunda inline display: none kalmışsa temizle
        const actionBar = document.getElementById('edit-action-bar');
        if (actionBar && actionBar.style.display === 'none' && !EditManager.Appearance?.isPreviewActive) {
            actionBar.style.display = '';
        }
    },

    sifirla() {
        clearTimeout(this._degisiklikTimer);
        this._degisiklikTimer = null;

        if (!EditManager.state.orijinalVeri) return;

        // O an kullanıcının görüntülediği aktif showcase sekmesini koru
        const suAnkiAktifListeId = kartVerisi.tops?.aktifListeId;

        kartVerisi = JSON.parse(JSON.stringify(EditManager.state.orijinalVeri));

        if (EditManager.Media && typeof EditManager.Media.discardPendingUploads === 'function') {
            EditManager.Media.discardPendingUploads();
        }

        // Vurgu rengini ve temayı orijinal haline döndür
        const originalColor = kartVerisi.theme_config?.primary_color || '#3b5bdb';
        const originalThemeId = kartVerisi.theme_config?.theme_id || 'default';
        const originalMode = (kartVerisi.theme_config?.preset === 'light' || kartVerisi.theme_config?.color_mode === 'light') ? 'light' : 'dark';
        document.documentElement.style.setProperty('--accent-color', originalColor);

        if (typeof ThemeManager !== 'undefined') {
            ThemeManager.applyTheme(originalThemeId, {
                primaryColor: originalColor,
                colorMode: originalMode
            });
        }

        // Eğer o an görüntülenen liste orijinal veride de mevcutsa, kullanıcının bulunduğu sekmede kal
        if (suAnkiAktifListeId && kartVerisi.tops?.listeler?.some(l => l.id === suAnkiAktifListeId)) {
            kartVerisi.tops.aktifListeId = suAnkiAktifListeId;
        }

        EditManager.state.hasUnsavedChanges = false;
        document.body.classList.remove('has-unsaved-changes');

        if (typeof RenderEngine !== 'undefined') {
            RenderEngine.vitrinCiz(kartVerisi);
            RenderEngine.linklerCiz(kartVerisi);
            RenderEngine.companionCiz(kartVerisi.tops);
            if (typeof RenderEngine.trophiesCiz === 'function') {
                RenderEngine.trophiesCiz(kartVerisi);
            }
        }

        EditManager.Vitrin.init();
        if (EditManager.BackViews && typeof EditManager.BackViews.linksDuzenlemeKur === 'function') {
            EditManager.BackViews.linksDuzenlemeKur();
        }
        if (EditManager.TrophiesView) EditManager.TrophiesView.init();
        if (typeof yerelOnbellekKaydet === 'function') {
            yerelOnbellekKaydet(kartVerisi);
        }
    },

    _isSaving: false,

    async kaydet() {
        if (this._degisiklikTimer) {
            this.degisiklikYapildi();
        }
        if (this._isSaving || !EditManager.state.hasUnsavedChanges || !supabaseClient) return;

        this._isSaving = true;

        // Açık olan tüm link akordeonlarını kaydet ve kapat (küçült)
        if (typeof EditManager.BackViews?.kapatTumLinkAkordeonlari === 'function') {
            EditManager.BackViews.kapatTumLinkAkordeonlari();
        }

        const saveBtn = document.getElementById('edit-save-btn');
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Kaydediliyor...';
        }

        try {
            if (EditManager.Media && typeof EditManager.Media.commitPendingUploads === 'function') {
                await EditManager.Media.commitPendingUploads();
            }

            const guvenliObje = (v) => {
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
            };

            const temizLinkler = (Array.isArray(kartVerisi.links) ? kartVerisi.links : [])
                .filter(l => l && typeof l === 'object' && l.url && typeof l.url === 'string' && l.url.trim() !== '')
                .map(l => {
                    const fallbackName = (typeof RenderEngine !== 'undefined' && typeof RenderEngine.extractDomainName === 'function')
                        ? RenderEngine.extractDomainName(l.url)
                        : 'Bağlantı';
                    const temizIsim = (l.baslik || l.isim || fallbackName).trim().slice(0, 15);
                    return {
                        baslik: temizIsim,
                        isim: temizIsim,
                        url: l.url.trim()
                    };
                });

            // Yerel state'teki links dizisini de temizlenmiş versiyonla güncelle
            kartVerisi.links = temizLinkler;

            let gamingPayload = [];
            if (Array.isArray(kartVerisi.gaming)) {
                gamingPayload = kartVerisi.gaming.flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.gaming = gamingPayload;

            let trophiesPayload = [];
            if (Array.isArray(kartVerisi.trophies)) {
                const duzlesmis = kartVerisi.trophies.flat(Infinity);
                trophiesPayload = duzlesmis.filter(item => item && typeof item === 'object' && !Array.isArray(item));
            } else if (kartVerisi.trophies && typeof kartVerisi.trophies === 'object') {
                const vals = Object.values(kartVerisi.trophies).flat(Infinity);
                trophiesPayload = vals.filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.trophies = trophiesPayload;

            let widgetsPayload = [];
            if (Array.isArray(kartVerisi.widgets)) {
                widgetsPayload = kartVerisi.widgets.flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
            }
            kartVerisi.widgets = widgetsPayload;

            const updatePayload = {
                front_data: JSON.parse(JSON.stringify(guvenliObje(kartVerisi.front_data))),
                links: JSON.parse(JSON.stringify(temizLinkler)),
                tops: JSON.parse(JSON.stringify(guvenliObje(kartVerisi.tops))),
                gaming: JSON.parse(JSON.stringify(gamingPayload)),
                trophies: JSON.parse(JSON.stringify(trophiesPayload)),
                widgets: JSON.parse(JSON.stringify(widgetsPayload)),
                theme_config: JSON.parse(JSON.stringify(guvenliObje(kartVerisi.theme_config))),
                kullanici_notlari: JSON.parse(JSON.stringify(guvenliObje(kartVerisi.kullanici_notlari)))
            };
            const savedSnapshot = {
                ...JSON.parse(JSON.stringify(kartVerisi)),
                ...JSON.parse(JSON.stringify(updatePayload))
            };

            if (typeof ProfileStore !== 'undefined' && typeof ProfileStore.save === 'function') {
                await ProfileStore.save(updatePayload, { syncCache: false });
            } else {
                const { data: guncellenen, error } = await supabaseClient
                    .from('profiles')
                    .update(updatePayload)
                    .eq('auth_id', kartVerisi.auth_id)
                    .select('id');

                if (error) {
                    throw error;
                }

                if (!guncellenen || guncellenen.length === 0) {
                    throw new Error('Profil güncellenmedi: eşleşen kayıt bulunamadı.');
                }
            }

            EditManager.state.orijinalVeri = savedSnapshot;
            this.degisiklikYapildi();

            if (typeof yerelOnbellekKaydet === 'function') {
                yerelOnbellekKaydet(savedSnapshot);
            }
            if (typeof tumGorselleriPreloadEt === 'function') {
                tumGorselleriPreloadEt(savedSnapshot);
            }

            this.toastGoster("Değişiklikler başarıyla kaydedildi!");
            if (typeof Onboarding !== 'undefined' && typeof Onboarding.onFirstProfileSaved === 'function') {
                Onboarding.onFirstProfileSaved();
            }
        } catch (err) {
            console.error("Kaydetme hatası:", err);
            const errStr = (err.message || '').toLowerCase();
            if (errStr.includes('jwt') || errStr.includes('expired') || errStr.includes('unauthorized') || err.status === 401 || err.statusCode === 401) {
                if (typeof oturumSuresiDolduUyarisi === 'function') {
                    oturumSuresiDolduUyarisi("Oturum süreniz dolduğu için değişiklikler kaydedilemedi. Lütfen tekrar giriş yapın; formdaki değişiklikleriniz korunuyor.");
                } else {
                    this.toastGoster("Oturum süreniz doldu. Lütfen sayfayı yenilemeden tekrar giriş yapın.", 'warning');
                }
            } else {
                this.toastGoster("Kaydedilirken bir hata oluştu: " + err.message, 'error');
            }
        } finally {
            this._isSaving = false;
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Kaydet';
            }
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
        return Promise.resolve(window.confirm(secenekler?.aciklama || 'Emin misiniz?'));
    }
};

export const Media = {
    _pendingBlobs: { pfp: null, banner: null },
    _pendingObjectUrls: { pfp: null, banner: null },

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
                modalSaveBtn.textContent = 'Yükleniyor...';

                const isPfp = (EditManager.state.guncelHedefTur === 'pfp');
                const canvas = EditManager.state.cropperInstance.getCroppedCanvas({
                    width: isPfp ? 400 : 1200,
                    imageSmoothingEnabled: true,
                    imageSmoothingQuality: 'high'
                });

                if (!canvas) {
                    EditManager.Global.toastGoster("Görsel işlenemedi, lütfen tekrar deneyin.", "error");
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = 'Yükle';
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
                        EditManager.Global.toastGoster("Görsel WebP formatında optimize edilemedi, lütfen farklı bir görsel seçin.", "error");
                        modalSaveBtn.disabled = false;
                        modalSaveBtn.textContent = 'Yükle';
                        return;
                    }

                    await this.yukleVeGuncelle(sonBlob, EditManager.state.guncelHedefTur);
                    modaliKapat();
                    modalSaveBtn.disabled = false;
                    modalSaveBtn.textContent = 'Yükle';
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
                overlay.innerHTML = `${cameraIconSvg}<span>Kapağı Değiştir</span>`;
                bannerBox.appendChild(overlay);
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
            EditManager.Global.toastGoster("Lütfen yalnızca geçerli bir görsel dosyası seçin.", "error");
            if (inputEl) inputEl.value = '';
            return;
        }
        // Tarayıcı çökmesini önlemek için yalnızca aşırı büyük (25 MB+) dosyalar için üst sınır
        if (file.size > 25 * 1024 * 1024) {
            EditManager.Global.toastGoster("Görsel çok büyük! Lütfen 25 MB'tan küçük bir dosya seçin.", "error");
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
            if (title) title.textContent = (tur === 'pfp' ? 'Profil Fotoğrafı' : 'Kapak Görseli');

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

    discardPendingUploads() {
        ['pfp', 'banner'].forEach((tur) => {
            this._pendingBlobs[tur] = null;
            if (this._pendingObjectUrls[tur]) {
                try {
                    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                        URL.revokeObjectURL(this._pendingObjectUrls[tur]);
                    }
                } catch (_) {}
                this._pendingObjectUrls[tur] = null;
            }
        });
    },

    async commitPendingUploads() {
        const pendingKeys = ['pfp', 'banner'].filter((tur) => Boolean(this._pendingBlobs[tur]));
        if (pendingKeys.length === 0) return;
        if (!supabaseClient || !kartVerisi?.auth_id) {
            throw new Error('Görsel yüklemek için geçerli oturum bulunamadı.');
        }

        for (const tur of pendingKeys) {
            const blob = this._pendingBlobs[tur];
            if (!blob || blob.type !== 'image/webp' || blob.size > 2 * 1024 * 1024) {
                throw new Error('Geçersiz görsel formatı veya boyutu (yalnızca 2 MB altı WebP desteklenir).');
            }

            const dosyaYolu = `${kartVerisi.auth_id}/${tur}.webp`;
            const { error: uploadErr } = await supabaseClient.storage
                .from('avatars-and-banners')
                .upload(dosyaYolu, blob, { contentType: 'image/webp', upsert: true });

            if (uploadErr) {
                throw uploadErr;
            }

            const { data: publicUrlData } = supabaseClient.storage
                .from('avatars-and-banners')
                .getPublicUrl(dosyaYolu);

            const yeniUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;
            if (!kartVerisi.front_data) kartVerisi.front_data = {};

            if (tur === 'pfp') {
                kartVerisi.front_data.pfp_url = yeniUrl;
                const avatarImg = document.getElementById('avatarImg');
                if (avatarImg) avatarImg.src = yeniUrl;
            } else {
                kartVerisi.front_data.banner_url = yeniUrl;
                const bannerImg = document.getElementById('bannerImg');
                if (bannerImg) bannerImg.src = yeniUrl;
            }

            this._pendingBlobs[tur] = null;
            if (this._pendingObjectUrls[tur]) {
                try {
                    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                        URL.revokeObjectURL(this._pendingObjectUrls[tur]);
                    }
                } catch (_) {}
                this._pendingObjectUrls[tur] = null;
            }
        }
    },

    async yukleVeGuncelle(blob, tur) {
        if (!kartVerisi?.auth_id) return;
        if (tur !== 'pfp' && tur !== 'banner') return;
        if (!blob || blob.type !== 'image/webp' || blob.size > 2 * 1024 * 1024) {
            EditManager.Global.toastGoster("Geçersiz görsel formatı veya boyutu (yalnızca 2 MB altı WebP desteklenir).", "error");
            return;
        }

        try {
            if (this._pendingObjectUrls[tur]) {
                try {
                    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                        URL.revokeObjectURL(this._pendingObjectUrls[tur]);
                    }
                } catch (_) {}
                this._pendingObjectUrls[tur] = null;
            }

            const previewUrl = (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function')
                ? URL.createObjectURL(blob)
                : '';

            this._pendingBlobs[tur] = blob;
            this._pendingObjectUrls[tur] = previewUrl || null;

            if (!kartVerisi.front_data) kartVerisi.front_data = {};

            if (tur === 'pfp') {
                kartVerisi.front_data.pfp_url = previewUrl;
                const avatarImg = document.getElementById('avatarImg');
                if (avatarImg && previewUrl) avatarImg.src = previewUrl;
            } else {
                kartVerisi.front_data.banner_url = previewUrl;
                const bannerImg = document.getElementById('bannerImg');
                if (bannerImg && previewUrl) bannerImg.src = previewUrl;
            }

            EditManager.Global.degisiklikYapildi();
            EditManager.Global.toastGoster("Görsel hazırlandı. Kalıcı olması için 'Kaydet' butonuna basın.", 'success');
        } catch (err) {
            console.error("Görsel hazırlama hatası:", err);
            EditManager.Global.toastGoster("Görsel hazırlanamadı: " + err.message, 'error');
        }
    }
};
// #endregion
