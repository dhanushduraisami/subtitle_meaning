// Subtitle Language Helper - Content Script
// Detects and makes subtitle words clickable on YouTube and Netflix

(function() {
  'use strict';

  // Configuration
  const PLATFORMS = {
    youtube: {
      selectors: [
        '.ytp-caption-segment',
        '.captions-text',
        '.ytp-caption-window-container'
      ],
      playerSelector: '.html5-video-player',
      videoSelector: 'video'
    },
    netflix: {
      selectors: [
        '.player-timedtext-text-container',
        '.player-timedtext span'
      ],
      playerSelector: '.VideoContainer',
      videoSelector: 'video'
    }
  };

  // State
  let currentPlatform = null;
  let observer = null;
  let processedElements = new WeakSet();
  let tooltipElement = null;
  let isEnabled = true;
  let targetLanguage = 'en';

  // Initialize
  function init() {
    detectPlatform();
    loadSettings();
    createTooltip();
    
    if (currentPlatform) {
      console.log('[Subtitle Helper] Platform detected:', currentPlatform);
      startObserving();
    }
  }

  // Detect which platform we're on
  function detectPlatform() {
    const hostname = window.location.hostname;
    if (hostname.includes('youtube.com')) {
      currentPlatform = 'youtube';
    } else if (hostname.includes('netflix.com')) {
      currentPlatform = 'netflix';
    }
  }

  // Load user settings from storage
  function loadSettings() {
    chrome.storage.sync.get(['enabled', 'targetLanguage'], (result) => {
      isEnabled = result.enabled !== false;
      targetLanguage = result.targetLanguage || 'en';
    });
  }

  // Create the tooltip element
  function createTooltip() {
    tooltipElement = document.createElement('div');
    tooltipElement.id = 'subtitle-helper-tooltip';
    tooltipElement.className = 'subtitle-helper-tooltip hidden';
    document.body.appendChild(tooltipElement);
  }

  // Start observing subtitle changes
  function startObserving() {
    const config = PLATFORMS[currentPlatform];
    
    // Wait for the video player to load
    const checkPlayer = setInterval(() => {
      const player = document.querySelector(config.playerSelector);
      if (player) {
        clearInterval(checkPlayer);
        setupObserver(player);
      }
    }, 500);

    // Fallback: stop checking after 30 seconds
    setTimeout(() => clearInterval(checkPlayer), 30000);
  }

  // Setup MutationObserver
  function setupObserver(container) {
    observer = new MutationObserver((mutations) => {
      if (!isEnabled) return;

      mutations.forEach((mutation) => {
        // Check for new subtitle elements
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            processSubtitleElement(node);
          }
        });

        // Check for text changes in existing elements
        if (mutation.type === 'characterData' || mutation.type === 'childList') {
          if (mutation.target.nodeType === Node.ELEMENT_NODE) {
            processSubtitleElement(mutation.target);
          } else if (mutation.target.parentElement) {
            processSubtitleElement(mutation.target.parentElement);
          }
        }
      });
    });

    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
      characterDataOldValue: false
    });

    console.log('[Subtitle Helper] Observer started');
  }

  // Process subtitle element
  function processSubtitleElement(element) {
    const config = PLATFORMS[currentPlatform];
    
    // Check if this element matches our selectors
    const isSubtitle = config.selectors.some(selector => {
      return element.matches && element.matches(selector);
    });

    if (!isSubtitle) {
      // Check children
      config.selectors.forEach(selector => {
        const subtitles = element.querySelectorAll(selector);
        subtitles.forEach(subtitle => makeWordsClickable(subtitle));
      });
    } else {
      makeWordsClickable(element);
    }
  }

  // Make words in subtitle clickable
  function makeWordsClickable(element) {
    // Skip if already processed
    if (processedElements.has(element)) return;
    
    // Skip if element is empty or only whitespace
    const text = element.textContent.trim();
    if (!text) return;

    // Skip if already contains our spans
    if (element.querySelector('.subtitle-word')) return;

    processedElements.add(element);

    // Tokenize text into words
    const words = tokenizeText(text);
    
    // Clear element and rebuild with clickable spans
    element.innerHTML = '';
    
    words.forEach((item, index) => {
      if (item.isWord) {
        const span = document.createElement('span');
        span.className = 'subtitle-word';
        span.textContent = item.text;
        span.setAttribute('data-word', item.cleanWord);
        
        // Add click handler
        span.addEventListener('click', handleWordClick);
        
        element.appendChild(span);
      } else {
        // Add punctuation or space as text node
        element.appendChild(document.createTextNode(item.text));
      }
    });
  }

  // Tokenize text into words and punctuation
  function tokenizeText(text) {
    const tokens = [];
    // Match words (including apostrophes for contractions) and non-words separately
    const regex = /([a-zA-ZÀ-ÿ]+(?:'[a-zA-Z]+)?)|([^a-zA-ZÀ-ÿ]+)/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match[1]) {
        // It's a word
        tokens.push({
          text: match[1],
          cleanWord: match[1].toLowerCase().replace(/['']/g, "'"),
          isWord: true
        });
      } else if (match[2]) {
        // It's punctuation or space
        tokens.push({
          text: match[2],
          isWord: false
        });
      }
    }

    return tokens;
  }

  // Handle word click
  function handleWordClick(event) {
    event.stopPropagation();
    
    const word = event.target.getAttribute('data-word');
    const rect = event.target.getBoundingClientRect();
    
    // Pause video
    pauseVideo();
    
    // Show loading state
    showTooltip(rect, '<div class="loading">Loading definition...</div>');
    
    // Fetch definition
    fetchDefinition(word, rect);
  }

  // Pause video
  function pauseVideo() {
    const config = PLATFORMS[currentPlatform];
    const video = document.querySelector(config.videoSelector);
    if (video && !video.paused) {
      video.pause();
    }
  }

  // Fetch definition from API
  async function fetchDefinition(word, rect) {
    try {
      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      
      if (!response.ok) {
        throw new Error('Word not found');
      }

      const data = await response.json();
      const html = formatDefinition(data[0]);
      showTooltip(rect, html);
      
    } catch (error) {
      console.error('[Subtitle Helper] Error fetching definition:', error);
      showTooltip(rect, `<div class="error">Definition not found for "${word}"</div>`);
    }
  }

  // Format definition data into HTML
  function formatDefinition(data) {
    let html = `<div class="definition-content">`;
    
    // Word and phonetic
    html += `<div class="word-header">`;
    html += `<h3>${data.word}</h3>`;
    if (data.phonetic) {
      html += `<span class="phonetic">${data.phonetic}</span>`;
    }
    html += `</div>`;

    // Audio pronunciation
    if (data.phonetics && data.phonetics.length > 0) {
      const audioPhonetic = data.phonetics.find(p => p.audio);
      if (audioPhonetic && audioPhonetic.audio) {
        html += `<button class="play-audio" data-audio="${audioPhonetic.audio}">🔊 Play</button>`;
      }
    }

    // Meanings
    if (data.meanings && data.meanings.length > 0) {
      html += `<div class="meanings">`;
      
      // Show first 2 meanings
      data.meanings.slice(0, 2).forEach((meaning) => {
        html += `<div class="meaning-block">`;
        html += `<div class="part-of-speech">${meaning.partOfSpeech}</div>`;
        
        // Show first 3 definitions
        if (meaning.definitions && meaning.definitions.length > 0) {
          html += `<ol class="definitions">`;
          meaning.definitions.slice(0, 3).forEach((def) => {
            html += `<li>${def.definition}`;
            if (def.example) {
              html += `<div class="example">"${def.example}"</div>`;
            }
            html += `</li>`;
          });
          html += `</ol>`;
        }
        
        html += `</div>`;
      });
      
      html += `</div>`;
    }

    html += `<button class="close-btn">Close</button>`;
    html += `</div>`;

    return html;
  }

  // Show tooltip
  function showTooltip(rect, content) {
    tooltipElement.innerHTML = content;
    tooltipElement.classList.remove('hidden');

    // Position tooltip
    const tooltipRect = tooltipElement.getBoundingClientRect();
    let top = rect.bottom + window.scrollY + 10;
    let left = rect.left + window.scrollX;

    // Adjust if tooltip goes off screen
    if (left + tooltipRect.width > window.innerWidth) {
      left = window.innerWidth - tooltipRect.width - 20;
    }

    if (top + tooltipRect.height > window.innerHeight + window.scrollY) {
      top = rect.top + window.scrollY - tooltipRect.height - 10;
    }

    tooltipElement.style.top = `${top}px`;
    tooltipElement.style.left = `${left}px`;

    // Add event listeners
    const closeBtn = tooltipElement.querySelector('.close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', hideTooltip);
    }

    const playBtn = tooltipElement.querySelector('.play-audio');
    if (playBtn) {
      playBtn.addEventListener('click', function() {
        const audio = new Audio(this.getAttribute('data-audio'));
        audio.play();
      });
    }

    // Close on outside click
    setTimeout(() => {
      document.addEventListener('click', hideTooltip, { once: true });
    }, 100);
  }

  // Hide tooltip
  function hideTooltip() {
    if (tooltipElement) {
      tooltipElement.classList.add('hidden');
    }
  }

  // Listen for settings changes
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync') {
      if (changes.enabled) {
        isEnabled = changes.enabled.newValue;
      }
      if (changes.targetLanguage) {
        targetLanguage = changes.targetLanguage.newValue;
      }
    }
  });

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
