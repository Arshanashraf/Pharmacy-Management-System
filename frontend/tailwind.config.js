/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        mf: {
          bg: '#F4F7FA',
          sidebar: '#101D2B',
          'sidebar-elevated': '#172A3A',
          accent: '#0D9488',
          'accent-light': '#14B8A6',
          'accent-soft': '#ECFDF8',
          text: '#172B3A',
          muted: '#718096',
          border: '#E5EAF0',
          success: '#16A34A',
          warning: '#F59E0B',
          danger: '#DC2626',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 29, 43, 0.04), 0 1px 3px rgba(16, 29, 43, 0.03)',
        'card-hover': '0 4px 12px rgba(16, 29, 43, 0.06), 0 1px 3px rgba(16, 29, 43, 0.04)',
        modal: '0 20px 50px -12px rgba(16, 29, 43, 0.25)',
      },
    },
  },
  plugins: [],
};
