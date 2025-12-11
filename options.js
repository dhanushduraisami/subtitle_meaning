// Options page script for Subtitle Language Helper

document.addEventListener('DOMContentLoaded', function() {
  // Get all form elements
  const enabledToggle = document.getElementById('enabledToggle');
  const autoPauseToggle = document.getElementById('autoPauseToggle');
  const languageSelect = document.getElementById('languageSelect');
  const youtubeToggle = document.getElementById('youtubeToggle');
  const netflixToggle = document.getElementById('netflixToggle');
  const saveStatus = document.getElementById('saveStatus');

  // Load saved settings
  loadSettings();

  // Add event listeners
  enabledToggle.addEventListener('change', saveSettings);
  autoPauseToggle.addEventListener('change', saveSettings);
  languageSelect.addEventListener('change', saveSettings);
  youtubeToggle.addEventListener('change', saveSettings);
  netflixToggle.addEventListener('change', saveSettings);

  // Load settings from storage
  function loadSettings() {
    chrome.storage.sync.get([
      'enabled',
      'autoPause',
      'targetLanguage',
      'enableYoutube',
      'enableNetflix'
    ], function(result) {
      enabledToggle.checked = result.enabled !== false;
      autoPauseToggle.checked = result.autoPause !== false;
      languageSelect.value = result.targetLanguage || 'en';
      youtubeToggle.checked = result.enableYoutube !== false;
      netflixToggle.checked = result.enableNetflix !== false;
    });
  }

  // Save settings to storage
  function saveSettings() {
    const settings = {
      enabled: enabledToggle.checked,
      autoPause: autoPauseToggle.checked,
      targetLanguage: languageSelect.value,
      enableYoutube: youtubeToggle.checked,
      enableNetflix: netflixToggle.checked
    };

    chrome.storage.sync.set(settings, function() {
      showSaveStatus();
    });
  }

  // Show save confirmation
  function showSaveStatus() {
    saveStatus.classList.add('show');
    
    setTimeout(function() {
      saveStatus.classList.remove('show');
    }, 2000);
  }
});
