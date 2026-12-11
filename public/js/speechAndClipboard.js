/**
 * Copies text to the user's clipboard using the Clipboard API.
 */
export async function copyTextToClipboard(text) {
  if (!text) {
    throw new Error('Nothing to copy.');
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const tempInput = document.createElement('textarea');
  tempInput.value = text;
  tempInput.setAttribute('readonly', '');
  tempInput.style.position = 'absolute';
  tempInput.style.left = '-9999px';
  document.body.appendChild(tempInput);
  tempInput.select();
  document.execCommand('copy');
  document.body.removeChild(tempInput);
}

function normalizeLangTag(tag = '') {
  return String(tag).trim().replace(/_/g, '-').toLowerCase();
}

function getPrimarySubtag(tag = '') {
  return normalizeLangTag(tag).split('-')[0];
}

/**
 * Loads available browser SpeechSynthesis voices, waiting briefly for
 * asynchronous voice registration (common in Chrome/Edge on first load).
 */
export function getVoicesAsync(timeoutMs = 800) {
  if (!('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }

  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
      resolve(window.speechSynthesis.getVoices());
    };

    const onVoicesChanged = () => {
      if (window.speechSynthesis.getVoices().length > 0) {
        finish();
      }
    };

    window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
    setTimeout(finish, timeoutMs);
  });
}

function scoreVoice(voice, speechLang) {
  const targetNorm = normalizeLangTag(speechLang);
  const targetBase = getPrimarySubtag(speechLang);
  const voiceNorm = normalizeLangTag(voice.lang);
  const voiceBase = getPrimarySubtag(voice.lang);

  if (!targetBase || voiceBase !== targetBase) {
    return -1;
  }

  let score = voiceNorm === targetNorm ? 100 : 60;
  const name = voice.name || '';

  if (/natural|neural|online/i.test(name)) {
    score += 50;
  }
  if (/google/i.test(name)) {
    score += 40;
  }
  if (!voice.localService) {
    score += 15;
  }
  if (/compact|eloquence|espeak/i.test(name)) {
    score -= 20;
  }

  return score;
}

/**
 * Returns browser voices matching the requested language, ranked from
 * highest-quality neural/natural voice to fallback voices.
 */
export function getMatchingVoices(voices, speechLang) {
  return voices
    .map((voice) => ({ voice, score: scoreVoice(voice, speechLang) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.voice);
}

/**
 * Splits text on sentence punctuation (including Devanagari danda '।') so
 * browsers do not cut off long utterances mid-speech.
 */
function splitSpeechChunks(text, maxLen = 180) {
  const sentences = text
    .split(/(?<=[।.!?;\n])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const chunks = [];
  for (const sentence of sentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }

    const words = sentence.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxLen && current) {
        chunks.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) {
      chunks.push(current);
    }
  }

  return chunks.length > 0 ? chunks : [text];
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Speaks the provided text using the highest-quality matching browser voice.
 */
export async function speakText(
  text,
  speechLang,
  { rate = 0.95, voiceURI = '', onEnd, onError } = {}
) {
  if (!text) {
    return { voiceName: null, missingVoiceForLang: false };
  }

  if (!('speechSynthesis' in window)) {
    throw new Error('Text-to-speech is not supported in this browser.');
  }

  window.speechSynthesis.cancel();

  const voices = await getVoicesAsync();
  const matching = getMatchingVoices(voices, speechLang);
  const selectedVoice =
    (voiceURI && matching.find((v) => v.voiceURI === voiceURI)) ||
    matching[0] ||
    null;

  const chunks = splitSpeechChunks(text);

  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = selectedVoice ? selectedVoice.lang : speechLang;
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = Number(rate) || 0.95;
    utterance.pitch = 1.0;

    if (index === chunks.length - 1 && typeof onEnd === 'function') {
      utterance.onend = onEnd;
    }
    if (typeof onError === 'function') {
      utterance.onerror = (event) => {
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          onError(event);
        }
      };
    }

    window.speechSynthesis.speak(utterance);
  });

  return {
    voiceName: selectedVoice ? selectedVoice.name : null,
    missingVoiceForLang: matching.length === 0,
  };
}
