import type { LintRule, LintMatch } from '@/shared/types';

export const LINT_RULES: LintRule[] = [
  {
    id: 'FLUFF_WORDS',
    name: 'Remove Filler Words',
    description: 'Removes vague language that weakens prompts',
    severity: 'info',
    category: 'clarity',
    weight: 3,
    detect: (text: string) => {
      const fluffPattern = /\b(just|maybe|perhaps|kind of|sort of|I think|I guess|possibly|probably)\b/gi;
      const matches: LintMatch[] = [];
      let match;
      
      while ((match = fluffPattern.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          message: `"${match[0]}" weakens your request`,
          suggestion: 'Remove this filler word',
          confidence: 0.8
        });
      }
      return matches;
    },
    fix: (text: string, match: LintMatch) => {
      return text.slice(0, match.start) + text.slice(match.end);
    }
  },

  {
    id: 'AMBIGUOUS_VERBS',
    name: 'Specify Action Verbs',
    description: 'Replace vague verbs with specific instructions',
    severity: 'warn', 
    category: 'specificity',
    weight: 5,
    detect: (text: string) => {
      const vagueVerbs = /\b(optimize|improve|enhance|fix|make better|handle|deal with|process)\b/gi;
      const matches: LintMatch[] = [];
      let match;

      while ((match = vagueVerbs.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          message: `"${match[0]}" is too vague`,
          suggestion: 'Specify exactly what action to take',
          confidence: 0.9
        });
      }
      return matches;
    }
  },

  {
    id: 'MISSING_ROLE',
    name: 'Add Role Context',
    description: 'Prompts work better with explicit role definition',
    severity: 'warn',
    category: 'structure', 
    weight: 7,
    detect: (text: string) => {
      const hasRole = /\b(you are|act as|as a|role:|persona:|you're a)\b/gi.test(text);
      if (!hasRole && text.length > 50) {
        return [{
          start: 0,
          end: 0,
          message: 'Consider starting with a role: "You are a..."',
          suggestion: 'Add role context',
          confidence: 0.7
        }];
      }
      return [];
    }
  },

  {
    id: 'MISSING_OUTPUT_FORMAT',
    name: 'Specify Output Format',  
    description: 'Define expected response structure',
    severity: 'info',
    category: 'format',
    weight: 6,
    detect: (text: string) => {
      const hasFormat = /\b(format|output|return|response|json|markdown|list|bullet|table)\b/gi.test(text);
      if (!hasFormat && text.length > 100) {
        return [{
          start: text.length,
          end: text.length,
          message: 'Specify desired output format',
          suggestion: 'Add format instructions',
          confidence: 0.6
        }];
      }
      return [];
    }
  },

  {
    id: 'CONFLICTING_INSTRUCTIONS',
    name: 'Resolve Conflicts',
    description: 'Detect contradictory requirements',
    severity: 'error',
    category: 'structure',
    weight: 8,
    detect: (text: string) => {
      const conflicts = [
        { 
          patterns: [/\bconcise\b/gi, /\bdetailed\b|\bexhaustive\b|\bthorough\b/gi], 
          message: 'Conflicting: concise vs detailed' 
        },
        { 
          patterns: [/\bquick\b|\bfast\b/gi, /\bcareful\b|\bthorough\b/gi], 
          message: 'Conflicting: quick vs careful' 
        },
        { 
          patterns: [/\bsimple\b/gi, /\bcomplex\b|\badvanced\b/gi], 
          message: 'Conflicting: simple vs complex' 
        }
      ];

      const matches: LintMatch[] = [];
      
      conflicts.forEach(conflict => {
        const [pattern1, pattern2] = conflict.patterns;
        const match1 = text.match(pattern1);
        const match2 = text.match(pattern2);
        
        if (match1 && match2) {
          const start1 = text.indexOf(match1[0]);
          const start2 = text.indexOf(match2[0]);
          
          matches.push({
            start: Math.min(start1, start2),
            end: Math.max(start1 + match1[0].length, start2 + match2[0].length),
            message: conflict.message,
            suggestion: 'Clarify which approach you prefer',
            confidence: 0.85
          });
        }
      });

      return matches;
    }
  },

  {
    id: 'MISSING_CONSTRAINTS',
    name: 'Add Constraints',
    description: 'Prompts benefit from clear boundaries',
    severity: 'info',
    category: 'structure',
    weight: 5,
    detect: (text: string) => {
      const hasConstraints = /\b(don't|avoid|limit|maximum|minimum|within|under|over|at least|no more than)\b/gi.test(text);
      if (!hasConstraints && text.length > 80) {
        return [{
          start: text.length,
          end: text.length,
          message: 'Consider adding constraints or limitations',
          suggestion: 'Add boundaries (length, style, scope)',
          confidence: 0.5
        }];
      }
      return [];
    }
  },

  {
    id: 'PASSIVE_VOICE',
    name: 'Use Active Voice',
    description: 'Active voice is clearer and more direct',
    severity: 'info',
    category: 'clarity',
    weight: 3,
    detect: (text: string) => {
      const passivePattern = /\b(was|were|been|being)\s+\w+ed\b/gi;
      const matches: LintMatch[] = [];
      let match;

      while ((match = passivePattern.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          message: 'Consider using active voice',
          suggestion: 'Rewrite in active voice',
          confidence: 0.6
        });
      }
      return matches;
    }
  },

  {
    id: 'VAGUE_QUANTITIES',
    name: 'Specify Quantities',
    description: 'Replace vague quantities with specific numbers',
    severity: 'warn',
    category: 'specificity',
    weight: 4,
    detect: (text: string) => {
      const vaguePattern = /\b(some|many|few|several|a lot|lots|tons|bunch)\b/gi;
      const matches: LintMatch[] = [];
      let match;

      while ((match = vaguePattern.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          message: `"${match[0]}" is too vague`,
          suggestion: 'Specify exact quantities',
          confidence: 0.7
        });
      }
      return matches;
    }
  },

  {
    id: 'MISSING_EXAMPLES',
    name: 'Add Examples',
    description: 'Examples help clarify complex requests',
    severity: 'info',
    category: 'structure',
    weight: 4,
    detect: (text: string) => {
      const hasExamples = /\b(example|for instance|such as|like|e\.g\.|including)\b/gi.test(text);
      const isComplex = text.length > 150 && /\b(create|generate|write|analyze)\b/gi.test(text);
      
      if (!hasExamples && isComplex) {
        return [{
          start: text.length,
          end: text.length,
          message: 'Consider adding examples to clarify your request',
          suggestion: 'Add examples or sample outputs',
          confidence: 0.5
        }];
      }
      return [];
    }
  },

  {
    id: 'UNCLEAR_PRONOUNS',
    name: 'Clarify Pronouns',
    description: 'Replace ambiguous pronouns with specific nouns',
    severity: 'warn',
    category: 'clarity',
    weight: 4,
    detect: (text: string) => {
      // Look for pronouns that might be ambiguous
      const pronounPattern = /\b(it|this|that|they|them|these|those)\b(?!\s+(is|are|was|were|will|would|should|could|might|may|can))/gi;
      const matches: LintMatch[] = [];
      let match;

      while ((match = pronounPattern.exec(text)) !== null) {
        // Skip if immediately followed by a verb (likely clear reference)
        const nextWord = text.slice(match.index + match[0].length).trim().split(/\s+/)[0];
        const isVerb = /^(is|are|was|were|will|would|should|could|might|may|can|has|have|had)$/i.test(nextWord);
        
        if (!isVerb) {
          matches.push({
            start: match.index,
            end: match.index + match[0].length,
            message: `"${match[0]}" may be unclear`,
            suggestion: 'Replace with specific noun',
            confidence: 0.4
          });
        }
      }
      return matches;
    }
  }
];

// Helper functions for rule detection
export function hasRoleContext(text: string): boolean {
  return /\b(you are|act as|as a|role of|persona)\b/i.test(text);
}

export function hasExamples(text: string): boolean {
  return /\b(example|for instance|such as|like|e\.g\.|including)\b/i.test(text);
}

export function hasOutputFormat(text: string): boolean {
  return /\b(format|json|markdown|list|table|csv|bullet|numbered)\b/i.test(text);
}

export function getSeverityMultiplier(severity: 'info' | 'warn' | 'error'): number {
  const multipliers = {
    error: 3,
    warn: 2, 
    info: 1
  };
  return multipliers[severity];
}
