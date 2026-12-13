"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * Estado del agente en la cabina. El orbe es decorativo: el estado también se
 * comunica en texto visible, así que el canvas va como `aria-hidden`.
 */
export type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface OrbParams {
  /** Token de color en `globals.css` (no se usan hex sueltos en componentes). */
  token: string;
  fallback: string;
  speed: number;
  orbit: number;
  jitter: number;
}

const STATE_PARAMS: Record<OrbState, OrbParams> = {
  idle: {
    token: "--confia-brand-red",
    fallback: "#e4032e",
    speed: 0.28,
    orbit: 0.6,
    jitter: 0.08,
  },
  listening: {
    token: "--confia-brand-red-hover",
    fallback: "#bb0226",
    speed: 0.95,
    orbit: 0.7,
    jitter: 0.14,
  },
  thinking: {
    token: "--confia-accent-hover",
    fallback: "#e6a729",
    speed: 1.5,
    orbit: 0.52,
    jitter: 0.24,
  },
  speaking: {
    token: "--confia-brand-red",
    fallback: "#e4032e",
    speed: 1.25,
    orbit: 0.78,
    jitter: 0.26,
  },
};

const PARTICLE_COUNT = 96;
const EASE = 0.08;

interface Particle {
  angle: number;
  distance: number;
  phase: number;
  size: number;
  speedFactor: number;
}

function createParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, index) => ({
    angle: (index / PARTICLE_COUNT) * Math.PI * 2,
    distance: 0.55 + ((index * 37) % 100) / 220,
    phase: ((index * 53) % 100) / 16,
    size: 1 + ((index * 17) % 10) / 9,
    speedFactor: 0.6 + ((index * 29) % 100) / 140,
  }));
}

function readToken(token: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  return value || fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const numeric = Number.parseInt(full, 16);
  if (Number.isNaN(numeric)) return [34, 84, 149];
  return [(numeric >> 16) & 255, (numeric >> 8) & 255, numeric & 255];
}

export interface ParticleOrbProps {
  state: OrbState;
  /** Diámetro en px. */
  size?: number;
  className?: string;
}

export function ParticleOrb({ state, size = 132, className }: ParticleOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * ratio;
    canvas.height = size * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const particles = createParticles();
    const target = STATE_PARAMS[state];
    const current = {
      speed: target.speed,
      orbit: target.orbit,
      jitter: target.jitter,
      rgb: hexToRgb(readToken(target.token, target.fallback)),
    };
    const center = size / 2;
    const radius = size / 2;
    let time = 0;

    const draw = () => {
      context.clearRect(0, 0, size, size);
      const [r, g, b] = current.rgb;
      const color = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

      // Núcleo suave: da masa al orbe sin usar gradientes.
      context.globalAlpha = 0.12;
      context.fillStyle = color;
      context.beginPath();
      context.arc(center, center, radius * current.orbit * 0.6, 0, Math.PI * 2);
      context.fill();

      for (const particle of particles) {
        const wobble = Math.sin(time * 1.3 + particle.phase) * current.jitter;
        const orbitRadius = radius * (current.orbit + wobble) * particle.distance;
        const x = center + Math.cos(particle.angle) * orbitRadius;
        const y = center + Math.sin(particle.angle) * orbitRadius;
        const alpha = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2 + particle.phase));

        context.globalAlpha = alpha;
        context.beginPath();
        context.arc(x, y, particle.size, 0, Math.PI * 2);
        context.fill();
      }

      context.globalAlpha = 1;
    };

    if (prefersReducedMotion) {
      // Versión estática: misma composición, sin animación.
      draw();
      return;
    }

    let frameId = 0;
    let previous = performance.now();

    const tick = (now: number) => {
      const delta = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      time += delta;

      // Interpolación suave entre estados: el orbe no salta al cambiar.
      current.speed += (target.speed - current.speed) * EASE;
      current.orbit += (target.orbit - current.orbit) * EASE;
      current.jitter += (target.jitter - current.jitter) * EASE;
      const targetRgb = hexToRgb(readToken(target.token, target.fallback));
      current.rgb = [
        current.rgb[0] + (targetRgb[0] - current.rgb[0]) * EASE,
        current.rgb[1] + (targetRgb[1] - current.rgb[1]) * EASE,
        current.rgb[2] + (targetRgb[2] - current.rgb[2]) * EASE,
      ];

      for (const particle of particles) {
        particle.angle += current.speed * particle.speedFactor * delta * 1.6;
      }

      draw();
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(frameId);
  }, [state, size, prefersReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cn("block", className)}
    />
  );
}
