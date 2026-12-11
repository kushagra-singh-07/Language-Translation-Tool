const GOOGLE_TRANSLATE_ENDPOINT =
  'https://translation.googleapis.com/language/translate/v2';

/**
 * Translates text using the Google Cloud Translation API v2.
 */
async function translateWithGoogle(
  { text, sourceLang, targetLang },
  { apiKey, fetchImpl = fetch }
) {
  if (!apiKey) {
    const error = new Error(
      'Google Translate API key is not configured. Set GOOGLE_TRANSLATE_API_KEY in .env.'
    );
    error.statusCode = 400;
    throw error;
  }

  const body = {
    q: text,
    target: targetLang,
    format: 'text',
  };

  if (sourceLang && sourceLang !== 'auto') {
    body.source = sourceLang;
  }

  const url = `${GOOGLE_TRANSLATE_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      `Google Translate API request failed with status ${response.status}.`;
    const error = new Error(message);
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw error;
  }

  const translation = payload?.data?.translations?.[0];
  if (!translation || typeof translation.translatedText !== 'string') {
    const error = new Error('Unexpected response format from Google Translate API.');
    error.statusCode = 502;
    throw error;
  }

  return {
    translatedText: translation.translatedText,
    detectedSourceLang: translation.detectedSourceLanguage || sourceLang,
    provider: 'google',
  };
}

module.exports = { translateWithGoogle };
