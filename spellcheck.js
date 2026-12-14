/* ============================================================================
   DRAFT ROOM — BILINGUAL SPELLCHECK ENGINE & MULTI-SUGGESTION POPUP CONTROLLER
   ============================================================================ */

const LEX = window.DRAFTROOM_LEXICON || {
    enMarkers: new Set(), esMarkers: new Set(),
    en: new Set(), es: new Set(),
    enArray: [], esArray: [],
    enTypos: {}, esTypos: {}
};

// Uncensored English & Spanish profanity, slang, contractions, and modern everyday terms
const UNCENSORED_EXTRA_WORDS = new Set([
    // English profanity & raw slang
    "fuck", "fucked", "fucker", "fuckers", "fucking", "fuckin", "fucks", "motherfucker", "motherfuckers", "motherfucking",
    "shit", "shits", "shitty", "shitting", "bullshit", "horseshit", "dipshit", "apeshit",
    "ass", "asses", "asshole", "assholes", "dumbass", "badass", "jackass", "smartass",
    "bitch", "bitches", "bitching", "bitchy", "sonofabitch",
    "nigga", "niggas", "nigger", "niggers", "fag", "fags", "faggot", "faggots",
    "dick", "dicks", "dickhead", "cock", "cocks", "cocksucker", "pussy", "pussies", "cunt", "cunts",
    "damn", "damned", "dammit", "goddamn", "hell", "piss", "pissed", "pissing",
    "slut", "sluts", "slutty", "whore", "whores", "hoe", "hoes", "thot", "thots",
    "bastard", "bastards", "crap", "crappy", "douche", "douchebag", "retard", "retarded",
    "bro", "bruh", "homie", "homies", "dawg", "yo", "nah", "yeah", "yep", "nope", "yall", "ain't", "aint",

    // Spanish profanity & raw slang
    "puto", "putos", "puta", "putas", "putazo", "putiza", "madre", "desmadre", "valemadre",
    "cabron", "cabrón", "cabrones", "cabrona", "pendejo", "pendejos", "pendeja", "pendejada", "pendejadas",
    "verga", "vergas", "vergazo", "alv", "alvv", "chingar", "chinga", "chingado", "chingada", "chingaderas", "chingón", "chingon",
    "mierda", "mierdas", "culo", "culos", "culero", "culeros", "culera",
    "joder", "jodido", "jodida", "coño", "carajo", "marica", "maricon", "maricón", "maricones", "joto", "jotos",
    "mamon", "mamón", "mamona", "mamada", "mamadas", "mames", "no mames", "wey", "weyes", "guey", "güey", "neta", "chido", "chida",

    // Common everyday & digital words
    "chat", "chats", "chatted", "chatting", "friction", "billi", "billes", "demo", "demos",
    "scam", "scams", "scammed", "scammer", "scammers", "scamming",
    "nude", "nudes", "gullible", "polish", "polishing", "polished",
    "vibe", "vibes", "coded", "coding", "gmail", "gmails", "screenshot", "screenshots",
    "influencer", "influencers", "paypal", "venmo", "cashapp", "zelle", "crypto", "tiktok", "youtube", "instagram", "facebook",
    "okay", "ok", "gonna", "wanna", "gotta", "kinda", "sorta", "idk", "tbh", "rn", "af", "asf", "lmao", "lmfao", "lol", "wtf", "stfu",
    "brought", "bought", "thought", "through", "though", "enough", "tough", "rough"
]);

// High-confidence common English & Spanish typos
const EXTRA_TYPOS = {
    "porblem": ["problem"],
    "problme": ["problem"],
    "brught": ["brought", "bought"],
    "recieve": ["receive"],
    "beleive": ["believe"],
    "seperate": ["separate"],
    "definately": ["definitely"],
    "occured": ["occurred"],
    "untill": ["until"],
    "wich": ["which"],
    "thier": ["their"],
    "teh": ["the"],
    "becuase": ["because"],
    "beacuse": ["because"],
    "alot": ["a lot"],
    "tommorow": ["tomorrow"],
    "wierd": ["weird"],
    "freind": ["friend"],
    "freinds": ["friends"],
    "busines": ["business"],
    "bussiness": ["business"],
    "markting": ["marketing"],
    "marketting": ["marketing"],
    "realisticaly": ["realistically"],
    "actualy": ["actually"],
    "basicly": ["basically"],
    "probly": ["probably"],
    "sells": ["sales"]
};

function levenshteinDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
        }
    }
    return matrix[a.length][b.length];
}

function matchCasePattern(original, suggestion) {
    if (original === original.toUpperCase() && original.length > 1) return suggestion.toUpperCase();
    if (original[0] === original[0].toUpperCase()) return suggestion.charAt(0).toUpperCase() + suggestion.slice(1);
    return suggestion;
}

function isKnownEnglishWord(lower) {
    if (LEX.en.has(lower) || UNCENSORED_EXTRA_WORDS.has(lower)) return true;

    if (/^[a-z]+'(s|t|re|ve|ll|d|m)$/.test(lower)) {
        const base = lower.split("'")[0];
        const validPronounsAndAux = [
            "i", "you", "he", "she", "it", "we", "they", "who", "what", "where", "when", "why", "how",
            "that", "there", "here", "let", "can", "don", "won", "isn", "aren", "wasn", "weren",
            "hasn", "haven", "hadn", "doesn", "didn", "wouldn", "couldn", "shouldn", "mustn", "ain"
        ];
        if (LEX.en.has(base) || UNCENSORED_EXTRA_WORDS.has(base) || validPronounsAndAux.includes(base)) {
            return true;
        }
    }

    const rules = [
        [/ies$/, 'y'], [/ied$/, 'y'], [/s$/, ''], [/es$/, ''], [/ed$/, ''], [/ed$/, 'e'],
        [/ing$/, ''], [/ing$/, 'e'], [/er$/, ''], [/er$/, 'e'], [/est$/, ''], [/est$/, 'e'],
        [/ly$/, ''], [/ness$/, ''], [/ment$/, ''], [/less$/, ''], [/ful$/, ''], [/able$/, ''], [/able$/, 'e'],
        [/tion$/, 'te'], [/ation$/, 'e'], [/ally$/, 'al']
    ];
    for (const [regex, rep] of rules) {
        if (regex.test(lower)) {
            const stem = lower.replace(regex, rep);
            const undoubled = stem.replace(/([bcdfghjklmnpqrstvwxyz])\1$/, '$1');
            if ((stem.length >= 2 && (LEX.en.has(stem) || UNCENSORED_EXTRA_WORDS.has(stem))) ||
                (undoubled.length >= 2 && (LEX.en.has(undoubled) || UNCENSORED_EXTRA_WORDS.has(undoubled)))) {
                return true;
            }
        }
    }
    return false;
}

function isKnownSpanishWord(lower) {
    if (LEX.es.has(lower) || UNCENSORED_EXTRA_WORDS.has(lower)) return true;
    const rules = [
        [/es$/, ''], [/s$/, ''], [/mente$/, ''], [/mente$/, 'o'], [/ando$/, 'ar'], [/iendo$/, 'er'], [/iendo$/, 'ir'],
        [/ado$/, 'ar'], [/ada$/, 'ar'], [/ados$/, 'ar'], [/adas$/, 'ar'], [/ido$/, 'er'], [/ido$/, 'ir'], [/ida$/, 'er'], [/ida$/, 'ir'],
        [/ción$/, 'r'], [/ciones$/, 'r'], [/dad$/, ''], [/dades$/, '']
    ];
    for (const [regex, rep] of rules) {
        if (regex.test(lower)) {
            const stem = lower.replace(regex, rep);
            if (stem.length >= 3 && (LEX.es.has(stem) || UNCENSORED_EXTRA_WORDS.has(stem))) return true;
        }
    }
    return false;
}

function detectContextLanguage(lineText, fullDraftText) {
    const tokenize = (txt) => (txt.toLowerCase().match(/[a-záéíóúüñ]+/g) || []);
    let enScore = 0, esScore = 0;

    for (const t of tokenize(lineText)) {
        if (/[áéíóúüñ]/.test(t)) esScore += 3;
        if (LEX.enMarkers.has(t)) enScore += 2;
        if (LEX.esMarkers.has(t)) esScore += 2;
        if (isKnownEnglishWord(t) && !isKnownSpanishWord(t)) enScore += 1;
        if (isKnownSpanishWord(t) && !isKnownEnglishWord(t)) esScore += 1;
    }
    if (enScore === 0 && esScore === 0 && fullDraftText) {
        for (const t of tokenize(fullDraftText).slice(0, 80)) {
            if (/[áéíóúüñ]/.test(t)) esScore += 3;
            if (LEX.enMarkers.has(t)) enScore += 2;
            if (LEX.esMarkers.has(t)) esScore += 2;
        }
    }
    return esScore > enScore ? 'es' : 'en';
}

function collectBestCandidates(lower, wordList) {
    const matches = [];
    const seen = new Set();

    for (let i = 0; i < wordList.length; i++) {
        const cand = wordList[i];
        if (seen.has(cand)) continue;
        if (Math.abs(cand.length - lower.length) > 1 || cand[0] !== lower[0]) continue;
        if (levenshteinDistance(lower, cand) === 1) {
            seen.add(cand);
            // Rank higher if first 2 letters and last letter match the writer's input
            let score = 0;
            if (cand[1] === lower[1]) score += 2;
            if (cand[cand.length - 1] === lower[lower.length - 1]) score += 1;
            matches.push({ word: cand, score });
        }
    }

    matches.sort((a, b) => b.score - a.score);
    return matches.slice(0, 3).map(m => m.word);
}

// Returns an array of 1–3 plausible suggestions, or null if the word is valid
function evaluateWordSpelling(rawWord, lineText = '', fullDraftText = '') {
    if (rawWord.length <= 2 || /\d/.test(rawWord)) return null;
    if (rawWord === rawWord.toUpperCase() && rawWord.length >= 2) return null;

    const lower = rawWord.toLowerCase();
    if ((draftIntentionalWords[lower] || 0) >= 2) return null;
    if (isKnownEnglishWord(lower) || isKnownSpanishWord(lower)) return null;

    if (EXTRA_TYPOS[lower]) {
        return EXTRA_TYPOS[lower].map(s => matchCasePattern(rawWord, s));
    }

    const lang = detectContextLanguage(lineText, fullDraftText);
    if (lang === 'en') {
        if (LEX.enTypos[lower]) {
            const extra = lower.length >= 6 ? collectBestCandidates(lower, LEX.enArray) : [];
            const merged = Array.from(new Set([LEX.enTypos[lower], ...extra])).slice(0, 3);
            return merged.map(s => matchCasePattern(rawWord, s));
        }
        if (lower.length >= 6) {
            const cands = collectBestCandidates(lower, LEX.enArray);
            if (cands.length > 0) return cands.map(s => matchCasePattern(rawWord, s));
        }
    } else {
        if (LEX.esTypos[lower]) {
            const extra = lower.length >= 6 ? collectBestCandidates(lower, LEX.esArray) : [];
            const merged = Array.from(new Set([LEX.esTypos[lower], ...extra])).slice(0, 3);
            return merged.map(s => matchCasePattern(rawWord, s));
        }
        if (lower.length >= 6) {
            const cands = collectBestCandidates(lower, LEX.esArray);
            if (cands.length > 0) return cands.map(s => matchCasePattern(rawWord, s));
        }
    }
    return null;
}

function insertCaretBookmark(targetRoot) {
    const sel = window.getSelection();
    if (!sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!targetRoot.contains(range.startContainer)) return null;

    const marker = document.createElement('span');
    marker.setAttribute('data-caret-bookmark', 'true');
    marker.textContent = '\u200B';

    const collapsed = range.cloneRange();
    collapsed.collapse(true);
    collapsed.insertNode(marker);
    return marker;
}

function restoreCaretBookmark(targetRoot) {
    const marker = targetRoot.querySelector('span[data-caret-bookmark="true"]');
    if (!marker) return;

    const parent = marker.parentNode;
    const nextSib = marker.nextSibling;
    const prevSib = marker.previousSibling;
    marker.remove();

    const sel = window.getSelection();
    const range = document.createRange();

    if (prevSib && prevSib.nodeType === Node.TEXT_NODE) {
        range.setStart(prevSib, prevSib.length);
    } else if (nextSib && nextSib.nodeType === Node.TEXT_NODE) {
        range.setStart(nextSib, 0);
    } else if (parent) {
        const index = nextSib ? Array.prototype.indexOf.call(parent.childNodes, nextSib) : parent.childNodes.length;
        range.setStart(parent, index);
    }

    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
}

function runNativeSpellcheck(targetRoot) {
    if (!targetRoot || currentMode === 'Code') return;

    const fullText = targetRoot.innerText || '';
    const allTokens = fullText.match(/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ']+/g) || [];
    const occurrenceMap = {};
    for (const tok of allTokens) {
        const lw = tok.toLowerCase();
        occurrenceMap[lw] = (occurrenceMap[lw] || 0) + 1;
    }
    for (const [lw, count] of Object.entries(occurrenceMap)) {
        if (count >= 2 && !isKnownEnglishWord(lw) && !isKnownSpanishWord(lw) && !LEX.enTypos[lw] && !LEX.esTypos[lw] && !EXTRA_TYPOS[lw]) {
            draftIntentionalWords[lw] = Math.max(draftIntentionalWords[lw] || 0, count);
        }
    }

    const isFocusedInside = targetRoot.contains(document.activeElement) || document.activeElement === targetRoot;
    const bookmark = isFocusedInside ? insertCaretBookmark(targetRoot) : null;

    targetRoot.querySelectorAll('.spell-error').forEach(span => {
        span.replaceWith(document.createTextNode(span.textContent));
    });

    const walker = document.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent || parent.closest('.section-tag') || parent.hasAttribute('data-caret-bookmark')) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) textNodes.push(current);

    for (const textNode of textNodes) {
        const text = textNode.nodeValue;
        const parentBlock = textNode.parentElement ? (textNode.parentElement.closest('div') || targetRoot) : targetRoot;
        const lineText = parentBlock.innerText || text;
        const isTouchingCaretAtEnd = bookmark && textNode.nextSibling === bookmark;

        const wordRegex = /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ']+/g;
        let match, lastIndex = 0, replaced = false;
        const frag = document.createDocumentFragment();

        while ((match = wordRegex.exec(text)) !== null) {
            const word = match[0];
            const start = match.index;
            const end = start + word.length;
            const skipCurrentWord = isTouchingCaretAtEnd && end === text.length;
            const suggestions = skipCurrentWord ? null : evaluateWordSpelling(word, lineText, fullText);

            if (suggestions && suggestions.length > 0) {
                if (start > lastIndex) frag.appendChild(document.createTextNode(text.slice(lastIndex, start)));
                const span = document.createElement('span');
                span.className = 'spell-error';
                span.setAttribute('data-suggestions', JSON.stringify(suggestions));
                span.setAttribute('data-suggestion', suggestions[0]);
                span.textContent = word;
                frag.appendChild(span);
                lastIndex = end;
                replaced = true;
            }
        }

        if (replaced) {
            if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.slice(lastIndex)));
            textNode.parentNode.replaceChild(frag, textNode);
        }
    }

    if (bookmark) restoreCaretBookmark(targetRoot);
    targetRoot.normalize();
    if (currentMode === 'Lyrics') updateLyricsTelemetry();
}

function scheduleSpellcheck(targetRoot) {
    clearTimeout(spellcheckTimeout);
    spellcheckTimeout = setTimeout(() => {
        runNativeSpellcheck(targetRoot);
    }, 450);
}

function stripSpellcheckMarkup(htmlString) {
    const temp = document.createElement('div');
    temp.innerHTML = htmlString;
    temp.querySelectorAll('.spell-error').forEach(span => span.replaceWith(document.createTextNode(span.textContent)));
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

function applyChosenCorrection(correctedWord) {
    if (!activeSpellTarget) return;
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
    if (parentContainer) runNativeSpellcheck(parentContainer);
    triggerAutosave();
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

            let suggestions = [];
            try {
                suggestions = JSON.parse(spellSpan.getAttribute('data-suggestions') || '[]');
            } catch (_) {}
            if (!suggestions.length) {
                suggestions = [spellSpan.getAttribute('data-suggestion') || spellSpan.textContent];
            }

            // Rebuild popup rows dynamically to display 1–3 plausible suggestions + Ignore
            spellcheckPopup.innerHTML = `<div class="spell-popup-header">Did you mean:</div>`;
            suggestions.forEach(wordOption => {
                const row = document.createElement('div');
                row.className = 'spell-popup-suggestion';
                row.textContent = wordOption;
                row.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    applyChosenCorrection(wordOption);
                });
                spellcheckPopup.appendChild(row);
            });

            const divider = document.createElement('div');
            divider.className = 'spell-popup-divider';
            spellcheckPopup.appendChild(divider);

            const ignoreRow = document.createElement('div');
            ignoreRow.className = 'spell-popup-ignore';
            ignoreRow.textContent = 'Ignore';
            ignoreRow.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (!activeSpellTarget) return;
                const lowerKey = activeSpellTarget.textContent.trim().toLowerCase();
                const parentContainer = activeSpellTarget.closest('#editor') || activeSpellTarget.closest('.av-cell');
                draftIntentionalWords[lowerKey] = (draftIntentionalWords[lowerKey] || 0) + 1;

                activeSpellTarget.parentNode.replaceChild(document.createTextNode(activeSpellTarget.textContent), activeSpellTarget);
                closeSpellcheckPopup();

                if (draftIntentionalWords[lowerKey] >= 2 && parentContainer) runNativeSpellcheck(parentContainer);
                if (currentMode === 'Lyrics') updateLyricsTelemetry();
                triggerAutosave();
            });
            spellcheckPopup.appendChild(ignoreRow);

            const wordRect = spellSpan.getBoundingClientRect();
            spellcheckPopup.style.display = 'block';
            const popupWidth = spellcheckPopup.offsetWidth || 195;
            spellcheckPopup.style.left = `${Math.min(window.innerWidth - popupWidth - 16, Math.max(16, wordRect.left))}px`;
            spellcheckPopup.style.top = `${wordRect.bottom + 6}px`;
        }
    }, true);

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#spellcheckPopup')) closeSpellcheckPopup();
    });
}
