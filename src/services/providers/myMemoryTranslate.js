const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';

/**
 * Translates text using the free MyMemory Translation REST API (no key required).
 * Note: MyMemory requires an explicit source language (does not support 'auto').
 */
async function translateWithMyMemory(
  { text, sourceLang, targetLang },
  { fetchImpl = fetch } = {}
) {
  if (!sourceLang || sourceLang === 'auto') {
    const error = new Error(
      'Auto-detect requires Google or Microsoft Translator API credentials. Please choose a specific source language for the free MyMemory provider.'
    );
    error.statusCode = 400;
    throw error;
  }

  const params = new URLSearchParams({
    q: text,
    langpair: `${sourceLang}|${targetLang}`,
  });

  const response = await fetchImpl(`${MYMEMORY_ENDPOINT}?${params.toString()}`, {
    method: 'GET',
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || (payload.responseStatus && Number(payload.responseStatus) !== 200)) {
    const message =
      payload?.responseDetails ||
      `MyMemory API request failed with status ${response.status}.`;
    const error = new Error(message);
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw error;
  }

  const translatedText = payload?.responseData?.translatedText;
  if (typeof translatedText !== 'string') {
    const error = new Error('Unexpected response format from MyMemory API.');
    error.statusCode = 502;
    throw error;
  }

  return {
    translatedText,
    detectedSourceLang: sourceLang,
    provider: 'mymemory',
  };
}

module.exports = { translateWithMyMemory };
