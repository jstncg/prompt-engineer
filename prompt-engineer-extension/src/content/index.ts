import { h, render } from 'preact';
import { EditableDetector } from './detectors/editableDetector';
import { RangeMapper } from './rangemap/rangeMap';
import { LintEngine } from './lint/runLint';
import { DiffApplicator } from '@/shared/diff/applyDiff';
import { Underlines } from './overlay/Underlines';
import { Popover } from './overlay/Popover';
import { extractText, setText, getCursorPosition, setCursorPosition, isPromptLike } from '@/shared/utils/textUtils';
import type { EditorInstance, LintResult, Suggestion, RangeRect, TextRange, RewriteRequest, RewriteResponse } from '@/shared/types';

class PromptEngineerAssistant {
  private detector: EditableDetector;
  private lintEngine: LintEngine;
  private diffApplicator: DiffApplicator;
  private currentEditor: EditorInstance | null = null;
  private rangeMapper: RangeMapper | null = null;
  private currentLintResult: LintResult | null = null;
  private overlayContainer: HTMLDivElement | null = null;
  private popoverContainer: HTMLDivElement | null = null;
  private isEnabled = true;
  private settings = {
    autoLint: true,
    showQualityScore: true,
    enabledSites: ['*'] as string[]
  };

  constructor() {
    this.detector = new EditableDetector(this.onEditorFound.bind(this));
    this.lintEngine = new LintEngine();
    this.diffApplicator = new DiffApplicator();
    
    this.setupMessageHandlers();
    this.loadSettings();
  }

  async init() {
    console.log('🚀 Prompt Engineer Assistant: Starting...', window.location.href);
    
    // Add debug info
    console.log('🔍 Page info:', {
      url: window.location.href,
      readyState: document.readyState,
      textareas: document.querySelectorAll('textarea').length,
      contentEditables: document.querySelectorAll('[contenteditable="true"]').length
    });
    
    // Check if we should run on this site
    if (!this.shouldRunOnCurrentSite()) {
      console.log('❌ Prompt Engineer Assistant: Disabled for this site');
      return;
    }

    this.createOverlayContainers();
    
    // Add visual indicator that extension is working
    this.addDebugIndicator();
    
    this.detector.start();
    
    console.log('✅ Prompt Engineer Assistant: Ready and active');
  }

  private shouldRunOnCurrentSite(): boolean {
    const hostname = window.location.hostname;
    return this.settings.enabledSites.includes('*') || 
           this.settings.enabledSites.some(site => hostname.includes(site));
  }

  private async loadSettings() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_SETTINGS'
      });
      if (response && !response.error) {
        this.settings = { ...this.settings, ...response };
      }
    } catch (error) {
      console.warn('Failed to load settings:', error);
    }
  }

  private setupMessageHandlers() {
    // Listen for messages from the page
    window.addEventListener('message', (event) => {
      if (event.source !== window) return;
      
      switch (event.data.type) {
        case 'EDITOR_FOCUSED':
          this.onEditorFocus(event.data.element);
          break;
        case 'EDITOR_BLURRED':
          this.onEditorBlur(event.data.element);
          break;
        case 'EDITOR_CHANGED':
          this.onEditorInput(event.data.element);
          break;
        case 'REWRITE_REQUESTED':
          this.handleRewriteRequest(event.data.element);
          break;
      }
    });

    // Listen for overlay sync events
    document.addEventListener('overlay-sync', this.handleOverlaySync.bind(this));
  }

  private createOverlayContainers() {
    // Create main overlay container
    this.overlayContainer = document.createElement('div');
    this.overlayContainer.id = 'prompt-engineer-overlay';
    this.overlayContainer.style.cssText = `
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      pointer-events: none !important;
      z-index: 2147483647 !important;
      overflow: hidden !important;
    `;
    document.documentElement.appendChild(this.overlayContainer);

    // Create popover container
    this.popoverContainer = document.createElement('div');
    this.popoverContainer.id = 'prompt-engineer-popover';
    this.popoverContainer.style.cssText = `
      position: fixed !important;
      z-index: 2147483647 !important;
      pointer-events: none !important;
    `;
    document.documentElement.appendChild(this.popoverContainer);
  }

  private onEditorFound(editor: EditorInstance) {
    console.log('Editor found:', editor.type, editor.element);
  }

  private onEditorFocus(element: HTMLElement) {
    const editor = this.findEditorForElement(element);
    if (!editor) return;

    this.currentEditor = editor;
    this.rangeMapper = new RangeMapper(element);
    
    if (this.settings.autoLint) {
      this.runLintOnEditor(element);
    }
  }

  private onEditorBlur(element: HTMLElement) {
    // Keep current editor but hide popover
    this.hidePopover();
  }

  private async onEditorInput(element: HTMLElement) {
    console.log('📝 Editor input detected!', {
      element: element.tagName,
      className: element.className,
      currentEditor: !!this.currentEditor,
      isCurrentElement: this.currentEditor?.element === element,
      autoLint: this.settings.autoLint
    });

    if (!this.currentEditor || this.currentEditor.element !== element) {
      console.log('❌ Editor input ignored - not current editor');
      return;
    }
    
    if (this.settings.autoLint) {
      console.log('🔍 Running lint on editor...');
      await this.runLintOnEditor(element);
    } else {
      console.log('⚠️ Auto-lint is disabled');
    }
  }

  private async runLintOnEditor(element: HTMLElement) {
    console.log('🔍 Running lint on element:', element);
    
    const text = extractText(element);
    console.log('📄 Extracted text:', { text: text.substring(0, 100), length: text.length });
    
    // Skip if not prompt-like content
    const isPrompt = isPromptLike(text);
    console.log('🤔 Is prompt-like?', isPrompt);
    
    if (!isPrompt) {
      console.log('❌ Text not detected as prompt-like, clearing underlines');
      this.clearUnderlines();
      return;
    }

    try {
      console.log('🚀 Starting lint analysis...');
      const lintResult = await this.lintEngine.runLint(text);
      console.log('📊 Lint result:', {
        matches: lintResult.matches.length,
        qualityScore: lintResult.qualityScore,
        suggestions: lintResult.suggestions.length
      });
      
      this.currentLintResult = lintResult;
      
      // Update range mapper
      if (this.rangeMapper) {
        this.rangeMapper.refresh();
      } else {
        this.rangeMapper = new RangeMapper(element);
      }

      console.log('🎨 Rendering underlines...');
      this.renderUnderlines(lintResult);
      
    } catch (error) {
      console.error('❌ Linting failed:', error);
    }
  }

  private renderUnderlines(lintResult: LintResult) {
    console.log('🎨 renderUnderlines called:', {
      hasOverlayContainer: !!this.overlayContainer,
      hasRangeMapper: !!this.rangeMapper,
      matchCount: lintResult.matches.length
    });

    if (!this.overlayContainer || !this.rangeMapper) {
      console.log('❌ Cannot render underlines - missing container or mapper');
      return;
    }

    const ranges = lintResult.matches.map(({ match, rule, ruleId }) => {
      const rects = this.rangeMapper!.getClientRects({ start: match.start, end: match.end });
      console.log(`📍 Range for rule ${ruleId}:`, {
        start: match.start,
        end: match.end,
        rectsFound: rects.length,
        rects: rects
      });
      
      return {
        range: { start: match.start, end: match.end },
        rects,
        ruleId,
        severity: rule.severity
      };
    });

    console.log('🎯 Rendering', ranges.length, 'ranges with', ranges.reduce((sum, r) => sum + r.rects.length, 0), 'total rects');

    render(
      h(Underlines, {
        ranges,
        onRangeClick: this.handleRangeClick.bind(this)
      }),
      this.overlayContainer
    );
  }

  private clearUnderlines() {
    if (this.overlayContainer) {
      render(null, this.overlayContainer);
    }
  }

  private handleRangeClick(ruleId: string, range: TextRange) {
    if (!this.currentLintResult || !this.rangeMapper) return;

    // Find suggestions for this range
    const relevantMatches = this.currentLintResult.matches.filter(m => m.ruleId === ruleId);
    const suggestions: Suggestion[] = relevantMatches.map((match, index) => ({
      id: `${ruleId}_${index}`,
      ruleId: match.ruleId,
      category: match.rule.category,
      message: match.match.message,
      before: extractText(this.currentEditor!.element).substring(match.match.start, match.match.end),
      after: match.match.suggestion || '',
      fix: {
        type: 'replace',
        start: match.match.start,
        end: match.match.end,
        text: match.match.suggestion
      },
      severity: match.rule.severity,
      confidence: match.match.confidence,
      impact: match.rule.weight
    }));

    // Get position for the range
    const rects = this.rangeMapper.getClientRects(range);
    if (rects.length > 0) {
      this.showPopover(suggestions, rects[0]);
    }
  }

  private showPopover(suggestions: Suggestion[], position: RangeRect) {
    if (!this.popoverContainer) return;

    render(
      h(Popover, {
        suggestions,
        position,
        qualityScore: this.currentLintResult?.qualityScore,
        onApplyFix: this.handleApplyFix.bind(this),
        onRewrite: this.handleRewriteRequest.bind(this),
        onClose: this.hidePopover.bind(this)
      }),
      this.popoverContainer
    );
  }

  private hidePopover() {
    if (this.popoverContainer) {
      render(null, this.popoverContainer);
    }
  }

  private async handleApplyFix(suggestion: Suggestion) {
    if (!this.currentEditor) return;

    const element = this.currentEditor.element;
    const currentText = extractText(element);
    const selection = getCursorPosition(element);

    const result = this.diffApplicator.applyOperation(
      currentText,
      suggestion.fix,
      selection || undefined
    );

    if (result.success) {
      setText(element, result.newText);
      
      if (result.newSelectionStart !== undefined && result.newSelectionEnd !== undefined) {
        setCursorPosition(element, result.newSelectionStart, result.newSelectionEnd);
      }

      // Re-run linting
      await this.runLintOnEditor(element);
    } else {
      console.error('Failed to apply fix:', result.error);
    }

    this.hidePopover();
  }

  private async handleRewriteRequest(element?: HTMLElement) {
    const targetElement = element || this.currentEditor?.element;
    if (!targetElement) return;

    const text = extractText(targetElement);
    if (!text.trim()) return;

    try {
      const request: RewriteRequest = {
        text,
        targetModel: 'anthropic',
        stylePreset: 'concise-analyst'
      };

      const response = await chrome.runtime.sendMessage({
        type: 'REWRITE_REQUEST',
        payload: request
      });

      if (response && !response.error) {
        const rewriteResponse = response as RewriteResponse;
        await this.applyRewrite(targetElement, rewriteResponse);
      } else {
        console.error('Rewrite failed:', response?.error);
      }
    } catch (error) {
      console.error('Rewrite request failed:', error);
    }
  }

  private async applyRewrite(element: HTMLElement, response: RewriteResponse) {
    const currentText = extractText(element);
    const selection = getCursorPosition(element);

    const result = this.diffApplicator.applyDiff(
      currentText,
      response.rewritten,
      selection || undefined
    );

    if (result.success) {
      setText(element, result.newText);
      
      if (result.newSelectionStart !== undefined && result.newSelectionEnd !== undefined) {
        setCursorPosition(element, result.newSelectionStart, result.newSelectionEnd);
      }

      // Re-run linting to show improvements
      await this.runLintOnEditor(element);
      
      // Show success message
      this.showSuccessMessage(`Quality improved: ${response.qualityScore}/100`);
    } else {
      console.error('Failed to apply rewrite:', result.error);
    }

    this.hidePopover();
  }

  private showSuccessMessage(message: string) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed !important;
      top: 20px !important;
      right: 20px !important;
      background: #10B981 !important;
      color: white !important;
      padding: 12px 16px !important;
      border-radius: 8px !important;
      font-size: 14px !important;
      font-family: system-ui !important;
      z-index: 2147483647 !important;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1) !important;
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  private findEditorForElement(element: HTMLElement): EditorInstance | null {
    // This is a simplified lookup - in practice you'd maintain a registry
    const type = element.tagName === 'TEXTAREA' ? 'textarea' :
                 element.tagName === 'INPUT' ? 'input' : 'contenteditable';
    
    return {
      element,
      type: type as any,
      cleanup: () => {}
    };
  }

  private handleOverlaySync(event: CustomEvent) {
    // Sync overlay positions on scroll/resize
    if (this.currentLintResult && this.currentEditor) {
      this.renderUnderlines(this.currentLintResult);
    }
  }

  private addDebugIndicator() {
    // Add a small visual indicator that the extension is active
    const indicator = document.createElement('div');
    indicator.textContent = '🤖 Prompt Assistant Active';
    indicator.style.cssText = `
      position: fixed !important;
      top: 10px !important;
      left: 10px !important;
      background: #10b981 !important;
      color: white !important;
      padding: 4px 8px !important;
      border-radius: 4px !important;
      font-size: 12px !important;
      font-family: system-ui !important;
      z-index: 2147483647 !important;
      pointer-events: none !important;
    `;
    document.body.appendChild(indicator);
    
    // Remove after 3 seconds
    setTimeout(() => {
      indicator.remove();
    }, 3000);
  }

  // Public method for manual testing
  async testLintOnElement(element: HTMLElement) {
    return this.runLintOnEditor(element);
  }

  cleanup() {
    this.detector.stop();
    if (this.overlayContainer) {
      this.overlayContainer.remove();
    }
    if (this.popoverContainer) {
      this.popoverContainer.remove();
    }
  }
}

// Simple content script test
console.log('🔥 CONTENT SCRIPT LOADED!', window.location.href);

// Initialize the assistant
const assistant = new PromptEngineerAssistant();
assistant.init().catch(error => {
  console.error('❌ Assistant initialization failed:', error);
});

// Handle page navigation
window.addEventListener('beforeunload', () => {
  assistant.cleanup();
});

// Export for debugging - simple first
(window as any).PROMPT_ASSISTANT_LOADED = true;
(window as any).promptEngineerAssistant = assistant;

// Simple test first
(window as any).simpleTest = () => {
  console.log('🧪 Simple test running...');
  console.log('Extension loaded:', !!(window as any).PROMPT_ASSISTANT_LOADED);
  console.log('Current page:', window.location.href);
  console.log('Textareas found:', document.querySelectorAll('textarea').length);
  console.log('ContentEditables found:', document.querySelectorAll('[contenteditable="true"]').length);
  
  // Test text analysis
  const testText = "i want to make a sandwich";
  console.log('Test text analysis:', testText);
  
  try {
    const isPrompt = isPromptLike(testText);
    console.log('Is prompt-like?', isPrompt);
  } catch (e) {
    console.error('Text analysis failed:', e);
  }
};

// Add manual test function
(window as any).testPromptAssistant = async () => {
  console.log('🧪 Testing Prompt Assistant manually...');
  
  // Find active input
  const activeElement = document.activeElement as HTMLElement;
  console.log('🎯 Active element:', {
    tagName: activeElement?.tagName,
    contentEditable: activeElement?.contentEditable,
    className: activeElement?.className
  });
  
  // Test with the current active element if it looks like an input
  if (activeElement && (
    activeElement.tagName === 'TEXTAREA' ||
    activeElement.contentEditable === 'true' ||
    activeElement.tagName === 'INPUT'
  )) {
    console.log('✅ Testing with active element');
    await assistant.testLintOnElement(activeElement);
  } else {
    // Find any available editor
    const editors = document.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]');
    if (editors.length > 0) {
      console.log(`✅ Testing with first found editor (${editors.length} total)`);
      await assistant.testLintOnElement(editors[0] as HTMLElement);
    } else {
      console.log('❌ No editors found for testing');
    }
  }
};

console.log('🛠 Tests available: simpleTest() and testPromptAssistant()');
