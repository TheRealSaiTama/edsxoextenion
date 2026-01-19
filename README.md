<p align="center">
  <img src="icons/icon128.png" alt="AI Grammar Editor" width="80" height="80">
</p>

<h1 align="center">AI Grammar & Style Editor</h1>

<p align="center">
  <strong>A Grammarly-like Chrome Extension powered by AI</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Manifest-V3-blue?style=flat-square" alt="Manifest V3">
  <img src="https://img.shields.io/badge/Chrome-88+-green?style=flat-square&logo=googlechrome" alt="Chrome 88+">
  <img src="https://img.shields.io/badge/JavaScript-Vanilla-yellow?style=flat-square&logo=javascript" alt="Vanilla JS">
  <img src="https://img.shields.io/badge/API-Groq-orange?style=flat-square" alt="Groq API">
  <img src="https://img.shields.io/badge/License-MIT-purple?style=flat-square" alt="MIT License">
</p>

<p align="center">
  Built for <strong>Assignment 3 - Chrome Extension (Grammarly-like)</strong>
</p>

---

## ✨ What The Extension Does

This extension **automatically detects grammar and spelling mistakes** in text fields and suggests corrections — just like Grammarly!

### How It Works

| Step | Action |
|------|--------|
| 1 | **Focus** on any text field (textarea, input, or contenteditable) |
| 2 | **Type** your text — the extension monitors your input |
| 3 | **Pause** for ~0.6 seconds — it automatically checks your text |
| 4 | **See indicator** — orange pencil = errors found, purple sparkle = all good |
| 5 | **Click indicator** to see suggestions with explanations |
| 6 | **Apply Fix** to replace text instantly, or **Copy** to clipboard |

---

## 🎯 Key Features

| Feature | Description |
|---------|-------------|
| 🌐 **Universal** | Works on ALL websites — Reddit, Gmail, Twitter, Google Docs, etc. |
| ⚡ **Real-time** | Checks text automatically as you type (0.6s debounce) |
| 🎨 **Visual Indicator** | Floating icon shows checking status and error count |
| 🔶 **Field Highlight** | Orange outline on text fields with detected issues |
| 📝 **Inline Diff** | Highlights exactly what changed in the suggestion card |
| 🔢 **Change Badge** | Shows count of corrections on the indicator |
| ✅ **One-click Fix** | Apply corrections instantly with a single click |
| 📋 **Copy Option** | Copy the corrected text to clipboard |
| 🌙 **Dark Mode** | Automatic dark mode support |
| 🔒 **Isolated UI** | Shadow DOM prevents CSS conflicts with host websites |

---

## 📁 File Structure

```
edsxo-aiextension/
├── manifest.json       # Extension configuration (Manifest V3)
├── popup.html          # Settings popup UI
├── popup.js            # API key storage logic
├── content.js          # Grammarly-like detection & UI
├── background.js       # Service worker with API calls
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## 🚀 How to Install

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/edsxo-aiextension.git
```

Or download as ZIP and extract.

### Step 2: Load in Chrome

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `edsxo-aiextension` folder
5. The extension icon appears in your toolbar ✨

### Step 3: Configure API Key

1. Click the extension icon in Chrome toolbar
2. Get your free API key from [Groq Console](https://console.groq.com/keys)
3. Paste the key and click **Save API Key**
4. You'll see a success message

### Step 4: Start Using

1. Go to any website with text fields
2. Click on a textarea or input
3. Type some text (minimum 10 characters)
4. Wait ~0.6 seconds after typing
5. Click the indicator to see suggestions
6. Click **Apply Fix** to correct the text!

---

## ⚙️ How It Works

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser Tab                          │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                   Host Website                         │  │
│  │                                                        │  │
│  │   [User types in text field] ─────────┐                │  │
│  │                                        ▼                │  │
│  │   ┌────────────────────────────────────────────────┐   │  │
│  │   │     Shadow DOM (#edsxo-host, closed mode)      │   │  │
│  │   │  ┌──────────────┐  ┌────────────────────────┐  │   │  │
│  │   │  │  Indicator   │  │   Suggestion Card      │  │   │  │
│  │   │  │  (floating)  │  │   (Original/Fixed)     │  │   │  │
│  │   │  └──────────────┘  └────────────────────────┘  │   │  │
│  │   └────────────────────────────────────────────────┘   │  │
│  └───────────────────────────────────────────────────────┘  │
│                              │                              │
│                              ▼                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │            content.js (Content Script)                │  │
│  │  • Monitors focus/input on text fields               │  │
│  │  • Debounces input (0.6s after typing stops)         │  │
│  │  • Shows floating indicator & suggestion card         │  │
│  │  • Applies fixes to text fields                       │  │
│  └──────────────────────────┬───────────────────────────┘  │
└─────────────────────────────┼──────────────────────────────┘
                              │ chrome.runtime.sendMessage
                              ▼
┌──────────────────────────────────────────────────────────────┐
│              background.js (Service Worker)                   │
│  • Receives messages from content script                     │
│  • Retrieves API key from chrome.storage.local              │
│  • Calls Groq API with grammar/spelling prompt               │
│  • Parses JSON response and returns to content script        │
└──────────────────────────────┬───────────────────────────────┘
                               │ fetch()
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                         Groq API                              │
│  Model: openai/gpt-oss-120b                                   │
│  Endpoint: https://api.groq.com/openai/v1/chat/completions   │
│  Returns: { fixed: string, explanation: string }             │
└──────────────────────────────────────────────────────────────┘
```

---

## 🔐 API Usage

This extension uses the **Groq API** with the `openai/gpt-oss-120b` model.

### Getting an API Key

1. Visit [Groq Console](https://console.groq.com/keys)
2. Sign up or log in
3. Click **Create API Key**
4. Copy the key
5. Paste it in the extension popup

> ⚠️ **Note**: API keys are stored locally in your browser and never shared with anyone except Groq's API servers.

---

## 🛡️ Permissions Explained

| Permission | Why It's Needed |
|------------|-----------------|
| `activeTab` | Access the current tab when interacting with the extension |
| `clipboardWrite` | Copy corrected text to clipboard |
| `scripting` | Inject content script into web pages |
| `storage` | Store API key locally and securely |
| `<all_urls>` | Run on any website to check grammar |

---

## 📋 Supported Text Fields

- ✅ `<textarea>` elements
- ✅ `<input type="text">` elements
- ✅ `<input type="email">` elements
- ✅ `<input type="search">` elements
- ✅ `[contenteditable="true"]` elements
- ✅ Works in iframes (Gmail, Google Docs, etc.)

---

## 🌐 Browser Compatibility

| Browser | Minimum Version |
|---------|-----------------|
| Chrome | 88+ |
| Edge | 88+ (Chromium) |
| Brave | Latest |
| Opera | Latest |
| Other Chromium browsers | Latest |

---

## 🔧 Troubleshooting

### Indicator doesn't appear

- Ensure the extension is enabled in `chrome://extensions`
- Refresh the page after installing
- Type at least 10 characters
- Wait ~0.6 seconds after stopping typing

### "API key not configured" error

- Click the extension icon and add your Groq API key
- Make sure you see a success message after saving

### "Invalid API key" error

- Verify the API key is correct
- Generate a new key from [Groq Console](https://console.groq.com/keys)

### Apply Fix not working

- Hard refresh the page (Ctrl+Shift+R)
- For complex editors (like Reddit), the extension uses `execCommand` for compatibility

---

## 🎬 Demo Video Outline (2–3 min)

1. **Intro** — Show `chrome://extensions` with extension loaded
2. **Setup** — Open popup, show API key field (don't show actual key)
3. **Demo** — Go to a website, type text with typos
4. **Indicator** — Show the floating indicator appearing
5. **Suggestion** — Click indicator, show Original vs Suggested
6. **Apply** — Click Apply Fix, show text replaced
7. **Copy** — Show Copy button functionality
8. **Wrap-up** — Summarize features

---

## 🔒 Security Notes

- API key stored **locally** in Chrome storage
- Key only sent to Groq API servers
- Shadow DOM prevents websites from accessing extension UI
- **No API keys or secrets in this repository**

---

## 📄 License

MIT License — feel free to use, modify, and distribute.

---

## 👨‍💻 Author

Built for **Assignment 3 - Chrome Extension (Grammarly-like)**

---

<p align="center">
  <strong>⭐ Star this repo if you found it helpful!</strong>
</p>
