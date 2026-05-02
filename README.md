# AI Page Summarizer Chrome Extension

A Manifest V3 Chrome extension that extracts readable page content, sends it to OpenAI, and displays a structured summary with key insights. The extension keeps the API key secure by storing it in Chrome extension storage and never hardcodes secrets in the code.

##  Files

- `manifest.json` — Chrome Manifest V3 configuration
- `popup.html` — Extension popup UI
- `popup.css` — Popup styling and accessible layout
- `popup.js` — Popup behavior, API key storage, and messaging
- `background.js` — Service worker, AI API calls, caching, and error handling
- `content.js` — Page content extraction and optional in-page highlighting

##  Setup

1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode** in the top-right.
3. Click **Load unpacked** and select this repository folder (`STAGE4TASK`).
4. In the extension popup, paste your OpenAI API key and click **Save API key**.
5. Navigate to a content page, open the extension, and click **Summarize Page**.

## How it works

### Content extraction
- The content script uses article/main heuristics and visible text filtering.
- It avoids sidebar, header, footer, and navigation text where possible.

### AI integration
- The background service worker reads the stored API key from `chrome.storage.local`.
- It sends a secure request to OpenAI's `chat/completions` endpoint.
- The API response is parsed into bullets, insights, reading time, and keywords.

### Caching
- Summaries are cached by URL in `chrome.storage.local`.
- This prevents duplicate API calls on the same page.

##  Security decisions

- No API keys are hardcoded in source files.
- The popup stores the API key in Chrome extension storage only.
- Background service worker handles all network requests.
- Message payloads are validated by action name.
- Content script highlights text safely and avoids aggressive DOM rewriting.
- The stored API key can be removed by clearing the input and saving again.

##  Trade-offs

- The extension uses a simple heuristic parser instead of a full Readability library to keep the bundle small.
- Highlighting is intentionally lightweight to reduce DOM impact.
- The summary output is cached to improve performance, but this cache can be cleared manually.

## Notes

- This extension is built for local installation only and should not be published to the Chrome Web Store.
- For best results, use it on article-like pages with text content.
