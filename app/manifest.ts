import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Stadium Ops",
    short_name: "Stadium Ops",
    description: "Mercedes-Benz Stadium culinary operations",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#111214",
    theme_color: "#111214",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
