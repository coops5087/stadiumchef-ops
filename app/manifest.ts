import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "StadiumOps",
    short_name: "StadiumOps",
    description: "Mercedes-Benz Stadium culinary operations",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#111214",
    theme_color: "#111214",
    icons: [
      { src: "/stadiumops-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/stadiumops-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
