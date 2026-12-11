/**
 * Fetches available languages, character limits, and provider configuration
 * from the backend API.
 */
export async function fetchLanguages() {
  const response = await fetch('/api/languages');
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Failed to load supported languages.');
  }
  return data;
}

/**
 * Sends text to the backend translation API and returns the translated result.
 */
export async function requestTranslation({
  text,
  sourceLang,
  targetLang,
  provider,
}) {
  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, sourceLang, targetLang, provider }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Translation request failed.');
  }
  return data;
}
