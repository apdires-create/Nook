import { AppState } from './state.js';
import { trophiesCatalogPart } from './trophies/catalog.js';
import { trophiesModulesPart } from './trophies/modules.js';
import { trophiesApiPart } from './trophies/api.js';
import { trophiesAdaptersPart } from './trophies/adapters.js';

export const TrophiesManager = Object.assign(
    {},
    trophiesCatalogPart,
    trophiesModulesPart,
    trophiesApiPart,
    trophiesAdaptersPart
);

export default TrophiesManager;

if (typeof window !== 'undefined') {
    window.TrophiesManager = TrophiesManager;
    window.GamingManager = TrophiesManager;
    window.canliMonkeytypeVerisiCek = (u) => TrophiesManager.canliMonkeytypeVerisiCek(u);
}
