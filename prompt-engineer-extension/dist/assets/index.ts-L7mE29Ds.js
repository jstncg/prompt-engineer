class BackgroundService {
  constructor() {
    this.cache = /* @__PURE__ */ new Map();
    this.rateLimiter = new TokenBucketLimiter(10, 6e4);
    this.settings = {
      apiEndpoint: "https://api.anthropic.com",
      apiKey: "",
      enabledSites: ["*"],
      defaultModel: "anthropic",
      autoRewrite: false
    };
    this.setupMessageHandlers();
    this.loadSettings();
    this.startCacheCleanup();
  }
  setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender).then(sendResponse).catch((error) => sendResponse({ error: error.message }));
      return true;
    });
  }
  async handleMessage(message, sender) {
    if (!sender.tab) return { error: "Invalid sender" };
    switch (message.type) {
      case "REWRITE_REQUEST":
        return this.handleRewriteRequest(message.payload, sender.tab.id);
      case "GET_SETTINGS":
        return this.getSettings();
      case "UPDATE_SETTINGS":
        return this.updateSettings(message.payload);
      default:
        return { error: "Unknown message type" };
    }
  }
  async handleRewriteRequest(request, tabId) {
    try {
      if (!this.rateLimiter.checkLimit()) {
        return { error: "Rate limit exceeded. Please try again later." };
      }
      const cacheKey = this.getCacheKey(request);
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < 24 * 60 * 60 * 1e3) {
        return cached.data;
      }
      const response = await this.rewriteWithAPI(request);
      this.cache.set(cacheKey, {
        data: response,
        timestamp: Date.now()
      });
      return response;
    } catch (error) {
      console.error("Rewrite request failed:", error);
      return { error: `Rewrite failed: ${error.message}` };
    }
  }
  async rewriteWithAPI(request) {
    const { apiEndpoint, apiKey } = this.settings;
    if (!apiKey) {
      throw new Error("API key not configured");
    }
    const maxRetries = 3;
    let delay = 1e3;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await this.makeAPIRequest(request);
        return response;
      } catch (error) {
        if (attempt === maxRetries - 1) throw error;
        await this.sleep(delay);
        delay *= 2;
      }
    }
    throw new Error("Max retries exceeded");
  }
  async makeAPIRequest(request) {
    const { apiEndpoint, apiKey } = this.settings;
    if (apiEndpoint.includes("mock") || !apiKey) {
      return this.generateMockResponse(request);
    }
    const anthropicRequest = {
      model: "claude-3-sonnet-20240229",
      max_tokens: request.maxTokens || 1e3,
      messages: [{
        role: "user",
        content: this.buildRewritePrompt(request)
      }]
    };
    const response = await fetch(`${apiEndpoint}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(anthropicRequest)
    });
    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }
    const data = await response.json();
    return this.parseAPIResponse(request, data);
  }
  buildRewritePrompt(request) {
    const stylePrompts = {
      "concise-analyst": "Rewrite this prompt to be more concise and analytical.",
      "teacher": "Rewrite this prompt to be more educational and explanatory.",
      "json-only": "Rewrite this prompt to clearly request JSON output.",
      "creative": "Rewrite this prompt to be more creative and engaging."
    };
    const styleInstruction = stylePrompts[request.stylePreset || "concise-analyst"];
    return `You are an expert prompt engineer. Your task is to improve the following prompt by making it clearer, more specific, and more effective.

${styleInstruction}

Follow these principles:
1. Start with role context ("You are a...")
2. Clearly state the task
3. Add specific constraints or requirements
4. Specify the desired output format
5. Include examples if helpful

Original prompt:
"${request.text}"

Please respond with ONLY the improved prompt text, no explanation or commentary.`;
  }
  parseAPIResponse(request, apiResponse) {
    var _a, _b;
    const rewrittenText = ((_a = apiResponse.content[0]) == null ? void 0 : _a.text) || request.text;
    const diffs = [{
      type: "replace",
      start: 0,
      end: request.text.length,
      text: rewrittenText
    }];
    const qualityScore = Math.min(100, Math.max(
      50,
      60 + (rewrittenText.length > request.text.length ? 15 : 0) + (rewrittenText.includes("You are") ? 10 : 0) + (rewrittenText.includes("format") ? 10 : 0)
    ));
    return {
      rewritten: rewrittenText,
      suggestions: [],
      diffs,
      qualityScore,
      reasoning: "Improved clarity, structure, and specificity",
      metadata: {
        model: request.targetModel,
        tokensUsed: ((_b = apiResponse.usage) == null ? void 0 : _b.total_tokens) || 0,
        processingTime: 1e3,
        cached: false
      }
    };
  }
  generateMockResponse(request) {
    let rewritten = request.text;
    if (!rewritten.match(/\b(you are|act as|as a)\b/i)) {
      rewritten = `You are an expert assistant. ${rewritten}`;
    }
    if (!rewritten.match(/\b(format|output|return)\b/i)) {
      rewritten += " Please format your response clearly.";
    }
    const qualityScore = Math.min(
      100,
      50 + (rewritten.includes("You are") ? 20 : 0) + (rewritten.includes("format") ? 15 : 0) + (rewritten.length > request.text.length ? 10 : 0)
    );
    return {
      rewritten,
      suggestions: [],
      diffs: [{
        type: "replace",
        start: 0,
        end: request.text.length,
        text: rewritten
      }],
      qualityScore,
      reasoning: "Added role context and format instructions",
      metadata: {
        model: "mock-v1",
        tokensUsed: Math.floor(rewritten.length / 4),
        processingTime: 500 + Math.random() * 1e3,
        cached: false
      }
    };
  }
  getCacheKey(request) {
    const hash = this.simpleHash(
      JSON.stringify({
        text: request.text,
        model: request.targetModel,
        style: request.stylePreset
      })
    );
    return `rewrite_${hash}`;
  }
  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }
  async loadSettings() {
    const result = await chrome.storage.sync.get([
      "apiEndpoint",
      "apiKey",
      "enabledSites",
      "defaultModel",
      "autoRewrite"
    ]);
    this.settings = {
      apiEndpoint: result.apiEndpoint || "https://api.anthropic.com",
      apiKey: result.apiKey || "",
      enabledSites: result.enabledSites || ["*"],
      defaultModel: result.defaultModel || "anthropic",
      autoRewrite: result.autoRewrite || false
    };
  }
  async getSettings() {
    await this.loadSettings();
    return this.settings;
  }
  async updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    await chrome.storage.sync.set(newSettings);
    return { success: true };
  }
  startCacheCleanup() {
    setInterval(() => {
      const now = Date.now();
      const expired = [];
      for (const [key, value] of this.cache.entries()) {
        if (now - value.timestamp > 24 * 60 * 60 * 1e3) {
          expired.push(key);
        }
      }
      expired.forEach((key) => this.cache.delete(key));
    }, 60 * 60 * 1e3);
  }
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
class TokenBucketLimiter {
  constructor(capacity, refillInterval) {
    this.capacity = capacity;
    this.refillInterval = refillInterval;
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }
  checkLimit() {
    this.refillTokens();
    if (this.tokens > 0) {
      this.tokens--;
      return true;
    }
    return false;
  }
  refillTokens() {
    const now = Date.now();
    const timePassed = now - this.lastRefill;
    const tokensToAdd = Math.floor(timePassed / this.refillInterval * this.capacity);
    this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}
new BackgroundService();
