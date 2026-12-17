import { AppState } from './state.js';
import { audioCatalogSfxPart } from './audio/catalog-sfx.js';
import { audioPlayerPart } from './audio/player.js';
import { audioDockUiPart } from './audio/dock-ui.js';

export const AudioEngine = Object.assign(
    {},
    audioCatalogSfxPart,
    audioPlayerPart,
    audioDockUiPart
);

export default AudioEngine;

if (typeof window !== 'undefined') {
    window.AudioEngine = AudioEngine;
}
