const BLOCKED_TAGS = ['NAV', 'ASIDE', 'FOOTER', 'HEADER', 'FORM', 'SCRIPT', 'STYLE', 'NOSCRIPT'];

function isNodeVisible(node) {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return true;
  const style = window.getComputedStyle(node);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function getTextFromElement(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent || BLOCKED_TAGS.includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (!isNodeVisible(parent)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let node;
  const lines = [];
  while ((node = walker.nextNode())) {
    lines.push(node.nodeValue.trim());
  }
  return lines.join(' ');
}

function extractReadableContent() {
  const article = document.querySelector('article');
  const main = document.querySelector('main');
  const contentRoots = [article, main, document.body].filter(Boolean);

  for (const root of contentRoots) {
    const text = getTextFromElement(root);
    if (text.length > 500) {
      return text.slice(0, 15000);
    }
  }

  return getTextFromElement(document.body).slice(0, 15000);
}

function highlightKeywords(keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) return;
  const style = document.createElement('style');
  style.textContent = `.ai-summary-highlight { background: #fff3bf; border-radius: 4px; color: #1f2937; }`;
  document.head?.appendChild(style);

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent || BLOCKED_TAGS.includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const phrasePattern = new RegExp(`(${keywords.map((k) => escapeRegExp(k)).join('|')})`, 'gi');
  let node;
  let highlights = 0;
  while ((node = walker.nextNode()) && highlights < 8) {
    const text = node.nodeValue;
    if (!phrasePattern.test(text)) continue;
    const span = document.createElement('span');
    span.className = 'ai-summary-highlight';
    span.innerHTML = text.replace(phrasePattern, '<mark>$1</mark>');
    node.parentNode.replaceChild(span, node);
    highlights += 1;
  }
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.action !== 'string') return;
  if (message.action === 'extractContent') {
    sendResponse({ text: extractReadableContent() });
  }
  if (message.action === 'highlight') {
    highlightKeywords(message.keywords);
    sendResponse({ success: true });
  }
});
