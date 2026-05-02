const CACHE_KEY = 'summaryCache';

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get([CACHE_KEY], (data) => {
    if (!data[CACHE_KEY]) {
      chrome.storage.local.set({ [CACHE_KEY]: {} });
    }
  });
});

async function fetchOpenAISummary(apiKey, content, title, url) {
  const prompt = `You are an AI assistant that summarizes webpages. Return ONLY valid JSON with keys: bullets (array of 3-6 concise bullet points), insights (one sentence), estimatedReadingTime (in minutes), and keywords (array of 3-5 key phrases). Do not include markdown or explanation outside the JSON object. Use the webpage title and the following extracted text. Text:\n\nTitle: ${title}\nURL: ${url}\n\n${content}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'You summarize web pages into concise, analyst-ready output.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 450,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${errorText}`);
  }
  const payload = await response.json();
  const raw = payload?.choices?.[0]?.message?.content || '';
  return parseAIResponse(raw);
}

function parseAIResponse(rawText) {
  try {
    const candidate = rawText.trim().replace(/^\uFEFF/, '');
    const jsonMatch = candidate.match(/\{[\s\S]*\}$/);
    const jsonText = jsonMatch ? jsonMatch[0] : candidate;
    const parsed = JSON.parse(jsonText);
    return {
      bullets: Array.isArray(parsed.bullets) ? parsed.bullets.slice(0, 8) : [],
      insights: parsed.insights || '',
      readingTime: parsed.estimatedReadingTime ? `${parsed.estimatedReadingTime} min` : '',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 5) : [],
    };
  } catch (error) {
    const fallbackBullets = rawText
      .split(/\n+/)
      .filter((line) => line.trim().startsWith('-') || line.trim().startsWith('*'))
      .map((line) => line.replace(/^[-*]\s*/, '').trim());
    return {
      bullets: fallbackBullets.length ? fallbackBullets : [rawText.slice(0, 300) + '...'],
      insights: '',
      readingTime: '',
      keywords: [],
    };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.action !== 'string') {
    return;
  }

  switch (message.action) {
    case 'getCache':
      chrome.storage.local.get([CACHE_KEY], (data) => {
        const cache = data[CACHE_KEY] || {};
        sendResponse({ cache });
      });
      return true;

    case 'clearCache':
      chrome.storage.local.set({ [CACHE_KEY]: {} }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'summarizePage':
      handleSummarize(message, sendResponse);
      return true;

    default:
      break;
  }
});

async function handleSummarize(message, sendResponse) {
  const { url, title, content } = message;
  if (!url || !content) {
    sendResponse({ error: 'Missing URL or page content.' });
    return;
  }

  chrome.storage.local.get(['openaiApiKey', CACHE_KEY], async (data) => {
    const apiKey = data.openaiApiKey;
    const cache = data[CACHE_KEY] || {};
    if (!apiKey) {
      sendResponse({ error: 'OpenAI API key is not saved. Please add it first.' });
      return;
    }
    if (cache[url]) {
      sendResponse(cache[url]);
      return;
    }

    try {
      const summary = await fetchOpenAISummary(apiKey, content, title, url);
      const payload = {
        bullets: summary.bullets,
        insights: summary.insights,
        readingTime: summary.readingTime,
        keywords: summary.keywords,
      };
      cache[url] = payload;
      chrome.storage.local.set({ [CACHE_KEY]: cache }, () => {
        sendResponse(payload);
      });
    } catch (error) {
      sendResponse({ error: error.message });
    }
  });
}
