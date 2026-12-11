const { config } = require('../config/env');
const { isSupportedLanguage } = require('../config/languages');
const { translateWithGoogle } = require('./providers/googleTranslate');
const { translateWithGoogleFree } = require('./providers/googleFreeTranslate');
const { translateWithMicrosoft } = require('./providers/microsoftTranslator');
const { translateWithMyMemory } = require('./providers/myMemoryTranslate');

const VALID_PROVIDERS = new Set([
  'auto',
  'google',
  'google-free',
  'microsoft',
  'mymemory',
]);

/**
 * Resolves which translation provider to use given an optional request override
 * and server configuration.
 */
function resolveProvider(requestedProvider, appConfig = config) {
  const candidate = (requestedProvider || appConfig.translationProvider || 'auto')
    .toLowerCase()
    .trim();

  if (!VALID_PROVIDERS.has(candidate)) {
    const error = new Error(
      `Unsupported provider "${candidate}". Expected one of: auto, google, google-free, microsoft, mymemory.`
    );
    error.statusCode = 400;
    throw error;
  }

  if (candidate !== 'auto') {
    return candidate;
  }

  if (appConfig.googleApiKey) {
    return 'google';
  }
  if (appConfig.microsoftKey) {
    return 'microsoft';
  }
  return 'google-free';
}

/**
 * Validates input parameters and delegates translation to the active provider.
 */
async function translateText(
  { text, sourceLang, targetLang, provider },
  { appConfig = config, fetchImpl = fetch } = {}
) {
  if (typeof text !== 'string' || text.trim().length === 0) {
    const error = new Error('Please enter text to translate.');
    error.statusCode = 400;
    throw error;
  }

  if (text.length > appConfig.maxTextLength) {
    const error = new Error(
      `Text exceeds the maximum length of ${appConfig.maxTextLength} characters.`
    );
    error.statusCode = 400;
    throw error;
  }

  if (!isSupportedLanguage(sourceLang, { allowAuto: true })) {
    const error = new Error(`Unsupported source language "${sourceLang}".`);
    error.statusCode = 400;
    throw error;
  }

  if (!isSupportedLanguage(targetLang, { allowAuto: false })) {
    const error = new Error(`Unsupported target language "${targetLang}".`);
    error.statusCode = 400;
    throw error;
  }

  if (sourceLang !== 'auto' && sourceLang === targetLang) {
    return {
      translatedText: text,
      detectedSourceLang: sourceLang,
      provider: 'passthrough',
    };
  }

  const activeProvider = resolveProvider(provider, appConfig);

  if (activeProvider === 'google') {
    return translateWithGoogle(
      { text, sourceLang, targetLang },
      { apiKey: appConfig.googleApiKey, fetchImpl }
    );
  }

  if (activeProvider === 'microsoft') {
    return translateWithMicrosoft(
      { text, sourceLang, targetLang },
      {
        apiKey: appConfig.microsoftKey,
        region: appConfig.microsoftRegion,
        fetchImpl,
      }
    );
  }

  if (activeProvider === 'google-free') {
    try {
      return await translateWithGoogleFree(
        { text, sourceLang, targetLang },
        { fetchImpl }
      );
    } catch (error) {
      if (sourceLang !== 'auto') {
        return translateWithMyMemory(
          { text, sourceLang, targetLang },
          { fetchImpl }
        );
      }
      throw error;
    }
  }

  return translateWithMyMemory({ text, sourceLang, targetLang }, { fetchImpl });
}

function getProviderStatus(appConfig = config) {
  return {
    activeDefault: resolveProvider('auto', appConfig),
    configured: {
      google: Boolean(appConfig.googleApiKey),
      'google-free': true,
      microsoft: Boolean(appConfig.microsoftKey),
      mymemory: true,
    },
  };
}

module.exports = {
  translateText,
  resolveProvider,
  getProviderStatus,
};
