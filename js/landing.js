import { NookProfileCard, createAuthFlipCardHtml } from './landing/demo-cards.js';
import { landingEkraniniBaslat } from './landing/page.js';

export { NookProfileCard, createAuthFlipCardHtml, landingEkraniniBaslat };

if (typeof window !== 'undefined') {
    window.NookProfileCard = NookProfileCard;
    window.createAuthFlipCardHtml = createAuthFlipCardHtml;
    window.landingEkraniniBaslat = landingEkraniniBaslat;
}
