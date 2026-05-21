/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        'primary-aquamarine': '#45b1a8',
        'muted-aquamarine': '#7fbdb8',
        'bg-off-white': '#f8f9fa',
        'border-muted': '#e2e8f0',
        'text-main': '#000000',
        'text-secondary': '#64748b',
        surface: '#ffffff',
      },
      borderRadius: {
        custom: '8px',
      },
    },
  },
  plugins: [],
};
