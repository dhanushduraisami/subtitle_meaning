// Background service worker for Subtitle Language Helper
'use strict';

console.log('[Subtitle Helper] Service worker loaded');

// Initialize default settings on install
chrome.runtime.onInstalled.addListener((details) => {
  console.log('[Subtitle Helper] Extension installed/updated:', details.reason);
  
  if (details.reason === 'install') {
    // Set default settings
    chrome.storage.sync.set({
      enabled: true,
      autoPause: true,
      targetLanguage: 'en',
      enableYoutube: true,
      enableNetflix: true
    }, () => {
      console.log('[Subtitle Helper] Default settings saved');
    });

    // Open welcome page
    chrome.tabs.create({
      url: 'options.html'
    });
  }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getSettings') {
    chrome.storage.sync.get([
      'enabled',
      'autoPause',
      'targetLanguage',
      'enableYoutube',
      'enableNetflix'
    ], (result) => {
      sendResponse(result);
    });
    return true; // Keep message channel open for async response
  }
  return false;
});
