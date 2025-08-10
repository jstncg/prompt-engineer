import type { DiffOperation, ApplyDiffResult } from '@/shared/types';

// Note: In a real implementation, you'd install diff-match-patch as a dependency
// For now, we'll implement a basic diff applicator

export class DiffApplicator {
  constructor() {
    // Initialize any needed state
  }

  applyDiff(
    originalText: string, 
    newText: string, 
    currentSelection?: { start: number, end: number }
  ): ApplyDiffResult {
    try {
      // Simple diff implementation - in production you'd use diff-match-patch
      const patches = this.createSimplePatches(originalText, newText);
      
      // Apply patches
      let patchedText = originalText;
      let offset = 0;
      
      for (const patch of patches) {
        const adjustedStart = patch.start + offset;
        const adjustedEnd = patch.end + offset;
        
        if (patch.type === 'replace') {
          patchedText = patchedText.slice(0, adjustedStart) + 
                       (patch.text || '') + 
                       patchedText.slice(adjustedEnd);
          offset += (patch.text?.length || 0) - (patch.end - patch.start);
        } else if (patch.type === 'insert') {
          patchedText = patchedText.slice(0, adjustedStart) + 
                       (patch.text || '') + 
                       patchedText.slice(adjustedStart);
          offset += patch.text?.length || 0;
        } else if (patch.type === 'delete') {
          patchedText = patchedText.slice(0, adjustedStart) + 
                       patchedText.slice(adjustedEnd);
          offset -= (patch.end - patch.start);
        }
      }

      // Calculate new cursor position if selection was provided
      let newSelection: { start?: number, end?: number } = {};
      
      if (currentSelection) {
        newSelection = this.adjustSelection(
          originalText,
          patchedText, 
          patches,
          currentSelection
        );
      }

      return {
        success: true,
        newText: patchedText,
        newSelectionStart: newSelection.start,
        newSelectionEnd: newSelection.end
      };

    } catch (error) {
      return {
        success: false,
        newText: originalText,
        error: `Diff application failed: ${(error as Error).message}`
      };
    }
  }

  applyOperation(
    text: string,
    operation: DiffOperation,
    currentSelection?: { start: number, end: number }
  ): ApplyDiffResult {
    try {
      let newText = text;
      let selectionAdjustment = 0;

      switch (operation.type) {
        case 'delete':
          if (operation.start < 0 || operation.end > text.length) {
            throw new Error('Invalid delete range');
          }
          newText = text.slice(0, operation.start) + text.slice(operation.end);
          selectionAdjustment = -(operation.end - operation.start);
          break;

        case 'insert':
          if (!operation.text || operation.start < 0 || operation.start > text.length) {
            throw new Error('Invalid insert operation');
          }
          newText = text.slice(0, operation.start) + operation.text + text.slice(operation.start);
          selectionAdjustment = operation.text.length;
          break;

        case 'replace':
          if (!operation.text || operation.start < 0 || operation.end > text.length) {
            throw new Error('Invalid replace operation');
          }
          newText = text.slice(0, operation.start) + operation.text + text.slice(operation.end);
          selectionAdjustment = operation.text.length - (operation.end - operation.start);
          break;

        default:
          throw new Error(`Unknown operation type: ${operation.type}`);
      }

      // Adjust selection position
      let newSelectionStart = currentSelection?.start;
      let newSelectionEnd = currentSelection?.end;

      if (currentSelection && currentSelection.start >= operation.start) {
        newSelectionStart = Math.max(operation.start, currentSelection.start + selectionAdjustment);
      }

      if (currentSelection && currentSelection.end >= operation.start) {
        newSelectionEnd = Math.max(operation.start, currentSelection.end + selectionAdjustment);
      }

      return {
        success: true,
        newText,
        newSelectionStart,
        newSelectionEnd
      };

    } catch (error) {
      return {
        success: false,
        newText: text,
        error: (error as Error).message
      };
    }
  }

  private createSimplePatches(originalText: string, newText: string): DiffOperation[] {
    // Simple implementation - find differences
    // In production, use diff-match-patch for robust diffing
    const patches: DiffOperation[] = [];
    
    if (originalText === newText) {
      return patches;
    }

    // For simplicity, treat it as one big replacement
    // A real implementation would create minimal patches
    if (originalText.length > 0) {
      patches.push({
        type: 'replace',
        start: 0,
        end: originalText.length,
        text: newText,
        originalText: originalText
      });
    } else {
      patches.push({
        type: 'insert',
        start: 0,
        end: 0,
        text: newText
      });
    }

    return patches;
  }

  private adjustSelection(
    originalText: string,
    newText: string, 
    patches: DiffOperation[],
    selection: { start: number, end: number }
  ): { start?: number, end?: number } {
    let adjustedStart = selection.start;
    let adjustedEnd = selection.end;
    let offset = 0;

    // Walk through patches and adjust selection positions
    patches.forEach(patch => {
      const patchStart = patch.start;
      
      switch (patch.type) {
        case 'delete':
          // Text was removed
          if (patchStart + offset <= adjustedStart) {
            adjustedStart = Math.max(patchStart + offset, adjustedStart - (patch.end - patch.start));
          }
          if (patchStart + offset <= adjustedEnd) {
            adjustedEnd = Math.max(patchStart + offset, adjustedEnd - (patch.end - patch.start));
          }
          break;

        case 'insert':
          // Text was added
          const insertLength = patch.text?.length || 0;
          if (patchStart + offset <= adjustedStart) {
            adjustedStart += insertLength;
          }
          if (patchStart + offset <= adjustedEnd) {
            adjustedEnd += insertLength;
          }
          offset += insertLength;
          break;

        case 'replace':
          // Text was replaced
          const replaceLength = patch.text?.length || 0;
          const originalLength = patch.end - patch.start;
          const lengthDiff = replaceLength - originalLength;
          
          if (patchStart + offset <= adjustedStart) {
            adjustedStart += lengthDiff;
          }
          if (patchStart + offset <= adjustedEnd) {
            adjustedEnd += lengthDiff;
          }
          offset += lengthDiff;
          break;
      }
    });

    // Ensure selection is within bounds
    adjustedStart = Math.max(0, Math.min(newText.length, adjustedStart));
    adjustedEnd = Math.max(adjustedStart, Math.min(newText.length, adjustedEnd));

    return {
      start: adjustedStart,
      end: adjustedEnd
    };
  }

  // Apply multiple operations in sequence
  applyOperations(
    text: string,
    operations: DiffOperation[],
    currentSelection?: { start: number, end: number }
  ): ApplyDiffResult {
    let currentText = text;
    let currentSel = currentSelection;

    for (const operation of operations) {
      const result = this.applyOperation(currentText, operation, currentSel);
      
      if (!result.success) {
        return result; // Return first failure
      }

      currentText = result.newText;
      if (result.newSelectionStart !== undefined && result.newSelectionEnd !== undefined) {
        currentSel = {
          start: result.newSelectionStart,
          end: result.newSelectionEnd
        };
      }
    }

    return {
      success: true,
      newText: currentText,
      newSelectionStart: currentSel?.start,
      newSelectionEnd: currentSel?.end
    };
  }
}
