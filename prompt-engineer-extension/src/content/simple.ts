// Ultra-simple content script for testing
console.log('🔥 SIMPLE CONTENT SCRIPT STARTED!');
console.log('Location:', window.location.href);
console.log('Document ready state:', document.readyState);

// Add a visible indicator
const indicator = document.createElement('div');
indicator.innerHTML = '🤖 Extension Active';
indicator.style.cssText = `
  position: fixed !important;
  top: 10px !important;
  right: 10px !important;
  background: #ff0000 !important;
  color: white !important;
  padding: 10px !important;
  border-radius: 5px !important;
  z-index: 999999 !important;
  font-size: 14px !important;
  font-family: Arial !important;
`;

if (document.body) {
  document.body.appendChild(indicator);
  console.log('✅ Red indicator added to page');
} else {
  console.log('❌ Document body not ready');
  window.addEventListener('DOMContentLoaded', () => {
    document.body.appendChild(indicator);
    console.log('✅ Red indicator added after DOMContentLoaded');
  });
}

// Simple test function - try multiple approaches
const testFunc = () => {
  console.log('🧪 Simple test works!');
  console.log('Page URL:', window.location.href);
  console.log('Textareas:', document.querySelectorAll('textarea').length);
  console.log('ContentEditables:', document.querySelectorAll('[contenteditable="true"]').length);
  return 'SUCCESS!';
};

// Try multiple ways to attach the function
try {
  (window as any).simpleTest = testFunc;
  console.log('✅ Method 1: window.simpleTest assigned');
} catch (e) {
  console.log('❌ Method 1 failed:', e);
}

try {
  Object.defineProperty(window, 'simpleTest', {
    value: testFunc,
    writable: true,
    configurable: true
  });
  console.log('✅ Method 2: defineProperty worked');
} catch (e) {
  console.log('❌ Method 2 failed:', e);
}

try {
  // @ts-ignore
  globalThis.simpleTest = testFunc;
  console.log('✅ Method 3: globalThis.simpleTest assigned');
} catch (e) {
  console.log('❌ Method 3 failed:', e);
}

// Verify the function is accessible
setTimeout(() => {
  console.log('🔍 Checking if function is accessible...');
  console.log('window.simpleTest exists:', typeof (window as any).simpleTest);
  console.log('globalThis.simpleTest exists:', typeof (globalThis as any).simpleTest);
  
  // Try to call it directly
  try {
    const result = (window as any).simpleTest?.();
    console.log('✅ Direct call successful:', result);
  } catch (e) {
    console.log('❌ Direct call failed:', e);
  }
}, 1000);

console.log('🛠 Simple test function available: simpleTest()');
console.log('🔥 SIMPLE CONTENT SCRIPT FINISHED!');
