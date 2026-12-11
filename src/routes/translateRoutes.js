const { LANGUAGES } = require('../config/languages');
const { config } = require('../config/env');
const {
  translateText,
  getProviderStatus,
} = require('../services/translationService');

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        const error = new Error('Request body too large.');
        error.statusCode = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const error = new Error('Invalid JSON payload.');
        error.statusCode = 400;
        reject(error);
      }
    });

    req.on('error', reject);
  });
}

/**
 * Handles /api/* requests. Returns true if the route was handled.
 */
async function handleApiRoute(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      providers: getProviderStatus(config),
    });
    return true;
  }

  if (req.method === 'GET' && pathname === '/api/languages') {
    sendJson(res, 200, {
      languages: LANGUAGES,
      maxTextLength: config.maxTextLength,
      providers: getProviderStatus(config),
    });
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/translate') {
    try {
      const body = await readJsonBody(req);
      const result = await translateText({
        text: body.text,
        sourceLang: body.sourceLang,
        targetLang: body.targetLang,
        provider: body.provider,
      });
      sendJson(res, 200, result);
    } catch (error) {
      const statusCode = error.statusCode || 500;
      sendJson(res, statusCode, {
        error: error.message || 'Translation failed.',
      });
    }
    return true;
  }

  return false;
}

module.exports = { handleApiRoute, sendJson };
