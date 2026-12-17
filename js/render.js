import { AppState } from './state.js';
import { renderVitrinPart } from './render/vitrin.js';
import { renderTrophiesViewPart } from './render/trophies-view.js';
import { renderGameCardsPart } from './render/game-cards.js';
import { renderShowcaseViewPart } from './render/showcase-view.js';

export const RenderEngine = Object.assign(
    {},
    renderVitrinPart,
    renderTrophiesViewPart,
    renderGameCardsPart,
    renderShowcaseViewPart
);

export default RenderEngine;

if (typeof window !== 'undefined') {
    window.RenderEngine = RenderEngine;
}
