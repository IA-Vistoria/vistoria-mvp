import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  variable: "--font-inter",
  weight: "400 800",
  display: "swap",
});

// Títulos de tela: serifa óptica (OFL, ver fonts/Fraunces-OFL.txt). O corpo segue na Inter.
const fraunces = localFont({
  src: "./fonts/FrauncesVariable.woff2",
  variable: "--font-fraunces",
  weight: "300 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vistoria | Relatório de vistoria por IA",
  description:
    "Fotografe o imóvel ambiente por ambiente e receba um relatório de vistoria explicado por IA.",
};

export const viewport: Viewport = {
  themeColor: "#0F766E",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
