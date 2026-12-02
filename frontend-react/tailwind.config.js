/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#F1F7F4',
          100: '#DCECE4',
          200: '#B8D9C9',
          600: '#165B44',
          700: '#0F3D2E',
          800: '#0B2E22',
          900: '#071F17',
        },
        brass: {
          50: '#FDF8EC',
          100: '#F9ECCB',
          400: '#DDA53A',
          500: '#C88A1E',
          600: '#A56F13',
        },
        canvas: '#F7F6F2',
        stone: {
          border: '#E5E2DA',
          muted: '#EFECE4',
        },
        ink: {
          primary: '#14231D',
          muted: '#56655E',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'Ebrima', 'Nyala', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
