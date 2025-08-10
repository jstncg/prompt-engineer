// Debug helper for the extension
console.log('🔧 Prompt Engineer Assistant - Debug Mode');

// Check if we're running
console.log('Extension loaded at:', new Date().toISOString());

// Test basic functionality
const testElement = document.createElement('div');
testElement.contentEditable = 'true';
testElement.textContent = 'test prompt';
document.body.appendChild(testElement);

console.log('✅ Test element created');

// Check for ChatGPT input
const chatGPTInput = document.querySelector('[contenteditable="true"]');
console.log('ChatGPT input found:', !!chatGPTInput, chatGPTInput);

// Check for textareas
const textareas = document.querySelectorAll('textarea');
console.log('Textareas found:', textareas.length);

// Export for manual testing
(window as any).debugPromptAssistant = {
  testElement,
  chatGPTInput,
  textareas
};

console.log('🐛 Debug info available in window.debugPromptAssistant');
