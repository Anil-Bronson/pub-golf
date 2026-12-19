import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Anil's Birthday Pub Golf",
    short_name: "Pub Golf",
    start_url: "/",
    display: "standalone",
    background_color: "#0c1a12",
    theme_color: "#0c1a12",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
