// #region 1: İSTEĞE BAĞLI PROFİL ALANLARI (GAMING / WIDGETS / TROPHIES / SHOWCASE)
// Ziyaretçi ve sahip için ortak, salt-okunur alan durumu motoru.
// Sahibe özel ekleme / kaldırma / kaydetme mantığı edit.js içindeki EditManager.Sections modülündedir.
const SectionManager = {
    // Flag'lerin sabit görsel sırası (achievements boş beta kanadı olduğu için geçici olarak gizli)
    TUM_ALANLAR: ['gaming', 'widgets', 'showcase'],

    // Alan ID'si -> flag buton ID'si
    FLAG_IDLERI: {
        gaming: 'triggerTrophiesBtn',
        widgets: 'triggerWidgetsBtn',
        achievements: 'triggerAchievementsBtn',
        showcase: 'triggerShowcaseBtn'
    },

    _kart(kart) {
        return kart || (typeof kartVerisi !== 'undefined' ? kartVerisi : null) || {};
    },

    // Alanın içinde gösterilecek içerik var mı? (aktif_alanlar tanımsız eski profiller için göç kuralı)
    _icerikVarMi(kart, id) {
        const k = this._kart(kart);
        const doluDizi = (v) => Array.isArray(v) && v.some(x => x && typeof x === 'object');
        switch (id) {
            case 'gaming': return doluDizi(k.gaming);
            case 'widgets': return doluDizi(k.widgets);
            case 'achievements': return doluDizi(k.trophies);
            case 'showcase': return Array.isArray(k.tops?.listeler) && k.tops.listeler.length > 0;
            default: return false;
        }
    },

    // Kayıtlı bir alan listesi var mı? (yoksa içerikten çıkarılır)
    kayitliMi(kart) {
        const k = this._kart(kart);
        return Array.isArray(k.front_data?.aktif_alanlar);
    },

    // İçerikten çıkarılmış alan listesi
    icerikten(kart) {
        return this.TUM_ALANLAR.filter(id => this._icerikVarMi(kart, id));
    },

    // Aktif alanları sabit sırada döndürür
    aktifAlanlariAl(kart) {
        const k = this._kart(kart);
        if (this.kayitliMi(k)) {
            const set = new Set(k.front_data.aktif_alanlar);
            return this.TUM_ALANLAR.filter(id => set.has(id));
        }
        return this.icerikten(k);
    },

    alanAktifMi(id, kart) {
        const normal = (id === 'trophies') ? 'gaming' : id;
        return this.aktifAlanlariAl(kart).includes(normal);
    },

    // Mobil swipe destesi: pasif alanlar çıkarılır, 'main' her zaman kalır.
    // Sahibin hiç ek kartı yoksa mobilde geçici 'add-card' kartı eklenir.
    desteSirasi(kart) {
        const aktif = new Set(this.aktifAlanlariAl(kart));
        const sira = ['widgets', 'gaming', 'main', 'showcase'].filter(p => p === 'main' || aktif.has(p));
        const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
        if (isUserOwner && aktif.size === 0 && window.innerWidth < 900) {
            sira.push('add-card');
        }
        return sira;
    },

    // 4 flag'in görünürlüğünü ve sahip için "+" flag'ini günceller
    flaglariGuncelle(kart) {
        const aktif = this.aktifAlanlariAl(kart);
        Object.entries(this.FLAG_IDLERI).forEach(([id, btnId]) => {
            const btn = document.getElementById(btnId);
            if (btn) btn.hidden = !aktif.includes(id);
        });

        const isUserOwner = (typeof isOwner !== 'undefined' && isOwner);
        const addBtn = document.getElementById('triggerAddSectionBtn');
        if (addBtn) addBtn.hidden = !isUserOwner || aktif.length >= this.TUM_ALANLAR.length;

        const flagsWrapper = document.getElementById('cardFlagsWrapper');
        if (flagsWrapper) {
            const hasVisibleFlags = aktif.length > 0 || (isUserOwner && aktif.length < this.TUM_ALANLAR.length);
            flagsWrapper.style.display = hasVisibleFlags ? '' : 'none';
        }

        // Açık olan bir kanat artık pasifse (veya ilk kart eklendikten sonra 'add-card' açık kaldıysa) kapat
        const stage = document.getElementById('profileStage');
        if (stage && stage.classList.contains('has-companion-open') && typeof Router !== 'undefined') {
            if (stage.classList.contains('is-add-card-active')) {
                if (!isUserOwner || aktif.length > 0) {
                    Router.toggleCompanion(false);
                }
            } else {
                const acikAlan = stage.classList.contains('is-showcase-active')
                    ? 'showcase'
                    : (AppState.activeLeftWingMode || 'gaming');
                if (!aktif.includes(acikAlan)) {
                    Router.toggleCompanion(false);
                }
            }
        }

        if (typeof Router !== 'undefined' && typeof Router.syncMobileDeckDots === 'function') {
            Router.syncMobileDeckDots();
        }
        if (isUserOwner && typeof Onboarding !== 'undefined' && typeof Onboarding.evaluateAffordances === 'function') {
            Onboarding.evaluateAffordances();
        }
    }
};
window.SectionManager = SectionManager;
// #endregion
