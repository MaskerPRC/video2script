import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#e05d34',
          light: '#f0816a',
          lighter: '#fce8e2',
          dark: '#c44a28',
        },
        warm: {
          bg: '#fcfbf9',
          card: '#ffffff',
          border: '#e7e5e4',
        },
        text: {
          light: '#78716c',
          DEFAULT: '#44403c',
          dark: '#1c1917',
        },
        status: {
          amber: '#f59e0b',
          violet: '#8b5cf6',
          emerald: '#10b981',
          rose: '#f43f5e',
          sky: '#0ea5e9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Lora', 'Georgia', 'serif'],
      },
      borderRadius: {
        pill: '9999px',
        '2xl': '1rem',
        '3xl': '1.5rem',
        xl: '0.75rem',
      },
      boxShadow: {
        subtle: '0 1px 3px rgba(0, 0, 0, 0.04)',
        float: '0 4px 16px rgba(0, 0, 0, 0.08)',
        pill: '0 2px 8px rgba(0, 0, 0, 0.06)',
      },
      keyframes: {
        'bounce-dot': {
          '0%, 80%, 100%': { transform: 'scale(0)' },
          '40%': { transform: 'scale(1)' },
        },
        'organic-pulse': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        'fade-slide-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'bounce-dot': 'bounce-dot 1.4s infinite ease-in-out both',
        'organic-pulse': 'organic-pulse 2s ease-in-out infinite',
        'fade-slide-up': 'fade-slide-up 0.3s ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config
