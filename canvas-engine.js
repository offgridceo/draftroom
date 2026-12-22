(() => {
    const DEFAULTS = {
        pageW: 816,
        pageH: 1056,
        pageGap: 28,
        marginX: 64,
        marginY: 56,
        font: '16px Inter, sans-serif',
        lineH: 26,
        gutterW: 0,
        showBarNumbers: false
    };

    const MODE_CONFIGS = {
        Blank: { marginX: 64, font: '16px Inter, sans-serif', lineH: 26, gutterW: 0, showBarNumbers: false },
        Book: { marginX: 64, font: '16px Inter, sans-serif', lineH: 26, gutterW: 0, showBarNumbers: false },
        Lyrics: { marginX: 64, font: '16px Inter, sans-serif', lineH: 28, gutterW: 48, showBarNumbers: true },
        Screenplay: { marginX: 112, font: '16px "Courier Prime", monospace', lineH: 24, gutterW: 0, showBarNumbers: false }
    };

    class DraftRoomCanvasEngine {
        constructor({ scroller, canvas, inputSink, onMetrics }) {
            this.scroller = scroller;
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.inputSink = inputSink;
            this.onMetrics = onMetrics || (() => {});

            this.spacer = document.createElement('div');
            this.spacer.style.width = '100%';
            this.scroller.appendChild(this.spacer);

            this.mode = 'Blank';
            this.cfg = { ...DEFAULTS, ...MODE_CONFIGS.Blank };
            this.blocks = [{ text: '' }];
            this.caret = { blockIndex: 0, offset: 0 };
            this.lines = [];
            this.totalPages = 1;
            this.caretVisible = true;

            this.undoStack = [];
            this.redoStack = [];
            this.lastSnapshot = '';

            this._bind();
            this._pushHistory(true);
            this.layout();
            this.resize();
        }

        _snapshot() {
            return JSON.stringify({
                mode: this.mode,
                blocks: this.blocks,
                caret: { ...this.caret }
            });
        }

        _pushHistory(force = false) {
            const snap = this._snapshot();
            if (snap === this.lastSnapshot) return;
            this.undoStack.push(snap);
            if (this.undoStack.length > 100) this.undoStack.shift();
            if (force) this.redoStack = [];
            this.lastSnapshot = snap;
        }

        undo() {
            if (this.undoStack.length <= 1) return;
            const current = this.undoStack.pop();
            this.redoStack.push(current);
            const prev = JSON.parse(this.undoStack[this.undoStack.length - 1]);
            this.blocks = prev.blocks;
            this.caret = prev.caret;
            this.lastSnapshot = this._snapshot();
            this.layout();
            this.ensureCaretVisible();
            this.render();
        }

        redo() {
            if (this.redoStack.length === 0) return;
            const next = JSON.parse(this.redoStack.pop());
            this.undoStack.push(JSON.stringify(next));
            this.blocks = next.blocks;
            this.caret = next.caret;
            this.lastSnapshot = this._snapshot();
            this.layout();
            this.ensureCaretVisible();
            this.render();
        }

        setMode(mode) {
            if (mode === 'A/V') return;
            this.mode = mode;
            this.cfg = { ...DEFAULTS, ...(MODE_CONFIGS[mode] || MODE_CONFIGS.Blank) };
            this.layout();
            this.render();
        }

        setPlainText(text) {
            const normalized = String(text || '').replace(/\r\n/g, '\n');
            const parts = normalized.split('\n');
            this.blocks = parts.map(t => ({ text: t }));
            if (this.blocks.length === 0) this.blocks = [{ text: '' }];
            this.caret = { blockIndex: 0, offset: 0 };
            this.undoStack = [];
            this.redoStack = [];
            this._pushHistory(true);
            this.layout();
            this.render();
        }

        getPlainText() {
            return this.blocks.map(b => b.text).join('\n');
        }

        getWordCount() {
            const cleaned = this.getPlainText().replace(/\u200B/g, ' ').trim();
            return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
        }

        resize() {
            const dpr = window.devicePixelRatio || 1;
            const w = this.scroller.clientWidth || window.innerWidth;
            const h = this.scroller.clientHeight || window.innerHeight;
            this.canvas.style.width = w + 'px';
            this.canvas.style.height = h + 'px';
            this.canvas.width = Math.floor(w * dpr);
            this.canvas.height = Math.floor(h * dpr);
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.render();
        }

        layout() {
            const { pageW, pageH, pageGap, marginX, marginY, font, lineH, gutterW } = this.cfg;
            const contentW = pageW - marginX * 2 - gutterW;
            const contentH = pageH - marginY * 2;
            const linesPerPage = Math.max(1, Math.floor(contentH / lineH));

            this.ctx.font = font;
            this.lines = [];

            for (let b = 0; b < this.blocks.length; b++) {
                const text = this.blocks[b].text;
                if (text.length === 0) {
                    const idx = this.lines.length;
                    this.lines.push({
                        blockIndex: b,
                        lineInBlock: 0,
                        start: 0,
                        end: 0,
                        text: '',
                        pageIndex: Math.floor(idx / linesPerPage),
                        yOnPage: marginY + (idx % linesPerPage) * lineH
                    });
                    continue;
                }

                let start = 0;
                let lineInBlock = 0;
                while (start < text.length) {
                    let end = start;
                    let lastSpace = -1;
                    while (end < text.length) {
                        if (text[end] === ' ') lastSpace = end;
                        const w = this.ctx.measureText(text.slice(start, end + 1)).width;
                        if (w > contentW && end > start) break;
                        end++;
                    }
                    if (end < text.length && lastSpace > start) end = lastSpace + 1;

                    const idx = this.lines.length;
                    this.lines.push({
                        blockIndex: b,
                        lineInBlock,
                        start,
                        end,
                        text: text.slice(start, end),
                        pageIndex: Math.floor(idx / linesPerPage),
                        yOnPage: marginY + (idx % linesPerPage) * lineH
                    });
                    start = end;
                    lineInBlock++;
                }
            }

            this.totalPages = Math.max(1, Math.ceil(this.lines.length / linesPerPage));
            const totalDocH = this.totalPages * pageH + (this.totalPages - 1) * pageGap + 120;
            this.spacer.style.height = totalDocH + 'px';
        }

        getCaretPosition() {
            const { marginX, marginY, gutterW } = this.cfg;
            const textLeft = marginX + gutterW;
            this.ctx.font = this.cfg.font;

            for (let i = 0; i < this.lines.length; i++) {
                const ln = this.lines[i];
                if (ln.blockIndex !== this.caret.blockIndex) continue;
                const isLastOfBlock = (i === this.lines.length - 1 || this.lines[i + 1].blockIndex !== ln.blockIndex);
                if (this.caret.offset >= ln.start && (this.caret.offset < ln.end || isLastOfBlock)) {
                    const xOff = this.ctx.measureText(ln.text.slice(0, this.caret.offset - ln.start)).width;
                    return { pageIndex: ln.pageIndex, x: textLeft + xOff, y: ln.yOnPage };
                }
            }
            return { pageIndex: 0, x: textLeft, y: marginY };
        }

        ensureCaretVisible() {
            const cp = this.getCaretPosition();
            const unitH = this.cfg.pageH + this.cfg.pageGap;
            const caretDocY = 40 + cp.pageIndex * unitH + cp.y;
            const viewH = this.scroller.clientHeight || window.innerHeight;
            if (caretDocY < this.scroller.scrollTop + 40) {
                this.scroller.scrollTop = Math.max(0, caretDocY - 40);
            } else if (caretDocY + this.cfg.lineH > this.scroller.scrollTop + viewH - 40) {
                this.scroller.scrollTop = caretDocY + this.cfg.lineH - viewH + 40;
            }
        }

        render() {
            const { pageW, pageH, pageGap, marginX, marginY, font, lineH, gutterW, showBarNumbers } = this.cfg;
            const textLeft = marginX + gutterW;
            const vw = this.scroller.clientWidth || window.innerWidth;
            const vh = this.scroller.clientHeight || window.innerHeight;
            const scrollTop = this.scroller.scrollTop;
            const pageLeft = Math.max(16, (vw - pageW) / 2);

            this.ctx.fillStyle = '#1c1c21';
            this.ctx.fillRect(0, 0, vw, vh);

            const unitH = pageH + pageGap;
            const firstPage = Math.max(0, Math.floor((scrollTop - 40) / unitH));
            const lastPage = Math.min(this.totalPages - 1, Math.ceil((scrollTop + vh) / unitH));

            for (let p = firstPage; p <= lastPage; p++) {
                const py = 40 + p * unitH - scrollTop;
                this.ctx.fillStyle = '#121214';
                this.ctx.strokeStyle = '#2a2a32';
                this.ctx.lineWidth = 1;
                this.ctx.fillRect(pageLeft, py, pageW, pageH);
                this.ctx.strokeRect(pageLeft, py, pageW, pageH);
            }

            this.ctx.font = font;
            this.ctx.textBaseline = 'top';

            let barCounter = 0;
            for (let i = 0; i < this.lines.length; i++) {
                const ln = this.lines[i];
                const isBarLine = ln.text.trim().length > 0;
                if (isBarLine) barCounter++;

                if (ln.pageIndex < firstPage || ln.pageIndex > lastPage) continue;
                const py = 40 + ln.pageIndex * unitH - scrollTop;

                if (showBarNumbers && isBarLine && ln.lineInBlock === 0) {
                    this.ctx.save();
                    this.ctx.font = '12px "JetBrains Mono", monospace';
                    this.ctx.fillStyle = '#52525b';
                    this.ctx.textAlign = 'right';
                    this.ctx.fillText(String(barCounter), pageLeft + textLeft - 14, py + 4);
                    this.ctx.restore();
                }

                this.ctx.fillStyle = '#e2e8f0';
                this.ctx.fillText(ln.text, pageLeft + textLeft, py + ln.yOnPage);
            }

            if (this.caretVisible && document.activeElement === this.inputSink) {
                const cp = this.getCaretPosition();
                if (cp.pageIndex >= firstPage && cp.pageIndex <= lastPage) {
                    const py = 40 + cp.pageIndex * unitH - scrollTop;
                    this.ctx.fillStyle = '#3b82f6';
                    this.ctx.fillRect(pageLeft + cp.x, py + cp.y, 2, lineH - 4);
                }
            }

            const center = scrollTop + vh * 0.45;
            const activePage = Math.min(this.totalPages, Math.max(1, Math.floor((center - 40) / unitH) + 1));
            this.onMetrics(activePage, this.totalPages, this.getWordCount());
        }

        _insertText(str) {
            const b = this.blocks[this.caret.blockIndex];
            b.text = b.text.slice(0, this.caret.offset) + str + b.text.slice(this.caret.offset);
            this.caret.offset += str.length;
            this._pushHistory(true);
            this.layout();
            this.ensureCaretVisible();
            this.render();
        }

        _ctrlBackspace() {
            const b = this.blocks[this.caret.blockIndex];
            if (this.caret.offset > 0) {
                let i = this.caret.offset - 1;
                while (i > 0 && /\s/.test(b.text[i])) i--;
                while (i > 0 && !/\s/.test(b.text[i - 1])) i--;
                b.text = b.text.slice(0, i) + b.text.slice(this.caret.offset);
                this.caret.offset = i;
            } else if (this.caret.blockIndex > 0) {
                const prev = this.blocks[this.caret.blockIndex - 1];
                this.caret.offset = prev.text.length;
                prev.text += b.text;
                this.blocks.splice(this.caret.blockIndex, 1);
                this.caret.blockIndex--;
            }
            this._pushHistory(true);
            this.layout();
            this.ensureCaretVisible();
            this.render();
        }

        _bind() {
            window.addEventListener('resize', () => this.resize());
            this.scroller.addEventListener('scroll', () => this.render());
            this.canvas.addEventListener('mousedown', () => {
                this.caretVisible = true;
                this.inputSink.focus();
                this.render();
            });

            this.inputSink.addEventListener('input', () => {
                if (this.inputSink.value) {
                    this._insertText(this.inputSink.value);
                    this.inputSink.value = '';
                }
            });

            this.inputSink.addEventListener('keydown', (e) => {
                this.caretVisible = true;

                if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
                    e.preventDefault();
                    this.undo();
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
                    e.preventDefault();
                    this.redo();
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && e.key === 'Backspace') {
                    e.preventDefault();
                    this._ctrlBackspace();
                    return;
                }

                if (e.key === 'Enter') {
                    e.preventDefault();
                    const b = this.blocks[this.caret.blockIndex];
                    const tail = b.text.slice(this.caret.offset);
                    b.text = b.text.slice(0, this.caret.offset);
                    this.blocks.splice(this.caret.blockIndex + 1, 0, { text: tail });
                    this.caret.blockIndex++;
                    this.caret.offset = 0;
                    this._pushHistory(true);
                    this.layout();
                    this.ensureCaretVisible();
                    this.render();
                } else if (e.key === 'Backspace') {
                    e.preventDefault();
                    const b = this.blocks[this.caret.blockIndex];
                    if (this.caret.offset > 0) {
                        b.text = b.text.slice(0, this.caret.offset - 1) + b.text.slice(this.caret.offset);
                        this.caret.offset--;
                    } else if (this.caret.blockIndex > 0) {
                        const prev = this.blocks[this.caret.blockIndex - 1];
                        this.caret.offset = prev.text.length;
                        prev.text += b.text;
                        this.blocks.splice(this.caret.blockIndex, 1);
                        this.caret.blockIndex--;
                    }
                    this._pushHistory(true);
                    this.layout();
                    this.ensureCaretVisible();
                    this.render();
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    if (this.caret.offset > 0) this.caret.offset--;
                    else if (this.caret.blockIndex > 0) {
                        this.caret.blockIndex--;
                        this.caret.offset = this.blocks[this.caret.blockIndex].text.length;
                    }
                    this.render();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const b = this.blocks[this.caret.blockIndex];
                    if (this.caret.offset < b.text.length) this.caret.offset++;
                    else if (this.caret.blockIndex < this.blocks.length - 1) {
                        this.caret.blockIndex++;
                        this.caret.offset = 0;
                    }
                    this.render();
                }
            });

            setInterval(() => {
                this.caretVisible = !this.caretVisible;
                this.render();
            }, 530);
        }
    }

    window.DraftRoomCanvasEngine = DraftRoomCanvasEngine;
})();
