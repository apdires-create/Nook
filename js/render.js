import { AppState } from './state.js';
import { renderVitrinPart } from './render/vitrin.js';
import { renderTrophiesViewPart } from './render/trophies-view.js';
import { renderBentoBlocksPart } from './render/bento-blocks.js';
import { renderShowcaseViewPart } from './render/showcase-view.js';

export const RenderEngine = Object.assign(
    {},
    renderVitrinPart,
    renderTrophiesViewPart,
    renderBentoBlocksPart,
    renderShowcaseViewPart
);

export default RenderEngine;

if (typeof window !== 'undefined') {
    window.RenderEngine = RenderEngine;
    window.addEventListener('nook:langchange', () => {
        if (typeof kartVerisi === 'undefined' || !kartVerisi?.kullanici_adi) return;
        if (typeof RenderEngine.vitrinCiz === 'function') RenderEngine.vitrinCiz(kartVerisi);
        if (typeof RenderEngine.linklerCiz === 'function') RenderEngine.linklerCiz(kartVerisi);
        if (kartVerisi.tops && typeof RenderEngine.companionCiz === 'function') RenderEngine.companionCiz(kartVerisi.tops);
        if (typeof RenderEngine.trophiesCiz === 'function') RenderEngine.trophiesCiz(kartVerisi);
        if (typeof AudioEngine !== 'undefined' && typeof AudioEngine._syncPreviewButtons === 'function') {
            AudioEngine._syncPreviewButtons();
        }
    });
}
