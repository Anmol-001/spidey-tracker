import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

/**
 * CivicPulse design tokens. See .ai/frontend/UI_DESIGN_SYSTEM.md for how each one is used.
 */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Text: a teal-black ink, and two lighter steps that still pass WCAG AA on white
        ink: {
          DEFAULT: '#17302c',
          muted: '#52635f',
          faint: '#687874',
        },
        // Hairlines between regions, and the 3:1 border that outlines form controls
        line: {
          DEFAULT: '#e2e8e6',
          strong: '#869792',
        },
        // Hover wash and quiet panels
        mist: '#f2f6f5',
        // Painted-kerb yellow: an open issue waiting for the ward. A fill, never text.
        kerb: '#f5b700',
        // Errors, destructive actions and critical severity
        brick: {
          DEFAULT: '#b3261e',
          tint: '#fbeeed',
        },
        // CivicPulse teal: actions, links, focus, and work the ward has taken on
        brand: {
          50: '#effaf8',
          100: '#ddf0ec',
          200: '#ade4dc',
          300: '#78cec3',
          400: '#5db4a9',
          500: '#1f9488',
          600: '#147a70',
          700: '#0f5f57',
          800: '#134f4a',
          900: '#12413e',
        },
      },
      fontFamily: {
        // Anek Latin (Ek Type) carries both display and text; Anek Devanagari renders
        // Marathi and Hindi that residents type, in the same voice
        sans: ['"Anek Latin Variable"', '"Anek Devanagari Variable"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      // The classic typographic scale: 12 14 16 18 21 24 36 48 60 72
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem' }],
        sm: ['0.875rem', { lineHeight: '1.25rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.125rem', { lineHeight: '1.75rem' }],
        xl: ['1.3125rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '1.875rem' }],
        '3xl': ['2.25rem', { lineHeight: '2.375rem' }],
        '4xl': ['3rem', { lineHeight: '3rem' }],
        '5xl': ['3.75rem', { lineHeight: '3.625rem' }],
        '6xl': ['4.5rem', { lineHeight: '4.25rem' }],
      },
      maxWidth: {
        page: '72rem',
        reading: '45rem',
      },
      keyframes: {
        'kerb-fill': {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'kerb-fill': 'kerb-fill 520ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'rise-in': 'rise-in 220ms ease-out both',
      },
    },
  },
  plugins: [
    // Anek's width axis: condensed for anything that names a place, a problem or a page
    plugin(({ addUtilities }) => {
      addUtilities({
        '.stretch-condensed': { 'font-stretch': '75%' },
        '.stretch-semicondensed': { 'font-stretch': '87.5%' },
        '.stretch-normal': { 'font-stretch': '100%' },
      });
    }),
  ],
} satisfies Config;
