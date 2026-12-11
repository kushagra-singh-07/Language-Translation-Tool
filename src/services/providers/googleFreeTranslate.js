const GOOGLE_FREE_ENDPOINT =
  'https://translate.googleapis.com/translate_a/single';

const MAX_CHUNK_LENGTH = 1500;

/**
 * Splits long text into chunks under MAX_CHUNK_LENGTH on newline or space boundaries
 * so GET query strings stay well below URL limits.
 */
function splitIntoChunks(text, maxLength = MAX_CHUNK_LENGTH) {
  if (text.length <= maxLength) {
    return [text];
  }

  const chunks = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt <= 0) {
      splitAt = remaining.lastIndexOf(' ', maxLength);
    }
    if (splitAt <= 0) {
      splitAt = maxLength;
    }
    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt).replace(/^\s+/, '');
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}

/**
 * Translates text using Google Translate's keyless public GTX endpoint.
 * Supports automatic source language detection ('auto') and multi-sentence text.
 */
async function translateWithGoogleFree(
  { text, sourceLang, targetLang },
  { fetchImpl = fetch } = {}
) {
  const chunks = splitIntoChunks(text);
  const translatedParts = [];
  let detectedSourceLang = sourceLang === 'auto' ? '' : sourceLang;

  for (const chunk of chunks) {
    const params = new URLSearchParams({
      client: 'gtx',
      sl: sourceLang || 'auto',
      tl: targetLang,
      dt: 't',
      q: chunk,
    });

    const response = await fetchImpl(
      `${GOOGLE_FREE_ENDPOINT}?${params.toString()}`,
      { method: 'GET' }
    );

    if (!response.ok) {
      const error = new Error(
        `Google Translate (free) request failed with status ${response.status}.`
      );
      error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
      throw error;
    }

    const payload = await response.json().catch(() => null);
    const segments = Array.isArray(payload?.[0]) ? payload[0] : null;

    if (!segments) {
      const error = new Error(
        'Unexpected response format from Google Translate (free) API.'
      );
      error.statusCode = 502;
      throw error;
    }

    const chunkText = segments
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');

    translatedParts.push(chunkText);

    if (!detectedSourceLang && typeof payload?.[2] === 'string') {
      detectedSourceLang = payload[2];
    }
  }

  return {
    translatedText: translatedParts.join(' '),
    detectedSourceLang: detectedSourceLang || sourceLang,
    provider: 'google-free',
  };
}

module.exports = { translateWithGoogleFree, splitIntoChunks };
