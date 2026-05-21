/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Chess.com-inspired palette
        cc: {
          bg:        '#312e2b', // app background
          surface:   '#272522', // sidebar / panels
          surface2:  '#3a3633', // cards inside panels
          border:    '#454340',
          mute:      '#7c7977',
          ink:       '#e9e9e7', // primary text
          accent:    '#81b64c', // signature green
          accentDk:  '#5d8a32',
          accentLt:  '#a3c869',
          danger:    '#fa412d',
          warn:      '#f7c245',
          info:      '#5fa3d9',
          boardLight:'#eeeed2',
          boardDark: '#779952',
          lastMove:  '#f6f669',
        },
        // Legacy tokens kept so older screens don't break
        charcoal: {
          DEFAULT: '#312e2b',
          50: '#f0f0ef',
          100: '#d9d9d8',
          200: '#b3b3b1',
          300: '#8d8d8a',
          400: '#67676a',
          500: '#454340',
          600: '#3a3633',
          700: '#272522',
          800: '#1f1d1b',
          900: '#181615',
          950: '#0e0d0c',
        },
        gold: {
          DEFAULT: '#81b64c',
          50: '#f1f6e6',
          100: '#dbe9be',
          200: '#c3db92',
          300: '#a8cc62',
          400: '#94c14a',
          500: '#81b64c',
          600: '#6aa03a',
          700: '#52822c',
          800: '#3a5e1e',
          900: '#243d10',
        },
        cream: '#e9e9e7',
        forest: {
          DEFAULT: '#81b64c',
          light:   '#a3c869',
          dark:    '#5d8a32',
        },
      },
      fontFamily: {
        display: ['"Segoe UI"', 'system-ui', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        body:    ['"Segoe UI"', 'system-ui', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        mono:    ['"JetBrains Mono"', '"Courier New"', 'monospace'],
      },
      borderRadius: {
        cc: '6px',
      },
      animation: {
        'fade-in': 'fadeIn 0.18s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
        'slide-down': 'slideDown 0.25s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};
