/* ============================================================================
   DRAFT ROOM — BILINGUAL SPELLCHECK ENGINE & 3-OPTION POPUP CONTROLLER
   ============================================================================ */

const LEX = window.DRAFTROOM_LEXICON || {
    enMarkers: new Set(),
    esMarkers: new Set(),
    en: new Set(),
    es: new Set(),
    enArray: [],
    esArray: [],
    enTypos: {},
    esTypos: {}
};

function levenshteinDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }
    return matrix[a.length][b.length];
}

function matchCasePattern(original, suggestion) {
    if (original === original.toUpperCase() && original.length > 1) {
        return suggestion.toUpperCase();
    }
    if (original[0] === original[0].toUpperCase()) {
        return suggestion.charAt(0).toUpperCase() + suggestion.slice(1);
    }
    return suggestion;
}

function isKnownEnglishWord(lower) {
    if (LEX.en.has(lower)) return true;

    if (/^[a-z]+'(s|t|re|ve|ll|d|m)$/.test(lower)) {
        const base = lower.split("'")[0];
        if (LEX.en.has(base) || ["can","don","won","isn","aren","wasn","weren","hasn","haven","hadn","doesn","didn","wouldn","couldn","shouldn","ain"].includes(base)) {
            return true;
        }
    }

    const rules = [
        [/ies$/, 'y'],
        [/ied$/, 'y'],
        [/s$/, ''],
        [/es$/, ''],
        [/ed$/, ''],
        [/ed$/, 'e'],
        [/ing$/, ''],
        [/ing$/, 'e'],
        [/er$/, ''],
        [/er$/, 'e'],
        [/est$/, ''],
        [/est$/, 'e'],
        [/ly$/, ''],
        [/ness$/, ''],
        [/ment$/, ''],
        [/less$/, ''],
        [/ful$/, ''],
        [/able$/, ''],
        [/able$/, 'e'],
        [/tion$/, 'te'],
        [/ation$/, 'e']
    ];
    for (const [regex, rep] of rules) {
        if (regex.test(lower)) {
            const stem = lower.replace(regex, rep);
            const undoubled = stem.replace(/([bcdfghjklmnpqrstvwxyz])\1$/, '$1');
            if ((stem.length >= 2 && LEX.en.has(stem)) || (undoubled.length >= 2 && LEX.en.has(undoubled))) {
                return true;
            }
        }
    }
    return false;
}

function isKnownSpanishWord(lower) {
    if (LEX.es.has(lower)) return true;

    const rules = [
        [/es$/, ''],
        [/s$/, ''],
        [/mente$/, ''],
        [/mente$/, 'o'],
        [/ando$/, 'ar'],
        [/iendo$/, 'er'],
        [/iendo$/, 'ir'],
        [/ado$/, 'ar'],
        [/ada$/, 'ar'],
        [/ados$/, 'ar'],
        [/adas$/, 'ar'],
        [/ido$/, 'er'],
        [/ido$/, 'ir'],
        [/ida$/, 'er'],
        [/ida$/, 'ir'],
        [/ción$/, 'r'],
        [/ciones$/, 'r'],
        [/dad$/, ''],
        [/dades$/, '']
    ];
    for (const [regex, rep] of rules) {
        if (regex.test(lower)) {
            const stem = lower.replace(regex, rep);
            if (stem.length >= 3 && LEX.es.has(stem)) return true;
        }
    }
    return false;
}

function detectContextLanguage(lineText, fullDraftText) {
    const tokenize = (txt) => (txt.toLowerCase().match(/[a-záéíóúüñ]+/g) || []);
    const lineTokens = tokenize(lineText);

    let enScore = 0;
    let esScore = 0;

    for (const t of lineTokens) {
        if (/[áéíóúüñ]/.test(t)) esScore += 3;
        if (LEX.enMarkers.has(t)) enScore += 2;
        if (LEX.esMarkers.has(t)) esScore += 2;
        if (isKnownEnglishWord(t) && !isKnownSpanishWord(t)) enScore += 1;
        if (isKnownSpanishWord(t) && !isKnownEnglishWord(t)) esScore += 1;
    }

    if (enScore === 0 && esScore === 0 && fullDraftText) {
        const draftTokens = tokenize(fullDraftText).slice(0, 80);
        for (const t of draftTokens) {
            if (/[áéíóúüñ]/.test(t)) esScore += 3;
            if (LEX.enMarkers.has(t)) enScore += 2;
            if (LEX.esMarkers.has(t)) esScore += 2;
        }
    }

    return esScore > enScore ? 'es' : 'en';
}

function evaluateWordSpelling(rawWord, lineText = '', fullDraftText = '') {
    const lower = rawWord.toLowerCase();
    if (lower.length <= 2) return null;
    if (/\d/.test(lower)) return null;

    if ((draftIntentionalWords[lower] || 0) >= 2) return null;
    if (isKnownEnglishWord(lower) || isKnownSpanishWord(lower)) return null;

    const lang = detectContextLanguage(lineText, fullDraftText);

    if (lang === 'en') {
        if (LEX.enTypos[lower]) {
            return matchCasePattern(rawWord, LEX.enTypos[lower]);
        }
        if (lower.length >= 4) {
            let best = null;
            for (let i = 0; i < LEX.enArray.length; i++) {
                const cand = LEX.enArray[i];
                if (Math.abs(cand.length - lower.length) > 1) continue;
                if (cand[0] !== lower[0]) continue;
                if (levenshteinDistance(lower, cand) === 1) {
                    best = cand;
                    break;
                }
            }
            if (best) return matchCasePattern(rawWord, best);
        }
    } else {
        if (LEX.esTypos[lower]) {
            return matchCasePattern(rawWord, LEX.esTypos[lower]);
        }
        if (lower.length >= 4) {
            let best = null;
            for (let i = 0; i < LEX.esArray.length; i++) {
                const cand = LEX.esArray[i];
                if (Math.abs(cand.length - lower.length) > 1) continue;
                if (cand[0] !== lower[0]) continue;
                if (levenshteinDistance(lower, cand) === 1) {
                    best = cand;
                    break;
                }
            }
            if (best) return matchCasePattern(rawWord, best);
        }
    }

    return null;
}

/* Exact DOM Caret Bookmark (Preserves exact line & empty <div><br></div> positions) */
function insertCaretBookmark(targetRoot) {
    const sel = window.getSelection();
    if (!sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!targetRoot.contains(range.startContainer)) return null;

    const marker = document.createElement('span');
    marker.setAttribute('data-caret-bookmark', 'true');
    marker.style.display = 'none';

    const collapsed = range.cloneRange();
    collapsed.collapse(true);
    collapsed.insertNode(marker);
    return marker;
}

function restoreCaretBookmark(targetRoot) {
    const marker = targetRoot.querySelector('span[data-caret-bookmark="true"]');
    if (!marker) return;

    const sel = window.getSelection();
    const range = document.createRange();
    range.setStartBefore(marker);
    range.collapse(true);
    marker.remove();

    sel.removeAllRanges();
    sel.addRange(range);
}

function runNativeSpellcheck(targetRoot) {
    if (!targetRoot) return;
    if (currentMode === 'Code') return;

    const fullText = targetRoot.innerText || '';

    // Auto-whitelist any custom spelling repeated 2+ times in the same draft
    const allTokens = fullText.match(/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ']+/g) || [];
    const occurrenceMap = {};
    for (const tok of allTokens) {
        const lw = tok.toLowerCase();
        occurrenceMap[lw] = (occurrenceMap[lw] || 0) + 1;
    }
    for (const [lw, count] of Object.entries(occurrenceMap)) {
        if (count >= 2 && !isKnownEnglishWord(lw) && !isKnownSpanishWord(lw) && !LEX.enTypos[lw] && !LEX.esTypos[lw]) {
            draftIntentionalWords[lw] = Math.max(draftIntentionalWords[lw] || 0, count);
        }
    }

    // Place exact DOM bookmark at cursor before touching spans
    const isFocusedInside = targetRoot.contains(document.activeElement) || document.activeElement === targetRoot;
    const bookmark = isFocusedInside ? insertCaretBookmark(targetRoot) : null;

    // Identify the active line block so we don't underline the word currently being typed
    const activeLineBlock = bookmark ? (bookmark.parentElement.closest('div') || targetRoot) : null;

    // Unwrap existing .spell-error spans cleanly
    targetRoot.querySelectorAll('.spell-error').forEach(span => {
        span.replaceWith(document.createTextNode(span.textContent));
    });

    const walker = document.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            if (parent.closest('.section-tag')) return NodeFilter.FILTER_REJECT;
            if (parent.hasAttribute('data-caret-bookmark')) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) {
        textNodes.push(current);
    }

    for (const textNode of textNodes) {
        const text = textNode.nodeValue;
        const parentBlock = textNode.parentElement ? (textNode.parentElement.closest('div') || targetRoot) : targetRoot;
        const lineText = parentBlock.innerText || text;

        // Check if the bookmark sits immediately after this text node (user is actively typing at its end)
        const isTouchingCaretAtEnd = bookmark && textNode.nextSibling === bookmark;

        const wordRegex = /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ']+/g;
        let match;
        let lastIndex = 0;
        let replaced = false;
        const frag = document.createDocumentFragment();

        while ((match = wordRegex.exec(text)) !== null) {
            const word = match[0];
            const start = match.index;
            const end = start + word.length;

            const skipCurrentWord = isTouchingCaretAtEnd && end === text.length;
            const suggestion = skipCurrentWord ? null : evaluateWordSpelling(word, lineText, fullText);

            if (suggestion) {
                if (start > lastIndex) {
                    frag.appendChild(document.createTextNode(text.slice(lastIndex, start)));
                }
                const span = document.createElement('span');
                span.className = 'spell-error';
                span.setAttribute('data-suggestion', suggestion);
                span.textContent = word;
                frag.appendChild(span);
                lastIndex = end;
                replaced = true;
            }
        }

        if (replaced) {
            if (lastIndex < text.length) {
                frag.appendChild(document.createTextNode(text.slice(lastIndex)));
            }
            textNode.parentNode.replaceChild(frag, textNode);
        }
    }

    if (bookmark) {
        restoreCaretBookmark(targetRoot);
    }
    targetRoot.normalize();
}

function scheduleSpellcheck(targetRoot) {
    clearTimeout(spellcheckTimeout);
    spellcheckTimeout = setTimeout(() => {
        runNativeSpellcheck(targetRoot);
        if (currentMode === 'Lyrics') updateLyricsTelemetry();
    }, 450);
}

function stripSpellcheckMarkup(htmlString) {
    const temp = document.createElement('div');
    temp.innerHTML = htmlString;
    temp.querySelectorAll('.spell-error').forEach(span => {
        span.replaceWith(document.createTextNode(span.textContent));
    });
    temp.querySelectorAll('span[data-caret-bookmark]').forEach(span => span.remove());
    return temp.innerHTML;
}

function closeSpellcheckPopup() {
    spellcheckPopup.style.display = 'none';
    if (activeSpellTarget) {
        activeSpellTarget.classList.remove('active-inspect');
        activeSpellTarget = null;
    }
}

function setupSpellcheckMenu() {
    const targetCanvas = document.getElementById('editorContainer');

    targetCanvas.addEventListener('contextmenu', (e) => {
        const spellSpan = e.target.closest('.spell-error');
        if (spellSpan) {
            e.preventDefault();
            e.stopPropagation();
            contextMenu.style.display = 'none';

            closeSpellcheckPopup();
            activeSpellTarget = spellSpan;
            spellSpan.classList.add('active-inspect');

            const suggestion = spellSpan.getAttribute('data-suggestion') || spellSpan.textContent;
            spellPopupSuggestion.textContent = suggestion;

            const wordRect = spellSpan.getBoundingClientRect();
            spellcheckPopup.style.display = 'block';
            const popupWidth = spellcheckPopup.offsetWidth || 195;
            const leftPos = Math.min(window.innerWidth - popupWidth - 16, Math.max(16, wordRect.left));
            spellcheckPopup.style.left = `${leftPos}px`;
            spellcheckPopup.style.top = `${wordRect.bottom + 6}px`;
        }
    }, true);

    spellPopupSuggestion.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!activeSpellTarget) return;

        const correctedWord = spellPopupSuggestion.textContent;
        const parentContainer = activeSpellTarget.closest('#editor') || activeSpellTarget.closest('.av-cell');
        const replacementText = document.createTextNode(correctedWord);
        activeSpellTarget.parentNode.replaceChild(replacementText, activeSpellTarget);

        const sel = window.getSelection();
        const range = document.createRange();
        range.setStart(replacementText, correctedWord.length);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);

        closeSpellcheckPopup();
        if (currentMode === 'Lyrics') updateLyricsTelemetry();
        if (parentContainer) runNativeSpellcheck(parentContainer);
        triggerAutosave();
    });

    spellPopupIgnore.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!activeSpellTarget) return;

        const rawWord = activeSpellTarget.textContent.trim();
        const lowerKey = rawWord.toLowerCase();
        const parentContainer = activeSpellTarget.closest('#editor') || activeSpellTarget.closest('.av-cell');

        draftIntentionalWords[lowerKey] = (draftIntentionalWords[lowerKey] || 0) + 1;

        const cleanText = document.createTextNode(activeSpellTarget.textContent);
        activeSpellTarget.parentNode.replaceChild(cleanText, activeSpellTarget);

        closeSpellcheckPopup();

        if (draftIntentionalWords[lowerKey] >= 2 && parentContainer) {
            runNativeSpellcheck(parentContainer);
        }

        if (currentMode === 'Lyrics') updateLyricsTelemetry();
        triggerAutosave();
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#spellcheckPopup')) {
            closeSpellcheckPopup();
        }
    });
}
