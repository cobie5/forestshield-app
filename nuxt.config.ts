export default defineNuxtConfig({
  ssr: false,
  modules: ["@pinia/nuxt"],
  css: ["~/assets/main.css"],
  devtools: { enabled: false },
  app: {
    head: {
      title: "ForestShield | Community monitoring",
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/forestshield-mark.svg" },
      ],
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
      ],
    },
  },
  runtimeConfig: {
    forestKey: "",
    public: {
      supabaseUrl: "",
      supabaseKey: "",
    },
  },
});
