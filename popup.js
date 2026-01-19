(function() {
  'use strict';

  const STORAGE_KEY = 'edsxo_groq_api_key';

  const elements = {
    apiKeyInput: null,
    saveBtn: null,
    saveBtnText: null,
    saveBtnSpinner: null,
    statusMessage: null,
    toggleVisibility: null
  };

  function init() {
    elements.apiKeyInput = document.getElementById('apiKey');
    elements.saveBtn = document.getElementById('saveBtn');
    elements.saveBtnText = document.getElementById('saveBtnText');
    elements.saveBtnSpinner = document.getElementById('saveBtnSpinner');
    elements.statusMessage = document.getElementById('statusMessage');
    elements.toggleVisibility = document.getElementById('toggleVisibility');

    loadExistingKey();
    attachEventListeners();
  }

  function attachEventListeners() {
    elements.saveBtn.addEventListener('click', handleSave);
    elements.toggleVisibility.addEventListener('click', handleToggleVisibility);
    elements.apiKeyInput.addEventListener('input', handleInputChange);
    elements.apiKeyInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        handleSave();
      }
    });
  }

  function loadExistingKey() {
    chrome.storage.local.get([STORAGE_KEY], function(result) {
      if (chrome.runtime.lastError) {
        showStatus('Failed to load saved key', 'error');
        return;
      }

      if (result[STORAGE_KEY]) {
        elements.apiKeyInput.value = result[STORAGE_KEY];
        showStatus('API key loaded from storage', 'info');
      }
    });
  }

  function handleSave() {
    var apiKey = elements.apiKeyInput.value.trim();

    if (!apiKey) {
      showStatus('Please enter an API key', 'error');
      elements.apiKeyInput.focus();
      return;
    }

    if (!isValidApiKeyFormat(apiKey)) {
      showStatus('Invalid API key format', 'error');
      return;
    }

    setLoadingState(true);

    var storageData = {};
    storageData[STORAGE_KEY] = apiKey;

    chrome.storage.local.set(storageData, function() {
      setLoadingState(false);

      if (chrome.runtime.lastError) {
        showStatus('Failed to save: ' + chrome.runtime.lastError.message, 'error');
        return;
      }

      showStatus('API key saved successfully!', 'success');
      
      chrome.runtime.sendMessage({
        type: 'API_KEY_UPDATED',
        hasKey: true
      });
    });
  }

  function isValidApiKeyFormat(key) {
    if (key.length < 20) {
      return false;
    }
    
    if (!/^[A-Za-z0-9_-]+$/.test(key)) {
      return false;
    }

    return true;
  }

  function handleToggleVisibility() {
    var isPassword = elements.apiKeyInput.type === 'password';
    elements.apiKeyInput.type = isPassword ? 'text' : 'password';
    elements.toggleVisibility.textContent = isPassword ? '🙈' : '👁';
  }

  function handleInputChange() {
    hideStatus();
  }

  function setLoadingState(isLoading) {
    elements.saveBtn.disabled = isLoading;
    elements.saveBtnText.textContent = isLoading ? 'Saving...' : 'Save API Key';
    
    if (isLoading) {
      elements.saveBtnSpinner.classList.remove('hidden');
    } else {
      elements.saveBtnSpinner.classList.add('hidden');
    }
  }

  function showStatus(message, type) {
    elements.statusMessage.textContent = message;
    elements.statusMessage.className = 'status status-' + type;
    elements.statusMessage.classList.remove('hidden');

    if (type === 'success' || type === 'info') {
      setTimeout(hideStatus, 3000);
    }
  }

  function hideStatus() {
    elements.statusMessage.classList.add('hidden');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
