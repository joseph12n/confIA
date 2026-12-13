import type { Metadata } from "next";
import localFont from "next/font/local";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { RoleHeader } from "@/components/RoleHeader";
import { SessionProvider } from "@/components/auth/use-session";
import "./globals.css";

// Fuentes vendorizadas en local: el build es 100 % portable y funciona offline en CI y Docker.
const openSans = localFont({
  src: "./fonts/open-sans-latin.woff2",
  weight: "300 800",
  style: "normal",
  variable: "--font-open-sans",
  display: "swap",
});

const barlowSemiCondensed = localFont({
  src: [
    { path: "./fonts/barlow-semi-condensed-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-semi-condensed-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-semi-condensed-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/barlow-semi-condensed-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-barlow",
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
    <html
      lang="es-CO"
      className={`${openSans.variable} ${barlowSemiCondensed.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-ink">
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:border focus:border-line focus:bg-surface focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-interactive focus:shadow-card"
        >
          Saltar al contenido principal
        </a>
        <MotionProvider>
          <SessionProvider>
            <RoleHeader />
            {/* Full-bleed: cada vista define su propio ancho (niebla, tablero o login). */}
            <main id="contenido-principal" tabIndex={-1} className="flex-1">
              {children}
            </main>
          </SessionProvider>
        </MotionProvider>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-5 py-5 text-xs leading-relaxed text-muted sm:px-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              {/* Lockup oficial Marca Ciudad Bogotá sobre superficie blanca (§4.3). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/bogota-marca-ciudad.svg"
                alt="Alcaldía Mayor de Bogotá D.C."
                width={104}
                height={53}
                className="h-9 w-auto shrink-0"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-ink">
                  ConfIA · Estrategia Cuidadores de la Confianza
                </span>
                <span>
                  Manual de Servicio a la Ciudadanía v3 (Directiva 010 de 2025)
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1 lg:items-end">
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold uppercase tracking-[0.08em] text-interactive">
                <span>Privacidad · Ley 1581</span>
                <span>Manual de Servicio v3</span>
              </div>
              <span>
                Privacidad por diseño: sin datos personales reales ni exposición de
                documentos.
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
