export const SITE_CONFIG = {
  name: "ToolTari",
  domain: new URL(import.meta.env.VITE_SITE_URL || "https://www.tooltari.in").hostname,
  url: (import.meta.env.VITE_SITE_URL || "https://www.tooltari.in").replace(/\/$/, ""),
  tagline: "Free, secure, and instant tools for everyone, anywhere.",
  logoUrl: "/favicon.svg",
  socials: {
    instagram: "https://www.instagram.com/tooltari.in/",
    youtube: "https://www.youtube.com/@rdsteam1824/"
  }
};
