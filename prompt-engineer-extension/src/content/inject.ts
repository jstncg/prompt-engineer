// Simple content script that works within content script context
console.log('🔥 CONTENT SCRIPT LOADED!', window.location.href);

// Add a visible indicator
const indicator = document.createElement('div');
indicator.textContent = '🤖 Prompt Assistant Active';
indicator.style.cssText = `
  position: fixed !important;
  top: 10px !important;
  right: 10px !important;
  background: #10b981 !important;
  color: white !important;
  padding: 8px 12px !important;
  border-radius: 6px !important;
  font-size: 12px !important;
  font-family: system-ui !important;
  z-index: 2147483647 !important;
  box-shadow: 0 2px 8px rgba(0,0,0,0.2) !important;
`;

if (document.body) {
  document.body.appendChild(indicator);
  console.log('✅ Green indicator added');
  
  // Remove after 3 seconds
  setTimeout(() => {
    indicator.remove();
  }, 3000);
}

// Use postMessage to communicate with the page
const testFunction = () => {
  console.log('🧪 Content script test function called!');
  console.log('Page URL:', window.location.href);
  console.log('Textareas found:', document.querySelectorAll('textarea').length);
  console.log('ContentEditables found:', document.querySelectorAll('[contenteditable="true"]').length);
  
  // Post message to page context
  window.postMessage({
    type: 'PROMPT_ASSISTANT_TEST',
    data: {
      url: window.location.href,
      textareas: document.querySelectorAll('textarea').length,
      contentEditables: document.querySelectorAll('[contenteditable="true"]').length
    }
  }, '*');
  
  return 'SUCCESS FROM CONTENT SCRIPT!';
};

// Try using a custom event instead of window assignment
document.addEventListener('DOMContentLoaded', () => {
  // Dispatch a custom event that page scripts can listen for
  const event = new CustomEvent('promptAssistantReady', {
    detail: { testFunction }
  });
  document.dispatchEvent(event);
  console.log('✅ Custom event dispatched');
});

// Immediate test
console.log('🧪 Running immediate test...');
testFunction();

console.log('🔥 CONTENT SCRIPT FINISHED!');
