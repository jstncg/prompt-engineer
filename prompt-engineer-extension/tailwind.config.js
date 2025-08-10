/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{html,js,ts,jsx,tsx}",
    "./src/options/*.html",
    "./src/popup/*.html"
  ],
  theme: {
    extend: {
      colors: {
        'prompt-blue': {
          50: '#eff6ff',
          100: '#dbeafe', 
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
        },
        'prompt-green': {
          50: '#ecfdf5',
          100: '#d1fae5',
          500: '#10b981',
          600: '#059669',
        },
        'prompt-red': {
          50: '#fef2f2',
          100: '#fee2e2',
          500: '#ef4444',
          600: '#dc2626',
        },
        'prompt-yellow': {
          50: '#fffbeb',
          100: '#fef3c7',
          500: '#f59e0b',
          600: '#d97706',
        }
      },
      fontFamily: {
        'system': ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif']
      },
      zIndex: {
        'overlay': '2147483647',
        'overlay-high': '999999999'
      },
      animation: {
        'slide-in-right': 'slideInFromRight 0.3s ease-out',
        'fade-in': 'fadeIn 0.2s ease-out',
        'bounce-subtle': 'bounceSubtle 0.5s ease-out'
      },
      keyframes: {
        slideInFromRight: {
          from: { transform: 'translateX(100%)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' }
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' }
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-2px)' }
        }
      },
      spacing: {
        'overlay': '2147483647px'
      }
    },
  },
  plugins: [],
  // Ensure we don't conflict with existing page styles
  corePlugins: {
    preflight: false // Disable base styles reset
  }
};
