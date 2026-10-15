import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vistoria",
    short_name: "Vistoria",
    description: "Fotografe o imóvel ambiente por ambiente e receba um relatório de vistoria explicado por IA.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F5F2",
    theme_color: "#0F766E",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
