const fs = require('fs');
const path = require('path');

/**
 * Loads key=value pairs from a local .env file if present, without overriding
 * variables already set in process.env.
 */
function loadDotEnv(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnv();

const config = {
  port: Number(process.env.PORT) || 3000,
  translationProvider: (process.env.TRANSLATION_PROVIDER || 'auto').toLowerCase(),
  googleApiKey: process.env.GOOGLE_TRANSLATE_API_KEY || '',
  microsoftKey: process.env.MICROSOFT_TRANSLATOR_KEY || '',
  microsoftRegion: process.env.MICROSOFT_TRANSLATOR_REGION || 'global',
  maxTextLength: 5000,
};

module.exports = { config, loadDotEnv };
