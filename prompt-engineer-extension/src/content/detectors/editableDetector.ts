import type { EditorInstance } from '@/shared/types';
import { debounce } from '@/shared/utils/textUtils';

export class EditableDetector {
  private attached = new WeakSet<HTMLElement>();
  private editors = new Map<HTMLElement, EditorInstance>();
  private mutationObserver: MutationObserver;
  
  constructor(private onEditorFound: (editor: EditorInstance) => void) {
    this.mutationObserver = new MutationObserver(
      debounce(this.handleMutations.bind(this), 100)
    );
  }

  start() {
    // Detect existing editors
    this.scanForEditors(document);
    
    // Watch for new editors (SPAs, dynamic content)
    this.mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['contenteditable']
    });

    // Handle iframes
    this.scanIframes();
  }

  stop() {
    this.mutationObserver.disconnect();
    // Clean up all editor listeners
    this.editors.forEach(editor => editor.cleanup());
    this.editors.clear();
    this.attached = new WeakSet();
  }

  private scanForEditors(root: Document | DocumentFragment) {
    // General selectors
    const generalEditors = root.querySelectorAll(
      'textarea, [contenteditable="true"], input[type="text"]'
    );
    
    // ChatGPT specific selectors
    const chatGPTEditors = root.querySelectorAll(
      '[data-testid*="composer"], [placeholder*="Message"], .ProseMirror'
    );
    
    // Combine all editors
    const allEditors = [
      ...Array.from(generalEditors),
      ...Array.from(chatGPTEditors)
    ];
    
    console.log(`🔍 Found ${allEditors.length} potential editors:`, {
      general: generalEditors.length,
      chatGPT: chatGPTEditors.length,
      total: allEditors.length
    });
    
    allEditors.forEach((el, index) => {
      console.log(`📝 Editor ${index + 1}:`, {
        tagName: el.tagName,
        contentEditable: (el as HTMLElement).contentEditable,
        placeholder: (el as HTMLInputElement).placeholder,
        className: el.className,
        id: el.id,
        dataTestId: (el as HTMLElement).dataset.testid
      });
      this.attachToEditor(el as HTMLElement);
    });
  }

  private attachToEditor(element: HTMLElement) {
    if (this.attached.has(element)) {
      console.log('⏭️ Element already attached, skipping');
      return;
    }
    
    if (this.isSecureField(element)) {
      console.log('🔒 Element is secure field, skipping');
      return;
    }

    const type = this.getEditorType(element);
    if (!type) {
      console.log('❌ Element type not recognized');
      return;
    }

    console.log('✅ Attaching to editor:', {
      type,
      tagName: element.tagName,
      contentEditable: element.contentEditable,
      className: element.className.substring(0, 50)
    });

    this.attached.add(element);

    const cleanup = this.setupEditorListeners(element);
    const editor: EditorInstance = { element, type, cleanup };
    
    this.editors.set(element, editor);
    this.onEditorFound(editor);
  }

  private isSecureField(element: HTMLElement): boolean {
    const input = element as HTMLInputElement;
    
    // Skip password fields, hidden inputs, readonly
    if (input.type === 'password' || 
        input.type === 'hidden' ||
        input.readOnly ||
        element.getAttribute('data-private') === 'true') {
      return true;
    }

    // Skip by common class/id patterns
    const securePatterns = ['password', 'secret', 'private', 'secure'];
    const identifier = (element.className + ' ' + element.id).toLowerCase();
    return securePatterns.some(pattern => identifier.includes(pattern));
  }

  private getEditorType(element: HTMLElement): EditorInstance['type'] | null {
    if (element.tagName === 'TEXTAREA') return 'textarea';
    if (element.tagName === 'INPUT') return 'input';
    
    // Check for contenteditable
    const contentEditable = element.contentEditable || element.getAttribute('contenteditable');
    if (contentEditable === 'true' || contentEditable === 'plaintext-only') {
      return 'contenteditable';
    }
    
    // Check for ChatGPT specific patterns
    if (element.dataset.testid?.includes('composer') || 
        element.className.includes('ProseMirror') ||
        (element as HTMLInputElement).placeholder?.toLowerCase().includes('message')) {
      return 'contenteditable';
    }
    
    return null;
  }

  private setupEditorListeners(element: HTMLElement): () => void {
    const handlers = {
      focus: () => this.onEditorFocus(element),
      blur: () => this.onEditorBlur(element),
      input: debounce(() => this.onEditorInput(element), 250),
      keydown: (e: KeyboardEvent) => this.onKeyDown(element, e)
    };

    Object.entries(handlers).forEach(([event, handler]) => {
      element.addEventListener(event, handler as EventListener);
    });

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        element.removeEventListener(event, handler as EventListener);
      });
    };
  }

  private handleMutations(mutations: MutationRecord[]) {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          this.scanForEditors(node as DocumentFragment);
        }
      });
    });
  }

  private scanIframes() {
    const iframes = document.querySelectorAll('iframe');
    iframes.forEach(iframe => {
      try {
        if (iframe.contentDocument) {
          this.scanForEditors(iframe.contentDocument);
        }
      } catch (e) {
        // Cross-origin iframe - ignore
      }
    });
  }

  private onEditorFocus(element: HTMLElement) {
    console.log('👁️ Editor focused:', element.tagName, element.className.substring(0, 30));
    window.postMessage({ type: 'EDITOR_FOCUSED', element: element }, '*');
  }

  private onEditorBlur(element: HTMLElement) {
    console.log('👁️ Editor blurred:', element.tagName);
    window.postMessage({ type: 'EDITOR_BLURRED', element: element }, '*');
  }

  private onEditorInput(element: HTMLElement) {
    console.log('📝 Editor input event fired:', element.tagName, element.className.substring(0, 30));
    window.postMessage({ type: 'EDITOR_CHANGED', element: element }, '*');
  }

  private onKeyDown(element: HTMLElement, event: KeyboardEvent) {
    // Handle keyboard shortcuts
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case 'Enter':
          // Ctrl+Enter could trigger rewrite
          if (event.shiftKey) {
            event.preventDefault();
            window.postMessage({ type: 'REWRITE_REQUESTED', element: element }, '*');
          }
          break;
      }
    }
  }
}
