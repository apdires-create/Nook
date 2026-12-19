import { NookProfileCard, createAuthFlipCardHtml, createDemoFlipCardHtml } from './landing/demo-cards.js';
import { landingEkraniniBaslat } from './landing/page.js';

export { NookProfileCard, createAuthFlipCardHtml, createDemoFlipCardHtml, landingEkraniniBaslat };

if (typeof window !== 'undefined') {
    window.NookProfileCard = NookProfileCard;
    window.createAuthFlipCardHtml = createAuthFlipCardHtml;
    window.createDemoFlipCardHtml = createDemoFlipCardHtml;
    window.landingEkraniniBaslat = landingEkraniniBaslat;
}
