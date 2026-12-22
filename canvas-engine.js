/**
 * DraftRoomCanvasEngine
 * Paged HTML5 Canvas rendering & editing engine for Draft Room.
 * Supports Blank, Book, Lyrics, and Screenplay modes with:
 *  - Multi-page pagination with clean page gaps & page numbers
 *  - Mode-specific geometry (bar numbers for Lyrics, narrow dialogue/action measure for Screenplay, margins for Book/Blank)
 *  - Caret positioning, click-to-place, arrow navigation, selection highlight, copy/cut/paste
 *  - Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z undo/redo & Ctrl+Backspace word delete
 *  - Plain-text & editor DOM sync helpers + onMetrics callbacks
 */
(function () {
    'use strict';

    const MODE_CONFIGS = {
        Blank: {
            pageWidth: 816,
            pageHeight: 1056,
            pageGap: 36,
            marginTop: 72,
            marginBottom: 72,
            marginLeft: 76,
            marginRight: 76,
            fontSize: 16,
            lineHeight: 26,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            showBarNumbers: false,
            textColor: '#e2e8f0',
            pageBg: '#141518',
            pageBorder: '#2a2d35',
            gutterBg: '#0b0c0e',
            caretColor: '#3b82f6',
            selectionBg: 'rgba(59, 130, 246, 0.28)'
        },
        Book: {
            pageWidth: 720,
            pageHeight: 1040,
            pageGap: 40,
            marginTop: 84,
            marginBottom: 80,
            marginLeft: 88,
            marginRight: 78,
            fontSize: 16.5,
            lineHeight: 28,
            fontFamily: 'Georgia, "Times New Roman", serif',
            showBarNumbers: false,
            textColor: '#e6e1d6',
            pageBg: '#151517',
            pageBorder: '#2d2c32',
            gutterBg: '#0b0c0e',
            caretColor: '#3b82f6',
            selectionBg: 'rgba(59, 130, 246, 0.28)'
        },
        Lyrics: {
            pageWidth: 816,
            pageHeight: 1056,
            pageGap: 36,
            marginTop: 68,
            marginBottom: 68,
            marginLeft: 106,
            marginRight: 68,
            fontSize: 16,
            lineHeight: 28,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            showBarNumbers: true,
            barNumberColor: '#64748b',
            textColor: '#e2e8f0',
            pageBg: '#141518',
            pageBorder: '#2a2d35',
            gutterBg: '#0b0c0e',
            caretColor: '#3b82f6',
            selectionBg: 'rgba(59, 130, 246, 0.28)'
        },
        Screenplay: {
            pageWidth: 816,
            pageHeight: 1056,
            pageGap: 38,
            marginTop: 82,
            marginBottom: 78,
            marginLeft: 148,
            marginRight: 128,
            fontSize: 15.5,
            lineHeight: 24,
            fontFamily: '"Courier New", Courier, monospace',
            showBarNumbers: false,
            textColor: '#e2e8f0',
            pageBg: '#141518',
            pageBorder: '#2a2d35',
            gutterBg: '#0b0c0e',
            caretColor: '#3b82f6',
            selectionBg: 'rgba(59, 130, 246, 0.28)'
        }
    };

    function normalizeMode(mode) {
        if (!mode) return 'Blank';
        const lower = String(mode).toLowerCase();
        if (lower.includes('book')) return 'Book';
        if (lower.includes('lyric')) return 'Lyrics';
        if (lower.includes('screen')) return 'Screenplay';
        return 'Blank';
    }

    class DraftRoomCanvasEngine {
        constructor({ scroller, canvas, inputSink, onMetrics } = {}) {
            this.scroller = scroller;
            this.canvas = canvas;
            this.inputSink = inputSink;
            this.onMetrics = typeof onMetrics === 'function' ? onMetrics : null;

            if (!this.scroller || !this.canvas || !this.inputSink) {
                throw new Error('DraftRoomCanvasEngine requires scroller, canvas, and inputSink.');
            }

            this.ctx = this.canvas.getContext('2d');
            this.mode = 'Blank';
            this.cfg = Object.assign({}, MODE_CONFIGS.Blank);

            // Document state
            this.text = '';
            this.caret = 0;
            this.anchor = 0; // Selection anchor; caret === anchor means collapsed
            this.preferredX = null;

            // History stacks
            this.undoStack = [];
            this.redoStack = [];
            this._pushHistorySnapshot(true);

            // Layout cache
            this.lines = []; // { text, start, end, page, lineOnPage, isHardBreak }
            this.pageLayouts = []; // [{ pageIndex, top, height, lines }]
            this.totalPages = 1;
            this.activePage = 1;

            // Caret blink & drag state
            this.caretVisible = true;
            this.isDragging = false;
            this._rafId = null;
            this._blinkTimer = null;
            this._isComposing = false;

            this._bind();
            this._startBlink();
            this.resize();
        }

        _getConfig() {
            return MODE_CONFIGS[this.mode] || MODE_CONFIGS.Blank;
        }

        setMode(mode) {
            const next = normalizeMode(mode);
            if (next === this.mode) return;
            this.mode = next;
            this.cfg = Object.assign({}, this._getConfig());
            this.preferredX = null;
            this.resize();
        }

        setPlainText(text, preserveCaret = false) {
            const normalized = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
            this.text = normalized;
            if (!preserveCaret) {
                this.caret = this.text.length;
                this.anchor = this.caret;
            } else {
                this.caret = Math.max(0, Math.min(this.caret, this.text.length));
                this.anchor = Math.max(0, Math.min(this.anchor, this.text.length));
            }
            this.undoStack = [this.text];
            this.redoStack = [];
            this.preferredX = null;
            this._layout();
            this._scheduleRender();
            this._emitMetrics();
        }

        getPlainText() {
            return this.text;
        }

        clear() {
            this.setPlainText('', false);
        }

        focus() {
            this.caretVisible = true;
            try {
                this.inputSink.focus({ preventScroll: true });
            } catch (_) {
                this.inputSink.focus();
            }
            this._scheduleRender();
        }

        _pushHistorySnapshot(force = false) {
            const last = this.undoStack[this.undoStack.length - 1];
            if (!force && last === this.text) return;
            this.undoStack.push(this.text);
            if (this.undoStack.length > 150) this.undoStack.shift();
            if (force) this.redoStack = [];
        }

        _recordEdit() {
            const last = this.undoStack[this.undoStack.length - 1];
            if (last !== this.text) {
                this.undoStack.push(this.text);
                if (this.undoStack.length > 150) this.undoStack.shift();
                this.redoStack = [];
            }
        }

        undo() {
            if (this.undoStack.length <= 1) return;
            const current = this.undoStack.pop();
            this.redoStack.push(current);
            this.text = this.undoStack[this.undoStack.length - 1];
            this.caret = Math.min(this.caret, this.text.length);
            this.anchor = this.caret;
            this.preferredX = null;
            this._layout();
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        redo() {
            if (this.redoStack.length === 0) return;
            const next = this.redoStack.pop();
            this.undoStack.push(next);
            this.text = next;
            this.caret = Math.min(this.caret, this.text.length);
            this.anchor = this.caret;
            this.preferredX = null;
            this._layout();
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        _selectionRange() {
            const start = Math.min(this.anchor, this.caret);
            const end = Math.max(this.anchor, this.caret);
            return { start, end, hasSelection: start !== end };
        }

        _deleteSelection() {
            const { start, end, hasSelection } = this._selectionRange();
            if (!hasSelection) return false;
            this.text = this.text.slice(0, start) + this.text.slice(end);
            this.caret = start;
            this.anchor = start;
            return true;
        }

        _insertText(inserted) {
            const clean = String(inserted).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
            const { start, end } = this._selectionRange();
            this.text = this.text.slice(0, start) + clean + this.text.slice(end);
            this.caret = start + clean.length;
            this.anchor = this.caret;
            this.preferredX = null;
            this._recordEdit();
            this._layout();
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        _backspace(wordMode = false) {
            if (this._deleteSelection()) {
                this.preferredX = null;
                this._recordEdit();
                this._layout();
                this._ensureCaretVisible();
                this._scheduleRender();
                this._emitMetrics();
                return;
            }
            if (this.caret <= 0) return;

            let deleteFrom = this.caret - 1;
            if (wordMode) {
                while (deleteFrom > 0 && /\s/.test(this.text[deleteFrom - 1])) {
                    deleteFrom--;
                }
                while (deleteFrom > 0 && !/\s/.test(this.text[deleteFrom - 1])) {
                    deleteFrom--;
                }
            }

            this.text = this.text.slice(0, deleteFrom) + this.text.slice(this.caret);
            this.caret = deleteFrom;
            this.anchor = deleteFrom;
            this.preferredX = null;
            this._recordEdit();
            this._layout();
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        _deleteForward(wordMode = false) {
            if (this._deleteSelection()) {
                this.preferredX = null;
                this._recordEdit();
                this._layout();
                this._ensureCaretVisible();
                this._scheduleRender();
                this._emitMetrics();
                return;
            }
            if (this.caret >= this.text.length) return;

            let deleteTo = this.caret + 1;
            if (wordMode) {
                while (deleteTo < this.text.length && /\s/.test(this.text[deleteTo])) {
                    deleteTo++;
                }
                while (deleteTo < this.text.length && !/\s/.test(this.text[deleteTo])) {
                    deleteTo++;
                }
            }

            this.text = this.text.slice(0, this.caret) + this.text.slice(deleteTo);
            this.anchor = this.caret;
            this.preferredX = null;
            this._recordEdit();
            this._layout();
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        _layout() {
            const cfg = this.cfg;
            const contentWidth = Math.max(120, cfg.pageWidth - cfg.marginLeft - cfg.marginRight);
            const usableHeight = Math.max(cfg.lineHeight, cfg.pageHeight - cfg.marginTop - cfg.marginBottom);
            const linesPerPage = Math.max(1, Math.floor(usableHeight / cfg.lineHeight));

            this.ctx.font = `${cfg.fontSize}px ${cfg.fontFamily}`;

            const rawLines = this.text.split('\n');
            const wrapped = [];
            let offset = 0;

            for (let r = 0; r < rawLines.length; r++) {
                const para = rawLines[r];
                const paraStart = offset;

                if (para.length === 0) {
                    wrapped.push({
                        text: '',
                        start: paraStart,
                        end: paraStart,
                        isHardBreak: true,
                        paragraphIndex: r
                    });
                } else {
                    let lineStart = 0;
                    let i = 0;
                    let lastSpace = -1;

                    while (i < para.length) {
                        const ch = para[i];
                        if (/\s/.test(ch)) lastSpace = i;

                        const candidate = para.slice(lineStart, i + 1);
                        if (this.ctx.measureText(candidate).width > contentWidth && i > lineStart) {
                            const breakAt = lastSpace > lineStart ? lastSpace + 1 : i;
                            const seg = para.slice(lineStart, breakAt);
                            wrapped.push({
                                text: seg,
                                start: paraStart + lineStart,
                                end: paraStart + breakAt,
                                isHardBreak: false,
                                paragraphIndex: r
                            });
                            lineStart = breakAt;
                            i = lineStart;
                            lastSpace = -1;
                            continue;
                        }
                        i++;
                    }

                    if (lineStart < para.length) {
                        wrapped.push({
                            text: para.slice(lineStart),
                            start: paraStart + lineStart,
                            end: paraStart + para.length,
                            isHardBreak: true,
                            paragraphIndex: r
                        });
                    } else if (para.length > 0 && wrapped[wrapped.length - 1]?.end !== paraStart + para.length) {
                        wrapped.push({
                            text: '',
                            start: paraStart + para.length,
                            end: paraStart + para.length,
                            isHardBreak: true,
                            paragraphIndex: r
                        });
                    }
                }

                offset += para.length + 1; // +1 for '\n'
            }

            // Assign pages
            this.lines = [];
            this.pageLayouts = [];

            let pageIndex = 0;
            let lineOnPage = 0;
            let currentPageLines = [];

            const flushPage = () => {
                const top = pageIndex * (cfg.pageHeight + cfg.pageGap) + cfg.pageGap * 0.5;
                this.pageLayouts.push({
                    pageIndex,
                    top,
                    height: cfg.pageHeight,
                    lines: currentPageLines
                });
            };

            for (let i = 0; i < wrapped.length; i++) {
                if (lineOnPage >= linesPerPage) {
                    flushPage();
                    pageIndex++;
                    lineOnPage = 0;
                    currentPageLines = [];
                }
                const entry = Object.assign({}, wrapped[i], {
                    page: pageIndex,
                    lineOnPage,
                    globalLineIndex: this.lines.length
                });
                this.lines.push(entry);
                currentPageLines.push(entry);
                lineOnPage++;
            }

            flushPage();
            this.totalPages = Math.max(1, this.pageLayouts.length);
            this._linesPerPage = linesPerPage;
        }

        resize() {
            const cfg = this.cfg;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const scrollerWidth = this.scroller.clientWidth || cfg.pageWidth;
            const stageWidth = Math.max(scrollerWidth, cfg.pageWidth + 48);

            this._layout();

            const totalHeight = Math.max(
                this.scroller.clientHeight || cfg.pageHeight,
                this.totalPages * (cfg.pageHeight + cfg.pageGap) + cfg.pageGap
            );

            this._stageWidth = stageWidth;
            this._stageHeight = totalHeight;
            this._pageOffsetX = Math.max(24, Math.floor((stageWidth - cfg.pageWidth) / 2));

            this.canvas.style.display = 'block';
            this.canvas.style.position = 'relative';
            this.canvas.style.width = `${stageWidth}px`;
            this.canvas.style.height = `${totalHeight}px`;
            this.canvas.width = Math.round(stageWidth * dpr);
            this.canvas.height = Math.round(totalHeight * dpr);

            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this._updateActivePageFromScroll();
            this._scheduleRender();
            this._emitMetrics();
        }

        _getLineGeometry(line) {
            const cfg = this.cfg;
            const page = this.pageLayouts[line.page] || this.pageLayouts[0];
            const pageX = this._pageOffsetX || 24;
            const pageY = page ? page.top : 18;
            const x = pageX + cfg.marginLeft;
            const y = pageY + cfg.marginTop + line.lineOnPage * cfg.lineHeight;
            return { x, y, pageX, pageY, width: cfg.pageWidth - cfg.marginLeft - cfg.marginRight, height: cfg.lineHeight };
        }

        _findLineForCaret(pos) {
            const clamped = Math.max(0, Math.min(pos, this.text.length));
            for (let i = 0; i < this.lines.length; i++) {
                const l = this.lines[i];
                const isLast = i === this.lines.length - 1;
                if (clamped >= l.start && (clamped < l.end || (isLast && clamped <= l.end))) {
                    // Handle exact boundary on soft-wrapped lines
                    if (clamped === l.end && !l.isHardBreak && i + 1 < this.lines.length) {
                        const next = this.lines[i + 1];
                        if (next.paragraphIndex === l.paragraphIndex && clamped === next.start) {
                            return next;
                        }
                    }
                    return l;
                }
            }
            return this.lines[this.lines.length - 1];
        }

        _caretToCoords(pos) {
            const cfg = this.cfg;
            const line = this._findLineForCaret(pos);
            if (!line) return { x: cfg.marginLeft, y: cfg.marginTop, page: 0 };
            const geom = this._getLineGeometry(line);
            const localOffset = Math.max(0, Math.min(pos - line.start, line.text.length));
            this.ctx.font = `${cfg.fontSize}px ${cfg.fontFamily}`;
            const sub = line.text.slice(0, localOffset);
            const x = geom.x + this.ctx.measureText(sub).width;
            return { x, y: geom.y, page: line.page, line };
        }

        _coordsToCaret(clientX, clientY) {
            const rect = this.canvas.getBoundingClientRect();
            const x = clientX - rect.left;
            const y = clientY - rect.top;
            const cfg = this.cfg;

            if (!this.lines.length) return 0;

            let bestLine = this.lines[0];
            let bestDist = Infinity;

            for (let i = 0; i < this.lines.length; i++) {
                const l = this.lines[i];
                const geom = this._getLineGeometry(l);
                const centerY = geom.y + geom.height * 0.5;
                const dist = Math.abs(y - centerY);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestLine = l;
                }
            }

            const geom = this._getLineGeometry(bestLine);
            const localX = Math.max(0, x - geom.x);
            this.ctx.font = `${cfg.fontSize}px ${cfg.fontFamily}`;

            let bestIdx = 0;
            let bestDx = Infinity;
            for (let i = 0; i <= bestLine.text.length; i++) {
                const w = this.ctx.measureText(bestLine.text.slice(0, i)).width;
                const dx = Math.abs(w - localX);
                if (dx <= bestDx) {
                    bestDx = dx;
                    bestIdx = i;
                }
            }

            return bestLine.start + bestIdx;
        }

        _moveCaretVertical(deltaLines, extendSelection) {
            const coords = this._caretToCoords(this.caret);
            const targetX = this.preferredX !== null ? this.preferredX : coords.x;
            this.preferredX = targetX;

            const currentLine = coords.line || this.lines[0];
            const targetLineIdx = Math.max(
                0,
                Math.min(this.lines.length - 1, (currentLine?.globalLineIndex || 0) + deltaLines)
            );
            const targetLine = this.lines[targetLineIdx];
            if (!targetLine) return;

            const geom = this._getLineGeometry(targetLine);
            const localX = Math.max(0, targetX - geom.x);
            this.ctx.font = `${this.cfg.fontSize}px ${this.cfg.fontFamily}`;

            let bestIdx = 0;
            let bestDx = Infinity;
            for (let i = 0; i <= targetLine.text.length; i++) {
                const w = this.ctx.measureText(targetLine.text.slice(0, i)).width;
                const dx = Math.abs(w - localX);
                if (dx <= bestDx) {
                    bestDx = dx;
                    bestIdx = i;
                }
            }

            this.caret = targetLine.start + bestIdx;
            if (!extendSelection) this.anchor = this.caret;
            this.caretVisible = true;
            this._ensureCaretVisible();
            this._scheduleRender();
            this._emitMetrics();
        }

        _ensureCaretVisible() {
            const coords = this._caretToCoords(this.caret);
            const topLimit = this.scroller.scrollTop + 48;
            const bottomLimit = this.scroller.scrollTop + this.scroller.clientHeight - 64;
            if (coords.y < topLimit) {
                this.scroller.scrollTop = Math.max(0, coords.y - 64);
            } else if (coords.y + this.cfg.lineHeight > bottomLimit) {
                this.scroller.scrollTop = coords.y + this.cfg.lineHeight - this.scroller.clientHeight + 72;
            }
        }

        _updateActivePageFromScroll() {
            const center = this.scroller.scrollTop + this.scroller.clientHeight * 0.4;
            let active = 1;
            for (let i = 0; i < this.pageLayouts.length; i++) {
                const p = this.pageLayouts[i];
                if (center >= p.top) active = i + 1;
            }
            this.activePage = Math.max(1, Math.min(this.totalPages, active));
        }

        _emitMetrics() {
            const words = this.text.trim() ? this.text.trim().split(/\s+/).length : 0;
            if (this.onMetrics) {
                this.onMetrics(this.activePage, this.totalPages, words);
            }
        }

        _scheduleRender() {
            if (this._rafId) return;
            this._rafId = requestAnimationFrame(() => {
                this._rafId = null;
                this.render();
            });
        }

        render() {
            const cfg = this.cfg;
            const ctx = this.ctx;
            const w = this._stageWidth || cfg.pageWidth;
            const h = this._stageHeight || cfg.pageHeight;
            const pageX = this._pageOffsetX || 24;

            // Gutter background
            ctx.fillStyle = cfg.gutterBg;
            ctx.fillRect(0, 0, w, h);

            const viewTop = this.scroller.scrollTop - cfg.pageHeight;
            const viewBottom = this.scroller.scrollTop + this.scroller.clientHeight + cfg.pageHeight;

            // Selection range
            const sel = this._selectionRange();

            for (let p = 0; p < this.pageLayouts.length; p++) {
                const page = this.pageLayouts[p];
                if (page.top + page.height < viewTop || page.top > viewBottom) continue;

                // Page sheet
                ctx.fillStyle = cfg.pageBg;
                ctx.fillRect(pageX, page.top, cfg.pageWidth, page.height);

                ctx.strokeStyle = cfg.pageBorder;
                ctx.lineWidth = 1;
                ctx.strokeRect(pageX + 0.5, page.top + 0.5, cfg.pageWidth - 1, page.height - 1);

                // Page number footer
                ctx.fillStyle = '#525866';
                ctx.font = '11px Inter, system-ui, sans-serif';
                ctx.textAlign = 'right';
                ctx.fillText(`PAGE ${p + 1}`, pageX + cfg.pageWidth - 28, page.top + page.height - 22);
                ctx.textAlign = 'left';

                // Lines
                ctx.font = `${cfg.fontSize}px ${cfg.fontFamily}`;
                for (let i = 0; i < page.lines.length; i++) {
                    const line = page.lines[i];
                    const geom = this._getLineGeometry(line);

                    // Selection highlight
                    if (sel.hasSelection && sel.end > line.start && sel.start < line.end + (line.isHardBreak ? 1 : 0)) {
                        const sIdx = Math.max(0, sel.start - line.start);
                        const eIdx = Math.min(line.text.length, sel.end - line.start);
                        if (eIdx > sIdx) {
                            const sx = geom.x + ctx.measureText(line.text.slice(0, sIdx)).width;
                            const sw = ctx.measureText(line.text.slice(sIdx, eIdx)).width;
                            ctx.fillStyle = cfg.selectionBg;
                            ctx.fillRect(sx, geom.y, Math.max(4, sw), cfg.lineHeight);
                        }
                    }

                    // Bar numbers for Lyrics mode
                    if (cfg.showBarNumbers) {
                        ctx.fillStyle = cfg.barNumberColor || '#64748b';
                        ctx.font = '12px "Courier New", monospace';
                        ctx.textAlign = 'right';
                        ctx.fillText(
                            String(line.globalLineIndex + 1).padStart(2, '0'),
                            pageX + cfg.marginLeft - 22,
                            geom.y + cfg.fontSize
                        );
                        ctx.textAlign = 'left';
                        ctx.font = `${cfg.fontSize}px ${cfg.fontFamily}`;
                    }

                    // Line text
                    if (line.text) {
                        ctx.fillStyle = cfg.textColor;
                        ctx.fillText(line.text, geom.x, geom.y + cfg.fontSize);
                    }
                }
            }

            // Caret
            const isFocused = document.activeElement === this.inputSink;
            if (isFocused && this.caretVisible && !sel.hasSelection) {
                const coords = this._caretToCoords(this.caret);
                ctx.fillStyle = cfg.caretColor;
                ctx.fillRect(Math.round(coords.x), Math.round(coords.y + 2), 2, cfg.lineHeight - 4);
            }
        }

        _startBlink() {
            clearInterval(this._blinkTimer);
            this._blinkTimer = setInterval(() => {
                if (document.activeElement === this.inputSink) {
                    this.caretVisible = !this.caretVisible;
                    this._scheduleRender();
                } else if (this.caretVisible) {
                    this.caretVisible = false;
                    this._scheduleRender();
                }
            }, 530);
        }

        _bind() {
            // Pointer click & drag selection
            this.canvas.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                this.isDragging = true;
                const pos = this._coordsToCaret(e.clientX, e.clientY);
                this.caret = pos;
                if (!e.shiftKey) this.anchor = pos;
                this.preferredX = null;
                this.caretVisible = true;
                this.focus();
                this._scheduleRender();
                this._emitMetrics();
            });

            window.addEventListener('mousemove', (e) => {
                if (!this.isDragging) return;
                this.caret = this._coordsToCaret(e.clientX, e.clientY);
                this.caretVisible = true;
                this._scheduleRender();
            });

            window.addEventListener('mouseup', () => {
                this.isDragging = false;
            });

            // Keyboard shortcuts & navigation
            this.inputSink.addEventListener('keydown', (e) => {
                if (this._isComposing) return;
                const mod = e.ctrlKey || e.metaKey;

                if (mod && e.key.toLowerCase() === 'z') {
                    e.preventDefault();
                    if (e.shiftKey) this.redo();
                    else this.undo();
                    return;
                }
                if (mod && e.key.toLowerCase() === 'y') {
                    e.preventDefault();
                    this.redo();
                    return;
                }
                if (mod && e.key.toLowerCase() === 'a') {
                    e.preventDefault();
                    this.anchor = 0;
                    this.caret = this.text.length;
                    this._scheduleRender();
                    return;
                }
                if (mod && e.key.toLowerCase() === 'c') {
                    const { start, end, hasSelection } = this._selectionRange();
                    if (hasSelection && navigator.clipboard) {
                        e.preventDefault();
                        navigator.clipboard.writeText(this.text.slice(start, end)).catch(() => {});
                    }
                    return;
                }
                if (mod && e.key.toLowerCase() === 'x') {
                    const { start, end, hasSelection } = this._selectionRange();
                    if (hasSelection) {
                        e.preventDefault();
                        const cut = this.text.slice(start, end);
                        if (navigator.clipboard) navigator.clipboard.writeText(cut).catch(() => {});
                        this._deleteSelection();
                        this._recordEdit();
                        this._layout();
                        this._ensureCaretVisible();
                        this._scheduleRender();
                        this._emitMetrics();
                    }
                    return;
                }

                if (e.key === 'Backspace') {
                    e.preventDefault();
                    this._backspace(mod || e.altKey);
                    return;
                }
                if (e.key === 'Delete') {
                    e.preventDefault();
                    this._deleteForward(mod || e.altKey);
                    return;
                }
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this._insertText('\n');
                    return;
                }
                if (e.key === 'Tab') {
                    e.preventDefault();
                    this._insertText('    ');
                    return;
                }
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    this.caret = Math.max(0, this.caret - 1);
                    if (!e.shiftKey) this.anchor = this.caret;
                    this.preferredX = null;
                    this.caretVisible = true;
                    this._ensureCaretVisible();
                    this._scheduleRender();
                    return;
                }
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    this.caret = Math.min(this.text.length, this.caret + 1);
                    if (!e.shiftKey) this.anchor = this.caret;
                    this.preferredX = null;
                    this.caretVisible = true;
                    this._ensureCaretVisible();
                    this._scheduleRender();
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    this._moveCaretVertical(-1, e.shiftKey);
                    return;
                }
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    this._moveCaretVertical(1, e.shiftKey);
                    return;
                }
                if (e.key === 'Home') {
                    e.preventDefault();
                    const line = this._findLineForCaret(this.caret);
                    this.caret = line ? line.start : 0;
                    if (!e.shiftKey) this.anchor = this.caret;
                    this.preferredX = null;
                    this._scheduleRender();
                    return;
                }
                if (e.key === 'End') {
                    e.preventDefault();
                    const line = this._findLineForCaret(this.caret);
                    this.caret = line ? line.end : this.text.length;
                    if (!e.shiftKey) this.anchor = this.caret;
                    this.preferredX = null;
                    this._scheduleRender();
                    return;
                }
            });

            // Textarea input fallback (mobile / IME / paste)
            this.inputSink.addEventListener('compositionstart', () => {
                this._isComposing = true;
            });
            this.inputSink.addEventListener('compositionend', (e) => {
                this._isComposing = false;
                if (e.data) this._insertText(e.data);
                this.inputSink.value = '';
            });
            this.inputSink.addEventListener('input', () => {
                if (this._isComposing) return;
                const val = this.inputSink.value;
                if (val) {
                    this._insertText(val);
                    this.inputSink.value = '';
                }
            });
            this.inputSink.addEventListener('paste', (e) => {
                const text = e.clipboardData && e.clipboardData.getData('text/plain');
                if (typeof text === 'string') {
                    e.preventDefault();
                    this._insertText(text);
                    this.inputSink.value = '';
                }
            });

            this.inputSink.addEventListener('focus', () => {
                this.caretVisible = true;
                this._scheduleRender();
            });
            this.inputSink.addEventListener('blur', () => {
                this.caretVisible = false;
                this._scheduleRender();
            });

            // Scroll & resize
            this.scroller.addEventListener('scroll', () => {
                const prev = this.activePage;
                this._updateActivePageFromScroll();
                this._scheduleRender();
                if (prev !== this.activePage) this._emitMetrics();
            }, { passive: true });

            window.addEventListener('resize', () => {
                this.resize();
            });
        }
    }

    // Helper for loading existing DOM editor drafts into the canvas
    window.draftRoomSyncCanvasFromEditor = function (engine, editorEl) {
        if (!engine || !editorEl) return;
        const text = (editorEl.innerText || editorEl.textContent || '').replace(/\u00a0/g, ' ');
        engine.setPlainText(text, false);
    };

    window.DraftRoomCanvasEngine = DraftRoomCanvasEngine;
})();
