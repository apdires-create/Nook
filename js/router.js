import { Router } from './router/navigation.js';
import { TouchGestureManager } from './router/touch-gestures.js';

export { Router, TouchGestureManager };
export default Router;

if (typeof window !== 'undefined') {
    window.Router = Router;
    window.TouchGestureManager = TouchGestureManager;
}
