import type { TextRange, RangeRect, TextNodeInfo } from '@/shared/types';

export class TextNodeMap {
  constructor(
    private textNodes: TextNodeInfo[],
    private totalLength: number
  ) {}

  createDOMRange(start: number, end: number): Range | null {
    const startPos = this.findTextPosition(start);
    const endPos = this.findTextPosition(end);
    
    if (!startPos || !endPos) return null;

    const range = document.createRange();
    try {
      range.setStart(startPos.node, startPos.offset);
      range.setEnd(endPos.node, endPos.offset);
      return range;
    } catch (e) {
      return null;
    }
  }

  private findTextPosition(targetOffset: number): { node: Text; offset: number } | null {
    for (const textNodeInfo of this.textNodes) {
      if (targetOffset >= textNodeInfo.startOffset && targetOffset <= textNodeInfo.endOffset) {
        return {
          node: textNodeInfo.node,
          offset: targetOffset - textNodeInfo.startOffset
        };
      }
    }
    return null;
  }

  getTotalLength(): number {
    return this.totalLength;
  }
}

export class RangeMapper {
  private textNodes: TextNodeInfo[] = [];
  private textNodeMap: TextNodeMap | null = null;

  constructor(private root: HTMLElement) {
    this.buildTextNodeIndex();
  }

  private buildTextNodeIndex() {
    this.textNodes = [];
    
    const walker = document.createTreeWalker(
      this.root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const parent = node.parentElement;
          
          // Skip invisible content
          if (parent && getComputedStyle(parent).display === 'none') {
            return NodeFilter.FILTER_REJECT;
          }
          
          // Skip script/style content
          if (parent && ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          
          // Skip zero-width spaces and similar
          if (node.textContent && /^\s*$/.test(node.textContent)) {
            return NodeFilter.FILTER_REJECT;
          }
          
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let offset = 0;
    let node: Text | null;

    while (node = walker.nextNode() as Text) {
      const length = node.textContent?.length || 0;
      this.textNodes.push({
        node,
        startOffset: offset,
        endOffset: offset + length,
        length
      });
      offset += length;
    }
    
    this.textNodeMap = new TextNodeMap(this.textNodes, offset);
  }

  getClientRects(range: TextRange): RangeRect[] {
    if (!this.textNodeMap || range.start >= this.textNodeMap.getTotalLength()) {
      return [];
    }

    const domRange = this.textNodeMap.createDOMRange(range.start, range.end);
    if (!domRange) return this.getFallbackRects(range);

    try {
      const clientRects = Array.from(domRange.getClientRects());
      
      // Filter out degenerate rects (width/height < 1)
      const validRects = clientRects
        .filter(rect => rect.width >= 1 && rect.height >= 1)
        .map(rect => ({
          left: rect.left + window.scrollX,      // Absolute coordinates
          top: rect.top + window.scrollY,
          width: rect.width,
          height: rect.height
        }));

      return validRects.length > 0 ? validRects : this.getFallbackRects(range);
      
    } catch (error) {
      console.warn('Range rect calculation failed:', error);
      return this.getFallbackRects(range);
    }
  }

  private getFallbackRects(range: TextRange): RangeRect[] {
    if (!this.textNodeMap) return [];

    // Create single-character ranges and combine
    const rects: RangeRect[] = [];
    const step = Math.max(1, Math.floor((range.end - range.start) / 10)); // Sample every N chars

    for (let i = range.start; i < range.end; i += step) {
      const singleCharRange = this.textNodeMap.createDOMRange(i, i + 1);
      if (singleCharRange) {
        try {
          const rect = singleCharRange.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            rects.push({
              left: rect.left + window.scrollX,
              top: rect.top + window.scrollY,
              width: rect.width * step, // Expand width for multi-char
              height: rect.height
            });
          }
        } catch (e) {
          // Skip problematic ranges
        }
      }
    }

    // If no rects found, create a fallback at the root element
    if (rects.length === 0) {
      const rect = this.root.getBoundingClientRect();
      return [{ 
        left: rect.left + window.scrollX, 
        top: rect.top + window.scrollY, 
        width: Math.max(rect.width, 2), 
        height: Math.max(rect.height, 20) 
      }];
    }

    return rects;
  }

  // Rebuild index when content changes
  refresh() {
    this.buildTextNodeIndex();
  }

  // Get text content for debugging
  getTextContent(): string {
    return this.textNodes.map(info => info.node.textContent || '').join('');
  }
}
