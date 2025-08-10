// Mock API server for development and testing
import Fastify from 'fastify';
import type { RewriteRequest, RewriteResponse } from '@/shared/types';

const fastify = Fastify({ logger: true });

// Enable CORS for extension requests
// Note: This would need to be inside an async function in a real implementation

// Mock rewrite endpoint
fastify.post<{ Body: RewriteRequest }>('/v1/messages', async (request, reply) => {
  const { text, targetModel, stylePreset, maxTokens } = request.body;
  
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 1200));
  
  // Generate mock improved prompt
  const response = generateMockRewrite(text, stylePreset);
  
  // Return Anthropic-compatible response format
  return {
    id: `msg_${Date.now()}`,
    type: 'message',
    role: 'assistant',
    content: [{
      type: 'text',
      text: response.rewritten
    }],
    model: 'claude-3-sonnet-20240229',
    stop_reason: 'end_turn',
    usage: {
      input_tokens: Math.floor(text.length / 4),
      output_tokens: Math.floor(response.rewritten.length / 4),
      total_tokens: Math.floor((text.length + response.rewritten.length) / 4)
    }
  };
});

// Direct rewrite endpoint for testing
fastify.post<{ Body: RewriteRequest }>('/rewrite', async (request, reply) => {
  const { text, targetModel, stylePreset } = request.body;
  
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 800));
  
  const response = generateMockRewrite(text, stylePreset);
  return response;
});

// Health check endpoint
fastify.get('/health', async (request, reply) => {
  return { status: 'ok', timestamp: Date.now() };
});

function generateMockRewrite(originalText: string, stylePreset?: string): RewriteResponse {
  let rewritten = originalText.trim();
  const improvements = [];

  // Add role context if missing
  if (!rewritten.match(/\b(you are|act as|as a)\b/i)) {
    const roles = {
      'concise-analyst': 'You are a skilled data analyst.',
      'teacher': 'You are an expert educator.',
      'json-only': 'You are a structured data specialist.',
      'creative': 'You are a creative writing assistant.'
    };
    
    const role = roles[stylePreset as keyof typeof roles] || 'You are an expert assistant.';
    rewritten = `${role} ${rewritten}`;
    improvements.push('Added role context');
  }

  // Add structure based on style preset
  switch (stylePreset) {
    case 'concise-analyst':
      if (!rewritten.includes('format')) {
        rewritten += ' Provide your analysis in a clear, concise format with key findings highlighted.';
        improvements.push('Added format specification');
      }
      break;
      
    case 'teacher':
      if (!rewritten.includes('explain') && !rewritten.includes('example')) {
        rewritten += ' Please explain your reasoning step-by-step and include relevant examples.';
        improvements.push('Added educational elements');
      }
      break;
      
    case 'json-only':
      if (!rewritten.toLowerCase().includes('json')) {
        rewritten += ' Format your response as valid JSON.';
        improvements.push('Added JSON format requirement');
      }
      break;
      
    case 'creative':
      if (!rewritten.includes('creative') && !rewritten.includes('engaging')) {
        rewritten += ' Be creative and engaging in your response.';
        improvements.push('Added creative direction');
      }
      break;
  }

  // Remove common filler words
  const originalLength = rewritten.length;
  rewritten = rewritten
    .replace(/\b(just|maybe|perhaps|kind of|sort of)\b\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  if (rewritten.length < originalLength) {
    improvements.push('Removed filler words');
  }

  // Add constraints if prompt is long
  if (originalText.length > 150 && !rewritten.match(/\b(limit|maximum|within|under)\b/i)) {
    rewritten += ' Keep your response focused and under 200 words.';
    improvements.push('Added length constraints');
  }

  // Calculate quality score
  const qualityScore = calculateMockQualityScore(originalText, rewritten);

  // Generate simple diffs
  const diffs = [{
    type: 'replace' as const,
    start: 0,
    end: originalText.length,
    text: rewritten
  }];

  return {
    rewritten,
    suggestions: [],
    diffs,
    qualityScore,
    reasoning: improvements.length > 0 
      ? `Improvements made: ${improvements.join(', ')}`
      : 'Minor refinements for clarity',
    metadata: {
      model: 'mock-claude-3',
      tokensUsed: Math.floor((originalText.length + rewritten.length) / 4),
      processingTime: 800 + Math.random() * 400,
      cached: false
    }
  };
}

function calculateMockQualityScore(original: string, rewritten: string): number {
  let score = 60; // Base score

  // Role context bonus
  if (rewritten.match(/\b(you are|act as|as a)\b/i)) score += 15;
  
  // Format specification bonus
  if (rewritten.match(/\b(format|json|markdown|list)\b/i)) score += 10;
  
  // Length appropriateness
  if (rewritten.length > original.length && rewritten.length < original.length * 1.5) {
    score += 10;
  }
  
  // Structure indicators
  if (rewritten.match(/\b(step|first|requirements?|constraints?)\b/i)) score += 5;
  
  // Avoid over-scoring
  return Math.min(95, Math.max(score, 65));
}

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 3001;
    await fastify.listen({ port: Number(port), host: '0.0.0.0' });
    console.log(`🚀 Mock API server running on http://localhost:${port}`);
    console.log(`📝 Rewrite endpoint: http://localhost:${port}/rewrite`);
    console.log(`🤖 Anthropic-compatible endpoint: http://localhost:${port}/v1/messages`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
