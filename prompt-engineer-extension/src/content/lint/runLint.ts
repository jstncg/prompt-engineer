import type { LintRule, LintMatch, LintResult } from '@/shared/types';
import { LINT_RULES, hasRoleContext, hasExamples, hasOutputFormat, getSeverityMultiplier } from './rules';

export class LintEngine {
  private rules: LintRule[] = LINT_RULES;
  private cache = new Map<string, LintResult>();

  async runLint(text: string): Promise<LintResult> {
    // Simple cache based on text hash
    const textHash = this.simpleHash(text);
    const cached = this.cache.get(textHash);
    if (cached) {
      return cached;
    }

    const matches: LintResult['matches'] = [];
    
    // Run all rules in parallel for performance
    const ruleResults = await Promise.all(
      this.rules.map(async rule => {
        try {
          const ruleMatches = rule.detect(text);
          return { rule, matches: ruleMatches };
        } catch (error) {
          console.warn(`Rule ${rule.id} failed:`, error);
          return { rule, matches: [] };
        }
      })
    );

    // Collect all matches
    ruleResults.forEach(({ rule, matches: ruleMatches }) => {
      ruleMatches.forEach(match => {
        matches.push({ ruleId: rule.id, match, rule });
      });
    });

    // Sort matches by position
    matches.sort((a, b) => a.match.start - b.match.start);

    // Calculate quality score (0-100)
    const qualityScore = this.calculateQualityScore(text, matches);
    
    // Generate improvement suggestions
    const suggestions = this.generateSuggestions(matches, text);

    const result: LintResult = { matches, qualityScore, suggestions };
    
    // Cache the result
    this.cache.set(textHash, result);
    
    return result;
  }

  private calculateQualityScore(text: string, matches: LintResult['matches']): number {
    let baseScore = 100;

    // Length penalties/bonuses
    if (text.length < 20) baseScore -= 25; // Too brief
    else if (text.length < 50) baseScore -= 10; // Quite brief
    else if (text.length > 1000) baseScore -= 15; // Too verbose
    else if (text.length > 2000) baseScore -= 25; // Very verbose

    // Structure bonuses
    if (hasRoleContext(text)) baseScore += 5;
    if (hasExamples(text)) baseScore += 3;
    if (hasOutputFormat(text)) baseScore += 3;

    // Apply rule penalties
    matches.forEach(({ match, rule }) => {
      const severityMultiplier = getSeverityMultiplier(rule.severity);
      const penalty = rule.weight * severityMultiplier * match.confidence;
      baseScore -= penalty;
    });

    // Bonus for well-structured prompts
    if (this.isWellStructured(text)) {
      baseScore += 10;
    }

    return Math.max(0, Math.min(100, Math.round(baseScore)));
  }

  private generateSuggestions(matches: LintResult['matches'], text: string): string[] {
    const suggestions: string[] = [];
    const categories = new Set(matches.map(m => m.rule.category));

    // Priority suggestions based on categories present
    if (categories.has('structure')) {
      if (!hasRoleContext(text)) {
        suggestions.push('Start with role context: "You are an expert..."');
      }
      if (!hasOutputFormat(text) && text.length > 100) {
        suggestions.push('Specify output format (JSON, bullet points, etc.)');
      }
      suggestions.push('Consider using Role → Task → Constraints → Format structure');
    }
    
    if (categories.has('specificity')) {
      suggestions.push('Replace vague terms with specific, measurable requests');
    }

    if (categories.has('clarity')) {
      suggestions.push('Simplify language and remove filler words');
    }

    if (categories.has('format')) {
      suggestions.push('Add clear formatting instructions');
    }

    // General suggestions based on quality score
    const errorCount = matches.filter(m => m.rule.severity === 'error').length;
    const warnCount = matches.filter(m => m.rule.severity === 'warn').length;

    if (errorCount > 0) {
      suggestions.unshift('Fix critical issues to improve clarity');
    }

    if (warnCount > 2) {
      suggestions.push('Address warnings to enhance effectiveness');
    }

    if (text.length > 200 && !hasExamples(text)) {
      suggestions.push('Add examples to clarify complex requirements');
    }

    return suggestions.slice(0, 4); // Limit to top 4 suggestions
  }

  private isWellStructured(text: string): boolean {
    const structureIndicators = [
      hasRoleContext(text),
      hasOutputFormat(text),
      /\b(step|first|second|then|finally|requirements?|constraints?)\b/i.test(text),
      text.includes('\n') || text.includes(';') || text.includes('.')
    ];

    return structureIndicators.filter(Boolean).length >= 3;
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

  // Clear cache when it gets too large
  clearCache() {
    if (this.cache.size > 100) {
      this.cache.clear();
    }
  }

  // Get specific rule by ID
  getRule(ruleId: string): LintRule | undefined {
    return this.rules.find(rule => rule.id === ruleId);
  }

  // Enable/disable specific rules
  setRuleEnabled(ruleId: string, enabled: boolean) {
    if (!enabled) {
      this.rules = this.rules.filter(rule => rule.id !== ruleId);
    } else {
      const allRules = LINT_RULES;
      const rule = allRules.find(r => r.id === ruleId);
      if (rule && !this.rules.find(r => r.id === ruleId)) {
        this.rules.push(rule);
      }
    }
    this.cache.clear(); // Clear cache when rules change
  }
}
