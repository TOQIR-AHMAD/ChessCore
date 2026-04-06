/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        charcoal: {
          DEFAULT: 'rgb(var(--charcoal) / <alpha-value>)',
          50: 'rgb(var(--charcoal-50) / <alpha-value>)',
          100: 'rgb(var(--charcoal-100) / <alpha-value>)',
          200: 'rgb(var(--charcoal-200) / <alpha-value>)',
          300: 'rgb(var(--charcoal-300) / <alpha-value>)',
          400: 'rgb(var(--charcoal-400) / <alpha-value>)',
          500: 'rgb(var(--charcoal-500) / <alpha-value>)',
          600: 'rgb(var(--charcoal-600) / <alpha-value>)',
          700: 'rgb(var(--charcoal-700) / <alpha-value>)',
          800: 'rgb(var(--charcoal-800) / <alpha-value>)',
          900: 'rgb(var(--charcoal-900) / <alpha-value>)',
          950: 'rgb(var(--charcoal-950) / <alpha-value>)',
        },
        gold: {
          DEFAULT: 'rgb(var(--gold) / <alpha-value>)',
          50: 'rgb(var(--gold-50) / <alpha-value>)',
          100: 'rgb(var(--gold-100) / <alpha-value>)',
          200: 'rgb(var(--gold-200) / <alpha-value>)',
          300: 'rgb(var(--gold-300) / <alpha-value>)',
          400: 'rgb(var(--gold-400) / <alpha-value>)',
          500: 'rgb(var(--gold-500) / <alpha-value>)',
          600: 'rgb(var(--gold-600) / <alpha-value>)',
          700: 'rgb(var(--gold-700) / <alpha-value>)',
          800: 'rgb(var(--gold-800) / <alpha-value>)',
          900: 'rgb(var(--gold-900) / <alpha-value>)',
        },
        cream: 'rgb(var(--cream) / <alpha-value>)',
        forest: {
          DEFAULT: 'rgb(var(--forest) / <alpha-value>)',
          light: 'rgb(var(--forest-light) / <alpha-value>)',
          dark: 'rgb(var(--forest-dark) / <alpha-value>)',
        },
        stone: {
          DEFAULT: 'rgb(var(--stone) / <alpha-value>)',
          dark: 'rgb(var(--stone-dark) / <alpha-value>)',
        },
        slate: {
          DEFAULT: 'rgb(var(--slate) / <alpha-value>)',
          light: 'rgb(var(--slate-light) / <alpha-value>)',
          dark: 'rgb(var(--slate-dark) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Segoe UI"', 'sans-serif'],
        body: ['"Manrope"', '"Segoe UI"', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.4s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'float-gentle': 'floatGentle 6s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(20px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-20px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        glow: {
          '0%': { boxShadow: '0 0 8px rgba(129,182,76,0.2)' },
          '100%': { boxShadow: '0 0 22px rgba(129,182,76,0.45)' },
        },
        floatGentle: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'chess-pattern': "url(\"data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.035'%3E%3Crect width='24' height='24'/%3E%3Crect x='24' y='24' width='24' height='24'/%3E%3C/g%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
