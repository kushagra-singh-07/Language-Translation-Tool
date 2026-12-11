/**
 * Supported languages with ISO 639-1 codes and BCP-47 speech tags
 * for browser Web Speech API text-to-speech support.
 */
const LANGUAGES = [
  { code: 'en', name: 'English', speechCode: 'en-US' },
  { code: 'es', name: 'Spanish', speechCode: 'es-ES' },
  { code: 'fr', name: 'French', speechCode: 'fr-FR' },
  { code: 'de', name: 'German', speechCode: 'de-DE' },
  { code: 'it', name: 'Italian', speechCode: 'it-IT' },
  { code: 'pt', name: 'Portuguese', speechCode: 'pt-PT' },
  { code: 'hi', name: 'Hindi', speechCode: 'hi-IN' },
  { code: 'ja', name: 'Japanese', speechCode: 'ja-JP' },
  { code: 'ko', name: 'Korean', speechCode: 'ko-KR' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', speechCode: 'zh-CN' },
  { code: 'ar', name: 'Arabic', speechCode: 'ar-SA' },
  { code: 'ru', name: 'Russian', speechCode: 'ru-RU' },
  { code: 'nl', name: 'Dutch', speechCode: 'nl-NL' },
  { code: 'tr', name: 'Turkish', speechCode: 'tr-TR' },
  { code: 'vi', name: 'Vietnamese', speechCode: 'vi-VN' },
];

const LANGUAGE_MAP = new Map(LANGUAGES.map((lang) => [lang.code, lang]));

function isSupportedLanguage(code, { allowAuto = false } = {}) {
  if (allowAuto && code === 'auto') {
    return true;
  }
  return LANGUAGE_MAP.has(code);
}

module.exports = {
  LANGUAGES,
  LANGUAGE_MAP,
  isSupportedLanguage,
};
