const MICROSOFT_TRANSLATE_ENDPOINT =
  'https://api.cognitive.microsofttranslator.com/translate';

const MICROSOFT_LANG_MAP = {
  'zh-CN': 'zh-Hans',
};

function toMicrosoftLangCode(code) {
  return MICROSOFT_LANG_MAP[code] || code;
}

/**
 * Translates text using the Microsoft Translator Text API v3.
 */
async function translateWithMicrosoft(
  { text, sourceLang, targetLang },
  { apiKey, region = 'global', fetchImpl = fetch }
) {
  if (!apiKey) {
    const error = new Error(
      'Microsoft Translator API key is not configured. Set MICROSOFT_TRANSLATOR_KEY in .env.'
    );
    error.statusCode = 400;
    throw error;
  }

  const params = new URLSearchParams({
    'api-version': '3.0',
    to: toMicrosoftLangCode(targetLang),
  });

  if (sourceLang && sourceLang !== 'auto') {
    params.set('from', toMicrosoftLangCode(sourceLang));
  }

  const headers = {
    'Ocp-Apim-Subscription-Key': apiKey,
    'Content-Type': 'application/json',
  };

  if (region && region !== 'global') {
    headers['Ocp-Apim-Subscription-Region'] = region;
  }

  const response = await fetchImpl(
    `${MICROSOFT_TRANSLATE_ENDPOINT}?${params.toString()}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify([{ Text: text }]),
    }
  );

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      `Microsoft Translator API request failed with status ${response.status}.`;
    const error = new Error(message);
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw error;
  }

  const firstResult = Array.isArray(payload) ? payload[0] : null;
  const translation = firstResult?.translations?.[0];

  if (!translation || typeof translation.text !== 'string') {
    const error = new Error(
      'Unexpected response format from Microsoft Translator API.'
    );
    error.statusCode = 502;
    throw error;
  }

  return {
    translatedText: translation.text,
    detectedSourceLang: firstResult?.detectedLanguage?.language || sourceLang,
    provider: 'microsoft',
  };
}

module.exports = { translateWithMicrosoft, toMicrosoftLangCode };
