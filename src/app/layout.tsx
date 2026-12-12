import type { Metadata } from "next";
import localFont from "next/font/local";
import { RoleHeader } from "@/components/RoleHeader";
import "./globals.css";

// Fuente vendorizada: el build ya no depende de descargar Google Fonts, que en
// CI fallaba de forma intermitente dentro de `next/font` (TypeError en el loader).
const plusJakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ConfIA — Gimnasio Diario de Cuidadores de la Confianza",
  description:
    "Micro-práctica conversacional de 2 minutos y evaluación objetiva de atención ciudadana para la Alcaldía de Bogotá (Manual v3 · Directiva 010 de 2025).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-CO" className={plusJakarta.variable}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A]">
        <RoleHeader />
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-[#E2E8F0] bg-white py-4 text-xs text-[#475569]">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>
              ConfIA · Estrategia Cuidadores de la Confianza · Manual de
              Servicio a la Ciudadanía v3 (Directiva 010 de 2025)
            </span>
            <span>
              Privacidad por diseño (Ley 1581 de 2012): sin datos personales
              reales.
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
