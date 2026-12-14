/* ==========================================================================
   MODE CONFIGURATION, LYRICS SONG MAP / METRONOME & BOOK ENGINE
   ========================================================================== */

let lyricsScratchpadText = '';
let lyricsBpmValue = 106;
let metronomeIntervalId = null;
let metronomeBeatIndex = 0;
let metronomeAudioCtx = null;

const NUMBERED_SECTION_TAGS = new Set(['VERSE']);
const STATIC_SECTION_TAGS = ['HOOK', 'CHORUS', 'BRIDGE', 'INTRO', 'OUTRO'];

function triggerNewDraftFlow() {
    const modeInput = prompt("Select draft mode:\n1 = Lyrics\n2 = Book\n3 = Blank", "1");
    if (!modeInput) return;

    const modeMap = {
        "1": "Lyrics",
        "2": "Book",
        "3": "Blank"
    };

    const chosenMode = modeMap[modeInput.trim()];
    if (!chosenMode) {
        alert("Invalid selection. Enter 1, 2, or 3.");
        return;
    }

    stopMetronome();
    activeDraftId = null;
    draftIntentionalWords = {};
    undoStack = [];
    redoStack = [];
    bookChapters = [];
    activeChapterId = null;
    lyricsScratchpadText = '';
    lyricsBpmValue = 106;

    switchMode(chosenMode, true);

    if (chosenMode === 'Book') {
        ensureBookChaptersInitialized();
        editor.innerHTML = '';
        renderBookChaptersList();
        loadActiveChapterNotes();
    } else if (chosenMode === 'A/V') {
        avRowsWrapper.innerHTML = `
            <div class="av-row">
                <div class="av-cell" contenteditable="true" spellcheck="false"></div>
                <div class="av-cell" contenteditable="true" spellcheck="false"></div>
            </div>`;
    } else {
        editor.innerHTML = '';
    }

    syncLyricsScratchpadUI();
    syncPaginationMetrics();
    pushHistorySnapshot(true);
}

function switchMode(newMode, skipLoad = false) {
    if (newMode === 'Random') newMode = 'Blank';
    if (newMode !== 'Lyrics') {
        stopMetronome();
    }

    currentMode = newMode;
    if (typeof setModeBodyClass === 'function') {
        setModeBodyClass();
    }
    updateHeaderModeIndicator();

    editor.className = 'editor-paper';
    closeSpellcheckPopup();
    closeRichContextUI();

    if (newMode === 'A/V') {
        editor.style.display = 'none';
        avContainer.style.display = 'flex';
    } else {
        avContainer.style.display = 'none';
        editor.style.display = 'block';
        editor.classList.add('mode-' + newMode.toLowerCase());
    }

    if (!skipLoad) {
        loadContent(newMode);
    }

    if (newMode === 'Lyrics') {
        ensureLyricsLineWrappers();
        renumberVerseHeaders();
        updateLyricsTelemetry();
        renderLyricsSongMap();
    }

    syncBookModeUI();
    if (typeof syncLyricsModeUI === 'function') {
        syncLyricsModeUI();
    }
    syncPaginationMetrics();
}

/* ==========================================================================
   LYRICS MODE: SONG MAP, BPM METRONOME & RHYME SCRATCHPAD
   ========================================================================== */
function getSectionBaseName(labelText) {
    const cleaned = (labelText || '')
        .replace(/^\[|\]$/g, '')
        .trim()
        .toUpperCase();
    if (/^VERSE(?:\s+\d+)?$/.test(cleaned)) return 'VERSE';
    if (STATIC_SECTION_TAGS.includes(cleaned)) return cleaned;
    return null;
}

function renumberVerseHeaders() {
    if (currentMode !== 'Lyrics') return;
    let verseIndex = 0;

    editor.querySelectorAll('.section-tag').forEach((tagEl) => {
        const base = getSectionBaseName(tagEl.textContent);
        if (base === 'VERSE') {
            verseIndex += 1;
            tagEl.textContent = `VERSE ${verseIndex}`;
        } else if (base) {
            tagEl.textContent = base;
        }
    });

    Array.from(editor.children).forEach((div) => {
        if (div.querySelector('.section-tag')) return;
        const raw = div.innerText.replace(/\u200B/g, '').trim();
        const bracketMatch = raw.match(/^\[([^\]]+)\]$/);
        if (bracketMatch) {
            const base = getSectionBaseName(bracketMatch[1]);
            if (base === 'VERSE') {
                verseIndex += 1;
                div.textContent = `[VERSE ${verseIndex}]`;
            } else if (base) {
                div.textContent = `[${base}]`;
            }
        }
    });
}

function getLyricsSections() {
    const sections = [];
    const blocks = Array.from(editor.children).filter(el => el.tagName === 'DIV');

    blocks.forEach((div, idx) => {
        const tagEl = div.querySelector('.section-tag');
        let title = '';
        if (tagEl) {
            title = tagEl.textContent.replace(/^\[|\]$/g, '').trim();
        } else {
            const raw = div.innerText.replace(/\u200B/g, '').trim();
            const m = raw.match(/^\[([^\]]+)\]$/);
            if (m) title = m[1].trim();
        }

        if (title) {
            sections.push({
                index: sections.length + 1,
                title: title.toUpperCase(),
                blockEl: div,
                blockIndex: idx
            });
        }
    });

    return sections;
}

function renderLyricsSongMap() {
    const listEl = document.getElementById('lyricsSongMapList');
    if (!listEl) return;

    renumberVerseHeaders();
    const sections = getLyricsSections();
    listEl.innerHTML = '';

    if (sections.length === 0) {
        listEl.innerHTML = '<div class="lyrics-empty-hint">Type /verse, /hook, /chorus, /bridge, /intro, or /outro to add sections.</div>';
        return;
    }

    sections.forEach((sec) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'lyrics-map-item';
        item.innerHTML = `
            <span class="lyrics-map-badge">${String(sec.index).padStart(2, '0')}</span>
            <span class="lyrics-map-label"></span>
        `;
        item.querySelector('.lyrics-map-label').textContent = sec.title;

        item.addEventListener('click', () => {
            jumpToLyricsSection(sec.blockEl);
        });

        listEl.appendChild(item);
    });
}

function jumpToLyricsSection(targetBlock) {
    if (!targetBlock || !editorContainer) return;

    const containerRect = editorContainer.getBoundingClientRect();
    const blockRect = targetBlock.getBoundingClientRect();
    const desiredScrollTop = editorContainer.scrollTop + (blockRect.top - containerRect.top) - 90;

    editorContainer.scrollTo({
        top: Math.max(0, desiredScrollTop),
        behavior: 'smooth'
    });

    targetBlock.classList.remove('lyrics-section-flash');
    void targetBlock.offsetWidth;
    targetBlock.classList.add('lyrics-section-flash');
    setTimeout(() => {
        targetBlock.classList.remove('lyrics-section-flash');
    }, 1100);
}

function syncLyricsScratchpadUI() {
    const bpmInput = document.getElementById('lyricsBpmInput');
    const padTextarea = document.getElementById('lyricsScratchpadTextarea');
    if (bpmInput) {
        const safeBpm = Math.min(300, Math.max(30, parseInt(lyricsBpmValue, 10) || 106));
        lyricsBpmValue = safeBpm;
        bpmInput.value = String(safeBpm);
    }
    if (padTextarea && padTextarea.value !== lyricsScratchpadText) {
        padTextarea.value = lyricsScratchpadText;
    }
}

function handleLyricsBpmChange(rawValue) {
    const parsed = parseInt(String(rawValue || '').replace(/[^\d]/g, ''), 10);
    if (!isNaN(parsed)) {
        lyricsBpmValue = Math.min(300, Math.max(30, parsed));
        if (metronomeIntervalId !== null) {
            restartMetronomeLoop();
        }
        triggerAutosave();
    }
}

function handleLyricsScratchpadInput() {
    const padTextarea = document.getElementById('lyricsScratchpadTextarea');
    if (padTextarea) {
        lyricsScratchpadText = padTextarea.value;
        triggerAutosave();
    }
}

function ensureMetronomeAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!metronomeAudioCtx) {
        metronomeAudioCtx = new AudioCtx();
    }
    if (metronomeAudioCtx.state === 'suspended') {
        metronomeAudioCtx.resume();
    }
    return metronomeAudioCtx;
}

function playCrispMetronomeTick(isDownbeat = false) {
    const ctx = ensureMetronomeAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(isDownbeat ? 1760 : 1240, now);
    clickOsc.frequency.exponentialRampToValueAtTime(isDownbeat ? 880 : 620, now + 0.022);

    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(isDownbeat ? 0.22 : 0.14, now + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.032);

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(isDownbeat ? 220 : 165, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(75, now + 0.035);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(isDownbeat ? 0.16 : 0.09, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.045);

    const pulseEl = document.getElementById('lyricsMetronomePulse');
    if (pulseEl) {
        pulseEl.classList.remove('beat-on', 'downbeat-on');
        void pulseEl.offsetWidth;
        pulseEl.classList.add(isDownbeat ? 'downbeat-on' : 'beat-on');
    }
}

function restartMetronomeLoop() {
    if (metronomeIntervalId !== null) {
        clearInterval(metronomeIntervalId);
        metronomeIntervalId = null;
    }
    const bpm = Math.min(300, Math.max(30, parseInt(lyricsBpmValue, 10) || 106));
    const intervalMs = (60 / bpm) * 1000;

    playCrispMetronomeTick(metronomeBeatIndex % 4 === 0);
    metronomeBeatIndex = (metronomeBeatIndex + 1) % 4;

    metronomeIntervalId = setInterval(() => {
        playCrispMetronomeTick(metronomeBeatIndex % 4 === 0);
        metronomeBeatIndex = (metronomeBeatIndex + 1) % 4;
    }, intervalMs);
}

function startMetronome() {
    const bpmInput = document.getElementById('lyricsBpmInput');
    if (bpmInput) {
        handleLyricsBpmChange(bpmInput.value);
    }
    metronomeBeatIndex = 0;
    restartMetronomeLoop();
    updateMetronomeButtonState(true);
}

function stopMetronome() {
    if (metronomeIntervalId !== null) {
        clearInterval(metronomeIntervalId);
        metronomeIntervalId = null;
    }
    metronomeBeatIndex = 0;
    updateMetronomeButtonState(false);
}

function toggleMetronome() {
    if (metronomeIntervalId !== null) {
        stopMetronome();
    } else {
        startMetronome();
    }
}

function updateMetronomeButtonState(isRunning) {
    const btn = document.getElementById('lyricsMetronomeToggleBtn');
    const pulseEl = document.getElementById('lyricsMetronomePulse');
    if (btn) {
        btn.textContent = isRunning ? '■ Stop' : '▶ Start';
        btn.classList.toggle('running', isRunning);
    }
    if (pulseEl && !isRunning) {
        pulseEl.classList.remove('beat-on', 'downbeat-on');
    }
}

/* ==========================================================================
   BOOK MODE CHAPTERS & PER-CHAPTER NOTES ENGINE
   ========================================================================== */
function ensureBookChaptersInitialized() {
    if (!Array.isArray(bookChapters) || bookChapters.length === 0) {
        const firstId = 'chap_' + Date.now();
        bookChapters = [{
            id: firstId,
            title: 'Chapter 1',
            content: stripSpellcheckMarkup(editor.innerHTML || ''),
            notes: ''
        }];
        activeChapterId = firstId;
    } else if (!activeChapterId || !bookChapters.some(c => c.id === activeChapterId)) {
        activeChapterId = bookChapters[0].id;
    }
}

function syncCurrentChapterToState() {
    if (currentMode !== 'Book') return;
    ensureBookChaptersInitialized();
    const chap = bookChapters.find(c => c.id === activeChapterId);
    if (chap) {
        chap.content = stripSpellcheckMarkup(editor.innerHTML);
        if (bookNotesTextarea) {
            chap.notes = bookNotesTextarea.value;
        }
    }
}

function renderBookChaptersList() {
    if (!bookChaptersList) return;
    ensureBookChaptersInitialized();
    bookChaptersList.innerHTML = '';

    bookChapters.forEach((chap) => {
        const isActive = chap.id === activeChapterId;
        const tab = document.createElement('div');
        tab.className = 'book-chapter-tab' + (isActive ? ' active' : '');

        const left = document.createElement('div');
        left.className = 'book-chapter-tab-left';
        left.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; opacity:0.8;">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span class="book-chapter-title"></span>
        `;
        left.querySelector('.book-chapter-title').textContent = chap.title;

        const actions = document.createElement('div');
        actions.className = 'book-chapter-actions';

        const renameBtn = document.createElement('button');
        renameBtn.className = 'book-tab-icon-btn';
        renameBtn.title = 'Rename Chapter';
        renameBtn.textContent = '✎';
        renameBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            renameBookChapter(chap.id);
        });
        actions.appendChild(renameBtn);

        if (bookChapters.length > 1) {
            const delBtn = document.createElement('button');
            delBtn.className = 'book-tab-icon-btn del';
            delBtn.title = 'Delete Chapter';
            delBtn.textContent = '✕';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteBookChapter(chap.id);
            });
            actions.appendChild(delBtn);
        }

        tab.appendChild(left);
        tab.appendChild(actions);

        tab.addEventListener('click', () => switchBookChapter(chap.id));
        tab.addEventListener('dblclick', () => renameBookChapter(chap.id));

        bookChaptersList.appendChild(tab);
    });
}

function switchBookChapter(chapterId) {
    if (currentMode !== 'Book' || chapterId === activeChapterId) return;
    syncCurrentChapterToState();

    const target = bookChapters.find(c => c.id === chapterId);
    if (!target) return;

    activeChapterId = target.id;
    editor.innerHTML = target.content || '';
    editorContainer.scrollTop = 0;

    undoStack = [];
    redoStack = [];
    pushHistorySnapshot(true);

    renderBookChaptersList();
    loadActiveChapterNotes();
    runNativeSpellcheck(editor);
    syncPaginationMetrics();
    triggerAutosave();
}

function addBookChapter() {
    if (currentMode !== 'Book') return;
    syncCurrentChapterToState();

    const nextNum = bookChapters.length + 1;
    const newId = 'chap_' + Date.now() + '_' + nextNum;
    const newChap = {
        id: newId,
        title: `Chapter ${nextNum}`,
        content: '',
        notes: ''
    };

    bookChapters.push(newChap);
    activeChapterId = newId;
    editor.innerHTML = '';
    editorContainer.scrollTop = 0;

    undoStack = [];
    redoStack = [];
    pushHistorySnapshot(true);

    renderBookChaptersList();
    loadActiveChapterNotes();
    syncPaginationMetrics();
    triggerAutosave();
    editor.focus();
}

function renameBookChapter(chapterId) {
    const chap = bookChapters.find(c => c.id === chapterId);
    if (!chap) return;
    const updated = prompt('Chapter title:', chap.title);
    if (updated && updated.trim()) {
        chap.title = updated.trim();
        renderBookChaptersList();
        if (chap.id === activeChapterId) {
            loadActiveChapterNotes();
        }
        triggerAutosave();
    }
}

function deleteBookChapter(chapterId) {
    if (bookChapters.length <= 1) return;
    const chap = bookChapters.find(c => c.id === chapterId);
    if (!chap) return;
    if (!confirm(`Delete "${chap.title}"?`)) return;

    const idx = bookChapters.findIndex(c => c.id === chapterId);
    bookChapters.splice(idx, 1);

    if (activeChapterId === chapterId) {
        const fallback = bookChapters[Math.max(0, idx - 1)];
        activeChapterId = fallback.id;
        editor.innerHTML = fallback.content || '';
        undoStack = [];
        redoStack = [];
        pushHistorySnapshot(true);
        runNativeSpellcheck(editor);
        syncPaginationMetrics();
    }

    renderBookChaptersList();
    loadActiveChapterNotes();
    triggerAutosave();
}

function loadActiveChapterNotes() {
    if (!bookNotesTextarea || !bookNotesChapterTag) return;
    ensureBookChaptersInitialized();
    const chap = bookChapters.find(c => c.id === activeChapterId);
    if (chap) {
        bookNotesChapterTag.textContent = chap.title;
        bookNotesTextarea.value = chap.notes || '';
    }
}

function handleBookNotesInput() {
    if (currentMode !== 'Book') return;
    ensureBookChaptersInitialized();
    const chap = bookChapters.find(c => c.id === activeChapterId);
    if (chap && bookNotesTextarea) {
        chap.notes = bookNotesTextarea.value;
        triggerAutosave();
    }
}

/* ==========================================================================
   LYRICS MODE WORD & SYLLABLE PER-BAR TELEMETRY
   ========================================================================== */
function countSyllables(word) {
    const clean = word.toLowerCase().replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
    if (!clean) return 0;

    const knownCounts = {
        'the': 1, 'a': 1, 'i': 1, 'fire': 2, 'hour': 1, 'our': 1,
        'every': 3, 'different': 3, 'chocolate': 3, 'interest': 3,
        'evening': 2, 'family': 3, 'camera': 3, 'diamond': 3,
        'poem': 2, 'poet': 2, 'lion': 2, 'quiet': 2, 'real': 1,
        'idea': 3, 'area': 3, 'vehicle': 3, 'business': 2, 'vegetable': 3,
        'shadow': 2, 'little': 2, 'walking': 2
    };
    if (knownCounts[clean] !== undefined) return knownCounts[clean];

    if (clean.length <= 3) return 1;

    let working = clean;
    if (/[^aeiouy]e$/.test(working) && !/[^aeiouy]le$/.test(working)) {
        working = working.slice(0, -1);
    }

    const vowelMatches = working.match(/[aeiouy]+/g);
    let syllables = vowelMatches ? vowelMatches.length : 0;

    if (/(?:[^td]ed|[^sxz]es)$/.test(clean) && syllables > 1) {
        syllables -= 1;
    }

    return Math.max(1, syllables);
}

function getLineWordAndSyllableStats(text) {
    const tokens = text
        .replace(/\u200B/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(tok => /[a-zA-Z0-9]/.test(tok));

    let wordCount = 0;
    let syllableCount = 0;

    for (const tok of tokens) {
        wordCount++;
        const lettersOnly = tok.replace(/[^a-zA-Z']/g, '');
        if (lettersOnly) {
            syllableCount += countSyllables(lettersOnly);
        } else if (/\d/.test(tok)) {
            syllableCount += 1;
        }
    }

    return { wordCount, syllableCount };
}

function ensureLyricsLineWrappers() {
    if (currentMode !== 'Lyrics') return;
    if (editor.childNodes.length === 0) return;

    const hasUnwrappedContent = Array.from(editor.childNodes).some(node => {
        if (node.nodeName === 'DIV') return false;
        if (node.nodeName === 'BR') return true;
        if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent.replace(/\u200B/g, '').trim() !== '';
        }
        return true;
    });

    if (!hasUnwrappedContent) return;

    const hadFocus = document.activeElement === editor;
    const lines = [];
    let bufferHtml = '';

    Array.from(editor.childNodes).forEach(node => {
        if (node.nodeName === 'DIV') {
            if (bufferHtml.replace(/<br\s*\/?>|\u200B/gi, '').trim() !== '') {
                lines.push(bufferHtml);
                bufferHtml = '';
            }
            lines.push(node.innerHTML);
        } else if (node.nodeName === 'BR') {
            lines.push(bufferHtml);
            bufferHtml = '';
        } else {
            bufferHtml += node.nodeType === Node.TEXT_NODE ? node.textContent : node.outerHTML;
        }
    });

    if (bufferHtml.replace(/<br\s*\/?>|\u200B/gi, '').trim() !== '') {
        lines.push(bufferHtml);
    }

    if (lines.length > 0) {
        editor.innerHTML = lines.map(html => `<div>${html || '<br>'}</div>`).join('');
        if (hadFocus) {
            const sel = window.getSelection();
            const lastDiv = editor.lastElementChild;
            if (sel && lastDiv) {
                const range = document.createRange();
                range.selectNodeContents(lastDiv);
                range.collapse(false);
                sel.removeAllRanges();
                sel.addRange(range);
            }
        }
    }
}

function updateLyricsTelemetry() {
    if (currentMode !== 'Lyrics') return;
    ensureLyricsLineWrappers();
    const lines = Array.from(editor.children).filter(el => el.tagName === 'DIV');
    let lineCounter = 0;

    lines.forEach(div => {
        const text = div.innerText.replace(/\u200B/g, '').trim();
        const isSectionHeader = div.querySelector('.section-tag') !== null || /^\[.*\]$/.test(text);

        if (!text || isSectionHeader) {
            div.removeAttribute('data-bar-num');
            div.removeAttribute('data-bar-meta');
            return;
        }

        lineCounter++;
        const { wordCount, syllableCount } = getLineWordAndSyllableStats(text);
        div.setAttribute('data-bar-num', String(lineCounter).padStart(2, '0'));
        div.setAttribute('data-bar-meta', `(W:${wordCount}, S:${syllableCount})`);
    });
}

function processSlashCommands() {
    if (currentMode !== 'Lyrics') return;
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const match = text.match(/\/(verse|hook|chorus|bridge|intro|outro)(?:\s|$)/i);
        if (match) {
            const rawTag = match[1].toUpperCase();
            let finalLabel = rawTag;

            if (NUMBERED_SECTION_TAGS.has(rawTag)) {
                const existingVerses = getLyricsSections().filter(s => s.title.startsWith('VERSE')).length;
                finalLabel = `VERSE ${existingVerses + 1}`;
            }

            const span = document.createElement('span');
            span.className = 'section-tag';
            span.textContent = finalLabel;

            const beforeText = text.substring(0, match.index);
            const afterText = text.substring(match.index + match[0].length);
            node.textContent = beforeText;

            const parent = node.parentNode;
            parent.insertBefore(span, node.nextSibling);

            const trailingNode = document.createTextNode(afterText || '\u00A0');
            parent.insertBefore(trailingNode, span.nextSibling);

            renumberVerseHeaders();
            renderLyricsSongMap();

            const range = document.createRange();
            range.setStart(trailingNode, trailingNode.textContent.length);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
        }
    }
}

/* ==========================================================================
   DORMANT MODES (A/V, SCREENPLAY, CODE)
   ========================================================================== */
function addAVRow() {
    const row = document.createElement('div');
    row.className = 'av-row';
    row.innerHTML = `<div class="av-cell" contenteditable="true" spellcheck="false"></div><div class="av-cell" contenteditable="true" spellcheck="false"></div>`;
    avRowsWrapper.appendChild(row);
    triggerAutosave();
}

function handleScreenplayFormatting() {
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    if (node === editor) {
        document.execCommand('formatBlock', false, 'div');
        node = window.getSelection().getRangeAt(0).startContainer;
        if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    }
    const currentMargin = node.style.marginLeft;
    if (!currentMargin || currentMargin === '0px') {
        node.style.marginLeft = '180px';
        node.style.textTransform = 'uppercase';
    } else if (currentMargin === '180px') {
        node.style.marginLeft = '100px';
        node.style.marginRight = '100px';
        node.style.textTransform = 'none';
    } else {
        node.style.marginLeft = '0px';
        node.style.marginRight = '0px';
        node.style.textTransform = 'none';
    }
    triggerAutosave();
}

function processSyntaxHighlighting() {
    isColoringCode = true;
    const sel = window.getSelection();
    let caretOffset = 0;
    if (sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const preCaretRange = range.cloneRange();
        preCaretRange.selectNodeContents(editor);
        preCaretRange.setEnd(range.endContainer, range.endOffset);
        caretOffset = preCaretRange.toString().length;
    }
    let rawCode = editor.innerText;
    rawCode = rawCode.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    rawCode = rawCode
        .replace(/(\/\/.*)/g, '<span class="code-comment">$1</span>')
        .replace(/(".*?"|'.*?'|`.*?`)/g, '<span class="code-string">$1</span>')
        .replace(/\b(const|let|var|function|return|if|else|for|while|import|export|class|async|await|try|catch)\b/g, '<span class="code-keyword">$1</span>')
        .replace(/\b(\d+)\b/g, '<span class="code-number">$1</span>')
        .replace(/([{}()\[\]])/g, '<span class="code-bracket">$1</span>');
    editor.innerHTML = rawCode;
    restoreCaretPosition(editor, caretOffset);
    isColoringCode = false;
}

function restoreCaretPosition(container, offset) {
    const sel = window.getSelection();
    const range = document.createRange();
    let currentOffset = 0;
    let found = false;
    function traverse(node) {
        if (found) return;
        if (node.nodeType === Node.TEXT_NODE) {
            const nextOffset = currentOffset + node.length;
            if (offset <= nextOffset) {
                range.setStart(node, Math.max(0, offset - currentOffset));
                range.collapse(true);
                found = true;
            }
            currentOffset = nextOffset;
        } else {
            for (let i = 0; i < node.childNodes.length; i++) {
                traverse(node.childNodes[i]);
            }
        }
    }
    traverse(container);
    if (found) {
        sel.removeAllRanges();
        sel.addRange(range);
    }
}
