const test = require('node:test');
const assert = require('node:assert/strict');
const {
  translateText,
  resolveProvider,
} = require('../src/services/translationService');
const { createAppServer } = require('../src/server');

test('resolveProvider picks configured provider when set to auto', () => {
  assert.equal(
    resolveProvider('auto', {
      translationProvider: 'auto',
      googleApiKey: 'g-key',
      microsoftKey: 'm-key',
    }),
    'google'
  );
  assert.equal(
    resolveProvider('auto', {
      translationProvider: 'auto',
      googleApiKey: '',
      microsoftKey: 'm-key',
    }),
    'microsoft'
  );
  assert.equal(
    resolveProvider('auto', {
      translationProvider: 'auto',
      googleApiKey: '',
      microsoftKey: '',
    }),
    'google-free'
  );
});

test('translateText calls keyless google-free provider and joins segments', async () => {
  let capturedUrl = '';
  const mockFetch = async (url) => {
    capturedUrl = url;
    return {
      ok: true,
      status: 200,
      json: async () => [
        [
          ['आप क्या कर रहे हो', 'what are you doing', null, null, 10],
        ],
        null,
        'en',
      ],
    };
  };

  const result = await translateText(
    { text: 'what are you doing', sourceLang: 'en', targetLang: 'hi' },
    {
      appConfig: {
        translationProvider: 'auto',
        googleApiKey: '',
        microsoftKey: '',
        maxTextLength: 5000,
      },
      fetchImpl: mockFetch,
    }
  );

  assert.match(capturedUrl, /translate\.googleapis\.com\/translate_a\/single/);
  assert.deepEqual(result, {
    translatedText: 'आप क्या कर रहे हो',
    detectedSourceLang: 'en',
    provider: 'google-free',
  });
});

test('translateText validates empty input and unsupported languages', async () => {
  await assert.rejects(
    () => translateText({ text: '   ', sourceLang: 'en', targetLang: 'es' }),
    /Please enter text to translate/
  );

  await assert.rejects(
    () => translateText({ text: 'Hello', sourceLang: 'xx', targetLang: 'es' }),
    /Unsupported source language/
  );
});

test('translateText calls Google Translate API payload and parses response', async () => {
  let capturedUrl = '';
  let capturedOptions = null;

  const mockFetch = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          translations: [
            { translatedText: 'Hola mundo', detectedSourceLanguage: 'en' },
          ],
        },
      }),
    };
  };

  const result = await translateText(
    { text: 'Hello world', sourceLang: 'auto', targetLang: 'es', provider: 'google' },
    {
      appConfig: {
        translationProvider: 'auto',
        googleApiKey: 'test-google-key',
        microsoftKey: '',
        maxTextLength: 5000,
      },
      fetchImpl: mockFetch,
    }
  );

  assert.match(capturedUrl, /translation\.googleapis\.com/);
  assert.equal(capturedOptions.method, 'POST');
  assert.deepEqual(result, {
    translatedText: 'Hola mundo',
    detectedSourceLang: 'en',
    provider: 'google',
  });
});

test('translateText calls Microsoft Translator API and maps zh-CN to zh-Hans', async () => {
  let capturedUrl = '';
  let capturedHeaders = null;

  const mockFetch = async (url, options) => {
    capturedUrl = url;
    capturedHeaders = options.headers;
    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          detectedLanguage: { language: 'en', score: 1.0 },
          translations: [{ text: '你好', to: 'zh-Hans' }],
        },
      ],
    };
  };

  const result = await translateText(
    { text: 'Hello', sourceLang: 'en', targetLang: 'zh-CN', provider: 'microsoft' },
    {
      appConfig: {
        translationProvider: 'auto',
        googleApiKey: '',
        microsoftKey: 'test-ms-key',
        microsoftRegion: 'eastus',
        maxTextLength: 5000,
      },
      fetchImpl: mockFetch,
    }
  );

  assert.match(capturedUrl, /to=zh-Hans/);
  assert.equal(capturedHeaders['Ocp-Apim-Subscription-Key'], 'test-ms-key');
  assert.equal(capturedHeaders['Ocp-Apim-Subscription-Region'], 'eastus');
  assert.equal(result.translatedText, '你好');
  assert.equal(result.provider, 'microsoft');
});

test('HTTP server serves /api/health, /api/languages, and static index.html', async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthData = await healthRes.json();
    assert.equal(healthData.status, 'ok');

    const langRes = await fetch(`${baseUrl}/api/languages`);
    assert.equal(langRes.status, 200);
    const langData = await langRes.json();
    assert.ok(Array.isArray(langData.languages));
    assert.ok(langData.languages.length > 0);

    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.match(html, /Language Translation Tool/);

    const bgRes = await fetch(`${baseUrl}/images/background.jpg`);
    assert.equal(bgRes.status, 200);
    assert.equal(bgRes.headers.get('content-type'), 'image/jpeg');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
