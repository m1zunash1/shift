const DICT_KEYS = ['kobuta', 'general', 'item', 'roma', 'english'];

const JA_SEION = Array.from('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん');
const JA_DAKU = Array.from('がぎぐげござじずぜぞだぢづでど');
const JA_BA = Array.from('ばびぶべぼ');
const JA_PA = Array.from('ぱぴぷぺぽ');
const EN_ALPHA = Array.from('abcdefghijklmnopqrstuvwxyz');

const sourceInputEl = document.getElementById('sourceInput');
const minShiftEl = document.getElementById('minShift');
const maxShiftEl = document.getElementById('maxShift');
const searchBtn = document.getElementById('searchBtn');
const errorBoxEl = document.getElementById('errorBox');
const regexViewEl = document.getElementById('regexView');
const summaryEl = document.getElementById('summary');
const resultsEl = document.getElementById('results');

const state = {
  dicts: {},
};

function normalizeWord(s) {
  return String(s || '').normalize('NFKC').trim().toLowerCase();
}

function parseDictionary(text) {
  const out = [];
  const seen = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const w = normalizeWord(raw);
    if (!w || seen.has(w)) {
      continue;
    }
    seen.add(w);
    out.push(w);
  }
  return out;
}

function loadDictionaries() {
  if (typeof EMBEDDED_DICT_TEXT !== 'object' || EMBEDDED_DICT_TEXT === null) {
    throw new Error('内蔵辞書データが見つかりません。dict-data.js を確認してください。');
  }
  for (const key of DICT_KEYS) {
    const text = EMBEDDED_DICT_TEXT[key];
    if (typeof text !== 'string') {
      throw new Error(`辞書 ${key} が見つかりません。`);
    }
    state.dicts[key] = parseDictionary(text);
  }
}

function selectedDictValues() {
  return Array.from(document.querySelectorAll('input[name="dict"]:checked')).map((el) => el.value);
}

function mergeWords(dictIds) {
  const out = [];
  const seen = new Set();
  for (const id of dictIds) {
    const words = state.dicts[id] || [];
    for (const w of words) {
      if (seen.has(w)) {
        continue;
      }
      seen.add(w);
      out.push(w);
    }
  }
  return out;
}

function shiftCandidatesForChar(ch, minShift, maxShift) {
  const groups = [JA_SEION, JA_DAKU, JA_BA, JA_PA, EN_ALPHA];
  for (const group of groups) {
    const idx = group.indexOf(ch);
    if (idx === -1) {
      continue;
    }
    const cand = [];
    for (let s = minShift; s <= maxShift; s += 1) {
      const ni = idx + s;
      if (ni < 0 || ni >= group.length) {
        continue;
      }
      cand.push(group[ni]);
    }
    if (cand.length === 0) {
      return [ch];
    }
    return [...new Set(cand)];
  }
  // シフト対象外文字（長音・小文字など）は固定
  return [ch];
}

function escapeClassChar(ch) {
  return ch.replaceAll('\\', '\\\\').replaceAll('-', '\\-').replaceAll(']', '\\]');
}

function buildRegexAndSets(input, minShift, maxShift) {
  const chars = Array.from(input);
  const classes = [];
  const sets = [];
  for (const ch of chars) {
    const cand = shiftCandidatesForChar(ch, minShift, maxShift);
    sets.push(new Set(cand));
    classes.push(`[${cand.map(escapeClassChar).join('')}]`);
  }
  return {
    regexText: `^${classes.join('')}$`,
    sets,
    length: chars.length,
  };
}

function matchWord(word, sets, expectedLen) {
  const chars = Array.from(word);
  if (chars.length !== expectedLen) {
    return false;
  }
  for (let i = 0; i < chars.length; i += 1) {
    if (!sets[i].has(chars[i])) {
      return false;
    }
  }
  return true;
}

function setError(msg) {
  errorBoxEl.textContent = msg || '';
}

function renderResults(words) {
  if (words.length === 0) {
    resultsEl.innerHTML = '<div class="word-row">ヒットなし</div>';
    return;
  }
  const frag = document.createDocumentFragment();
  for (const w of words) {
    const div = document.createElement('div');
    div.className = 'word-row';
    div.textContent = w;
    frag.appendChild(div);
  }
  resultsEl.replaceChildren(frag);
}

function runSearch() {
  setError('');

  const input = normalizeWord(sourceInputEl.value);
  const minShift = Number(minShiftEl.value);
  const maxShift = Number(maxShiftEl.value);
  const dictIds = selectedDictValues();

  if (!input) {
    setError('文字列を入力してください。');
    return;
  }
  if (!Number.isInteger(minShift) || !Number.isInteger(maxShift)) {
    setError('範囲は整数で入力してください。');
    return;
  }
  if (minShift > maxShift) {
    setError('範囲は最小 <= 最大にしてください。');
    return;
  }
  if (dictIds.length === 0) {
    setError('辞書を1つ以上選択してください。');
    return;
  }

  const { regexText, sets, length } = buildRegexAndSets(input, minShift, maxShift);
  regexViewEl.textContent = regexText;

  const words = mergeWords(dictIds);
  const hits = words.filter((w) => matchWord(w, sets, length)).sort((a, b) => a.localeCompare(b, 'ja'));

  summaryEl.textContent = `ヒット件数: ${hits.length}`;
  renderResults(hits);
}

function init() {
  try {
    loadDictionaries();
  } catch (err) {
    setError(err.message || String(err));
    searchBtn.disabled = true;
    return;
  }

  searchBtn.addEventListener('click', runSearch);
  sourceInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      runSearch();
    }
  });
}

init();
