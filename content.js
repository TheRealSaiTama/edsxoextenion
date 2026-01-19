(function() {
  'use strict';

  if (window.__edsxoGrammarEditorLoaded) {
    return;
  }
  window.__edsxoGrammarEditorLoaded = true;

  var SHADOW_HOST_ID = 'edsxo-host';
  var TYPING_DEBOUNCE = 600;
  var MIN_TEXT_LENGTH = 10;
  var BUTTON_OFFSET = 8;
  var VIEWPORT_PADDING = 12;

  var state = {
    shadowHost: null,
    shadowRoot: null,
    currentIndicator: null,
    currentCard: null,
    activeElement: null,
    originalText: '',
    fixedData: null,
    isLoading: false,
    isChecking: false,
    styles: null,
    debounceTimer: null,
    observedFields: new WeakSet(),
    isValid: true,
    skipNextInput: 0
  };
  var fieldStyleCache = new WeakMap();

  function isExtensionValid() {
    try {
      return !!(chrome && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function safeCleanup() {
    state.isValid = false;
    clearTimeout(state.debounceTimer);
    hideIndicator();
    hideCard();
    if (state.activeElement) {
      clearFieldHighlight(state.activeElement);
    }
    if (state.shadowHost && state.shadowHost.parentNode) {
      state.shadowHost.remove();
    }
  }

  function init() {
    if (!isExtensionValid()) {
      return;
    }

    if (!document.body) {
      setTimeout(init, 100);
      return;
    }

    createShadowDOM();
    loadStyles();
    attachGlobalListeners();
    scanForTextFields();
    observeDOM();
  }

  function createShadowDOM() {
    var existingHost = document.getElementById(SHADOW_HOST_ID);
    if (existingHost) {
      existingHost.remove();
    }

    state.shadowHost = document.createElement('div');
    state.shadowHost.id = SHADOW_HOST_ID;
    state.shadowHost.style.cssText = 'position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647; pointer-events: none;';
    
    state.shadowRoot = state.shadowHost.attachShadow({ mode: 'closed' });
    
    document.body.appendChild(state.shadowHost);
  }

  function loadStyles() {
    var styleElement = document.createElement('style');
    styleElement.textContent = getStyles();
    state.shadowRoot.appendChild(styleElement);
    state.styles = styleElement;
  }

  function getStyles() {
    return [
      ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", Roboto, sans-serif; }',
      '* { margin: 0; padding: 0; box-sizing: border-box; }',
      '@keyframes fadeInScale { from { opacity: 0; transform: scale(0.8); } to { opacity: 1; transform: scale(1); } }',
      '@keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }',
      '@keyframes spin { to { transform: rotate(360deg); } }',
      '@keyframes slideUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }',
      '.edsxo-indicator { position: fixed; z-index: 2147483647; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; background: #111827; border: 1px solid #111827; border-radius: 50%; cursor: pointer; pointer-events: auto; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.18); animation: fadeInScale 0.2s ease-out; transition: all 0.2s ease; }',
      '.edsxo-indicator:hover { transform: translateY(-1px); box-shadow: 0 6px 14px rgba(15, 23, 42, 0.22); }',
      '.edsxo-indicator.has-errors { background: #b45309; border-color: #b45309; box-shadow: 0 4px 12px rgba(180, 83, 9, 0.3); }',
      '.edsxo-indicator.has-errors:hover { box-shadow: 0 6px 14px rgba(180, 83, 9, 0.35); }',
      '.edsxo-indicator.loading { pointer-events: none; }',
      '.edsxo-indicator-icon { font-size: 16px; line-height: 1; }',
      '.edsxo-indicator.loading .edsxo-indicator-icon { display: none; }',
      '.edsxo-spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; display: none; }',
      '.edsxo-indicator.loading .edsxo-spinner { display: block; }',
      '.edsxo-badge { position: absolute; top: -4px; right: -4px; min-width: 16px; height: 16px; padding: 0 4px; background: #f8fafc; border-radius: 8px; font-size: 10px; font-weight: 700; color: #0f172a; display: flex; align-items: center; justify-content: center; }',
      '.edsxo-card { position: fixed; z-index: 2147483647; width: 360px; max-width: calc(100vw - 24px); background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); animation: slideUp 0.2s ease-out; pointer-events: auto; overflow: hidden; }',
      '.edsxo-card-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; background: #f8fafc; border-bottom: 1px solid #e5e7eb; }',
      '.edsxo-card-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #0f172a; }',
      '.edsxo-close-btn { display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; background: #f1f5f9; border: none; border-radius: 6px; cursor: pointer; color: #475569; font-size: 16px; transition: all 0.15s ease; }',
      '.edsxo-close-btn:hover { background: #e2e8f0; color: #0f172a; }',
      '.edsxo-card-body { padding: 16px; max-height: 300px; overflow-y: auto; }',
      '.edsxo-section { margin-bottom: 14px; }',
      '.edsxo-section:last-child { margin-bottom: 0; }',
      '.edsxo-label { display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 6px; }',
      '.edsxo-dot { width: 8px; height: 8px; border-radius: 50%; }',
      '.edsxo-dot.original { background: #ef4444; }',
      '.edsxo-dot.fixed { background: #22c55e; }',
      '.edsxo-text-box { padding: 12px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 13px; line-height: 1.5; color: #0f172a; word-wrap: break-word; }',
      '.edsxo-text-box.original { text-decoration: line-through; color: #94a3b8; background: #fef2f2; border-color: #fee2e2; }',
      '.edsxo-text-box.fixed { background: #f0fdf4; border-color: #dcfce7; color: #0f172a; }',
      '.edsxo-diff { background: #fde68a; border-radius: 4px; padding: 0 2px; }',
      '.edsxo-explanation { margin-top: 14px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 12px; color: #475569; line-height: 1.5; }',
      '.edsxo-explanation strong { color: #0f172a; }',
      '.edsxo-card-footer { display: flex; gap: 8px; padding: 14px 16px; background: #f8fafc; border-top: 1px solid #e5e7eb; }',
      '.edsxo-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 14px; border: none; border-radius: 8px; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.15s ease; }',
      '.edsxo-btn-primary { background: #111827; color: #fff; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.2); }',
      '.edsxo-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 2px 6px rgba(15, 23, 42, 0.25); }',
      '.edsxo-btn-secondary { background: #f1f5f9; color: #334155; }',
      '.edsxo-btn-secondary:hover { background: #e2e8f0; }',
      '.edsxo-status { padding: 20px; text-align: center; }',
      '.edsxo-status-icon { font-size: 32px; margin-bottom: 8px; }',
      '.edsxo-status-text { font-size: 14px; color: #475569; }',
      '.edsxo-error-card { position: fixed; z-index: 2147483647; width: 300px; padding: 16px; background: #ffffff; border: 1px solid #fecaca; border-radius: 12px; box-shadow: 0 8px 20px rgba(15, 23, 42, 0.12); animation: slideUp 0.2s ease-out; pointer-events: auto; }',
      '.edsxo-error-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #b91c1c; margin-bottom: 8px; }',
      '.edsxo-error-msg { font-size: 13px; color: #475569; line-height: 1.4; margin-bottom: 12px; }',
      '.edsxo-error-dismiss { width: 100%; padding: 8px; background: #fee2e2; border: 1px solid #fecaca; border-radius: 6px; font-family: inherit; font-size: 13px; font-weight: 600; color: #b91c1c; cursor: pointer; }',
      '@media (prefers-color-scheme: dark) {',
      '  .edsxo-card { background: #0f172a; border-color: #1f2937; }',
      '  .edsxo-card-header { background: #111827; border-bottom-color: #1f2937; }',
      '  .edsxo-card-title { color: #e2e8f0; }',
      '  .edsxo-close-btn { background: #1f2937; color: #94a3b8; }',
      '  .edsxo-close-btn:hover { background: #334155; color: #e2e8f0; }',
      '  .edsxo-text-box { background: #111827; border-color: #1f2937; color: #e2e8f0; }',
      '  .edsxo-text-box.original { background: #1f2937; border-color: #7f1d1d; color: #94a3b8; }',
      '  .edsxo-text-box.fixed { background: #0f172a; border-color: #14532d; color: #e2e8f0; }',
      '  .edsxo-diff { background: #92400e; }',
      '  .edsxo-explanation { background: #111827; border-color: #1f2937; color: #94a3b8; }',
      '  .edsxo-card-footer { background: #111827; border-top-color: #1f2937; }',
      '  .edsxo-btn-secondary { background: #1f2937; color: #cbd5f5; }',
      '  .edsxo-btn-secondary:hover { background: #334155; color: #e2e8f0; }',
      '  .edsxo-status-text { color: #94a3b8; }',
      '  .edsxo-error-card { background: #0f172a; border-color: #7f1d1d; }',
      '  .edsxo-error-msg { color: #94a3b8; }',
      '}'
    ].join('\n');
  }

  function attachGlobalListeners() {
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
    document.addEventListener('input', handleInput, true);
    document.addEventListener('click', handleClickOutside, false);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
  }

  function scanForTextFields() {
    var fields = document.querySelectorAll('textarea, input[type="text"], input[type="email"], input[type="search"], input:not([type]), [contenteditable="true"]');
    fields.forEach(function(field) {
      attachFieldListeners(field);
    });
  }

  function observeDOM() {
    var observer = new MutationObserver(function(mutations) {
      if (!state.isValid) return;
      
      mutations.forEach(function(mutation) {
        mutation.addedNodes.forEach(function(node) {
          if (node.nodeType === 1) {
            if (isTextField(node)) {
              attachFieldListeners(node);
            }
            var fields = node.querySelectorAll ? node.querySelectorAll('textarea, input[type="text"], input[type="email"], input[type="search"], input:not([type]), [contenteditable="true"]') : [];
            fields.forEach(function(field) {
              attachFieldListeners(field);
            });
          }
        });
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function isTextField(element) {
    if (!element || !element.tagName) return false;
    var tag = element.tagName.toLowerCase();
    if (tag === 'textarea') return true;
    if (tag === 'input') {
      var type = (element.type || '').toLowerCase();
      return type === '' || type === 'text' || type === 'email' || type === 'search';
    }
    if (element.getAttribute && element.getAttribute('contenteditable') === 'true') return true;
    return false;
  }

  function isContentEditableField(element) {
    if (!element) return false;
    if (element.isContentEditable) return true;
    return !!(element.getAttribute && element.getAttribute('contenteditable') === 'true');
  }

  function attachFieldListeners(field) {
    if (state.observedFields.has(field)) return;
    state.observedFields.add(field);
  }

  function handleFocusIn(event) {
    if (!state.isValid || !isExtensionValid()) {
      safeCleanup();
      return;
    }

    var target = event.target;
    if (!isTextField(target)) return;
    
    state.activeElement = target;
    clearTimeout(state.debounceTimer);
    
    var text = getFieldText(target);
    if (text.length >= MIN_TEXT_LENGTH) {
      state.debounceTimer = setTimeout(function() {
        if (state.isValid && isExtensionValid()) {
          checkGrammar(target, text);
        }
      }, TYPING_DEBOUNCE);
    }
  }

  function handleFocusOut(event) {
    if (!state.isValid) return;

    var target = event.target;
    if (!isTextField(target)) return;
    
    setTimeout(function() {
      if (state.activeElement === target && !state.currentCard) {
        hideIndicator();
        state.activeElement = null;
      }
    }, 200);
  }

  function handleInput(event) {
    if (!state.isValid || !isExtensionValid()) {
      safeCleanup();
      return;
    }

    if (state.skipNextInput > 0) {
      state.skipNextInput--;
      return;
    }

    var target = event.target;
    if (!isTextField(target)) return;
    
    state.activeElement = target;
    state.fixedData = null;
    clearFieldHighlight(target);
    
    clearTimeout(state.debounceTimer);
    
    var text = getFieldText(target);
    
    if (text.length < MIN_TEXT_LENGTH) {
      clearFieldHighlight(target);
      hideIndicator();
      return;
    }
    
    updateIndicatorPosition(target);
    
    state.debounceTimer = setTimeout(function() {
      if (state.isValid && isExtensionValid()) {
        checkGrammar(target, text);
      }
    }, TYPING_DEBOUNCE);
  }

  function getFieldText(field) {
    if (field.tagName.toLowerCase() === 'input' || field.tagName.toLowerCase() === 'textarea') {
      return (field.value || '').trim();
    }
    return (field.innerText || field.textContent || '').trim();
  }

  function setFieldText(field, text) {
    try {
      field.focus();

      var tagName = field.tagName ? field.tagName.toLowerCase() : '';
      if (tagName === 'input' || tagName === 'textarea') {
        field.value = text;
        dispatchInputEvents(field, text);
        return;
      }

      if (isContentEditableField(field)) {
        replaceContentEditableText(field, text);
        return;
      }

      field.textContent = text;
      dispatchInputEvents(field, text);
    } catch (e) {
    }
  }

  function replaceContentEditableText(field, text) {
    var doc = field.ownerDocument || document;
    var win = doc.defaultView || window;
    
    field.focus();
    
    if (doc.execCommand) {
      doc.execCommand('selectAll', false, null);
      var inserted = doc.execCommand('insertText', false, text);
      if (inserted) {
        return;
      }
    }
    
    var selection = win.getSelection();
    if (selection) {
      var range = doc.createRange();
      range.selectNodeContents(field);
      selection.removeAllRanges();
      selection.addRange(range);
      range.deleteContents();
    }
    
    field.textContent = text;
    
    if (selection) {
      var newRange = doc.createRange();
      newRange.selectNodeContents(field);
      newRange.collapse(false);
      selection.removeAllRanges();
      selection.addRange(newRange);
    }
    
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function setFieldHighlight(field, hasErrors) {
    if (!field || !field.style) return;
    if (!hasErrors) {
      clearFieldHighlight(field);
      return;
    }
    if (!fieldStyleCache.has(field)) {
      fieldStyleCache.set(field, {
        outline: field.style.outline,
        outlineOffset: field.style.outlineOffset,
        boxShadow: field.style.boxShadow
      });
    }
    field.style.outline = '2px solid rgba(249, 115, 22, 0.9)';
    field.style.outlineOffset = '2px';
    field.style.boxShadow = '0 0 0 3px rgba(249, 115, 22, 0.18)';
  }

  function clearFieldHighlight(field) {
    if (!field || !field.style) return;
    var previous = fieldStyleCache.get(field);
    if (previous) {
      field.style.outline = previous.outline;
      field.style.outlineOffset = previous.outlineOffset;
      field.style.boxShadow = previous.boxShadow;
      fieldStyleCache.delete(field);
      return;
    }
    field.style.outline = '';
    field.style.outlineOffset = '';
    field.style.boxShadow = '';
  }

  function applyFixedText(field, text) {
    setFieldText(field, text);
  }

  function dispatchInputEvents(field, text) {
    var eventOptions = { bubbles: true, cancelable: true };

    try {
      field.dispatchEvent(new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertReplacementText',
        data: text
      }));
    } catch (e) {
    }

    try {
      field.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertReplacementText',
        data: text
      }));
    } catch (e) {
      field.dispatchEvent(new Event('input', eventOptions));
    }

    field.dispatchEvent(new Event('change', eventOptions));

    try {
      field.dispatchEvent(new KeyboardEvent('keyup', eventOptions));
    } catch (e) {
    }
  }

  function checkGrammar(field, text) {
    if (!state.isValid || !isExtensionValid()) {
      safeCleanup();
      return;
    }

    if (state.isChecking) return;
    if (text === state.originalText && state.fixedData) return;
    
    state.isChecking = true;
    state.originalText = text;
    
    showIndicator(field, true);
    
    try {
      chrome.runtime.sendMessage({
        type: 'FIX_GRAMMAR',
        text: text
      }, function(response) {
        state.isChecking = false;
        
        if (chrome.runtime.lastError) {
          var errorMsg = chrome.runtime.lastError.message || '';
          if (errorMsg.indexOf('Extension context invalidated') !== -1) {
            safeCleanup();
            return;
          }
          showIndicator(field, false, true);
          state.fixedData = { error: 'Connection error. Please refresh the page.' };
          clearFieldHighlight(field);
          return;
        }
        
        if (!state.isValid) return;
        
        if (!response) {
          hideIndicator();
          clearFieldHighlight(field);
          return;
        }
        
        if (response.error) {
          showIndicator(field, false, true);
          state.fixedData = { error: response.error };
          clearFieldHighlight(field);
          return;
        }
        
        if (response.success && response.data) {
          state.fixedData = response.data;
          var hasChanges = response.data.fixed !== text;
          state.fixedData.changeCount = hasChanges ? getChangeCount(text, response.data.fixed) : 0;
          showIndicator(field, false, hasChanges);
          setFieldHighlight(field, hasChanges);
        } else {
          hideIndicator();
          clearFieldHighlight(field);
        }
      });
    } catch (e) {
      state.isChecking = false;
      if (e.message && e.message.indexOf('Extension context invalidated') !== -1) {
        safeCleanup();
      } else {
        hideIndicator();
        clearFieldHighlight(field);
      }
    }
  }

  function showIndicator(field, loading, hasErrors) {
    if (!state.isValid || !state.shadowRoot) return;

    hideIndicator();
    
    var rect = field.getBoundingClientRect();
    
    var indicator = document.createElement('div');
    indicator.className = 'edsxo-indicator';
    if (loading) indicator.classList.add('loading');
    if (hasErrors && !loading) indicator.classList.add('has-errors');
    
    var icon = document.createElement('span');
    icon.className = 'edsxo-indicator-icon';
    icon.textContent = hasErrors ? '\u270F\uFE0F' : '\u2728';
    
    var spinner = document.createElement('div');
    spinner.className = 'edsxo-spinner';
    
    indicator.appendChild(icon);
    indicator.appendChild(spinner);

    if (hasErrors && !loading && state.fixedData && state.fixedData.changeCount) {
      var badge = document.createElement('div');
      badge.className = 'edsxo-badge';
      var countValue = state.fixedData.changeCount;
      badge.textContent = countValue > 99 ? '99+' : String(countValue);
      indicator.appendChild(badge);
    }
    
    var x = rect.right - 40;
    var y = rect.top + 8;
    
    x = Math.max(VIEWPORT_PADDING, Math.min(x, window.innerWidth - 40));
    y = Math.max(VIEWPORT_PADDING, Math.min(y, window.innerHeight - 40));
    
    indicator.style.left = x + 'px';
    indicator.style.top = y + 'px';
    
    indicator.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleIndicatorClick(field);
    });
    
    state.shadowRoot.appendChild(indicator);
    state.currentIndicator = indicator;
  }

  function updateIndicatorPosition(field) {
    if (!state.currentIndicator) return;
    
    var rect = field.getBoundingClientRect();
    var x = rect.right - 40;
    var y = rect.top + 8;
    
    x = Math.max(VIEWPORT_PADDING, Math.min(x, window.innerWidth - 40));
    y = Math.max(VIEWPORT_PADDING, Math.min(y, window.innerHeight - 40));
    
    state.currentIndicator.style.left = x + 'px';
    state.currentIndicator.style.top = y + 'px';
  }

  function hideIndicator() {
    if (state.currentIndicator && state.currentIndicator.parentNode) {
      state.currentIndicator.remove();
    }
    state.currentIndicator = null;
  }

  function handleIndicatorClick(field) {
    if (state.isChecking) return;
    
    if (state.fixedData && state.fixedData.error) {
      showErrorCard(state.fixedData.error, field);
      return;
    }
    
    if (state.fixedData) {
      showSuggestionCard(field);
    } else {
      var text = getFieldText(field);
      if (text.length >= MIN_TEXT_LENGTH) {
        checkGrammar(field, text);
      }
    }
  }

  function showSuggestionCard(field) {
    if (!state.isValid || !state.shadowRoot) return;

    hideCard();
    
    var rect = field.getBoundingClientRect();
    var currentText = getFieldText(field);
    var fixedText = state.fixedData.fixed || currentText;
    var explanation = state.fixedData.explanation || '';
    var hasChanges = fixedText !== currentText;
    var diffMarkup = buildDiffMarkup(state.originalText, fixedText);
    
    var card = document.createElement('div');
    card.className = 'edsxo-card';
    
    var header = document.createElement('div');
    header.className = 'edsxo-card-header';
    
    var title = document.createElement('div');
    title.className = 'edsxo-card-title';
    title.innerHTML = '<span>\u2728</span><span>AI Writing Assistant</span>';
    
    var closeBtn = document.createElement('button');
    closeBtn.className = 'edsxo-close-btn';
    closeBtn.textContent = '\u00D7';
    closeBtn.onclick = function() { hideCard(); };
    
    header.appendChild(title);
    header.appendChild(closeBtn);
    
    var body = document.createElement('div');
    body.className = 'edsxo-card-body';
    
    if (!hasChanges) {
      var status = document.createElement('div');
      status.className = 'edsxo-status';
      status.innerHTML = '<div class="edsxo-status-icon">\u2705</div><div class="edsxo-status-text">Your text looks great! No issues found.</div>';
      body.appendChild(status);
    } else {
      var originalSection = document.createElement('div');
      originalSection.className = 'edsxo-section';
      originalSection.innerHTML = '<div class="edsxo-label"><span class="edsxo-dot original"></span>Original</div><div class="edsxo-text-box original">' + diffMarkup.original + '</div>';
      
      var fixedSection = document.createElement('div');
      fixedSection.className = 'edsxo-section';
      fixedSection.innerHTML = '<div class="edsxo-label"><span class="edsxo-dot fixed"></span>Suggested</div><div class="edsxo-text-box fixed">' + diffMarkup.fixed + '</div>';
      
      body.appendChild(originalSection);
      body.appendChild(fixedSection);
      
      if (explanation) {
        var explanationDiv = document.createElement('div');
        explanationDiv.className = 'edsxo-explanation';
        explanationDiv.innerHTML = '<strong>Why:</strong> ' + escapeHtml(explanation);
        body.appendChild(explanationDiv);
      }
    }
    
    card.appendChild(header);
    card.appendChild(body);
    
    if (hasChanges) {
      var footer = document.createElement('div');
      footer.className = 'edsxo-card-footer';
      
      var applyBtn = document.createElement('button');
      applyBtn.className = 'edsxo-btn edsxo-btn-primary';
      applyBtn.innerHTML = '<span>\u2705</span><span>Apply Fix</span>';
      applyBtn.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();

        state.skipNextInput = 3;
        applyFixedText(field, fixedText);
        state.originalText = fixedText;
        state.fixedData = null;
        clearFieldHighlight(field);
        hideCard();
        hideIndicator();
        
        applyBtn.innerHTML = '<span>\u2705</span><span>Applied!</span>';
      };
      
      var copyBtn = document.createElement('button');
      copyBtn.className = 'edsxo-btn edsxo-btn-secondary';
      copyBtn.innerHTML = '<span>\uD83D\uDCCB</span><span>Copy</span>';
      copyBtn.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        var textToCopy = fixedText;

        copyToClipboard(textToCopy).then(function() {
          copyBtn.innerHTML = '<span>\u2705</span><span>Copied!</span>';
          setTimeout(function() {
            copyBtn.innerHTML = '<span>\uD83D\uDCCB</span><span>Copy</span>';
          }, 1500);
        }).catch(function() {
          fallbackCopy(textToCopy, copyBtn);
        });
      };
      
      footer.appendChild(applyBtn);
      footer.appendChild(copyBtn);
      card.appendChild(footer);
    } else {
      var footer = document.createElement('div');
      footer.className = 'edsxo-card-footer';
      var dismissBtn = document.createElement('button');
      dismissBtn.className = 'edsxo-btn edsxo-btn-secondary';
      dismissBtn.textContent = 'Dismiss';
      dismissBtn.onclick = function() { hideCard(); };
      footer.appendChild(dismissBtn);
      card.appendChild(footer);
    }
    
    card.addEventListener('click', function(e) {
      e.stopPropagation();
    });

    state.shadowRoot.appendChild(card);
    state.currentCard = card;
    
    positionCard(card, rect);
  }

  function showErrorCard(message, field) {
    if (!state.isValid || !state.shadowRoot) return;

    hideCard();
    
    var rect = field.getBoundingClientRect();
    
    var card = document.createElement('div');
    card.className = 'edsxo-error-card';
    
    var title = document.createElement('div');
    title.className = 'edsxo-error-title';
    title.innerHTML = '<span>\u26A0\uFE0F</span><span>Error</span>';
    
    var msg = document.createElement('div');
    msg.className = 'edsxo-error-msg';
    msg.textContent = message;
    
    var dismissBtn = document.createElement('button');
    dismissBtn.className = 'edsxo-error-dismiss';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.onclick = function() { hideCard(); };
    
    card.appendChild(title);
    card.appendChild(msg);
    card.appendChild(dismissBtn);
    
    state.shadowRoot.appendChild(card);
    state.currentCard = card;
    
    positionCard(card, rect);
  }

  function positionCard(card, targetRect) {
    var cardRect = card.getBoundingClientRect();
    var viewportWidth = window.innerWidth;
    var viewportHeight = window.innerHeight;
    
    var x = targetRect.left;
    var y = targetRect.bottom + BUTTON_OFFSET;
    
    if (y + cardRect.height > viewportHeight - VIEWPORT_PADDING) {
      y = targetRect.top - cardRect.height - BUTTON_OFFSET;
    }
    
    if (y < VIEWPORT_PADDING) {
      y = VIEWPORT_PADDING;
    }
    
    if (x + cardRect.width > viewportWidth - VIEWPORT_PADDING) {
      x = viewportWidth - cardRect.width - VIEWPORT_PADDING;
    }
    
    if (x < VIEWPORT_PADDING) {
      x = VIEWPORT_PADDING;
    }
    
    card.style.left = x + 'px';
    card.style.top = y + 'px';
  }

  function hideCard() {
    if (state.currentCard && state.currentCard.parentNode) {
      state.currentCard.remove();
    }
    state.currentCard = null;
  }

  function handleClickOutside(event) {
    if (!state.currentCard) return;

    if (isEventInsideUI(event)) return;

    hideCard();
  }

  function isEventInsideUI(event) {
    if (event.target === state.shadowHost || event.target === state.currentCard || event.target === state.currentIndicator) {
      return true;
    }

    var path = event.composedPath ? event.composedPath() : [];
    for (var i = 0; i < path.length; i++) {
      if (path[i] === state.shadowHost || path[i] === state.currentCard || path[i] === state.currentIndicator) {
        return true;
      }
    }

    var x = event.clientX;
    var y = event.clientY;

    if (state.currentCard && isPointInsideElement(state.currentCard, x, y)) return true;
    if (state.currentIndicator && isPointInsideElement(state.currentIndicator, x, y)) return true;

    return false;
  }

  function isPointInsideElement(element, x, y) {
    var rect = element.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function handleResize() {
    hideIndicator();
    hideCard();
  }

  function handleScroll() {
    if (state.activeElement) {
      updateIndicatorPosition(state.activeElement);
    }
    hideCard();
  }

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function wrapDiff(text) {
    if (!text) return '';
    return '<span class="edsxo-diff">' + escapeHtml(text) + '</span>';
  }

  function getDiffSegments(originalText, fixedText) {
    if (originalText === fixedText) return null;

    var originalLength = originalText.length;
    var fixedLength = fixedText.length;
    var minLength = Math.min(originalLength, fixedLength);
    var prefix = 0;
    while (prefix < minLength && originalText.charAt(prefix) === fixedText.charAt(prefix)) {
      prefix++;
    }

    var suffix = 0;
    while (suffix < minLength - prefix &&
      originalText.charAt(originalLength - 1 - suffix) === fixedText.charAt(fixedLength - 1 - suffix)) {
      suffix++;
    }

    return {
      originalPrefix: originalText.slice(0, prefix),
      fixedPrefix: fixedText.slice(0, prefix),
      originalMid: originalText.slice(prefix, originalLength - suffix),
      fixedMid: fixedText.slice(prefix, fixedLength - suffix),
      originalSuffix: originalText.slice(originalLength - suffix),
      fixedSuffix: fixedText.slice(fixedLength - suffix)
    };
  }

  function buildDiffMarkup(originalText, fixedText) {
    var safeOriginal = originalText || '';
    var safeFixed = fixedText || '';
    if (safeOriginal === safeFixed) {
      return {
        original: escapeHtml(safeOriginal),
        fixed: escapeHtml(safeFixed)
      };
    }

    var diff = getDiffSegments(safeOriginal, safeFixed);
    if (!diff) {
      return {
        original: escapeHtml(safeOriginal),
        fixed: escapeHtml(safeFixed)
      };
    }

    return {
      original: escapeHtml(diff.originalPrefix) + wrapDiff(diff.originalMid) + escapeHtml(diff.originalSuffix),
      fixed: escapeHtml(diff.fixedPrefix) + wrapDiff(diff.fixedMid) + escapeHtml(diff.fixedSuffix)
    };
  }

  function countTokens(text) {
    var tokens = (text || '').trim().match(/\S+/g);
    return tokens ? tokens.length : 0;
  }

  function getChangeCount(originalText, fixedText) {
    if (!originalText || !fixedText) return 0;
    if (originalText === fixedText) return 0;

    var diff = getDiffSegments(originalText, fixedText);
    if (!diff) return 1;

    var count = Math.max(countTokens(diff.originalMid), countTokens(diff.fixedMid));
    return count > 0 ? count : 1;
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }

    try {
      if (window.top && window.top.navigator && window.top.navigator.clipboard && window.top.navigator.clipboard.writeText) {
        return window.top.navigator.clipboard.writeText(text);
      }
    } catch (e) {
    }

    return Promise.reject(new Error('Clipboard unavailable'));
  }

  function fallbackCopy(text, btn) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    
    try {
      var success = document.execCommand('copy');
      if (success) {
        btn.innerHTML = '<span>\u2705</span><span>Copied!</span>';
        setTimeout(function() {
          btn.innerHTML = '<span>\uD83D\uDCCB</span><span>Copy</span>';
        }, 1500);
      } else {
        btn.innerHTML = '<span>\u274C</span><span>Failed</span>';
        setTimeout(function() {
          btn.innerHTML = '<span>\uD83D\uDCCB</span><span>Copy</span>';
        }, 1500);
      }
    } catch (e) {
      btn.innerHTML = '<span>\u274C</span><span>Failed</span>';
      setTimeout(function() {
        btn.innerHTML = '<span>\uD83D\uDCCB</span><span>Copy</span>';
      }, 1500);
    }
    
    document.body.removeChild(textarea);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
