import type { MetadataRoute } from "next";

/** Lets people add the app to their phone's home screen and open it full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ledgerline · the back office for small businesses",
    short_name: "Ledgerline",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F7FB",
    theme_color: "#4F46E5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
