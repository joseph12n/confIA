import type { Metadata } from "next";
import localFont from "next/font/local";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { RoleHeader } from "@/components/RoleHeader";
import { SessionProvider } from "@/components/auth/use-session";
import "./globals.css";

// Fuentes vendorizadas: el build no depende de descargar Google Fonts en CI.
// Open Sans (texto y datos) + Jost (titulares, geométrica tipo Futura).
const openSans = localFont({
  src: "./fonts/open-sans-latin.woff2",
  weight: "300 800",
  style: "normal",
  variable: "--font-open-sans",
  display: "swap",
});

const jost = localFont({
  src: "./fonts/jost-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-jost",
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
    <html lang="es-CO" className={`${openSans.variable} ${jost.variable}`}>
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-ink">
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xs focus:border focus:border-line focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-interactive"
        >
          Saltar al contenido principal
        </a>
        <MotionProvider>
          <SessionProvider>
            <RoleHeader />
            {/* Full-bleed: cada vista define su propio ancho (split, tablero o login). */}
            <main id="contenido-principal" tabIndex={-1} className="flex-1">
              {children}
            </main>
          </SessionProvider>
        </MotionProvider>
        <footer className="border-t border-line bg-surface">
          <div className="flex w-full flex-col gap-1 px-4 py-4 text-xs leading-relaxed text-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <span>
              ConfIA · Estrategia Cuidadores de la Confianza · Manual de Servicio
              a la Ciudadanía v3 (Directiva 010 de 2025)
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
