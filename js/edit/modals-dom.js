export function domElemanlariniOlustur() {
        // 1. Sol Alt Otomatik Kayıt Göstergesi (#nook-autosave-indicator)
        if (!document.getElementById('nook-autosave-indicator')) {
            const indicator = document.createElement('div');
            indicator.id = 'nook-autosave-indicator';
            indicator.className = 'nook-autosave-indicator';
            indicator.setAttribute('role', 'status');
            indicator.setAttribute('aria-live', 'polite');
            indicator.setAttribute('aria-atomic', 'true');
            indicator.innerHTML = `
                <span class="autosave-spinner-wrap" aria-hidden="true">
                    <svg class="autosave-spinner-svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">
                        <circle cx="12" cy="12" r="9" stroke-opacity="0.2"></circle>
                        <path d="M12 3a9 9 0 0 1 9 9"></path>
                    </svg>
                </span>
                <button type="button" class="autosave-error-btn" id="nook-autosave-retry-btn">Kaydedilemedi · Tekrar Dene</button>
            `;
            document.body.appendChild(indicator);
        }

        // 1.5. 4 Saniyelik Geri Al Bildirim Kutusu (#nook-undo-toast)
        if (!document.getElementById('nook-undo-toast')) {
            const undoToast = document.createElement('div');
            undoToast.id = 'nook-undo-toast';
            undoToast.className = 'nook-undo-toast';
            undoToast.setAttribute('role', 'status');
            undoToast.setAttribute('aria-live', 'polite');
            undoToast.innerHTML = `
                <span class="nook-undo-msg" id="nook-undo-msg"></span>
                <button type="button" class="nook-undo-btn" id="nook-undo-btn">Geri Al</button>
                <span class="nook-undo-progress" id="nook-undo-progress" aria-hidden="true"></span>
            `;
            document.body.appendChild(undoToast);
        }

        if (this.Appearance) {
            this.Appearance.init();
        }

        // 2. Cropper Modal Enjeksiyonu
        if (!document.getElementById('cropper-modal')) {
            const modal = document.createElement('div');
            modal.id = 'cropper-modal';
            modal.className = 'image-cropper-modal';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.setAttribute('aria-labelledby', 'cropper-title');
            modal.innerHTML = `
                <div class="cropper-backdrop" id="cropper-modal-backdrop"></div>
                <div class="cropper-box">
                    <div class="cropper-header">
                        <h3 class="cropper-title" id="cropper-title">Görsel Düzenle</h3>
                    </div>
                    <div class="cropper-image-wrapper">
                        <img id="cropper-image" src="" alt="Kırpılacak Görsel">
                    </div>
                    <div class="cropper-footer">
                        <div class="cropper-footer-tools">
                            <button type="button" class="cropper-tool-btn" id="cropper-rotate-btn" title="90° Saat Yönünde Döndür" aria-label="90 Derece Döndür">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21.5 2v6h-6"></path>
                                    <path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19"></path>
                                </svg>
                            </button>
                            <button type="button" class="cropper-tool-btn" id="cropper-flip-x" title="Yatay Çevir (Aynala)" aria-label="Yatay Aynala">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3"></path>
                                    <path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"></path>
                                    <line x1="12" y1="2" x2="12" y2="22" stroke-dasharray="3 3"></line>
                                </svg>
                            </button>
                            <button type="button" class="cropper-tool-btn" id="cropper-reset-btn" title="Orijinal Haline Sıfırla" aria-label="Sıfırla">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path>
                                    <path d="M21 3v5h-5"></path>
                                    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path>
                                    <path d="M3 21v-5h5"></path>
                                </svg>
                            </button>
                        </div>
                        <div class="cropper-footer-actions">
                            <button type="button" class="form-btn-sm form-btn-cancel" id="cropper-cancel-btn">Vazgeç</button>
                            <button type="button" class="form-btn-sm form-btn-submit" id="cropper-save-btn">Yükle</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // 3. Gizli Dosya Girişleri
        if (!document.getElementById('banner-file-input')) {
            const bannerInput = document.createElement('input');
            bannerInput.type = 'file';
            bannerInput.id = 'banner-file-input';
            bannerInput.accept = 'image/*';
            bannerInput.style.display = 'none';
            document.body.appendChild(bannerInput);
        }

        if (!document.getElementById('pfp-file-input')) {
            const pfpInput = document.createElement('input');
            pfpInput.type = 'file';
            pfpInput.id = 'pfp-file-input';
            pfpInput.accept = 'image/*';
            pfpInput.style.display = 'none';
            document.body.appendChild(pfpInput);
        }

        // 4. Toast Bildirim Kutusu
        if (!document.getElementById('nook-toast')) {
            const toast = document.createElement('div');
            toast.id = 'nook-toast';
            toast.className = 'nook-toast';
            document.body.appendChild(toast);
        }

        // 6. Etiket Seçici Modalı (Tag Picker Modal)
        if (!document.getElementById('tag-picker-modal')) {
            const tagModal = document.createElement('div');
            tagModal.id = 'tag-picker-modal';
            tagModal.className = 'tag-picker-modal';
            tagModal.setAttribute('role', 'dialog');
            tagModal.setAttribute('aria-modal', 'true');
            tagModal.setAttribute('aria-labelledby', 'tag-picker-title');
            tagModal.innerHTML = `
                <div class="tag-picker-backdrop" id="tag-picker-backdrop"></div>
                <div class="tag-picker-panel">
                    <div class="tag-picker-header">
                        <div>
                            <h3 class="tag-picker-title" id="tag-picker-title">Etiket Ekle &amp; Düzenle</h3>
                            <p class="tag-picker-desc">Seni anlatan kelimeleri doğrudan yazıp ekle (En fazla 6 etiket).</p>
                        </div>
                        <button type="button" class="tag-picker-close" id="tag-picker-close" aria-label="Kapat">&times;</button>
                    </div>
                    <div class="tag-custom-compose">
                        <div class="tag-custom-input-row">
                            <div class="tag-custom-input-wrap">
                                <input type="text" id="tag-search-input" class="tag-custom-input" placeholder="Kendi etiketini yaz..." maxlength="20" autocomplete="off">
                                <span class="tag-search-count" id="tagSearchCount">0/20</span>
                            </div>
                            <button type="button" class="tag-custom-add-btn" id="tag-add-submit-btn" disabled>Ekle</button>
                        </div>
                        <p class="tag-custom-hint">Örn: Tasarımcı, Indie Dev, Gece Kuşu, FPS, Fotoğraf...</p>
                    </div>
                    <div class="tag-picker-stage" id="tagPickerStage" style="display: none;"></div>
                </div>
            `;
            document.body.appendChild(tagModal);
        }

        // 7. Blok Silme Onay Modalı (Delete Block Modal)
        if (!document.getElementById('block-delete-modal')) {
            const blockModal = document.createElement('div');
            blockModal.id = 'block-delete-modal';
            blockModal.className = 'block-delete-modal';
            blockModal.setAttribute('role', 'dialog');
            blockModal.setAttribute('aria-modal', 'true');
            blockModal.setAttribute('aria-labelledby', 'block-delete-title');
            blockModal.innerHTML = `
                <div class="block-delete-backdrop" id="block-delete-backdrop"></div>
                <div class="block-delete-panel">
                    <div class="block-delete-icon-box">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </div>
                    <div class="block-delete-content">
                        <h3 class="block-delete-title" id="block-delete-title">Bloğu Sil</h3>
                        <p class="block-delete-desc" id="block-delete-desc">Bu bloğu ve içindeki tüm içerikleri kaldırmak istediğinizden emin misiniz?</p>
                    </div>
                    <div class="block-delete-actions">
                        <button type="button" class="block-delete-btn cancel" id="block-delete-cancel">İptal</button>
                        <button type="button" class="block-delete-btn confirm" id="block-delete-confirm">Bloğu Sil</button>
                    </div>
                </div>
            `;
            document.body.appendChild(blockModal);
        }

        // 8. Tops Kategori Ayarları Modalı (Tops Setup Modal)
        if (!document.getElementById('tops-setup-modal')) {
            const topsModal = document.createElement('div');
            topsModal.id = 'tops-setup-modal';
            topsModal.className = 'tops-setup-modal';
            topsModal.setAttribute('role', 'dialog');
            topsModal.setAttribute('aria-modal', 'true');
            topsModal.setAttribute('aria-labelledby', 'tops-setup-title');
            topsModal.innerHTML = `
                <div class="tops-modal-backdrop" id="tops-setup-backdrop"></div>
                <div class="tops-modal-panel">
                    <div class="tops-modal-header">
                        <h3 class="tops-modal-title" id="tops-setup-title">Listeyi Düzenle</h3>
                        <button type="button" class="tops-modal-close" id="tops-setup-close" aria-label="Kapat">&times;</button>
                    </div>

                    <div class="tops-form-group" id="tops-type-group">
                        <label class="tops-form-label">Kategori Türü</label>
                        <div class="tops-type-grid" id="tops-type-grid">
                            <button type="button" class="tops-type-btn is-active" data-type="film">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect><line x1="7" y1="2" x2="7" y2="22"></line><line x1="17" y1="2" x2="17" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="2" y1="7" x2="7" y2="7"></line><line x1="2" y1="17" x2="7" y2="17"></line><line x1="17" y1="17" x2="22" y2="17"></line><line x1="17" y1="7" x2="22" y2="7"></line></svg>
                                <span>Film</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="dizi">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>
                                <span>Dizi</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="oyun">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line><rect x="2" y="6" width="20" height="12" rx="2"></rect></svg>
                                <span>Oyun</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="anime">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
                                <span>Anime</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="karakter">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                                <span>Karakter</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="kitap">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                                <span>Kitap</span>
                            </button>
                            <button type="button" class="tops-type-btn" data-type="muzik">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                                <span>Müzik</span>
                            </button>
                        </div>
                    </div>

                    <div class="tops-form-group">
                        <label class="tops-form-label" for="tops-name-input">Liste İsmi</label>
                        <input type="text" id="tops-name-input" class="tops-form-input" placeholder="Örn: Favori Filmlerim, Favori Şarkılarım" maxlength="32">
                    </div>

                    <div class="tops-form-group">
                        <label class="tops-form-label" for="tops-link-url-input">Harici Bağlantı (URL)</label>
                        <input type="url" id="tops-link-url-input" class="tops-form-input" placeholder="https://letterboxd.com/kullanici, open.spotify.com vb.">
                    </div>

                    <div class="tops-form-footer">
                        <button type="button" class="tops-modal-delete-btn" id="tops-delete-btn" title="Bu listeyi kaldır">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                            <span>Listeyi Sil</span>
                        </button>
                        <div class="tops-form-footer-right">
                            <button type="button" class="form-btn-sm form-btn-cancel" id="tops-setup-cancel">İptal</button>
                            <button type="button" class="form-btn-sm form-btn-submit" id="tops-setup-save">Kaydet</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(topsModal);
        }

        // 9. İçerik Arama Modalı (Media Search Modal)
        if (!document.getElementById('tops-search-modal')) {
            const searchModal = document.createElement('div');
            searchModal.id = 'tops-search-modal';
            searchModal.className = 'tops-search-modal';
            searchModal.setAttribute('role', 'dialog');
            searchModal.setAttribute('aria-modal', 'true');
            searchModal.setAttribute('aria-labelledby', 'tops-search-title');
            searchModal.innerHTML = `
                <div class="tops-modal-backdrop" id="tops-search-backdrop"></div>
                <div class="tops-modal-panel">
                    <div class="tops-modal-header">
                        <div>
                            <h3 class="tops-modal-title" id="tops-search-title">İçerik Ara</h3>
                            <p class="tops-modal-desc" id="tops-search-desc">Eklemek istediğiniz yapımı aratın ve listeden seçin.</p>
                        </div>
                        <button type="button" class="tops-modal-close" id="tops-search-close" aria-label="Kapat">&times;</button>
                    </div>

                    <div class="tag-search-box">
                        <span class="tag-search-icon">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </span>
                        <input type="text" id="tops-search-input" class="tag-search-input" placeholder="Film adı yazın..." autocomplete="off">
                    </div>

                    <div class="tops-search-results" id="tops-search-results">
                        <div class="tops-search-empty">Aramak için bir isim yazın...</div>
                    </div>
                </div>
            `;
            document.body.appendChild(searchModal);
        }

        // 9.5. Alan Yönetimi Modalı (Gaming / Widgets / Trophies / Showcase)
        // trophy-picker-modal sınıfını paylaşır: backdrop, panel animasyonu, ESC ve swipe kilidi ortak çalışır
        if (!document.getElementById('section-manager-modal')) {
            const sectionModal = document.createElement('div');
            sectionModal.id = 'section-manager-modal';
            sectionModal.className = 'trophy-picker-modal section-manager-modal';
            sectionModal.setAttribute('role', 'dialog');
            sectionModal.setAttribute('aria-modal', 'true');
            sectionModal.setAttribute('aria-labelledby', 'section-manager-title');
            sectionModal.innerHTML = `
                <div class="trophy-picker-backdrop" id="section-manager-backdrop"></div>
                <div class="trophy-picker-panel section-picker-panel">
                    <div class="section-picker-header">
                        <div>
                            <h3 class="section-picker-title" id="section-manager-title">Alanları Yönet</h3>
                            <p class="section-picker-desc">Profilinde göstermek istediğin alanları ekle veya kaldır.</p>
                        </div>
                        <button type="button" class="section-picker-close" id="section-manager-close" aria-label="Kapat">&times;</button>
                    </div>
                    <div class="section-picker-list" id="sectionManagerList"></div>
                </div>
            `;
            document.body.appendChild(sectionModal);
        }

        // 10. Oyun Seçici Modalı (Gaming Picker Modal)
        if (!document.getElementById('trophy-picker-modal')) {
            const trophyModal = document.createElement('div');
            trophyModal.id = 'trophy-picker-modal';
            trophyModal.className = 'trophy-picker-modal';
            trophyModal.setAttribute('role', 'dialog');
            trophyModal.setAttribute('aria-modal', 'true');
            trophyModal.setAttribute('aria-labelledby', 'trophyPickerTitle');
            trophyModal.innerHTML = `
                <div class="trophy-picker-backdrop" id="trophy-picker-backdrop"></div>
                <div class="trophy-picker-panel section-picker-panel">
                    <div class="section-picker-header">
                        <div>
                            <h3 id="trophyPickerTitle" class="section-picker-title">Oyun Ekle</h3>
                            <p class="section-picker-desc">Profilinde sergilemek istediğin rekabetçi oyunu seç.</p>
                        </div>
                        <button type="button" class="section-picker-close" id="trophy-picker-close" aria-label="Kapat">&times;</button>
                    </div>
                    <div class="trophy-picker-search-bar">
                        <div class="trophy-search-input-wrap">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                            <input type="text" id="trophyPickerSearchInput" class="trophy-search-input" placeholder="Oyun ara (Valorant, LoL, CS2, FACEIT, TFT, Brawlhalla)..." autocomplete="off" spellcheck="false">
                            <button type="button" id="trophyPickerSearchClear" class="trophy-search-clear-btn" title="Aramayı Temizle">&times;</button>
                        </div>
                    </div>
                    <div class="section-picker-list" id="trophyPickerList"></div>
                </div>
            `;
            document.body.appendChild(trophyModal);
        }
    }
