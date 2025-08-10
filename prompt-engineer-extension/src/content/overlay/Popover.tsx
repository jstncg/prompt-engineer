import { h, Component, createRef } from 'preact';
import type { RangeRect, Suggestion } from '@/shared/types';

interface PopoverProps {
  suggestions: Suggestion[];
  position: RangeRect;
  onApplyFix: (suggestion: Suggestion) => void;
  onRewrite: () => void;
  onClose: () => void;
  qualityScore?: number;
}

interface PopoverState {
  selectedIndex: number;
}

export class Popover extends Component<PopoverProps, PopoverState> {
  private popoverRef = createRef<HTMLDivElement>();
  private keyboardHandler = this.handleKeyboard.bind(this);

  state = { selectedIndex: 0 };

  componentDidMount() {
    document.addEventListener('keydown', this.keyboardHandler);
    document.addEventListener('click', this.handleClickOutside);
    this.focusPopover();
    this.positionPopover();
  }

  componentWillUnmount() {
    document.removeEventListener('keydown', this.keyboardHandler);
    document.removeEventListener('click', this.handleClickOutside);
  }

  private handleClickOutside = (e: Event) => {
    if (this.popoverRef.current && !this.popoverRef.current.contains(e.target as Node)) {
      this.props.onClose();
    }
  };

  private handleKeyboard(e: KeyboardEvent) {
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        this.props.onClose();
        break;
      case 'Tab':
        e.preventDefault();
        const nextIndex = e.shiftKey 
          ? Math.max(0, this.state.selectedIndex - 1)
          : Math.min(this.props.suggestions.length - 1, this.state.selectedIndex + 1);
        this.setState({ selectedIndex: nextIndex });
        break;
      case 'Enter':
        e.preventDefault();
        const selected = this.props.suggestions[this.state.selectedIndex];
        if (selected) {
          this.props.onApplyFix(selected);
        }
        break;
    }
  }

  private focusPopover() {
    if (this.popoverRef.current) {
      this.popoverRef.current.focus();
    }
  }

  private positionPopover() {
    const popover = this.popoverRef.current;
    if (!popover) return;

    const { position } = this.props;
    
    // Position below the text range, or above if not enough space
    let top = position.top + position.height + 8;
    let left = position.left;

    // Get popover dimensions
    const rect = popover.getBoundingClientRect();
    
    // Adjust if popover would go off-screen
    if (top + rect.height > window.innerHeight - 20) {
      top = position.top - rect.height - 8;
    }
    
    if (left + rect.width > window.innerWidth - 20) {
      left = window.innerWidth - rect.width - 20;
    }

    popover.style.top = `${Math.max(8, top)}px`;
    popover.style.left = `${Math.max(8, left)}px`;
  }

  private getSeverityIcon(severity: string) {
    switch (severity) {
      case 'error': return '⚠️';
      case 'warn': return '⚡';
      case 'info': return '💡';
      default: return '💡';
    }
  }

  private getSeverityColor(severity: string) {
    switch (severity) {
      case 'error': return 'bg-red-100 text-red-800 border-red-200';
      case 'warn': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'info': return 'bg-blue-100 text-blue-800 border-blue-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  }

  render() {
    const { suggestions, onApplyFix, onRewrite, onClose, qualityScore } = this.props;
    const { selectedIndex } = this.state;

    return (
      <div
        ref={this.popoverRef}
        className="fixed bg-white shadow-lg border rounded-lg p-3 max-w-sm z-[2147483647]"
        style={{ 
          minWidth: '280px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '14px',
          zIndex: 2147483647,
          pointerEvents: 'auto'
        }}
        tabIndex={-1}
        role="dialog"
        aria-label="Prompt suggestions"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-gray-900 text-sm">
              Prompt Improvements
            </h3>
            {qualityScore !== undefined && (
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                qualityScore >= 80 ? 'bg-green-100 text-green-800' :
                qualityScore >= 60 ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {qualityScore}/100
              </span>
            )}
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded"
            aria-label="Close suggestions"
          >
            ✕
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="space-y-2 mb-3 max-h-64 overflow-y-auto">
            {suggestions.map((suggestion, index) => (
              <div
                key={suggestion.id}
                className={`p-3 rounded border cursor-pointer transition-colors ${
                  index === selectedIndex 
                    ? 'bg-blue-50 border-blue-200' 
                    : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                }`}
                onClick={() => onApplyFix(suggestion)}
                role="button"
                tabIndex={index === selectedIndex ? 0 : -1}
              >
                <div className="flex items-start gap-2">
                  <span className="text-lg">
                    {this.getSeverityIcon(suggestion.severity)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-1 rounded border ${
                        this.getSeverityColor(suggestion.severity)
                      }`}>
                        {suggestion.severity}
                      </span>
                      <span className="text-xs text-gray-500">
                        {suggestion.category}
                      </span>
                    </div>
                    <p className="text-sm text-gray-900 leading-tight mb-1">
                      {suggestion.message}
                    </p>
                    {suggestion.before && suggestion.after && (
                      <div className="text-xs text-gray-600">
                        <div className="mb-1">
                          <span className="font-medium">Before:</span> "{suggestion.before}"
                        </div>
                        <div>
                          <span className="font-medium">After:</span> "{suggestion.after}"
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2 pt-2 border-t">
          <button
            onClick={onRewrite}
            className="flex-1 bg-blue-600 text-white px-3 py-2 rounded text-sm font-medium hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            ✨ AI Rewrite
          </button>
          <button
            onClick={onClose}
            className="px-3 py-2 border border-gray-300 rounded text-sm hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Close
          </button>
        </div>

        <div className="mt-2 text-xs text-gray-500 text-center">
          Use ↑↓ to navigate • Enter to apply • Esc to close
        </div>
      </div>
    );
  }
}
