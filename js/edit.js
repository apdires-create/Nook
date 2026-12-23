import './edit/i18n-owner.js';
import { AppState } from './state.js';
import { initPointerSortable, initTagRowSortable } from './edit/sortable.js';
import { domElemanlariniOlustur } from './edit/modals-dom.js';
import { Appearance } from './edit/appearance.js';
import { Global, Media } from './edit/global-media.js';
import { Vitrin, BackViews } from './edit/vitrin-links.js';
import { TrophiesView, TrophyPicker } from './edit/trophies-edit.js';
import { BentoEditor } from './edit/bento-editor.js';
import { TagPicker, TopsModal, MediaSearchModal, Sections } from './edit/pickers-modals.js';
import { CompanionViews } from './edit/companion-views.js';

// #region 1: EDITMANAGER DEVLETİ VE BAŞLATICI (STATE & INIT)
const EditManager = {
    state: {
        hasUnsavedChanges: false,
        orijinalVeri: null,
        cropperInstance: null,
        guncelHedefTur: null
    },

    _initialized: false,

    init() {
        if (this._initialized) return;
        if (typeof isOwner === 'undefined' || !isOwner) return;
        this._initialized = true;

        // Kart verisindeki boş kategorileri sessizce temizle ki orijinalVeri ile birebir aynı tabandan başlansın
        this.temizleBosKategorileri(true);

        // Orijinal verinin yedeğini al (İptal edilebilmesi için)
        this.state.orijinalVeri = JSON.parse(JSON.stringify(kartVerisi));

        this.domElemanlariniOlustur();
        this.Global.init();
        this.Media.init();
        this.Vitrin.init();
        this.BackViews.init();
        this.TagPicker.init();
        this.TopsModal.init();
        this.MediaSearchModal.init();
        this.CompanionViews.init();
        if (this.TrophyPicker) this.TrophyPicker.init();
        if (this.TrophiesView) this.TrophiesView.init();
        if (this.Sections) this.Sections.init();
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.syncOwnerState === 'function') {
            AudioEngine.syncOwnerState(typeof isOwner !== 'undefined' && !!isOwner);
        }

        if (!this._langListenerBound) {
            this._langListenerBound = true;
            window.addEventListener('nook:langchange', () => {
                if (typeof isOwner === 'undefined' || !isOwner || this.Appearance?.isPreviewActive) return;
                if (typeof window.I18n !== 'undefined' && typeof window.I18n.applyDom === 'function') {
                    window.I18n.applyDom(document);
                }
                this.Media?.overlayleriYerlestir?.();
                this.Vitrin?.init?.();
                this.BackViews?.linksDuzenlemeKur?.();
                this.CompanionViews?.init?.();
                if (this.Sections?.acikMi?.()) {
                    this.Sections.renderListe();
                }
                const trophyModal = document.getElementById('trophy-picker-modal');
                if (trophyModal && trophyModal.classList.contains('is-open')) {
                    this.TrophyPicker?.renderListe?.();
                }
            });
        }

        document.body.classList.add('global-edit-mode');
    },

    temizleBosKategorileri(sessiz = false) {
        if (!kartVerisi) return;
        let degisiklik = false;

        // 1. Links
        if (kartVerisi.links && (!Array.isArray(kartVerisi.links) || kartVerisi.links.length === 0)) {
            delete kartVerisi.links;
            degisiklik = true;
        }

        // 2. Widgets
        if (kartVerisi.widgets && (!Array.isArray(kartVerisi.widgets) || kartVerisi.widgets.length === 0)) {
            delete kartVerisi.widgets;
            degisiklik = true;
        }

        // 3. Working on
        if (kartVerisi.working_on && (!kartVerisi.working_on.metin || kartVerisi.working_on.metin.trim() === '')) {
            kartVerisi.working_on = {};
            degisiklik = true;
        }

        if (degisiklik) {
            if (typeof RenderEngine !== 'undefined') {
                RenderEngine.linklerCiz(kartVerisi);
            }
            if (!sessiz && this.Global) this.Global.degisiklikYapildi();
        }
    },
    initPointerSortable,
    initTagRowSortable,
    domElemanlariniOlustur,
    Appearance,
    Global,
    Media,
    Vitrin,
    BackViews,
    TrophiesView,
    TrophyPicker,
    BentoEditor,
    TagPicker,
    TopsModal,
    MediaSearchModal,
    Sections,
    CompanionViews,
    escapeHtml(str) {
    if (typeof NookShared !== 'undefined' && typeof NookShared.escapeHtml === 'function') {
        return NookShared.escapeHtml(str);
    }
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },
    validateExternalUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    let temiz = rawUrl.trim();
    if (!temiz || /[\u0000-\u001F\u007F\s]/.test(temiz) || temiz.length > 500) return null;
    if (!/^https:\/\//i.test(temiz)) {
        if (temiz.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(temiz)) {
            return null;
        }
        temiz = 'https://' + temiz;
    }
    try {
        const parsed = new URL(temiz);
        if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) return null;
        return {
            url: parsed.href,
            domain: parsed.hostname.replace(/^www\./i, '')
        };
    } catch {
        return null;
    }
    }
// #endregion

};

export { EditManager };
export default EditManager;

if (typeof window !== 'undefined') {
    window.EditManager = EditManager;
    window.onayPopupiGoster = (secenekler) => EditManager.Global.confirmGoster(secenekler);
}
