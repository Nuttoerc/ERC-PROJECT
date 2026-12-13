/* ตั้งค่า Tailwind CDN — ต้องโหลดหลัง <script src="https://cdn.tailwindcss.com"> */
if (typeof tailwind !== 'undefined') tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Sarabun', 'sans-serif'],
        display: ['Prompt', 'sans-serif'],
      },
      colors: {
        ercRoyal: '#0B3873',
        ercBlue: '#1967D2',
        ercCyan: '#38BDF8',
        ercOrange: '#F36F21',
        ercAmber: '#F59E0B',
        ercIce: '#F0F6FF',
      }
    }
  }
};
