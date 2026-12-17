// Merkezi uygulama çalışma zamanı durumu (eski dağınık window._* bayraklarının tek kaynağı)
const DEFAULT_APP_STATE = {
    activeLeftWingMode: 'gaming',
    activeTrophyDetail: null,
    manualTrophyMaster: false,
    frontEditingActive: false,
    frontEditJustClosed: 0,
    linkAccordionJustClosed: 0,
    linksClickOutsideBound: false,
    suruklemeBitti: 0,
    authModalInitialized: false,
    authStateListenerRegistered: false,
    landingInitialized: false,
    fetchingValAgents: false,
    fetchingCs2Weapons: false,
    imagePreloadCache: new Map()
};

const existingAppState = (typeof window !== 'undefined' && window.AppState && typeof window.AppState === 'object')
    ? window.AppState
    : null;

export const AppState = existingAppState || DEFAULT_APP_STATE;

if (existingAppState) {
    for (const [k, v] of Object.entries(DEFAULT_APP_STATE)) {
        if (!(k in existingAppState)) {
            existingAppState[k] = v;
        }
    }
    if (!(existingAppState.imagePreloadCache instanceof Map)) {
        existingAppState.imagePreloadCache = new Map();
    }
}

if (typeof window !== 'undefined') {
    window.AppState = AppState;
}
