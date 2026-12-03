// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-28',

  // Everything talks to local USB hardware through browser APIs, so there is nothing to render on a server.
  ssr: false,

  devtools: { enabled: true },

  modules: ['@nuxt/ui', '@vueuse/nuxt'],

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Openterface Viewer',
      meta: [
        { name: 'description', content: 'Control an Openterface Mini-KVM or KVM-Go from your browser. No install required.' },
        { name: 'color-scheme', content: 'light dark' },
      ],
      link: [{ rel: 'icon', href: '/favicon.ico' }],
    },
  },

  colorMode: {
    preference: 'system',
    fallback: 'dark',
  },

  icon: {
    // A static deploy has no icon API route, so every icon ships in the client bundle.
    provider: 'none',
    clientBundle: {
      scan: true,
      icons: [
        'lucide:arrow-down', 'lucide:arrow-left', 'lucide:arrow-right', 'lucide:arrow-up', 'lucide:check',
        'lucide:chevron-down', 'lucide:chevron-left', 'lucide:chevron-right', 'lucide:chevron-up',
        'lucide:chevrons-left', 'lucide:chevrons-right', 'lucide:circle-alert', 'lucide:circle-check',
        'lucide:circle-x', 'lucide:copy', 'lucide:copy-check', 'lucide:ellipsis', 'lucide:info',
        'lucide:loader-circle', 'lucide:minus', 'lucide:plus', 'lucide:search', 'lucide:triangle-alert',
        'lucide:x', 'lucide:sun', 'lucide:moon', 'lucide:monitor',
      ],
    },
  },

  nitro: {
    // On Cloudflare Pages the auto-detected preset emits a _worker.js that needs nodejs_compat; the app has no server code.
    preset: process.env.CF_PAGES ? 'cloudflare-pages-static' : undefined,
    prerender: {
      // "/" and "/index.html" both write index.html; prerendering both races and corrupts the file.
      ignore: ['/index.html'],
    },
  },

  runtimeConfig: {
    public: {
      version: process.env.VERSION ?? 'dev',
      revision: process.env.REVISION ?? process.env.CF_PAGES_COMMIT_SHA ?? process.env.WORKERS_CI_COMMIT_SHA ?? '',
    },
  },
})
