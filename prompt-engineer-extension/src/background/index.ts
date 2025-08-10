import type { RewriteRequest, RewriteResponse, ExtensionSettings, ChromeMessage } from '@/shared/types';

class BackgroundService {
  private cache = new Map<string, { data: RewriteResponse; timestamp: number }>();
  private rateLimiter = new TokenBucketLimiter(10, 60000); // 10 requests per minute
  private settings: ExtensionSettings = {
    apiEndpoint: 'https://api.anthropic.com',
    apiKey: '',
    enabledSites: ['*'],
    defaultModel: 'anthropic',
    autoRewrite: false
  };

  constructor() {
    this.setupMessageHandlers();
    this.loadSettings();
    this.startCacheCleanup();
  }

  private setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message: ChromeMessage, sender, sendResponse) => {
      this.handleMessage(message, sender)
        .then(sendResponse)
        .catch(error => sendResponse({ error: error.message }));
      
      return true; // Keep message channel open for async response
    });
  }

  private async handleMessage(message: ChromeMessage, sender: chrome.runtime.MessageSender) {
    if (!sender.tab) return { error: 'Invalid sender' };

    switch (message.type) {
      case 'REWRITE_REQUEST':
        return this.handleRewriteRequest(message.payload, sender.tab.id!);
      
      case 'GET_SETTINGS':
        return this.getSettings();
      
      case 'UPDATE_SETTINGS':
        return this.updateSettings(message.payload);
      
      default:
        return { error: 'Unknown message type' };
    }
  }

  private async handleRewriteRequest(
    request: RewriteRequest, 
    tabId: number
  ): Promise<RewriteResponse | { error: string }> {
    try {
      // Rate limiting
      if (!this.rateLimiter.checkLimit()) {
        return { error: 'Rate limit exceeded. Please try again later.' };
      }

      // Check cache first
      const cacheKey = this.getCacheKey(request);
      const cached = this.cache.get(cacheKey);
      
      if (cached && Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
        return cached.data;
      }

      // Make API request with exponential backoff
      const response = await this.rewriteWithAPI(request);
      
      // Cache the result
      this.cache.set(cacheKey, {
        data: response,
        timestamp: Date.now()
      });

      return response;

    } catch (error) {
      console.error('Rewrite request failed:', error);
      return { error: `Rewrite failed: ${(error as Error).message}` };
    }
  }

  private async rewriteWithAPI(request: RewriteRequest): Promise<RewriteResponse> {
    const { apiEndpoint, apiKey } = this.settings;
    
    if (!apiKey) {
      throw new Error('API key not configured');
    }

    // Exponential backoff retry logic
    const maxRetries = 3;
    let delay = 1000;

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

    throw new Error('Max retries exceeded');
  }

  private async makeAPIRequest(request: RewriteRequest): Promise<RewriteResponse> {
    const { apiEndpoint, apiKey } = this.settings;
    
    // Mock response for development/demo
    if (apiEndpoint.includes('mock') || !apiKey) {
      return this.generateMockResponse(request);
    }

    const anthropicRequest = {
      model: 'claude-3-sonnet-20240229',
      max_tokens: request.maxTokens || 1000,
      messages: [{
        role: 'user',
        content: this.buildRewritePrompt(request)
      }]
    };

    const response = await fetch(`${apiEndpoint}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(anthropicRequest)
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return this.parseAPIResponse(request, data);
  }

  private buildRewritePrompt(request: RewriteRequest): string {
    const stylePrompts = {
      'concise-analyst': 'Rewrite this prompt to be more concise and analytical.',
      'teacher': 'Rewrite this prompt to be more educational and explanatory.',
      'json-only': 'Rewrite this prompt to clearly request JSON output.',
      'creative': 'Rewrite this prompt to be more creative and engaging.'
    };

    const styleInstruction = stylePrompts[request.stylePreset || 'concise-analyst'];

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

  private parseAPIResponse(request: RewriteRequest, apiResponse: any): RewriteResponse {
    const rewrittenText = apiResponse.content[0]?.text || request.text;
    
    // Generate simple diffs
    const diffs = [{
      type: 'replace' as const,
      start: 0,
      end: request.text.length,
      text: rewrittenText
    }];

    // Mock quality score calculation
    const qualityScore = Math.min(100, Math.max(50, 
      60 + (rewrittenText.length > request.text.length ? 15 : 0) +
      (rewrittenText.includes('You are') ? 10 : 0) +
      (rewrittenText.includes('format') ? 10 : 0)
    ));

    return {
      rewritten: rewrittenText,
      suggestions: [],
      diffs,
      qualityScore,
      reasoning: 'Improved clarity, structure, and specificity',
      metadata: {
        model: request.targetModel,
        tokensUsed: apiResponse.usage?.total_tokens || 0,
        processingTime: 1000,
        cached: false
      }
    };
  }

  private generateMockResponse(request: RewriteRequest): RewriteResponse {
    // Generate an improved version of the prompt
    let rewritten = request.text;

    // Add role context if missing
    if (!rewritten.match(/\b(you are|act as|as a)\b/i)) {
      rewritten = `You are an expert assistant. ${rewritten}`;
    }

    // Add format instruction if missing
    if (!rewritten.match(/\b(format|output|return)\b/i)) {
      rewritten += ' Please format your response clearly.';
    }

    // Simple quality score
    const qualityScore = Math.min(100, 
      50 + (rewritten.includes('You are') ? 20 : 0) +
      (rewritten.includes('format') ? 15 : 0) +
      (rewritten.length > request.text.length ? 10 : 0)
    );

    return {
      rewritten,
      suggestions: [],
      diffs: [{
        type: 'replace' as const,
        start: 0,
        end: request.text.length,
        text: rewritten
      }],
      qualityScore,
      reasoning: 'Added role context and format instructions',
      metadata: {
        model: 'mock-v1',
        tokensUsed: Math.floor(rewritten.length / 4),
        processingTime: 500 + Math.random() * 1000,
        cached: false
      }
    };
  }

  private getCacheKey(request: RewriteRequest): string {
    const hash = this.simpleHash(
      JSON.stringify({
        text: request.text,
        model: request.targetModel,
        style: request.stylePreset
      })
    );
    return `rewrite_${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  private async loadSettings() {
    const result = await chrome.storage.sync.get([
      'apiEndpoint',
      'apiKey', 
      'enabledSites',
      'defaultModel',
      'autoRewrite'
    ]);

    this.settings = {
      apiEndpoint: result.apiEndpoint || 'https://api.anthropic.com',
      apiKey: result.apiKey || '',
      enabledSites: result.enabledSites || ['*'],
      defaultModel: result.defaultModel || 'anthropic',
      autoRewrite: result.autoRewrite || false
    };
  }

  private async getSettings() {
    await this.loadSettings();
    return this.settings;
  }

  private async updateSettings(newSettings: Partial<ExtensionSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    await chrome.storage.sync.set(newSettings);
    return { success: true };
  }

  private startCacheCleanup() {
    // Clean expired cache entries every hour
    setInterval(() => {
      const now = Date.now();
      const expired = [];
      
      for (const [key, value] of this.cache.entries()) {
        if (now - value.timestamp > 24 * 60 * 60 * 1000) {
          expired.push(key);
        }
      }
      
      expired.forEach(key => this.cache.delete(key));
    }, 60 * 60 * 1000);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Token bucket rate limiter
class TokenBucketLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private capacity: number,
    private refillInterval: number
  ) {
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }

  checkLimit(): boolean {
    this.refillTokens();
    
    if (this.tokens > 0) {
      this.tokens--;
      return true;
    }
    
    return false;
  }

  private refillTokens() {
    const now = Date.now();
    const timePassed = now - this.lastRefill;
    const tokensToAdd = Math.floor(timePassed / this.refillInterval * this.capacity);
    
    this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}

// Initialize service
new BackgroundService();
