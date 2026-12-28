import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  // Адрес в домашней сети — по IP; имя хоста не проверяем только здесь.
  preview: { allowedHosts: true },
});
