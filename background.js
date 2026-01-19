(function() {
  'use strict';

  var STORAGE_KEY = 'edsxo_groq_api_key';
  var GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
  var MODEL = 'openai/gpt-oss-120b';
  var REQUEST_TIMEOUT = 30000;

  var SYSTEM_PROMPT = 'You are a precise grammar, spelling, and style editor. Fix errors, improve clarity and punctuation, and keep the same meaning and tone. Preserve original formatting and line breaks. Respond with ONLY valid JSON in this exact format: {"fixed": "corrected text here", "explanation": "brief explanation"}. Do not include any extra text.';

  chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.type === 'FIX_GRAMMAR') {
      handleFixGrammar(request.text)
        .then(function(result) {
          sendResponse(result);
        })
        .catch(function(error) {
          sendResponse({ error: error.message || 'An unexpected error occurred' });
        });
      return true;
    }

    if (request.type === 'API_KEY_UPDATED') {
      return false;
    }

    return false;
  });

  function handleFixGrammar(text) {
    if (!text || typeof text !== 'string') {
      return Promise.resolve({ error: 'No text provided' });
    }

    var trimmedText = text.trim();
    if (trimmedText.length === 0) {
      return Promise.resolve({ error: 'Empty text provided' });
    }

    if (trimmedText.length > 5000) {
      return Promise.resolve({ error: 'Text is too long. Please select less than 5000 characters.' });
    }

    return getApiKey()
      .then(function(apiKey) {
        if (!apiKey) {
          return { error: 'API key not configured. Click the extension icon to add your Groq API key.' };
        }

        return callGroqApi(apiKey, trimmedText);
      });
  }

  function getApiKey() {
    return new Promise(function(resolve) {
      chrome.storage.local.get([STORAGE_KEY], function(result) {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(result[STORAGE_KEY] || null);
      });
    });
  }

  function callGroqApi(apiKey, text) {
    var url = GROQ_API_URL;

    var requestBody = {
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: 'Text to fix:\n"' + text + '"' }
      ],
      temperature: 1,
      top_p: 1,
      max_tokens: 8192,
      stream: false
    };

    var controller = new AbortController();
    var timeoutId = setTimeout(function() {
      controller.abort();
    }, REQUEST_TIMEOUT);

    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    })
      .then(function(response) {
        clearTimeout(timeoutId);
        return handleApiResponse(response, text);
      })
      .catch(function(error) {
        clearTimeout(timeoutId);
        return handleApiError(error);
      });
  }

  function handleApiResponse(response, originalText) {
    if (!response.ok) {
      return response.json()
        .then(function(errorData) {
          var errorMessage = extractErrorMessage(errorData, response.status);
          return { error: errorMessage };
        })
        .catch(function() {
          return { error: getHttpErrorMessage(response.status) };
        });
    }

    return response.json()
      .then(function(data) {
        return parseGroqResponse(data, originalText);
      });
  }

  function extractErrorMessage(errorData, status) {
    if (errorData && errorData.error) {
      var apiError = errorData.error;
      var message = apiError.message || '';
      var lowerMessage = message.toLowerCase();

      if (lowerMessage.indexOf('api key') !== -1 || lowerMessage.indexOf('apikey') !== -1 || lowerMessage.indexOf('authorization') !== -1) {
        return 'Invalid API key. Please check your key in the extension settings.';
      }
      if (lowerMessage.indexOf('quota') !== -1) {
        return 'API quota exceeded. Please try again later or check your billing.';
      }
      if (lowerMessage.indexOf('rate') !== -1) {
        return 'Rate limit exceeded. Please wait a moment and try again.';
      }
      if (lowerMessage.indexOf('not found') !== -1 || lowerMessage.indexOf('model') !== -1) {
        return 'Model not available. Please try again.';
      }

      return message || getHttpErrorMessage(status);
    }

    return getHttpErrorMessage(status);
  }

  function getHttpErrorMessage(status) {
    var messages = {
      400: 'Bad request. Please try again with different text.',
      401: 'Invalid API key. Please update your key in settings.',
      403: 'Access forbidden. Please check your API key permissions.',
      404: 'API endpoint not found. Please try again later.',
      429: 'Too many requests. Please wait a moment and try again.',
      500: 'Server error. Please try again later.',
      502: 'Service temporarily unavailable. Please try again.',
      503: 'Service overloaded. Please try again in a few minutes.'
    };

    return messages[status] || 'Request failed with status ' + status;
  }

  function handleApiError(error) {
    if (error.name === 'AbortError') {
      return { error: 'Request timed out. Please try again.' };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { error: 'No internet connection. Please check your network.' };
    }

    return { error: 'Network error. Please check your connection and try again.' };
  }

  function parseGroqResponse(data, originalText) {
    if (!data) {
      return { error: 'Empty response from API' };
    }

    if (data.error) {
      return { error: data.error.message || 'API returned an error' };
    }

    var responseText = '';

    if (data.choices && data.choices.length > 0) {
      var choice = data.choices[0];
      if (choice.message && typeof choice.message.content === 'string') {
        responseText = choice.message.content;
      } else if (typeof choice.text === 'string') {
        responseText = choice.text;
      }
    }

    if (!responseText) {
      return {
        success: true,
        data: {
          fixed: originalText,
          explanation: 'No changes needed.'
        }
      };
    }

    return parseJsonResponse(responseText, originalText);
  }

  function parseJsonResponse(text, originalText) {
    var cleanedText = text.trim();

    cleanedText = cleanedText.replace(/^```json\s*/i, '');
    cleanedText = cleanedText.replace(/^```\s*/i, '');
    cleanedText = cleanedText.replace(/\s*```$/i, '');
    cleanedText = cleanedText.trim();

    try {
      var parsed = JSON.parse(cleanedText);

      if (parsed.fixed && typeof parsed.fixed === 'string') {
        return {
          success: true,
          data: {
            fixed: parsed.fixed.trim(),
            explanation: parsed.explanation ? parsed.explanation.trim() : 'Grammar and style improvements applied.'
          }
        };
      }
    } catch (e) {
    }

    var jsonMatch = cleanedText.match(/\{[\s\S]*"fixed"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        var extracted = JSON.parse(jsonMatch[0]);
        if (extracted.fixed) {
          return {
            success: true,
            data: {
              fixed: extracted.fixed.trim(),
              explanation: extracted.explanation ? extracted.explanation.trim() : 'Grammar and style improvements applied.'
            }
          };
        }
      } catch (e2) {
      }
    }

    var fixedMatch = cleanedText.match(/"fixed"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (fixedMatch && fixedMatch[1]) {
      var fixedText = fixedMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
      return {
        success: true,
        data: {
          fixed: fixedText.trim(),
          explanation: 'Grammar and style improvements applied.'
        }
      };
    }

    var colonMatch = cleanedText.match(/fixed['"]*\s*:\s*['"]((?:[^'"\\]|\\.)*)['"]/)
    if (colonMatch && colonMatch[1]) {
      return {
        success: true,
        data: {
          fixed: colonMatch[1].trim(),
          explanation: 'Grammar and style improvements applied.'
        }
      };
    }

    if (cleanedText.length > 0 && cleanedText.length < 3000 && !cleanedText.startsWith('{')) {
      return {
        success: true,
        data: {
          fixed: cleanedText,
          explanation: 'Text processed by AI.'
        }
      };
    }

    return {
      success: true,
      data: {
        fixed: originalText,
        explanation: 'No changes needed.'
      }
    };
  }
})();
