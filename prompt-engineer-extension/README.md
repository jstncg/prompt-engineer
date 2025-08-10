# Prompt Engineer Assistant

A Chrome extension that acts like **Grammarly for AI prompts** - providing live inline linting, contextual suggestions, and one-click rewrites to help anyone create more effective prompts without learning complex prompt engineering techniques.

## ✨ Features

- **🔍 Live Linting**: Real-time analysis that detects common issues like ambiguous language, missing structure, and filler words
- **💡 Smart Suggestions**: Contextual popover with actionable improvements and quick fixes
- **🤖 AI-Powered Rewrites**: One-click prompt improvements using Claude/GPT APIs with streaming responses
- **📊 Quality Scoring**: 0-100 quality score based on prompt engineering best practices
- **🎯 Universal Compatibility**: Works on any website with text inputs (ChatGPT, Claude, Notion, Google Docs, etc.)
- **🔒 Privacy-First**: Local analysis by default, optional API calls only when explicitly requested
- **⚡ Performance Optimized**: <30ms lint analysis, minimal memory footprint

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm/yarn
- Chrome browser for development
- (Optional) Anthropic API key for AI rewrites

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/prompt-engineer-extension.git
   cd prompt-engineer-extension
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Build the extension**
   ```bash
   npm run build
   ```

4. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (top right)
   - Click "Load unpacked" and select the `dist` folder

### Development Mode

1. **Start development server with hot reload**
   ```bash
   npm run dev
   ```

2. **Start mock API server** (in separate terminal)
   ```bash
   npm run mock-server
   ```

3. **Test on sample pages**
   - Open `src/dev/testPages/textarea.html` in Chrome
   - Open `src/dev/testPages/contenteditable.html` in Chrome
   - Try typing various prompts to see the assistant in action

## 🛠 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Content Script                          │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  📝 Editor Detection (MutationObserver)               │    │
│  │  🔍 Local Lint Engine (heuristic rules)              │    │
│  │  🎨 Overlay Renderer (SVG underlines + React popover) │    │
│  │  📐 Range Mapping (text indices → DOM rects)          │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────┼───────────────────────────────────────────┘
                     │ chrome.runtime.sendMessage()
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                Background Service Worker                        │
│  🚦 Rate Limiter  │  💾 Cache Manager  │  🔄 API Router        │
└─────────────────────┼───────────────────────────────────────────┘
                     │ HTTP/WebSocket
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│              External API (Anthropic/OpenAI)                   │
└─────────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
src/
├── manifest.json                 # Chrome extension manifest
├── content/
│   ├── index.ts                 # Main content script
│   ├── detectors/               # Editor detection & attachment
│   ├── overlay/                 # React/Preact UI components
│   ├── rangemap/                # Text→DOM coordinate mapping
│   ├── lint/                    # Local heuristic rules
│   └── messaging/               # Chrome runtime communication
├── background/
│   └── index.ts                 # Service worker & API handling
├── shared/
│   ├── types.ts                 # TypeScript interfaces
│   ├── diff/                    # Text patching utilities
│   └── utils/                   # Common utilities
├── options/                     # Extension settings page
├── popup/                       # Extension popup UI
└── dev/
    ├── mockServer.ts            # Development API server
    └── testPages/               # Test HTML pages
```

## 🧪 Testing

### Unit Tests
```bash
npm test
```

### End-to-End Tests
```bash
npm run test:e2e
```

### Manual Testing
- Load test pages: `src/dev/testPages/*.html`
- Try various prompt qualities (poor/fair/good examples provided)
- Test keyboard shortcuts: `Ctrl+Enter` for quick rewrite

## 🎛 Configuration

### API Setup

1. **Get API Key**
   - Anthropic: https://console.anthropic.com/
   - OpenAI: https://platform.openai.com/api-keys

2. **Configure Extension**
   - Right-click extension icon → Options
   - Enter your API key and endpoint
   - Configure site permissions and behavior

### Site Permissions

The extension requests `<all_urls>` permission to work universally, but you can:
- Enable only on specific sites via the options page
- Toggle per-site via the popup
- Default to off for privacy-sensitive domains

## 📊 Lint Rules

### Structure Rules (Weight: 7-8)
- **MISSING_ROLE**: Detects absence of role context
- **MISSING_TASK**: Identifies unclear objectives  
- **CONFLICTING_INSTRUCTIONS**: Finds contradictory requirements
- **MISSING_CONSTRAINTS**: Suggests adding boundaries

### Clarity Rules (Weight: 3-5)  
- **FLUFF_WORDS**: Removes hedging language ("maybe", "just")
- **PASSIVE_VOICE**: Suggests active alternatives
- **AMBIGUOUS_PRONOUNS**: Flags unclear references

### Specificity Rules (Weight: 5-6)
- **AMBIGUOUS_VERBS**: Replace vague actions with specific requests
- **VAGUE_QUANTITIES**: Replace "some", "many" with numbers
- **MISSING_METRICS**: Add measurable success criteria

### Format Rules (Weight: 4-6)
- **MISSING_OUTPUT_FORMAT**: Specify JSON, markdown, etc.
- **INCONSISTENT_FORMATTING**: Standardize structure

## 🔒 Privacy & Security

- **Local-First**: All linting happens locally using heuristic rules
- **Opt-In API**: Text only sent to external APIs when user explicitly requests rewrite  
- **No Keystroke Logging**: Only analyzes text content after debounced pauses
- **PII Redaction**: Basic email/phone number filtering before API calls
- **Secure Storage**: API keys stored in Chrome's encrypted storage

## 🌟 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add tests
4. Commit: `git commit -m 'Add amazing feature'`
5. Push: `git push origin feature/amazing-feature`
6. Open a Pull Request

### Development Guidelines

- **TypeScript**: Use strict types, no `any`
- **Performance**: Lint rules must complete <30ms per 1K chars
- **Accessibility**: ARIA labels, keyboard navigation, high contrast support
- **Browser Support**: Chrome 88+, Edge 88+ (Manifest V3)

## 📈 Roadmap

### v1.0 (MVP)
- [x] Basic editor detection
- [x] Local lint engine with 10+ rules  
- [x] SVG underlines and popover UI
- [x] One-click rewrite with mock API
- [x] Chrome extension packaging

### v1.1
- [ ] Real Anthropic/OpenAI API integration
- [ ] Streaming rewrite responses
- [ ] Advanced diff application
- [ ] Comprehensive test suite

### v1.2
- [ ] Custom rule configuration
- [ ] Prompt templates & snippets
- [ ] Analytics dashboard
- [ ] Firefox extension port

### v2.0
- [ ] Team collaboration features
- [ ] Prompt sharing & rating
- [ ] Advanced AI model selection
- [ ] Enterprise SSO integration

## 🐛 Known Issues

- **Large Documents**: Performance may degrade on >10K character texts
- **Shadow DOM**: Some editors in shadow DOM may not be detected
- **IME Input**: Composition events not fully handled for non-Latin scripts
- **Firefox**: Manifest V2 compatibility layer needed

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🤝 Support

- 📖 **Documentation**: [Wiki](https://github.com/your-repo/wiki)
- 🐛 **Bug Reports**: [Issues](https://github.com/your-repo/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions)
- 📧 **Email**: support@promptengineer.dev

---

**Made with ❤️ for the AI community**
