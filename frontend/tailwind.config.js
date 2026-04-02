/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        charcoal: {
          DEFAULT: '#1a1a2e',
          50: '#f0f0f5',
          100: '#d9d9e8',
          200: '#b3b3d1',
          300: '#8d8dba',
          400: '#6767a3',
          500: '#41418c',
          600: '#2e2e6e',
          700: '#1a1a50',
          800: '#16163d',
          900: '#0d0d2b',
          950: '#0a0a1f',
        },
        gold: {
          DEFAULT: '#c9a227',
          50: '#fdf8e8',
          100: '#faefc5',
          200: '#f5de8a',
          300: '#efcb4f',
          400: '#e8b82a',
          500: '#c9a227',
          600: '#a07e1e',
          700: '#785d16',
          800: '#503d0f',
          900: '#281f08',
        },
        cream: '#f5f0e8',
        forest: {
          DEFAULT: '#4a7c59',
          light: '#6ba87a',
          dark: '#2d5238',
        },
      },
      fontFamily: {
        display: ['Playfair Display', 'Georgia', 'serif'],
        body: ['DM Sans', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.4s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(20px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-20px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(201,162,39,0.3)' },
          '100%': { boxShadow: '0 0 20px rgba(201,162,39,0.8)' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'chess-pattern': "url(\"data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Crect width='20' height='20'/%3E%3Crect x='20' y='20' width='20' height='20'/%3E%3C/g%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
