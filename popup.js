const pageTitle = document.getElementById('pageTitle');
const apiKeyInput = document.getElementById('apiKey');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const summarizeBtn = document.getElementById('summarizeBtn');
const clearCacheBtn = document.getElementById('clearCacheBtn');
const copyBtn = document.getElementById('copyBtn');
const statusEl = document.getElementById('status');
const summaryArea = document.getElementById('summaryArea');
const summaryOutput = document.getElementById('summaryOutput');
const readingTimeEl = document.getElementById('readingTime');
const insightsLabel = document.getElementById('insightsLabel');
let currentTab = null;

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? '#b91c1c' : '#1f2937';
}

function setLoading(isLoading) {
  summarizeBtn.disabled = isLoading;
  summarizeBtn.textContent = isLoading ? 'Summarizing…' : 'Summarize Page';
  if (isLoading) {
    setStatus('Extracting content and calling AI...');
  }
}

function renderSummary(result) {
  if (!result) {
    summaryArea.classList.add('hidden');
    copyBtn.disabled = true;
    return;
  }
  summaryArea.classList.remove('hidden');
  const { bullets, insights, readingTime } = result;
  const bulletsHtml = Array.isArray(bullets) && bullets.length
    ? bullets.map((item) => `<li>${item}</li>`).join('')
    : '<li>No summary available.</li>';
  summaryOutput.innerHTML = `<ul>${bulletsHtml}</ul>`;
  readingTimeEl.textContent = readingTime ? `Reading time: ${readingTime}` : '';
  insightsLabel.textContent = insights ? `Key insights: ${insights}` : '';
  copyBtn.disabled = false;
}

function copySummary() {
  const text = summaryOutput.innerText.trim();
  if (!text) {
    setStatus('Nothing to copy yet.', true);
    return;
  }
  navigator.clipboard.writeText(text).then(() => {
    setStatus('Summary copied to clipboard.');
  });
}

function saveApiKey() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    chrome.storage.local.remove(['openaiApiKey'], () => {
      setStatus('OpenAI API key removed.');
    });
    return;
  }
  chrome.storage.local.set({ openaiApiKey: key }, () => {
    setStatus('API key saved securely.');
  });
}

function loadStoredKey() {
  chrome.storage.local.get(['openaiApiKey'], (result) => {
    if (result.openaiApiKey) {
      apiKeyInput.value = result.openaiApiKey;
    }
  });
}

function loadTabInfo() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || !tabs.length) {
      setStatus('Unable to locate an active tab.', true);
      return;
    }
    currentTab = tabs[0];
    pageTitle.textContent = currentTab.title || 'Untitled page';
  });
}

function clearCache() {
  chrome.runtime.sendMessage({ action: 'clearCache' }, (response) => {
    if (response?.success) {
      setStatus('Local cache cleared.');
    } else {
      setStatus('Unable to clear cache.', true);
    }
  });
}

function summarizePage() {
  if (!currentTab?.id) {
    setStatus('No active tab found.', true);
    return;
  }
  setLoading(true);
  chrome.tabs.sendMessage(currentTab.id, { action: 'extractContent' }, (response) => {
    if (chrome.runtime.lastError) {
      setLoading(false);
      setStatus('Unable to extract content from this page.', true);
      return;
    }
    if (!response?.text) {
      setLoading(false);
      setStatus('No readable content found on this page.', true);
      return;
    }
    chrome.runtime.sendMessage(
      {
        action: 'summarizePage',
        url: currentTab.url,
        title: currentTab.title,
        content: response.text,
      },
      (result) => {
        setLoading(false);
        if (!result || result.error) {
          setStatus(result?.error || 'AI summarization failed.', true);
          return;
        }
        renderSummary(result);
        if (result.keywords?.length) {
          chrome.tabs.sendMessage(currentTab.id, {
            action: 'highlight',
            keywords: result.keywords,
          });
        }
        setStatus('Summary ready.');
      }
    );
  });
}

saveKeyBtn.addEventListener('click', saveApiKey);
summarizeBtn.addEventListener('click', summarizePage);
copyBtn.addEventListener('click', copySummary);
clearCacheBtn.addEventListener('click', clearCache);
window.addEventListener('DOMContentLoaded', () => {
  loadTabInfo();
  loadStoredKey();
});
