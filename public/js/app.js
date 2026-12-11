import { fetchLanguages, requestTranslation } from './apiClient.js';
import {
  copyTextToClipboard,
  getMatchingVoices,
  getVoicesAsync,
  speakText,
  stopSpeaking,
} from './speechAndClipboard.js';

const elements = {
  providerSelect: document.getElementById('providerSelect'),
  sourceLang: document.getElementById('sourceLang'),
  targetLang: document.getElementById('targetLang'),
  swapBtn: document.getElementById('swapBtn'),
  sourceText: document.getElementById('sourceText'),
  translatedOutput: document.getElementById('translatedOutput'),
  translateBtn: document.getElementById('translateBtn'),
  clearBtn: document.getElementById('clearBtn'),
  copyBtn: document.getElementById('copyBtn'),
  speakSourceBtn: document.getElementById('speakSourceBtn'),
  speakTargetBtn: document.getElementById('speakTargetBtn'),
  voiceSelect: document.getElementById('voiceSelect'),
  speechRate: document.getElementById('speechRate'),
  charCount: document.getElementById('charCount'),
  providerMeta: document.getElementById('providerMeta'),
  detectedLangMeta: document.getElementById('detectedLangMeta'),
  statusBanner: document.getElementById('statusBanner'),
};

let languageCatalog = [];
let maxTextLength = 5000;
let lastTranslatedText = '';
let lastDetectedLang = '';
let activeSpeechButton = null;

function showBanner(message, type = 'error') {
  elements.statusBanner.textContent = message;
  elements.statusBanner.dataset.type = type;
  elements.statusBanner.hidden = false;
}

function hideBanner() {
  elements.statusBanner.hidden = true;
  elements.statusBanner.textContent = '';
}

function getSpeechCode(langCode) {
  const match = languageCatalog.find((item) => item.code === langCode);
  return match ? match.speechCode : langCode;
}

function populateLanguageSelects(languages, activeDefaultProvider) {
  elements.sourceLang.innerHTML = '';
  elements.targetLang.innerHTML = '';

  const autoOption = document.createElement('option');
  autoOption.value = 'auto';
  autoOption.textContent =
    activeDefaultProvider === 'mymemory'
      ? 'Auto-Detect (Google/Microsoft only)'
      : 'Auto-Detect';
  elements.sourceLang.appendChild(autoOption);

  for (const lang of languages) {
    const srcOpt = document.createElement('option');
    srcOpt.value = lang.code;
    srcOpt.textContent = lang.name;
    elements.sourceLang.appendChild(srcOpt);

    const tgtOpt = document.createElement('option');
    tgtOpt.value = lang.code;
    tgtOpt.textContent = lang.name;
    elements.targetLang.appendChild(tgtOpt);
  }

  elements.sourceLang.value = activeDefaultProvider === 'mymemory' ? 'en' : 'auto';
  elements.targetLang.value = 'es';
  updateSwapAvailability();
}

function updateSwapAvailability() {
  elements.swapBtn.disabled = elements.sourceLang.value === 'auto';
}

function updateCharCount() {
  const len = elements.sourceText.value.length;
  elements.charCount.textContent = `${len} / ${maxTextLength}`;
}

function setTranslatedState(text, { provider = '', detectedSourceLang = '' } = {}) {
  lastTranslatedText = text;
  lastDetectedLang = detectedSourceLang;

  if (!text) {
    elements.translatedOutput.textContent = 'Translation will appear here...';
    elements.translatedOutput.dataset.empty = 'true';
    elements.copyBtn.disabled = true;
    elements.speakTargetBtn.disabled = true;
    elements.providerMeta.textContent = 'Ready';
    elements.detectedLangMeta.textContent = '';
    return;
  }

  elements.translatedOutput.textContent = text;
  elements.translatedOutput.dataset.empty = 'false';
  elements.copyBtn.disabled = false;
  elements.speakTargetBtn.disabled = false;
  elements.providerMeta.textContent = provider ? `Provider: ${provider}` : 'Translated';
  elements.detectedLangMeta.textContent = detectedSourceLang
    ? `Detected source: ${detectedSourceLang}`
    : '';
}

async function handleTranslate() {
  hideBanner();
  const text = elements.sourceText.value;

  if (!text.trim()) {
    showBanner('Please enter text to translate.');
    return;
  }

  elements.translateBtn.disabled = true;
  elements.translateBtn.textContent = 'Translating...';

  try {
    const result = await requestTranslation({
      text,
      sourceLang: elements.sourceLang.value,
      targetLang: elements.targetLang.value,
      provider: elements.providerSelect.value,
    });

    setTranslatedState(result.translatedText, {
      provider: result.provider,
      detectedSourceLang: result.detectedSourceLang,
    });
  } catch (error) {
    showBanner(error.message);
  } finally {
    elements.translateBtn.disabled = false;
    elements.translateBtn.textContent = 'Translate';
  }
}

function handleSwapLanguages() {
  if (elements.sourceLang.value === 'auto') {
    return;
  }

  const prevSource = elements.sourceLang.value;
  elements.sourceLang.value = elements.targetLang.value;
  elements.targetLang.value = prevSource;

  if (lastTranslatedText) {
    elements.sourceText.value = lastTranslatedText;
    updateCharCount();
    setTranslatedState('');
  }
  refreshTargetVoices();
}

function resetSpeechButtons() {
  elements.speakSourceBtn.textContent = '🔊 Listen';
  elements.speakTargetBtn.textContent = '🔊 Listen';
  activeSpeechButton = null;
}

async function refreshTargetVoices() {
  const voices = await getVoicesAsync();
  const targetSpeechLang = getSpeechCode(elements.targetLang.value);
  const matching = getMatchingVoices(voices, targetSpeechLang);
  const prevValue = elements.voiceSelect.value;

  elements.voiceSelect.innerHTML = '';

  const autoOpt = document.createElement('option');
  autoOpt.value = '';
  autoOpt.textContent = matching.length
    ? `Auto (${matching[0].name})`
    : 'Auto (No native voice found)';
  elements.voiceSelect.appendChild(autoOpt);

  for (const voice of matching) {
    const opt = document.createElement('option');
    opt.value = voice.voiceURI;
    opt.textContent = `${voice.name} (${voice.lang})`;
    elements.voiceSelect.appendChild(opt);
  }

  if (prevValue && matching.some((v) => v.voiceURI === prevValue)) {
    elements.voiceSelect.value = prevValue;
  }
}

async function toggleSpeech({ button, text, speechLang, voiceURI = '' }) {
  hideBanner();

  if (activeSpeechButton === button) {
    stopSpeaking();
    resetSpeechButtons();
    return;
  }

  if (!text) {
    return;
  }

  resetSpeechButtons();
  activeSpeechButton = button;
  button.textContent = '⏹ Stop';

  try {
    const result = await speakText(text, speechLang, {
      rate: Number(elements.speechRate.value) || 0.95,
      voiceURI,
      onEnd: () => {
        if (activeSpeechButton === button) {
          resetSpeechButtons();
        }
      },
      onError: () => {
        if (activeSpeechButton === button) {
          resetSpeechButtons();
        }
        showBanner('Unable to play audio for this text in your browser.');
      },
    });

    if (result.missingVoiceForLang) {
      showBanner(
        `No native voice for "${speechLang}" is installed in this browser, so pronunciation may fall back to the default system voice. Microsoft Edge or Google Chrome provide built-in natural voices for most languages.`
      );
    }
  } catch (error) {
    resetSpeechButtons();
    showBanner(error.message);
  }
}

async function handleCopy() {
  try {
    await copyTextToClipboard(lastTranslatedText);
    const originalText = elements.copyBtn.textContent;
    elements.copyBtn.textContent = '✓ Copied';
    setTimeout(() => {
      elements.copyBtn.textContent = originalText;
    }, 1500);
  } catch (error) {
    showBanner(error.message);
  }
}

function handleSpeakSource() {
  const langCode =
    elements.sourceLang.value === 'auto'
      ? lastDetectedLang || 'en'
      : elements.sourceLang.value;
  toggleSpeech({
    button: elements.speakSourceBtn,
    text: elements.sourceText.value.trim(),
    speechLang: getSpeechCode(langCode),
  });
}

function handleSpeakTarget() {
  toggleSpeech({
    button: elements.speakTargetBtn,
    text: lastTranslatedText,
    speechLang: getSpeechCode(elements.targetLang.value),
    voiceURI: elements.voiceSelect.value,
  });
}

async function init() {
  try {
    const data = await fetchLanguages();
    languageCatalog = data.languages || [];
    maxTextLength = data.maxTextLength || 5000;
    elements.sourceText.maxLength = maxTextLength;

    const defaultProvider = data.providers?.activeDefault || 'google-free';
    populateLanguageSelects(languageCatalog, defaultProvider);
    elements.providerMeta.textContent = `Default provider: ${defaultProvider}`;
    updateCharCount();
    await refreshTargetVoices();
  } catch (error) {
    showBanner(error.message);
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', refreshTargetVoices);
  }

  elements.sourceLang.addEventListener('change', updateSwapAvailability);
  elements.targetLang.addEventListener('change', refreshTargetVoices);
  elements.swapBtn.addEventListener('click', handleSwapLanguages);
  elements.sourceText.addEventListener('input', updateCharCount);
  elements.translateBtn.addEventListener('click', handleTranslate);
  elements.clearBtn.addEventListener('click', () => {
    stopSpeaking();
    resetSpeechButtons();
    elements.sourceText.value = '';
    updateCharCount();
    setTranslatedState('');
    hideBanner();
  });
  elements.copyBtn.addEventListener('click', handleCopy);
  elements.speakSourceBtn.addEventListener('click', handleSpeakSource);
  elements.speakTargetBtn.addEventListener('click', handleSpeakTarget);

  elements.sourceText.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      handleTranslate();
    }
  });
}

init();
