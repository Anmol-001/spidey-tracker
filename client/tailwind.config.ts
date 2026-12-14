import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // CivicPulse teal: primary actions, links, focus rings and the brand mark
        brand: {
          50: '#effaf8',
          100: '#d6f2ee',
          200: '#ade4dc',
          300: '#78cec3',
          400: '#40b0a4',
          500: '#1f9488',
          600: '#147a70',
          700: '#13625b',
          800: '#134f4a',
          900: '#12413e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['Outfit', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
