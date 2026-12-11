# Language Translation Tool

A clean, modular web-based language translation application built with Node.js (zero external dependencies) and vanilla HTML/CSS/JS.

## Features

- **Source & Target Language Selection**: Includes auto-detect (for Google & Microsoft) and major global languages, plus a one-click swap button.
- **Multiple Translation API Providers**:
  - **Google Cloud Translation API (v2)**
  - **Microsoft Translator Text API (v3)**
  - **MyMemory Translation API** (keyless fallback for immediate testing)
- **Usability Extras**:
  - Copy translated text to clipboard with visual feedback
  - Text-to-Speech (TTS) playback for both source and translated text using the browser Web Speech API
  - Character counter & keyboard shortcut (`Ctrl+Enter` / `Cmd+Enter`) to translate

## Project Structure

```
.
├── .env.example              # Environment variable template
├── .gitignore
├── package.json
├── README.md
├── public/                   # Frontend assets
│   ├── index.html
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── apiClient.js
│       ├── app.js
│       └── speechAndClipboard.js
├── src/                      # Backend server & API integration
│   ├── server.js
│   ├── config/
│   │   ├── env.js
│   │   └── languages.js
│   ├── routes/
│   │   └── translateRoutes.js
│   └── services/
│       ├── translationService.js
│       └── providers/
│           ├── googleTranslate.js
│           ├── microsoftTranslator.js
│           └── myMemoryTranslate.js
└── tests/
    └── translation.test.js
```

## Quick Start

1. **(Optional) Configure API Keys**:
   Copy `.env.example` to `.env` and add your Google or Microsoft Translator API credentials.
   If no API key is configured, `TRANSLATION_PROVIDER=auto` defaults to the keyless MyMemory API.

2. **Start the server**:
   ```bash
   npm start
   ```

3. **Open in browser**:
   Visit `http://localhost:3000`.

4. **Run tests**:
   ```bash
   npm test
   ```
