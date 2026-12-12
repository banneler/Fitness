/**
 * Full-screen Wrapped story + canvas receipt.
 * Opens from Today when the New Year gate (or preview param) is on.
 */
(function () {
    const THEMES = {
        blue:   { bg: 'radial-gradient(120% 90% at 50% -10%, #1d4ed8 0%, #020617 52%)', accent: '#93c5fd' },
        orange: { bg: 'radial-gradient(120% 90% at 50% -10%, #c2410c 0%, #020617 55%)', accent: '#fdba74' },
        purple: { bg: 'radial-gradient(120% 90% at 50% -10%, #7e22ce 0%, #020617 52%)', accent: '#d8b4fe' },
        pink:   { bg: 'radial-gradient(120% 90% at 50% -10%, #be185d 0%, #020617 55%)', accent: '#f9a8d4' },
        gold:   { bg: 'radial-gradient(120% 90% at 50% -10%, #a16207 0%, #020617 55%)', accent: '#fde68a' },
        teal:   { bg: 'radial-gradient(120% 90% at 50% -10%, #0f766e 0%, #020617 55%)', accent: '#5eead4' },
        red:    { bg: 'radial-gradient(120% 90% at 50% -10%, #b91c1c 0%, #020617 58%)', accent: '#fca5a5' },
        slate:  { bg: 'radial-gradient(90% 70% at 50% 120%, #1e3a8a 0%, #020617 48%)', accent: '#93c5fd' }
    };
    const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function ensureStyle() {
        if (document.getElementById('bw-style')) return;
        const style = document.createElement('style');
        style.id = 'bw-style';
        style.textContent = `
            .bw-root {
                position: fixed;
                inset: 0;
                z-index: 400;
                color: #fff;
                font-family: ${FONT};
                overflow: hidden;
                touch-action: pan-y;
                background: #020617;
            }
            .bw-progress {
                position: absolute;
                top: calc(12px + env(safe-area-inset-top));
                left: 14px;
                right: 56px;
                display: flex;
                gap: 4px;
                z-index: 6;
            }
            .bw-progress i {
                flex: 1;
                height: 3px;
                border-radius: 99px;
                background: rgba(255,255,255,.28);
                overflow: hidden;
            }
            .bw-progress i span {
                display: block;
                height: 100%;
                width: 0;
                background: #fff;
            }
            .bw-close {
                position: absolute;
                top: calc(2px + env(safe-area-inset-top));
                right: 6px;
                z-index: 7;
                width: 44px;
                height: 44px;
                border: 0;
                background: transparent;
                color: #fff;
                font-size: 30px;
                line-height: 1;
                cursor: pointer;
            }
            .bw-root:focus { outline: none; }
            .bw-close:focus-visible, .bw-share:focus-visible, .bw-replay:focus-visible, .bw-retry:focus-visible {
                outline: 2px solid #93c5fd;
                outline-offset: 3px;
            }
            .bw-stage {
                position: absolute;
                inset: 0;
                z-index: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: calc(64px + env(safe-area-inset-top)) 22px calc(28px + env(safe-area-inset-bottom));
                overflow: auto;
            }
            .bw-copy, .bw-receipt {
                width: min(100%, 460px);
                text-align: left;
            }
            .bw-watermark {
                position: absolute;
                right: -8%;
                top: 46%;
                width: min(92vw, 620px);
                height: min(72vh, 620px);
                transform: translateY(-50%);
                opacity: 0.09;
                pointer-events: none;
                z-index: 0;
                color: #fff;
            }
            .bw-watermark svg, .bw-watermark img {
                width: 100%;
                height: 100%;
                display: block;
                object-fit: contain;
                object-position: center;
            }
            .bw-watermark img { filter: brightness(0) invert(1); }
            .bw-kicker {
                margin: 0 0 14px;
                font-size: 12px;
                font-weight: 800;
                letter-spacing: 0.32em;
                text-transform: uppercase;
            }
            .bw-stat {
                margin: 0;
                font-size: clamp(64px, 18vw, 108px);
                font-weight: 900;
                font-style: italic;
                letter-spacing: -0.045em;
                line-height: 0.88;
                text-shadow: 0 0 42px rgba(255,255,255,.18);
                overflow-wrap: anywhere;
            }
            .bw-unit {
                margin: 12px 0 0;
                font-size: 13px;
                font-weight: 800;
                letter-spacing: 0.2em;
                text-transform: uppercase;
                color: rgba(255,255,255,.82);
            }
            .bw-detail {
                margin: 22px 0 0;
                font-size: 20px;
                font-weight: 750;
                font-weight: 700;
                line-height: 1.25;
                max-width: 18em;
            }
            .bw-roast {
                margin: 14px 0 0;
                font-size: 18px;
                font-weight: 650;
                font-weight: 600;
                line-height: 1.35;
                max-width: 20em;
                color: rgba(255,255,255,.88);
            }
            .bw-hint {
                margin: 28px 0 0;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.22em;
                text-transform: uppercase;
                color: rgba(255,255,255,.62);
            }
            .bw-split { margin-top: 14px; }
            .bw-split-top {
                display: flex;
                justify-content: space-between;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                color: rgba(255,255,255,.8);
            }
            .bw-split-track {
                margin-top: 6px;
                height: 6px;
                border-radius: 99px;
                background: rgba(255,255,255,.16);
                overflow: hidden;
            }
            .bw-split-fill {
                height: 100%;
                border-radius: 99px;
                background: #fff;
            }
            .bw-card-img {
                width: auto;
                max-width: min(100%, 380px);
                max-height: 62vh;
                height: auto;
                display: block;
                border-radius: 28px;
                box-shadow: 0 24px 70px rgba(0,0,0,.45);
                background: #020617;
                object-fit: contain;
            }
            .bw-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                margin-top: 16px;
            }
            .bw-share, .bw-replay, .bw-retry {
                border: 0;
                cursor: pointer;
                border-radius: 16px;
                padding: 14px 16px;
                font-family: inherit;
                font-size: 12px;
                font-weight: 800;
                letter-spacing: 0.08em;
                text-transform: uppercase;
            }
            .bw-share {
                background: #3b82f6;
                color: #fff;
                box-shadow: 0 10px 30px rgba(37,99,235,.35);
            }
            .bw-replay, .bw-retry {
                background: rgba(255,255,255,.08);
                color: #fff;
            }
            .bw-share-status {
                min-height: 1.2em;
                margin: 10px 0 0;
                font-size: 12px;
                font-weight: 700;
                color: #bfdbfe;
            }
            .bw-in { animation: bw-in .42s cubic-bezier(.2,.8,.2,1); }
            @keyframes bw-in {
                from { opacity: 0; transform: translateY(18px) scale(.985); }
                to { opacity: 1; transform: none; }
            }
            @media (prefers-reduced-motion: reduce) {
                .bw-in { animation: none; }
            }
        `;
        document.head.appendChild(style);
    }

    /* Lucide icons (ISC). https://lucide.dev */
    const LUCIDE = {
        dumbbell: '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
        calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
        chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
        flame: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
        ghost: '<path d="M15 10v1"/><path d="M7.528 20.472a1.6 1.6 0 0 1 2.277 0l1.057 1.056a1.6 1.6 0 0 0 2.276 0l1.057-1.056a1.6 1.6 0 0 1 2.277 0l1.114 1.114a1.4 1.4 0 0 0 2.414-1V10a8 8 0 0 0-16 0v10.586a1.4 1.4 0 0 0 2.414 1z"/><path d="M9 10v1"/>',
        trophy: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
        crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
        clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
    };

    const SILHOUETTES = {
        mammoth: 'mammoth.svg',
        elephant: 'elephant.svg',
        moose: 'moose.svg',
        llama: 'llama.svg',
        truck: 'truck.svg'
    };

    function lucideSvg(name) {
        const body = LUCIDE[name] || LUCIDE.dumbbell;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    }

    function assetUrl(file) {
        try { return new URL(file, document.baseURI).href; } catch (e) { return file; }
    }

    const imageCache = {};

    function svgTextToImage(svgText) {
        const blob = new Blob([svgText], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.src = url;
        return img.decode().then(() => img);
    }

    function loadLucideImage(name) {
        const key = `lucide:${name}`;
        if (!imageCache[key]) {
            const svg = lucideSvg(name).replace('currentColor', '#dbeafe').replace('stroke-width="1.5"', 'stroke-width="1.75" width="128" height="128"');
            imageCache[key] = svgTextToImage(svg);
        }
        return imageCache[key];
    }

    function loadSilhouette(name) {
        const file = SILHOUETTES[name];
        if (!file) return Promise.resolve(null);
        const key = `sil:${name}`;
        if (!imageCache[key]) {
            imageCache[key] = fetch(assetUrl(file)).then(res => res.text()).then(text => {
                const sized = text.replace(/<svg\b([^>]*)>/i, (match, attrs) => {
                    const cleaned = attrs.replace(/\s(?:width|height)="[^"]*"/gi, '');
                    return `<svg${cleaned} width="1400" height="1400">`;
                });
                return svgTextToImage(sized);
            }).catch(() => null);
        }
        return imageCache[key];
    }

    function wrapText(ctx, text, maxWidth) {
        const words = String(text || '').split(/\s+/).filter(Boolean);
        const lines = [];
        let current = '';
        words.forEach(word => {
            const trial = current ? `${current} ${word}` : word;
            if (current && ctx.measureText(trial).width > maxWidth) {
                lines.push(current);
                current = word;
            } else {
                current = trial;
            }
        });
        if (current) lines.push(current);
        return lines.length ? lines : [''];
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    async function paintCard(canvas, card) {
        const model = card || {};
        const W = 1080;
        const H = 1350;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1e3a8a');
        bg.addColorStop(0.28, '#020617');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(0, 0, W, 18);
        const glow = ctx.createRadialGradient(W / 2, 180, 20, W / 2, 180, 520);
        glow.addColorStop(0, 'rgba(59,130,246,0.35)');
        glow.addColorStop(1, 'rgba(59,130,246,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, 700);
        if (model.silhouette) {
            const mark = await loadSilhouette(model.silhouette);
            if (mark) {
                const sw = mark.naturalWidth || mark.width || 1400;
                const sh = mark.naturalHeight || mark.height || 1400;
                const tinted = document.createElement('canvas');
                tinted.width = sw;
                tinted.height = sh;
                const tint = tinted.getContext('2d');
                tint.drawImage(mark, 0, 0, sw, sh);
                const pixels = tint.getImageData(0, 0, sw, sh);
                let minX = sw;
                let minY = sh;
                let maxX = 0;
                let maxY = 0;
                for (let i = 3; i < pixels.data.length; i += 4) {
                    if (pixels.data[i] < 12) continue;
                    const p = (i - 3) / 4;
                    const x = p % sw;
                    const y = (p - x) / sw;
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
                tint.globalCompositeOperation = 'source-in';
                tint.fillStyle = '#ffffff';
                tint.fillRect(0, 0, sw, sh);
                if (maxX > minX && maxY > minY) {
                    ctx.save();
                    ctx.globalAlpha = 0.12;
                    const srcW = maxX - minX;
                    const srcH = maxY - minY;
                    const maxSide = 1040;
                    const scale = maxSide / Math.max(srcW, srcH);
                    const dw = srcW * scale;
                    const dh = srcH * scale;
                    ctx.drawImage(tinted, minX, minY, srcW, srcH, W - dw * 0.82, (H - dh) * 0.28, dw, dh);
                    ctx.restore();
                }
            }
        }

        const left = 84;
        const width = W - left * 2;
        let y = 108;
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        const headerIcon = await loadLucideImage('dumbbell');
        if (headerIcon) ctx.drawImage(headerIcon, left, y - 30, 36, 36);
        ctx.fillStyle = '#93c5fd';
        ctx.font = `800 26px ${FONT}`;
        ctx.fillText('BA FITNESS', left + 48, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#dbeafe';
        ctx.fillText(String(model.year || '2026'), left + width, y);

        const name = model.name || 'Athlete';
        let nameSize = 72;
        ctx.font = `italic 900 ${nameSize}px ${FONT}`;
        while (nameSize > 42 && ctx.measureText(name).width > width) {
            nameSize -= 4;
            ctx.font = `italic 900 ${nameSize}px ${FONT}`;
        }
        y += nameSize + 8;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(name, left, y);
        y += 40;
        ctx.fillStyle = '#93c5fd';
        ctx.font = `800 24px ${FONT}`;
        ctx.fillText('WRAPPED', left, y);

        const volume = model.volumeLabel || '0';
        let volSize = 118;
        ctx.font = `italic 900 ${volSize}px ${FONT}`;
        while (volSize > 64 && ctx.measureText(volume).width > width) {
            volSize -= 4;
            ctx.font = `italic 900 ${volSize}px ${FONT}`;
        }
        y += volSize + 6;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(volume, left, y);
        y += 42;
        ctx.fillStyle = '#bfdbfe';
        ctx.font = `800 24px ${FONT}`;
        ctx.fillText('POUNDS MOVED', left, y);

        y += 52;
        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 32px ${FONT}`;
        wrapText(ctx, model.volumeTale || '', width).slice(0, 2).forEach(line => {
            ctx.fillText(line, left, y);
            y += 42;
        });
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `600 28px ${FONT}`;
        wrapText(ctx, model.volumeAside || '', width).slice(0, 2).forEach(line => {
            ctx.fillText(line, left, y);
            y += 38;
        });

        y += 8;
        const rows = (model.rows || []).slice(0, 8);
        const footerTop = H - 150;
        const zone = Math.max(rows.length * 44, footerTop - y);
        const rowGap = Math.min(74, Math.floor(zone / Math.max(rows.length, 1)));
        const rowH = Math.max(44, rowGap - 10);
        for (const row of rows) {
            ctx.fillStyle = 'rgba(255,255,255,0.07)';
            roundRect(ctx, left, y, width, rowH, 16);
            ctx.fill();
            const iconSize = Math.min(30, Math.max(22, rowH - 20));
            const iconX = left + 18;
            const iconY = y + (rowH - iconSize) / 2;
            const rowIcon = await loadLucideImage(row.icon || 'dumbbell');
            if (rowIcon) ctx.drawImage(rowIcon, iconX, iconY, iconSize, iconSize);
            const textY = y + rowH / 2 + 8;
            const labelX = iconX + iconSize + 14;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#93c5fd';
            ctx.font = `800 22px ${FONT}`;
            ctx.fillText(String(row.label || '').toUpperCase(), labelX, textY);
            ctx.textAlign = 'right';
            ctx.fillStyle = '#ffffff';
            ctx.font = `800 26px ${FONT}`;
            let value = String(row.value || '');
            const maxValue = width * 0.46;
            while (value.length > 3 && ctx.measureText(value).width > maxValue) {
                value = `${value.slice(0, -2).trim()}…`;
            }
            ctx.fillText(value, left + width - 22, textY);
            y += rowH + 10;
        }

        ctx.font = `italic 700 28px ${FONT}`;
        const closerLines = wrapText(ctx, model.closer || '', width).slice(0, 2);
        const closerBlock = closerLines.length * 36;
        let closerY = Math.max(y + 28, H - 78 - closerBlock);
        if (closerY < y + 8) closerY = y + 8;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fde68a';
        closerLines.forEach(line => {
            ctx.fillText(line, left, closerY);
            closerY += 36;
        });
        ctx.fillStyle = '#94a3b8';
        ctx.font = `800 20px ${FONT}`;
        ctx.fillText('THE ARENA AWAITS', left, H - 46);
        return canvas;
    }

    const view = {
        paintCard,
        _root: null,
        _onKey: null,
        _index: 0,
        _slides: [],
        _report: null,
        _opts: null,
        _bodyOverflow: '',
        _appInert: false,

        open(options) {
            const opts = options || {};
            const now = opts.now instanceof Date ? opts.now : new Date();
            const allowed = opts.force || (window.FitnessWrapped && FitnessWrapped.shouldShowEntry(now, window.location));
            if (!allowed) return;
            this.close();
            this._opts = opts;
            ensureStyle();
            const root = el('div', 'bw-root');
            root.setAttribute('role', 'dialog');
            root.setAttribute('aria-modal', 'true');
            root.setAttribute('aria-label', 'BA Fitness Wrapped 2026');
            root.tabIndex = -1;
            document.body.appendChild(root);
            this._root = root;
            this._bodyOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            const app = document.getElementById('app');
            if (app) {
                this._appInert = app.inert;
                app.inert = true;
            }
            this._bind(root);
            if (opts.report) {
                this._showReport(opts.report);
            } else {
                this._load();
            }
            root.focus({ preventScroll: true });
        },

        close() {
            if (this._onKey) {
                document.removeEventListener('keydown', this._onKey);
                this._onKey = null;
            }
            if (this._root) {
                this._root.remove();
                this._root = null;
            }
            document.body.style.overflow = this._bodyOverflow || '';
            const app = document.getElementById('app');
            if (app) app.inert = !!this._appInert;
            this._slides = [];
            this._report = null;
        },

        _bind(root) {
            const close = el('button', 'bw-close', '×');
            close.type = 'button';
            close.setAttribute('aria-label', 'Close Wrapped');
            close.dataset.bwAction = 'close';
            close.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this.close();
            });
            root.appendChild(close);

            let startX = 0;
            let startY = 0;
            let tracking = false;
            root.addEventListener('pointerdown', (event) => {
                if (event.target.closest('[data-bw-action]')) {
                    tracking = false;
                    return;
                }
                tracking = true;
                startX = event.clientX;
                startY = event.clientY;
            });
            root.addEventListener('pointerup', (event) => {
                if (!tracking) return;
                tracking = false;
                const dx = event.clientX - startX;
                const dy = event.clientY - startY;
                if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
                    const rect = root.getBoundingClientRect();
                    const rel = (event.clientX - rect.left) / rect.width;
                    if (rel < 0.32) this._step(-1);
                    else this._step(1);
                    return;
                }
                if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
                    this._step(dx < 0 ? 1 : -1);
                }
            });

            this._onKey = (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    this.close();
                } else if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    this._step(1);
                } else if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    this._step(-1);
                }
            };
            document.addEventListener('keydown', this._onKey);
        },

        async _load() {
            this._renderMessage({
                kicker: 'Wrapped 2026',
                title: 'Counting every plate…',
                roast: 'One year of iron. Hang on.'
            });
            try {
                const result = await FitnessWrapped.load(this._opts.client, this._opts.userId, {
                    now: this._opts.now,
                    athleteName: this._opts.athleteName
                });
                if (!this._root) return;
                if (!result || result.error || !result.report) {
                    this._renderError();
                    return;
                }
                this._showReport(result.report);
            } catch (e) {
                if (this._root) this._renderError();
            }
        },

        _showReport(report) {
            this._report = report;
            this._slides = report.slides || FitnessWrapped.buildSlides(report);
            this._index = 0;
            this._render();
        },

        _renderError() {
            const root = this._root;
            if (!root) return;
            this._clearStage();
            root.style.background = THEMES.slate.bg;
            const stage = el('div', 'bw-stage');
            const copy = el('div', 'bw-copy bw-in');
            copy.append(
                el('p', 'bw-kicker', 'Wrapped'),
                el('p', 'bw-detail', 'Couldn’t load 2026.'),
                el('p', 'bw-roast', 'Check the signal and try again.')
            );
            const retry = el('button', 'bw-retry', 'Try again');
            retry.type = 'button';
            retry.dataset.bwAction = 'retry';
            retry.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this._load();
            });
            copy.appendChild(retry);
            stage.appendChild(copy);
            root.appendChild(stage);
        },

        _renderMessage(message) {
            const root = this._root;
            if (!root) return;
            this._clearStage();
            root.style.background = THEMES.blue.bg;
            const stage = el('div', 'bw-stage');
            const copy = el('div', 'bw-copy');
            copy.append(
                el('p', 'bw-kicker', message.kicker),
                el('p', 'bw-detail', message.title),
                el('p', 'bw-roast', message.roast)
            );
            stage.appendChild(copy);
            root.appendChild(stage);
        },

        _clearStage() {
            if (!this._root) return;
            this._root.querySelectorAll('.bw-stage, .bw-progress').forEach(node => node.remove());
        },

        _step(delta) {
            if (!this._slides.length) return;
            const next = this._index + delta;
            if (next < 0 || next >= this._slides.length) return;
            this._index = next;
            this._render();
        },

        async _render() {
            const root = this._root;
            const slide = this._slides[this._index];
            if (!root || !slide) return;
            this._clearStage();
            const theme = THEMES[slide.theme] || THEMES.blue;
            root.style.background = theme.bg;
            root.querySelectorAll('.bw-watermark').forEach(node => node.remove());
            if (slide.kind !== 'receipt') {
                const mark = el('div', 'bw-watermark');
                mark.setAttribute('aria-hidden', 'true');
                if (SILHOUETTES[slide.art]) {
                    const img = document.createElement('img');
                    img.alt = '';
                    img.src = assetUrl(SILHOUETTES[slide.art]);
                    mark.appendChild(img);
                } else if (LUCIDE[slide.art]) {
                    mark.innerHTML = lucideSvg(slide.art);
                }
                root.appendChild(mark);
            }

            const bars = el('div', 'bw-progress');
            this._slides.forEach((item, index) => {
                const slot = document.createElement('i');
                const fill = document.createElement('span');
                fill.style.width = index <= this._index ? '100%' : '0%';
                slot.appendChild(fill);
                bars.appendChild(slot);
            });
            root.appendChild(bars);

            const stage = el('div', 'bw-stage');
            if (slide.kind === 'receipt') {
                stage.appendChild(await this._receipt(slide));
            } else {
                stage.appendChild(this._stat(slide, theme));
            }
            root.appendChild(stage);
        },

        _stat(slide, theme) {
            const copy = el('div', 'bw-copy bw-in');
            copy.dataset.bwSlide = slide.id;
            const kicker = el('p', 'bw-kicker', slide.kicker);
            kicker.style.color = theme.accent;
            copy.append(
                kicker,
                el('p', 'bw-stat', slide.stat),
                el('p', 'bw-unit', slide.unit),
                el('p', 'bw-detail', slide.detail),
                el('p', 'bw-roast', slide.roast)
            );
            if (slide.bars && slide.bars.length) {
                const bars = el('div', 'bw-bars-split');
                slide.bars.forEach(bar => {
                    const row = el('div', 'bw-split');
                    const top = el('div', 'bw-split-top');
                    top.append(el('span', null, bar.label), el('span', null, bar.value));
                    const track = el('div', 'bw-split-track');
                    const fill = el('div', 'bw-split-fill');
                    fill.style.width = `${bar.pct}%`;
                    track.appendChild(fill);
                    row.append(top, track);
                    bars.appendChild(row);
                });
                copy.appendChild(bars);
            }
            if (slide.hint) copy.appendChild(el('p', 'bw-hint', slide.hint));
            copy.setAttribute('aria-live', 'polite');
            return copy;
        },

        async _receipt(slide) {
            const wrap = el('div', 'bw-receipt bw-in');
            wrap.dataset.bwSlide = 'receipt';
            const kicker = el('p', 'bw-kicker', 'Your receipt');
            kicker.style.color = '#93c5fd';
            const canvas = document.createElement('canvas');
            try {
                await paintCard(canvas, slide.card);
            } catch (e) {
                wrap.append(kicker, el('p', 'bw-roast', 'Couldn’t draw the card.'));
                return wrap;
            }
            const img = el('img', 'bw-card-img');
            img.alt = 'BA Fitness Wrapped 2026 summary';
            img.src = canvas.toDataURL('image/png');
            const actions = el('div', 'bw-actions');
            const share = el('button', 'bw-share', 'Download / Share Card');
            share.type = 'button';
            share.dataset.bwAction = 'share';
            share.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this._share(slide.card);
            });
            const replay = el('button', 'bw-replay', 'Watch again');
            replay.type = 'button';
            replay.dataset.bwAction = 'replay';
            replay.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this._index = 0;
                this._render();
            });
            actions.append(share, replay);
            const status = el('p', 'bw-share-status', '');
            status.dataset.bwStatus = 'share';
            wrap.append(kicker, img, actions, status, el('p', 'bw-hint', slide.hint || ''));
            wrap.setAttribute('aria-live', 'polite');
            return wrap;
        },

        async _share(card) {
            const status = this._root && this._root.querySelector('[data-bw-status="share"]');
            const setStatus = (text) => { if (status) status.textContent = text; };
            try {
                const canvas = document.createElement('canvas');
                await paintCard(canvas, card);
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                if (!blob) {
                    setStatus('Couldn’t build the card.');
                    return;
                }
                const file = new File([blob], 'ba-fitness-wrapped-2026.png', { type: 'image/png' });
                if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
                    try {
                        await navigator.share({ files: [file], title: 'BA Fitness Wrapped 2026' });
                        setStatus('Sent.');
                        return;
                    } catch (err) {
                        if (err && err.name === 'AbortError') {
                            setStatus('');
                            return;
                        }
                    }
                }
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = file.name;
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                setStatus('Card saved.');
            } catch (e) {
                setStatus('Couldn’t build the card.');
            }
        }
    };

    window.FitnessWrappedView = view;
})();
