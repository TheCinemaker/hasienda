import { defineConfig } from 'astro/config';

export default defineConfig({
  // The production domain; every canonical link, hreflang and the sitemap use it, also on previews.
  site: process.env.SITE_URL || 'https://aurorahaciendazanzibar.com',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'hu', 'de', 'fr', 'it', 'es', 'ru', 'ar'],
  },
  build: { format: 'directory' },
});
