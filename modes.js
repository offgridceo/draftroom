/* ============================================================================
   DRAFT ROOM — WORKSPACE MODE ENGINES (LYRICS, A/V, SCREENPLAY, RANDOM, CODE)
   ============================================================================ */

const VALID_COMMANDS = ['/verse', '/chorus', '/hook', '/bridge', '/intro', '/outro', '/pre-chorus'];

function countWordSyllables(word) {
    const clean = word.toLowerCase().replace(/[^a-záéíóúüñ]/g, '');
    if (!clean) return 0;
    if (clean.length <= 2) return 1;

    const hasSpanishChars = /[áéíóúüñ]/.test(clean);

    if (hasSpanishChars) {
        const stripped = clean.replace(/qu(?=[eiéí])/g, 'k').replace(/gu(?=[eiéí])/g, 'g');
        const groups = stripped.match(/[aeiouáéíóúü]+/g);
        if (!groups) return 1;
        let total = 0;
        for (const g of groups) {
            const strongs = g.match(/[aeoáéóíú]/g);
            total += strongs && strongs.length > 1 ? strongs.length : 1;
        }
        return Math.max(1, total);
    } else {
        let w = clean;
        w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
        w = w.replace(/^y/, '');
        const matches = w.match(/[aeiouy]{1,2}/g);
        return matches ? Math.max(1, matches.length) : 1;
    }
}

function analyzeLineMetrics(text) {
    const words = text.trim().split(/\s+/).filter(token => /[a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ]/.test(token));
    const wordCount = words.length;
    let syllableCount = 0;
    for (const w of words) {
        syllableCount += countWordSyllables(w);
    }
    return { wordCount, syllableCount };
}

function normalizeLyricsLineBlocks() {
    const targetEditor = document.getElementById('editor');
    if (!targetEditor) return;

    const childNodes = Array.from(targetEditor.childNodes);
    for (const node of childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.textContent.length > 0) {
                const sel = window.getSelection();
                const isCaretHere = sel.rangeCount && sel.getRangeAt(0).startContainer === node;
                const offset = isCaretHere ? sel.getRangeAt(0).startOffset : 0;

                const wrapper = document.createElement('div');
                node.parentNode.insertBefore(wrapper, node);
                wrapper.appendChild(node);

                if (isCaretHere) {
                    const r = document.createRange();
                    r.setStart(node, offset);
                    r.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(r);
                }
            } else {
                node.remove();
            }
        }
    }
}

let isUpdatingLyrics = false;

function updateLyricsTelemetry() {
    const targetEditor = document.getElementById('editor');
    if (!targetEditor || !targetEditor.classList.contains('mode-lyrics')) return;
    if (isUpdatingLyrics) return;
    isUpdatingLyrics = true;

    try {
        normalizeLyricsLineBlocks();

        let barIndex = 0;
        const rows = targetEditor.querySelectorAll(':scope > div');

        rows.forEach(row => {
            if (row.querySelector('.section-tag')) {
                row.removeAttribute('data-bar-num');
                row.removeAttribute('data-bar-meta');
                return;
            }

            const rawText = (row.textContent || '').replace(/[\u200B\u00A0\n\r]/g, '').trim();

            if (rawText.length === 0) {
                row.removeAttribute('data-bar-num');
                row.removeAttribute('data-bar-meta');
                return;
            }

            barIndex++;
            const { wordCount, syllableCount } = analyzeLineMetrics(rawText);
            const barStr = String(barIndex);
            const metaStr = `(W:${wordCount}, S:${syllableCount})`;

            if (row.getAttribute('data-bar-num') !== barStr) {
                row.setAttribute('data-bar-num', barStr);
            }
            if (row.getAttribute('data-bar-meta') !== metaStr) {
                row.setAttribute('data-bar-meta', metaStr);
            }
        });
    } finally {
        isUpdatingLyrics = false;
    }
}

function attachLyricsEngine() {
    const ed = document.getElementById('editor');
    if (!ed || ed.dataset.lyricsEngineAttached) return;
    ed.dataset.lyricsEngineAttached = 'true';

    const syncNow = () => {
        if (ed.classList.contains('mode-lyrics')) {
            updateLyricsTelemetry();
        }
    };

    ed.addEventListener('input', syncNow);
    ed.addEventListener('keyup', syncNow);

    const observer = new MutationObserver(() => {
        if (!isUpdatingLyrics) syncNow();
    });
    observer.observe(ed, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['data-bar-num', 'data-bar-meta']
    });

    syncNow();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachLyricsEngine);
} else {
    attachLyricsEngine();
}

function processSlashCommands() {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const lines = editor.innerText.split('\n');

    for (let i = 0; i < lines.length; i++) {
        let currentLineText = lines[i].trim();

        if (VALID_COMMANDS.includes(currentLineText.toLowerCase())) {
            const matchedTag = currentLineText.substring(1).toUpperCase();
            const range = selection.getRangeAt(0);
            const textNode = range.startContainer;
            
            if (textNode.nodeType === Node.TEXT_NODE) {
                const rawStringValue = textNode.nodeValue;
                for (let command of VALID_COMMANDS) {
                    if (rawStringValue.toLowerCase().includes(command)) {
                        textNode.nodeValue = ''; 
                        const tagHtml = `<span class="section-tag" contenteditable="false">[${matchedTag}]</span><div><br></div>`;
                        document.execCommand('insertHTML', false, tagHtml);
                        updateLyricsTelemetry();
                        triggerAutosave();
                        return;
                    }
                }
            }
        }
    }
}

function handleScreenplayFormatting() {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    let containerElement = selection.getRangeAt(0).startContainer;
    while (containerElement.nodeType !== Node.ELEMENT_NODE) {
        containerElement = containerElement.parentNode;
    }

    const currentMargin = containerElement.style.marginLeft;

    if (currentMargin === '' || currentMargin === '0px') {
        containerElement.style.marginLeft = '40%';
        containerElement.style.marginRight = '10%';
        containerElement.style.textTransform = 'uppercase';
    } else if (currentMargin === '40%') {
        containerElement.style.marginLeft = '20%';
        containerElement.style.marginRight = '20%';
        containerElement.style.textTransform = 'none';
    } else if (currentMargin === '20%') {
        containerElement.style.marginLeft = '0px';
        containerElement.style.marginRight = '0px';
        containerElement.style.textTransform = 'uppercase';
    }
    triggerAutosave();
}

function addAVRow() {
    const newRow = document.createElement('div');
    newRow.className = 'av-row';
    newRow.innerHTML = `
        <div class="av-cell" contenteditable="true" spellcheck="false"></div>
        <div class="av-cell" contenteditable="true" spellcheck="false"></div>
    `;
    avRowsWrapper.appendChild(newRow);
    triggerAutosave();
}

function processSyntaxHighlighting() {
    isColoringCode = true;
    const currentSelection = window.getSelection();
    if (!currentSelection.rangeCount) { isColoringCode = false; return; }

    const savedCaretOffset = getCaretCharacterOffsetWithin(editor);
    let rawCodeString = editor.innerText;

    rawCodeString = rawCodeString.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const keywordRegex = /\b(const|let|var|function|return|class|extends|if|else|for|while|switch|case|break|import|export|from|new|this|async|await)\b/g;
    const stringRegex = /(["'`])(.*?)\1/g;
    const numberRegex = /\b(\d+)\b/g;
    const functionRegex = /\b([a-zA-Z_]\w*)(?=\()/g;
    const commentRegex = /(\/\/.*)/g;
    const bracketRegex = /([{}()\[\]])/g;

    let compiledHtml = rawCodeString
        .replace(bracketRegex, '<span class="code-bracket">$1</span>')
        .replace(keywordRegex, '<span class="code-keyword">$1</span>')
        .replace(numberRegex, '<span class="code-number">$1</span>')
        .replace(functionRegex, '<span class="code-function">$1</span>')
        .replace(stringRegex, '<span class="code-string">$1$2$1</span>')
        .replace(commentRegex, '<span class="code-comment">$1</span>');

    editor.innerHTML = compiledHtml;

    setCaretPositionWithin(editor, savedCaretOffset);
    isColoringCode = false;
}

function getCaretCharacterOffsetWithin(element) {
    let caretOffset = 0;
    const doc = element.ownerDocument || element.document;
    const win = doc.defaultView || doc.parentWindow;
    const sel = win.getSelection();
    if (sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const preCaretRange = range.cloneRange();
        preCaretRange.selectNodeContents(element);
        preCaretRange.setEnd(range.endContainer, range.endOffset);
        caretOffset = preCaretRange.toString().length;
    }
    return caretOffset;
}

function setCaretPositionWithin(element, offset) {
    let charIndex = 0;
    const range = document.createRange();
    range.setStart(element, 0);
    range.collapse(true);
    
    const nodeQueue = [element];
    let currentNode;
    let found = false;

    while (nodeQueue.length > 0 && !found) {
        currentNode = nodeQueue.shift();
        if (currentNode.nodeType === 3) {
            const nextCharIndex = charIndex + currentNode.length;
            if (offset >= charIndex && offset <= nextCharIndex) {
                range.setStart(currentNode, offset - charIndex);
                range.collapse(true);
                found = true;
            }
            charIndex = nextCharIndex;
        } else {
            let i = currentNode.childNodes.length;
            while (i--) {
                nodeQueue.unshift(currentNode.childNodes[i]);
            }
        }
    }

    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
}

function triggerNewDraftFlow() {
    const rawChoice = prompt("Select dynamic blueprint layout structure type:\n1 = Lyrics\n2 = A/V\n3 = Screenplay\n4 = Random\n5 = Code", "1");
    if (rawChoice === null) return;

    let targetMode = "Lyrics";
    if (rawChoice === "2") targetMode = "A/V";
    else if (rawChoice === "3") targetMode = "Screenplay";
    else if (rawChoice === "4") targetMode = "Random";
    else if (rawChoice === "5") targetMode = "Code";

    activeDraftId = null; 
    currentMode = targetMode;
    draftIntentionalWords = {};

    executeCanvasResetLayout(targetMode);
}

function executeCanvasResetLayout(selectedMode) {
    editor.className = 'editor-paper';
    editor.style.display = 'block';
    editor.style.minHeight = '1056px';
    avContainer.style.display = 'none';

    const storedTheme = JSON.parse(localStorage.getItem(STORAGE_KEYS.Theme) || '{}');
    document.documentElement.style.setProperty('--bg-color', storedTheme.bg || '#121214');
    document.documentElement.style.setProperty('--text-color', storedTheme.text || '#e2e8f0');

    if (selectedMode === 'Lyrics') {
        editor.classList.add('mode-lyrics');
        editor.innerHTML = '<div><br></div>';
        updateLyricsTelemetry();
    } else if (selectedMode === 'A/V') {
        editor.style.display = 'none';
        avContainer.style.display = 'flex';
        avRowsWrapper.innerHTML = '';
        addAVRow();
    } else if (selectedMode === 'Screenplay') {
        editor.classList.add('mode-screenplay');
        editor.innerHTML = '<div>INT. SCENE HEADLINE - DAY</div><div></div>';
    } else if (selectedMode === 'Random') {
        editor.classList.add('mode-random');
        editor.innerHTML = '<div></div>';
    } else if (selectedMode === 'Code') {
        editor.classList.add('mode-code');
        editor.innerHTML = '<div></div>';
    }

    editorContainer.scrollTop = 0;
    updateHeaderModeIndicator();
    syncPaginationMetrics();
    saveContent(selectedMode);
}

function switchMode(selectedMode) {
    saveContent(currentMode);
    currentMode = selectedMode;
    activeDraftId = null;
    draftIntentionalWords = {};

    editor.className = 'editor-paper';
    editor.style.display = 'block';
    editor.style.minHeight = '1056px';
    avContainer.style.display = 'none';

    const storedTheme = JSON.parse(localStorage.getItem(STORAGE_KEYS.Theme) || '{}');
    document.documentElement.style.setProperty('--bg-color', storedTheme.bg || '#121214');
    document.documentElement.style.setProperty('--text-color', storedTheme.text || '#e2e8f0');

    if (selectedMode === 'Lyrics') {
        editor.classList.add('mode-lyrics');
        loadContent('Lyrics');
        updateLyricsTelemetry();
    } else if (selectedMode === 'A/V') {
        editor.style.display = 'none';
        avContainer.style.display = 'flex';
        loadContent('A/V');
    } else if (selectedMode === 'Screenplay') {
        editor.classList.add('mode-screenplay');
        loadContent('Screenplay');
    } else if (selectedMode === 'Random') {
        editor.classList.add('mode-random');
        loadContent('Random');
    } else if (selectedMode === 'Code') {
        editor.classList.add('mode-code');
        loadContent('Code');
        processSyntaxHighlighting();
    }
    updateHeaderModeIndicator();
    syncPaginationMetrics();
}
