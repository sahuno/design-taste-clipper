chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.runtime.openOptionsPage();
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'flash-badge' && msg.tabId) {
    chrome.action.setBadgeText({ tabId: msg.tabId, text: '✓' });
    chrome.action.setBadgeBackgroundColor({ tabId: msg.tabId, color: '#3c6e47' });
    setTimeout(() => {
      chrome.action.setBadgeText({ tabId: msg.tabId, text: '' });
    }, 3000);
  }
});
