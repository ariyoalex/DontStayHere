(function() {
  'use strict';

  const CYCLE_INTERVAL = 5000;
  const LEVEL_MODAL_DELAY = 6000;

  const themes = {
    dark: { name: 'Dark', bg: '#000000', text: '#ffffff', accent: '#333333' },
    light: { name: 'Light', bg: '#ffffff', text: '#000000', accent: '#cccccc' },
    neon: { name: 'Neon', bg: '#0a0a0a', text: '#00ff00', accent: '#00aa00' },
    ocean: { name: 'Ocean', bg: '#001f3f', text: '#7fdbff', accent: '#0074d9' },
    sunset: { name: 'Sunset', bg: '#2c0e0e', text: '#ff6b6b', accent: '#c0392b' },
    forest: { name: 'Forest', bg: '#0d1f0d', text: '#7ddf7d', accent: '#228b22' },
    lavender: { name: 'Lavender', bg: '#1a0a1a', text: '#e6e6fa', accent: '#9370db' },
    gold: { name: 'Gold', bg: '#1a1400', text: '#ffd700', accent: '#b8860b' }
  };

  const STORAGE_KEY = 'dontstayhere_data';
  const VISITS_KEY = 'dontstayhere_visits';
  const MAX_STAY_KEY = 'dontstayhere_max_stay';
  const THEME_KEY = 'dontstayhere_theme';

  const GA_MEASUREMENT_ID = 'G-XXXXXXXXXX';

  let startTime = Date.now();
  let currentId = 1;
  let modalTimer = null;
  let currentTheme = 'dark';
  let wordsData = {};
  let isLoaded = false;
  let typingTimer = null;
  let cycleTimer = null;
  let allWordsById = [];
  let sessionComplete = false;
  let previousLevel = null;

  const textDisplay = document.getElementById('text-display');
  const badgeModal = document.getElementById('badge-modal');
  const closeModal = document.getElementById('close-modal');
  const themeBtn = document.getElementById('theme-btn');

  function initGoogleAnalytics() {
    if (GA_MEASUREMENT_ID === 'G-XXXXXXXXXX') return;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', GA_MEASUREMENT_ID);
  }

  function trackEvent(category, action, label) {
    if (window.gtag) gtag('event', action, { event_category: category, event_label: label });
  }

  function applyTheme(themeName) {
    const theme = themes[themeName] || themes.dark;
    currentTheme = themeName;
    document.documentElement.style.setProperty('--bg-color', theme.bg);
    document.documentElement.style.setProperty('--text-color', theme.text);
    document.documentElement.style.setProperty('--accent-color', theme.accent);
    try { localStorage.setItem(THEME_KEY, themeName); } catch (e) {}
    if (themeBtn) themeBtn.textContent = theme.name;
    trackEvent('Theme', 'Change', themeName);
  }

  function cycleTheme() {
    const keys = Object.keys(themes);
    const idx = keys.indexOf(currentTheme);
    applyTheme(keys[(idx + 1) % keys.length]);
  }

  function initTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      applyTheme(saved && themes[saved] ? saved : 'dark');
    } catch (e) { applyTheme('dark'); }
    if (themeBtn) themeBtn.addEventListener('click', cycleTheme);
  }

  function typeText(text, callback) {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    textDisplay.textContent = '';
    let index = 0;
    function type() {
      if (index < text.length) {
        textDisplay.textContent += text.charAt(index);
        index++;
        typingTimer = setTimeout(type, 40);
      } else {
        typingTimer = null;
        if (callback) callback();
      }
    }
    type();
  }

  function showTextImmediate(text) {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    textDisplay.textContent = text;
  }

  function buildWordList() {
    allWordsById = [];
    var levels = ['level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7', 'level8', 'level9', 'level10', 'end'];
    for (var i = 0; i < levels.length; i++) {
      var levelWords = wordsData[levels[i]] || [];
      for (var j = 0; j < levelWords.length; j++) {
        allWordsById.push(levelWords[j]);
      }
    }
    allWordsById.sort(function(a, b) { return a.id - b.id; });
  }

  function loadWords() {
    return new Promise(function(resolve) {
      var script = document.createElement('script');
      script.src = 'data.js';
      script.onload = function() {
        wordsData = window.gameData || {};
        buildWordList();
        currentId = 1;
        isLoaded = true;
        resolve();
      };
      script.onerror = function() {
        wordsData = { 
          level1: [{id: 1, text: 'Welcome!'}],
          level2: [{id: 31, text: 'Level 2!'}],
          end: [{id: 304, text: 'The End!'}]
        };
        buildWordList();
        currentId = 1;
        isLoaded = true;
        resolve();
      };
      document.head.appendChild(script);
    });
  }

  function getLevelFromId(id) {
    if (id <= 30) return 'level1';
    if (id <= 60) return 'level2';
    if (id <= 90) return 'level3';
    if (id <= 121) return 'level4';
    if (id <= 152) return 'level5';
    if (id <= 183) return 'level6';
    if (id <= 213) return 'level7';
    if (id <= 243) return 'level8';
    if (id <= 273) return 'level9';
    if (id <= 303) return 'level10';
    return 'end';
  }

  function getLevelNumber(level) {
    var levelMap = { 'level1': 1, 'level2': 2, 'level3': 3, 'level4': 4, 'level5': 5, 'level6': 6, 'level7': 7, 'level8': 8, 'level9': 9, 'level10': 10 };
    return levelMap[level] || 0;
  }

  function initLocalStorage() {
    try {
      let visits = parseInt(localStorage.getItem(VISITS_KEY)) || 0;
      visits++;
      localStorage.setItem(VISITS_KEY, visits);
      let maxStay = parseInt(localStorage.getItem(MAX_STAY_KEY)) || 0;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ visitNumber: visits, sessionStart: Date.now(), maxStayRecord: maxStay }));
      trackEvent('Session', 'Visit', visits.toString());
      return visits > 1 ? 'Welcome back, stubborn one!' : null;
    } catch (e) { return null; }
  }

  function updateMaxStay() {
    try {
      const stay = Date.now() - startTime;
      let max = parseInt(localStorage.getItem(MAX_STAY_KEY)) || 0;
      if (stay > max) localStorage.setItem(MAX_STAY_KEY, stay);
    } catch (e) {}
  }

  function getNextWord() {
    if (currentId > allWordsById.length) {
      currentId = 1;
    }
    
    var wordObj = null;
    for (var i = 0; i < allWordsById.length; i++) {
      if (allWordsById[i].id === currentId) {
        wordObj = allWordsById[i];
        break;
      }
    }
    
    if (!wordObj) {
      currentId = 1;
      wordObj = allWordsById[0];
    }
    
    var text = wordObj ? wordObj.text : '...';
    currentId++;
    return text;
  }

  function showLevelModal(newLevel) {
    var levelNum = getLevelNumber(newLevel);
    if (levelNum === 0) return;
    
    var modalTitle = badgeModal.querySelector('#modal-title');
    var modalText = badgeModal.querySelector('#modal-desc');
    
    if (modalTitle) modalTitle.textContent = 'LEVEL ' + levelNum;
    if (modalText) modalText.textContent = 'You made it to level ' + levelNum + '. Keep going!';
    
    badgeModal.classList.add('show');
    trackEvent('Level', 'Reached', levelNum.toString());
    
    if (modalTimer) clearTimeout(modalTimer);
    modalTimer = setTimeout(function() {
      closeBadgeModal();
    }, LEVEL_MODAL_DELAY);
  }

  function showResultModal() {
    var totalTime = Math.floor((Date.now() - startTime) / 1000);
    var visits = parseInt(localStorage.getItem(VISITS_KEY)) || 1;
    
    var shareText = 'I stayed on DontStayHere for ' + totalTime + ' seconds! Can you beat me? @onlytechuncle';
    
    var modalTitle = badgeModal.querySelector('#modal-title');
    var modalText = badgeModal.querySelector('#modal-desc');
    
    if (modalTitle) modalTitle.textContent = 'THE END';
    if (modalText) {
      modalText.innerHTML = 'You stayed for ' + totalTime + ' seconds.<br>Words seen: ' + (currentId - 1) + '<br><br><button class="share-btn" id="copyBtn">Copy</button> <button class="share-btn" id="twitterBtn">Twitter</button>';
    }
    
    badgeModal.classList.add('show');
    sessionComplete = true;
    trackEvent('Game', 'Complete', 'session');
    
    setTimeout(function() {
      var copyBtn = document.getElementById('copyBtn');
      var twitterBtn = document.getElementById('twitterBtn');
      if (copyBtn) {
        copyBtn.onclick = function() {
          navigator.clipboard.writeText(shareText).then(function() {
            alert('Copied!');
          });
        };
      }
      if (twitterBtn) {
        twitterBtn.onclick = function() {
          window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText), '_blank');
        };
      }
    }, 100);
  }

  function closeBadgeModal() {
    if (modalTimer) { clearTimeout(modalTimer); modalTimer = null; }
    badgeModal.classList.remove('show');
    if (sessionComplete) {
      currentId = 1;
      sessionComplete = false;
      typeText('Start again? Stay!');
    }
  }

  function nextLine() {
    if (!isLoaded) return;
    
    if (currentId > allWordsById.length) {
      if (!sessionComplete) {
        showResultModal();
      }
      return;
    }
    
    var currentLevel = getLevelFromId(currentId);
    
    if (previousLevel && currentLevel !== previousLevel && currentLevel !== 'end') {
      showLevelModal(currentLevel);
    }
    
    previousLevel = currentLevel;
    
    var word = getNextWord();
    typeText(word);
    updateMaxStay();
  }

  function initTracking() {
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden && typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
      }
    });
    window.addEventListener('beforeunload', function() {
      updateMaxStay();
      trackEvent('Session', 'Duration', Math.floor((Date.now() - startTime) / 1000).toString());
    });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && badgeModal.classList.contains('show')) closeBadgeModal();
    });
  }

  function addInteractiveElements() {
    document.addEventListener('keydown', function(e) {
      if (e.key === 't' || e.key === 'T') cycleTheme();
    });
  }

  function startCycle() {
    if (cycleTimer) clearInterval(cycleTimer);
    cycleTimer = setInterval(nextLine, CYCLE_INTERVAL);
  }

  function init() {
    initGoogleAnalytics();
    initTheme();
    initTracking();
    addInteractiveElements();
    
    loadWords().then(function() {
      var returningMsg = initLocalStorage();
      var initialText = returningMsg || getNextWord();
      typeText(initialText);
      startCycle();
    });

    if (closeModal) {
      closeModal.addEventListener('click', closeBadgeModal);
      closeModal.setAttribute('tabindex', '0');
    }
    if (badgeModal) badgeModal.addEventListener('click', function(e) { if (e.target === badgeModal) closeBadgeModal(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
