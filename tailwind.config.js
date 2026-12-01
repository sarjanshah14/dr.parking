/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Saira Condensed"', 'Impact', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        bay: '#ffcf33', neon: '#ff2bd6', cyan: '#35e0ff', ink: '#f5f2ea', mute: '#a7a49c', danger: '#ff4d4d', ok: '#3ddc84'
      }
    }
  },
  plugins: []
}
