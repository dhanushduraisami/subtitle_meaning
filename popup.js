// Popup script for Subtitle Language Helper

document.addEventListener('DOMContentLoaded', function() {
  const enableToggle = document.getElementById('enableToggle');
  const testBtn = document.getElementById('testBtn');
  const status = document.getElementById('status');

  // Load current settings
  chrome.storage.sync.get(['enabled'], function(result) {
    enableToggle.checked = result.enabled !== false;
  });

  // Handle toggle change
  enableToggle.addEventListener('change', function() {
    const enabled = this.checked;
    chrome.storage.sync.set({ enabled: enabled }, function() {
      showStatus(enabled ? 'Extension enabled ✓' : 'Extension disabled');
    });
  });

  // Handle test button
  testBtn.addEventListener('click', function() {
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      const currentTab = tabs[0];
      const url = currentTab.url;

      if (url.includes('youtube.com') || url.includes('netflix.com')) {
        showStatus('Ready! Click any subtitle word 👍');
      } else {
        showStatus('Please visit YouTube or Netflix first');
      }
    });
  });

  // Show status message
  function showStatus(message) {
    status.textContent = message;
    status.classList.add('show');
    
    setTimeout(function() {
      status.classList.remove('show');
    }, 3000);
  }
});
