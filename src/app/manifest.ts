import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

// Install metadata with the site tile (dark ground, green mark).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name}: ${BRAND.slogan.replace(/\.$/, "")}`,
    short_name: BRAND.name,
    description: `Price cutoff tests for contracts on ${BRAND.chainName}.`,
    start_url: "/",
    display: "standalone",
    background_color: "#050605",
    theme_color: "#050605",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
