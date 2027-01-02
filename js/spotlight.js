// #region 1: YAŞAYAN SPOTLIGHT ORBİT MOTORU (LIVING SPOTLIGHT ENGINE)
const SpotlightEngine = {
    cardContainer: null,
    clientMouseX: -9999,
    clientMouseY: -9999,
    mouseInWindow: false,

    TRACK_RANGE_PX: 260,    // Kartın etrafındaki aktif takip menzili (px)
    IDLE_SLEEP_MS: 2500,    // Fare pasifken döngüyü uyutma süresi (ms)
    SETTLE_EPSILON: 0.004,  // Opaklık yakınsama eşiği
    isRunning: false,
    rafId: null,
    lastFrameTime: 0,
    lastPointerMoveTime: 0,

    // Orbit & Aydınlatma Konfigürasyonu
    ORBIT_SPEED: 380,       // px / saniye (yaklaşık 4.7 saniyede tam tur; net ve akıcı hareket)
    AMBIENT_OPACITY: 0.82,  // Pasif orbit esnasında canlı, net ve fark edilir ışıltı opasitesi
    ACTIVE_OPACITY: 0.98,   // Kartın üzerinde veya odaklıyken tepe ışıma opasitesi

    // Her kart için bağımsız orbit, pozisyon ve metrik önbelleği
    cardStates: new WeakMap(),
    cardMetrics: new WeakMap(),
    _cards: [],
    _stageEl: null,
    _metricsDirty: true,
    _resizeObserver: null,
    _mutationObserver: null,

    _initialized: false,

    _isPointerFineDesktop() {
        return window.innerWidth >= 900 && (!window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    },

    invalidateMetrics() {
        this._metricsDirty = true;
    },

    _observeCards() {
        if (!this._resizeObserver) return;
        this._cards.forEach((card) => {
            if (!card.__spotlightObserved) {
                this._resizeObserver.observe(card);
                card.__spotlightObserved = true;
            }
        });
    },

    refreshMetrics() {
        this._cards = Array.from(document.querySelectorAll('#cardContainer, .companion-card'));
        this._observeCards();
        const metrics = new WeakMap();
        this._cards.forEach((card) => {
            const isVisible = card.offsetParent !== null;
            if (!isVisible) {
                metrics.set(card, { isVisible: false, rect: null, radius: 24 });
                return;
            }
            const rect = card.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
                metrics.set(card, { isVisible: false, rect: null, radius: 24 });
                return;
            }
            const radius = parseFloat(getComputedStyle(card).borderRadius) || 24;
            metrics.set(card, { isVisible: true, rect, radius });
        });
        this.cardMetrics = metrics;
        this._metricsDirty = false;
    },

    init() {
        if (this._initialized) return;
        this.cardContainer = document.getElementById('cardContainer');
        if (!this.cardContainer) return;
        this._initialized = true;
        this._stageEl = document.getElementById('profileStage');
        this.lastPointerMoveTime = performance.now();

        if (typeof ResizeObserver === 'function') {
            this._resizeObserver = new ResizeObserver(() => {
                this.invalidateMetrics();
                if (this.isRunning) return;
                if (this._isPointerFineDesktop() && !document.hidden) {
                    this.wake();
                }
            });
            this._cards = Array.from(document.querySelectorAll('#cardContainer, .companion-card'));
            this._observeCards();
        }

        if (typeof MutationObserver === 'function') {
            this._mutationObserver = new MutationObserver(() => {
                this.invalidateMetrics();
                const activeTheme = document.documentElement.getAttribute('data-theme') || 'default';
                if (activeTheme !== 'default') {
                    this.wake();
                }
            });
            this._mutationObserver.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme']
            });
            if (this._stageEl) {
                this._mutationObserver.observe(this._stageEl, {
                    attributes: true,
                    attributeFilter: ['class', 'style']
                });
            }
        }

        // 1. Fare hareketini ve küresel koordinatları dinle
        window.addEventListener('mousemove', (e) => {
            if (!this._isPointerFineDesktop()) return;
            this.mouseInWindow = true;
            this.clientMouseX = e.clientX;
            this.clientMouseY = e.clientY;
            this.lastPointerMoveTime = performance.now();
            this.wake();
        }, { passive: true });

        // 2. Fare pencereden / sayfadan ayrıldığında (sayfa dışı)
        const handleMouseLeave = () => {
            this.mouseInWindow = false;
            this.clientMouseX = -9999;
            this.clientMouseY = -9999;
            this.wake();
        };

        window.addEventListener('mouseleave', handleMouseLeave);
        document.documentElement.addEventListener('mouseleave', handleMouseLeave);
        document.addEventListener('mouseout', (e) => {
            if (!e.relatedTarget && !e.toElement) {
                handleMouseLeave();
            }
        });
        window.addEventListener('blur', handleMouseLeave);

        // 3. Sekme gizlendiğinde CPU/Pil tasarrufu için döngüyü uyut
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (this.rafId) {
                    cancelAnimationFrame(this.rafId);
                    this.rafId = null;
                }
                this.isRunning = false;
            } else {
                this.invalidateMetrics();
                this.lastFrameTime = performance.now();
                this.wake();
            }
        });

        // 4. Ekran boyutu ve kaydırma değişimi
        window.addEventListener('scroll', () => {
            this.invalidateMetrics();
        }, { passive: true });

        window.addEventListener('resize', () => {
            this.invalidateMetrics();
            if (!this._isPointerFineDesktop()) {
                this.isRunning = false;
                if (this.rafId) {
                    cancelAnimationFrame(this.rafId);
                    this.rafId = null;
                }
                document.querySelectorAll('#cardContainer, .companion-card').forEach(card => {
                    card.style.setProperty('--card-border-proximity', '0');
                    const st = this.cardStates.get(card);
                    if (st) {
                        st.lastX = null;
                        st.lastY = null;
                        st.lastOpacity = null;
                    }
                });
            } else {
                this.lastFrameTime = performance.now();
                this.wake();
            }
        }, { passive: true });

        // 5. Başlangıçta döngüyü uyandır
        if (this._isPointerFineDesktop()) {
            this.wake();
        }
    },

    wake() {
        if (this.isRunning || !this._isPointerFineDesktop() || !this.cardContainer || document.hidden) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const activeTheme = document.documentElement.getAttribute('data-theme') || 'default';
        if (activeTheme === 'default') return;
        this.isRunning = true;
        this.lastFrameTime = performance.now();
        this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    },

    // Geometrik Yardımcı: Yuvarlatılmış dikdörtgen çevresinde belirli mesafedeki (s) (x, y) noktasını hesaplar
    getPerimeterPoint(s, W, H, R) {
        const ws = Math.max(0, W - 2 * R);
        const hs = Math.max(0, H - 2 * R);
        const rArc = 0.5 * Math.PI * R;
        const totalP = 2 * (ws + hs) + 4 * rArc;

        if (totalP <= 0) return { x: W * 0.5, y: 0 };

        let dist = ((s % totalP) + totalP) % totalP;

        if (dist < ws) {
            return { x: R + dist, y: 0 };
        }
        dist -= ws;

        if (dist < rArc) {
            const phi = -Math.PI / 2 + (dist / rArc) * (Math.PI / 2);
            return { x: (W - R) + R * Math.cos(phi), y: R + R * Math.sin(phi) };
        }
        dist -= rArc;

        if (dist < hs) {
            return { x: W, y: R + dist };
        }
        dist -= hs;

        if (dist < rArc) {
            const phi = (dist / rArc) * (Math.PI / 2);
            return { x: (W - R) + R * Math.cos(phi), y: (H - R) + R * Math.sin(phi) };
        }
        dist -= rArc;

        if (dist < ws) {
            return { x: (W - R) - dist, y: H };
        }
        dist -= ws;

        if (dist < rArc) {
            const phi = Math.PI / 2 + (dist / rArc) * (Math.PI / 2);
            return { x: R + R * Math.cos(phi), y: (H - R) + R * Math.sin(phi) };
        }
        dist -= rArc;

        if (dist < hs) {
            return { x: 0, y: (H - R) - dist };
        }
        dist -= hs;

        const phi = Math.PI + (Math.min(dist, rArc) / rArc) * (Math.PI / 2);
        return { x: R + R * Math.cos(phi), y: R + R * Math.sin(phi) };
    },

    // Geometrik Yardımcı: (x, y) noktasının yuvarlatılmış dikdörtgen çevresindeki en yakın s mesafesini hesaplar
    getClosestPerimeterDistance(x, y, W, H, R) {
        const ws = Math.max(0, W - 2 * R);
        const hs = Math.max(0, H - 2 * R);
        const rArc = 0.5 * Math.PI * R;
        const totalP = 2 * (ws + hs) + 4 * rArc;

        if (totalP <= 0) return 0;

        if (x > W - R && y < R) {
            const phi = Math.atan2(y - R, x - (W - R));
            const norm = Math.max(0, Math.min(1, (phi + Math.PI / 2) / (Math.PI / 2)));
            return ws + norm * rArc;
        }
        if (x > W - R && y > H - R) {
            const phi = Math.atan2(y - (H - R), x - (W - R));
            const norm = Math.max(0, Math.min(1, phi / (Math.PI / 2)));
            return ws + rArc + hs + norm * rArc;
        }
        if (x < R && y > H - R) {
            const phi = Math.atan2(y - (H - R), x - R);
            const norm = Math.max(0, Math.min(1, (phi - Math.PI / 2) / (Math.PI / 2)));
            return 2 * ws + 2 * rArc + hs + norm * rArc;
        }
        if (x < R && y < R) {
            const phi = Math.atan2(y - R, x - R);
            const norm = Math.max(0, Math.min(1, (phi + Math.PI) / (Math.PI / 2)));
            return 2 * ws + 3 * rArc + 2 * hs + norm * rArc;
        }

        const dTop = Math.abs(y);
        const dBottom = Math.abs(y - H);
        const dLeft = Math.abs(x);
        const dRight = Math.abs(x - W);
        const minD = Math.min(dTop, dBottom, dLeft, dRight);

        if (minD === dTop) {
            const clampedX = Math.max(R, Math.min(W - R, x));
            return clampedX - R;
        }
        if (minD === dRight) {
            const clampedY = Math.max(R, Math.min(H - R, y));
            return ws + rArc + (clampedY - R);
        }
        if (minD === dBottom) {
            const clampedX = Math.max(R, Math.min(W - R, x));
            return ws + 2 * rArc + hs + ((W - R) - clampedX);
        }
        const clampedY = Math.max(R, Math.min(H - R, y));
        return 2 * ws + 3 * rArc + hs + ((H - R) - clampedY);
    },

    // Kart durumu yardımcısı
    getCardState(card, rect, radius, isCompanion = false) {
        let state = this.cardStates.get(card);
        if (!state) {
            const W = rect.width;
            const ws = Math.max(0, W - 2 * radius);
            const hs = Math.max(0, rect.height - 2 * radius);
            const rArc = 0.5 * Math.PI * radius;
            const totalP = 2 * (ws + hs) + 4 * rArc;

            const initialS = isCompanion ? (ws * 0.5 + totalP * 0.35) % totalP : (ws * 0.5);
            const initialPt = this.getPerimeterPoint(initialS, rect.width, rect.height, radius);

            state = {
                s: initialS,
                currentX: initialPt.x,
                currentY: initialPt.y,
                currentOpacity: this.AMBIENT_OPACITY,
                targetOpacity: this.AMBIENT_OPACITY,
                isTracking: false,
                lastX: null,
                lastY: null,
                lastOpacity: null
            };
            this.cardStates.set(card, state);
        }
        return state;
    },

    loop(timestamp) {
        this.rafId = null;

        if (document.hidden || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
            this.isRunning = false;
            return;
        }

        const stage = this._stageEl || document.getElementById('profileStage');
        if (!this._isPointerFineDesktop() || !this.cardContainer || !stage || stage.style.display === 'none') {
            this.isRunning = false;
            return;
        }

        // Varsayılan temada spotlight kenarlığı kullanılmadığından döngüyü uyut
        const activeTheme = document.documentElement.getAttribute('data-theme') || 'default';
        if (activeTheme === 'default') {
            this.isRunning = false;
            return;
        }

        const dt = this.lastFrameTime ? Math.min((timestamp - this.lastFrameTime) / 1000, 0.1) : 0.016;
        this.lastFrameTime = timestamp;

        const isCompanionOpen = stage.classList.contains('has-companion-open');
        const isTransitioning = typeof Router !== 'undefined' && Router._companionTransitioning;
        const isFlipped = (typeof Router !== 'undefined' && Router.isFlipped);
        const canTrackMain = !isCompanionOpen && !isTransitioning && !isFlipped;

        // 1. READ FAZI: Metrikler yalnızca boyut/görünüm değiştiğinde veya geçiş sırasında okunur
        if (this._metricsDirty || isTransitioning || this._cards.length === 0) {
            this.refreshMetrics();
        }

        const mainMetric = this.cardMetrics.get(this.cardContainer);
        if (!mainMetric || !mainMetric.isVisible || !mainMetric.rect) {
            this.isRunning = false;
            return;
        }

        const mainRect = mainMetric.rect;
        const mainDx = Math.max(mainRect.left - this.clientMouseX, 0, this.clientMouseX - mainRect.right);
        const mainDy = Math.max(mainRect.top - this.clientMouseY, 0, this.clientMouseY - mainRect.bottom);
        const mainDist = this.mouseInWindow ? Math.hypot(mainDx, mainDy) : Infinity;
        const isInsideTrackingArea = this.mouseInWindow && (mainDist < this.TRACK_RANGE_PX);

        // 2. COMPUTE FAZI: CSSOM'a yazmadan önce tüm koordinat ve opaklıkları hesapla
        const writes = [];

        for (let i = 0; i < this._cards.length; i++) {
            const card = this._cards[i];
            const metric = this.cardMetrics.get(card);
            if (!metric || !metric.isVisible || !metric.rect) continue;

            const rect = metric.rect;
            const radius = metric.radius;
            const isMainCard = (card === this.cardContainer || card.id === 'cardContainer');
            const W = rect.width;
            const H = rect.height;
            const ws = Math.max(0, W - 2 * radius);
            const hs = Math.max(0, H - 2 * radius);
            const rArc = 0.5 * Math.PI * radius;
            const totalPerimeter = 2 * (ws + hs) + 4 * rArc;
            if (totalPerimeter <= 0) continue;

            const state = this.getCardState(card, rect, radius, !isMainCard);

            const dx = Math.max(rect.left - this.clientMouseX, 0, this.clientMouseX - rect.right);
            const dy = Math.max(rect.top - this.clientMouseY, 0, this.clientMouseY - rect.bottom);
            const dist = this.mouseInWindow ? Math.hypot(dx, dy) : Infinity;

            const shouldTrackMouse = canTrackMain && isMainCard && isInsideTrackingArea;

            if (shouldTrackMouse) {
                const targetX = this.clientMouseX - rect.left;
                const targetY = this.clientMouseY - rect.top;

                state.currentX += (targetX - state.currentX) * 0.22;
                state.currentY += (targetY - state.currentY) * 0.22;
                state.s = this.getClosestPerimeterDistance(state.currentX, state.currentY, W, H, radius);

                const proximity = Math.pow(1 - (dist / this.TRACK_RANGE_PX), 1.2);
                state.targetOpacity = Math.max(proximity, 0.0);
                state.isTracking = true;
            } else {
                state.isTracking = false;
                state.s = (state.s + this.ORBIT_SPEED * dt) % totalPerimeter;
                const orbitPt = this.getPerimeterPoint(state.s, W, H, radius);
                state.currentX += (orbitPt.x - state.currentX) * 0.18;
                state.currentY += (orbitPt.y - state.currentY) * 0.18;

                if (dist === 0) {
                    state.targetOpacity = this.ACTIVE_OPACITY;
                } else if (dist < this.TRACK_RANGE_PX) {
                    const proxFactor = 1 - (dist / this.TRACK_RANGE_PX);
                    state.targetOpacity = this.AMBIENT_OPACITY + proxFactor * (this.ACTIVE_OPACITY - this.AMBIENT_OPACITY);
                } else {
                    state.targetOpacity = this.AMBIENT_OPACITY;
                }
            }

            state.currentOpacity += (state.targetOpacity - state.currentOpacity) * 0.12;

            const fx = state.currentX.toFixed(1);
            const fy = state.currentY.toFixed(1);
            const fo = state.currentOpacity.toFixed(3);
            if (fx !== state.lastX || fy !== state.lastY || fo !== state.lastOpacity) {
                state.lastX = fx;
                state.lastY = fy;
                state.lastOpacity = fo;
                writes.push({ card, fx, fy, fo });
            }
        }

        // 3. WRITE FAZI: Yalnızca değişen CSS değişkenlerini toplu uygula
        for (let i = 0; i < writes.length; i++) {
            const w = writes[i];
            w.card.style.setProperty('--card-mouse-x', `${w.fx}px`);
            w.card.style.setProperty('--card-mouse-y', `${w.fy}px`);
            w.card.style.setProperty('--card-border-proximity', w.fo);
        }

        this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
};

if (typeof window !== 'undefined') {
    window.SpotlightEngine = SpotlightEngine;
}
// #endregion
