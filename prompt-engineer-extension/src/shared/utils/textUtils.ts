/**
 * Text processing utilities for the extension
 */

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): T {
  let timeout: NodeJS.Timeout;
  
  return ((...args: any[]) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  }) as T;
}

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): T {
  let inThrottle: boolean;
  
  return ((...args: any[]) => {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  }) as T;
}

/**
 * Extract plain text from various editor types
 */
export function extractText(element: HTMLElement): string {
  switch (element.tagName.toLowerCase()) {
    case 'textarea':
    case 'input':
      return (element as HTMLInputElement).value || '';
    
    case 'div':
    case 'p':
    case 'span':
      if (element.getAttribute('contenteditable') === 'true') {
        return element.innerText || '';
      }
      return '';
    
    default:
      return element.innerText || element.textContent || '';
  }
}

/**
 * Set text in various editor types
 */
export function setText(element: HTMLElement, text: string): void {
  switch (element.tagName.toLowerCase()) {
    case 'textarea':
    case 'input':
      (element as HTMLInputElement).value = text;
      // Trigger input event to notify frameworks
      element.dispatchEvent(new Event('input', { bubbles: true }));
      break;
    
    case 'div':
    case 'p':
    case 'span':
      if (element.getAttribute('contenteditable') === 'true') {
        element.innerText = text;
        // Trigger input event
        element.dispatchEvent(new Event('input', { bubbles: true }));
      }
      break;
  }
}

/**
 * Get current cursor position in editor
 */
export function getCursorPosition(element: HTMLElement): { start: number; end: number } | null {
  try {
    switch (element.tagName.toLowerCase()) {
      case 'textarea':
      case 'input':
        const input = element as HTMLInputElement;
        return {
          start: input.selectionStart || 0,
          end: input.selectionEnd || 0
        };
      
      case 'div':
      case 'p':
      case 'span':
        if (element.getAttribute('contenteditable') === 'true') {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const preCaretRange = range.cloneRange();
            preCaretRange.selectNodeContents(element);
            preCaretRange.setEnd(range.startContainer, range.startOffset);
            const start = preCaretRange.toString().length;
            
            const postCaretRange = range.cloneRange();
            postCaretRange.selectNodeContents(element);
            postCaretRange.setEnd(range.endContainer, range.endOffset);
            const end = postCaretRange.toString().length;
            
            return { start, end };
          }
        }
        break;
    }
  } catch (e) {
    console.warn('Failed to get cursor position:', e);
  }
  
  return null;
}

/**
 * Set cursor position in editor
 */
export function setCursorPosition(element: HTMLElement, start: number, end?: number): void {
  const endPos = end !== undefined ? end : start;
  
  try {
    switch (element.tagName.toLowerCase()) {
      case 'textarea':
      case 'input':
        const input = element as HTMLInputElement;
        input.setSelectionRange(start, endPos);
        input.focus();
        break;
      
      case 'div':
      case 'p':
      case 'span':
        if (element.getAttribute('contenteditable') === 'true') {
          const range = document.createRange();
          const selection = window.getSelection();
          
          if (selection) {
            // Find text node and offset for start position
            const startPos = findTextPosition(element, start);
            const endPos2 = findTextPosition(element, endPos);
            
            if (startPos && endPos2) {
              range.setStart(startPos.node, startPos.offset);
              range.setEnd(endPos2.node, endPos2.offset);
              
              selection.removeAllRanges();
              selection.addRange(range);
              element.focus();
            }
          }
        }
        break;
    }
  } catch (e) {
    console.warn('Failed to set cursor position:', e);
  }
}

/**
 * Find text node and offset for a given character position
 */
function findTextPosition(root: Node, targetOffset: number): { node: Text; offset: number } | null {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    null
  );

  let currentOffset = 0;
  let node: Text | null;

  while (node = walker.nextNode() as Text) {
    const nodeLength = node.textContent?.length || 0;
    
    if (currentOffset + nodeLength >= targetOffset) {
      return {
        node,
        offset: targetOffset - currentOffset
      };
    }
    
    currentOffset += nodeLength;
  }

  return null;
}

/**
 * Check if text appears to be a prompt (vs regular text)
 */
export function isPromptLike(text: string): boolean {
  // Be more lenient - any text over 5 characters could be a prompt
  if (text.length < 5) return false;
  
  // For debugging, let's be very permissive initially
  console.log('🤔 Checking if prompt-like:', { text: text.substring(0, 50), length: text.length });
  
  const promptPatterns = [
    /\b(write|create|generate|explain|analyze|summarize|translate|make|build|help|show|tell|describe|list|find|calculate|solve|fix|improve|optimize)\b/i,
    /\b(you are|act as|as a|role of|persona|be a|play|pretend)\b/i,
    /\b(please|help me|can you|could you|would you|i want|i need)\b/i,
    /\b(format|output|return|respond|answer|give me|provide|share)\b/i,
    /\b(how to|what is|why|when|where|which)\b/i,
    /[.!?]/, // Has punctuation
    /^.{10,}$/ // At least 10 characters
  ];

  const matches = promptPatterns.filter(pattern => pattern.test(text));
  console.log('📊 Prompt patterns matched:', matches.length, 'out of', promptPatterns.length);
  
  // Very permissive - just needs to be longer than 5 chars for now
  return text.trim().length >= 5;
}

/**
 * Simple hash function for caching
 */
export function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash.toString(36);
}

/**
 * Truncate text to a maximum length with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Clean and normalize text for processing
 */
export function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/[""'']/g, '"') // Normalize quotes
    .trim();
}
