"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import type {
  AuthSuccessResponse,
  Entity,
  UserRole,
} from "@/lib/schemas";

const DEMO_CARDS: Array<{
  title: string;
  subtitle: string;
  document: string;
  password: string;
  badge: string;
}> = [
  {
    title: "Demo Servidor Público",
    subtitle: "Red CADE · Cabina 2 min",
    document: "1010101010",
    password: "Confia2026!",
    badge: "340 pts",
  },
  {
    title: "Demo Líder de Entidad",
    subtitle: "Secretaría del Hábitat · Escenarios",
    document: "2020202020",
    password: "Confia2026!",
    badge: "220 pts",
  },
  {
    title: "Demo Alcaldía de Bogotá",
    subtitle: "Secretaría General · /impacto",
    document: "3030303030",
    password: "Confia2026!",
    badge: "150 pts",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [entities, setEntities] = useState<Entity[]>([]);

  // Campos Login
  const [loginDoc, setLoginDoc] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Campos Registro
  const [regDoc, setRegDoc] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regName, setRegName] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("servidor");
  const [regEntityId, setRegEntityId] = useState("");
  const [regCode, setRegCode] = useState("");
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoLoadingDoc, setDemoLoadingDoc] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/entities", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { entities?: Entity[] }) => {
        if (!active || !data.entities) return;
        setEntities(data.entities);
        if (data.entities[0]) {
          setRegEntityId(data.entities[0].id);
        }
      })
      .catch(() => {
        // Silencioso; el usuario verá error si intenta registrar sin entidades
      });

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((me: { authenticated?: boolean; user?: { role: UserRole } | null }) => {
        if (!active || !me.authenticated || !me.user) return;
        const target =
          me.user.role === "lider_entidad"
            ? "/entidades"
            : me.user.role === "alcaldia"
            ? "/impacto"
            : "/";
        router.replace(target);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [router]);

  async function submitLogin(document: string, password: string) {
    setErrorMsg(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document: document.trim(), password }),
    });
    const data = (await res.json().catch(() => null)) as
      | (AuthSuccessResponse & { error?: string })
      | null;

    if (!res.ok || !data?.redirectTo) {
      throw new Error(data?.error ?? "Documento o contraseña incorrectos.");
    }

    window.dispatchEvent(new Event("confia:auth-updated"));
    router.push(data.redirectTo);
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await submitLogin(loginDoc, loginPassword);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No fue posible ingresar."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoClick(document: string, password: string) {
    if (isSubmitting || demoLoadingDoc) return;
    setDemoLoadingDoc(document);
    try {
      await submitLogin(document, password);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No fue posible iniciar sesión demo."
      );
      setDemoLoadingDoc(null);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);

    if (regPassword !== regConfirm) {
      setErrorMsg("Las contraseñas no coinciden.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: regDoc.trim(),
          password: regPassword,
          displayName: regName.trim(),
          role: regRole,
          entityId: regEntityId,
          institutionCode: regCode.trim() || undefined,
          acceptPrivacyPolicy: acceptPrivacy,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | (AuthSuccessResponse & { error?: string })
        | null;

      if (!res.ok || !data?.redirectTo) {
        throw new Error(
          data?.error ?? "No fue posible completar el registro."
        );
      }

      window.dispatchEvent(new Event("confia:auth-updated"));
      router.push(data.redirectTo);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error al crear la cuenta."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg py-4">
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#1E3A8A] text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">
              ConfIA · Acceso por Rol
            </h1>
            <p className="text-xs text-[#475569]">
              Ingreso seguro para servidores, líderes de entidad y Alcaldía de
              Bogotá
            </p>
          </div>
        </div>

        {/* Pestañas Iniciar sesión / Crear cuenta */}
        <div
          role="tablist"
          aria-label="Modo de acceso"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            onClick={() => {
              setTab("login");
              setErrorMsg(null);
            }}
            className={`rounded px-3 py-2 text-xs font-semibold ${
              tab === "login"
                ? "bg-[#1E3A8A] text-white"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "register"}
            onClick={() => {
              setTab("register");
              setErrorMsg(null);
            }}
            className={`rounded px-3 py-2 text-xs font-semibold ${
              tab === "register"
                ? "bg-[#1E3A8A] text-white"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Crear cuenta
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]"
          >
            {errorMsg}
          </div>
        )}

        {tab === "login" ? (
          <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="login-doc"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Documento de identidad (6 a 10 dígitos)
              </label>
              <input
                id="login-doc"
                type="text"
                inputMode="numeric"
                pattern="\d{6,10}"
                required
                value={loginDoc}
                onChange={(e) => setLoginDoc(e.target.value.replace(/\D/g, ""))}
                placeholder="Ej. 1010101010"
                maxLength={10}
                className="tabular-nums mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            <div>
              <label
                htmlFor="login-pass"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Contraseña
              </label>
              <input
                id="login-pass"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
              Ingresar
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-doc"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Documento (6–10 dígitos)
                </label>
                <input
                  id="reg-doc"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6,10}"
                  required
                  maxLength={10}
                  value={regDoc}
                  onChange={(e) => setRegDoc(e.target.value.replace(/\D/g, ""))}
                  placeholder="1020304050"
                  className="tabular-nums mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Nombre visible / Alias
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  maxLength={80}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Camila Rojas — Red CADE"
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-pass"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Contraseña (letra + número)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Mín. 8 caracteres"
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Confirmar contraseña
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={regConfirm}
                  onChange={(e) => setRegConfirm(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-entity"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Entidad distrital
                </label>
                <select
                  id="reg-entity"
                  value={regEntityId}
                  onChange={(e) => setRegEntityId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                >
                  {entities.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-role"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Rol en la plataforma
                </label>
                <select
                  id="reg-role"
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                >
                  <option value="servidor">Servidor Público</option>
                  <option value="lider_entidad">Líder de Entidad</option>
                  <option value="alcaldia">Alcaldía de Bogotá</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-code"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Código institucional de entidad (opcional)
              </label>
              <input
                id="reg-code"
                type="text"
                maxLength={32}
                value={regCode}
                onChange={(e) => setRegCode(e.target.value)}
                placeholder="Ej. CADE-2026, HABITAT-2026, ALCALDIA-2026"
                className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
              <input
                type="checkbox"
                checked={acceptPrivacy}
                onChange={(e) => setAcceptPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1E3A8A]"
              />
              <span>
                Autorizo tratamiento bajo <strong>Ley 1581 de 2012</strong>: mi
                documento se almacena únicamente como hash criptográfico
                irreversible y nunca aparece en tableros ni exportaciones.
              </span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              Crear cuenta e ingresar
            </button>
          </form>
        )}

        {/* Aviso Ley 1581 */}
        <div className="mt-4 flex items-start gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#475569]">
          <Lock
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <span>
            Tu documento se protege mediante hash <strong>HMAC-SHA256</strong> y
            contraseña <strong>scrypt</strong>. El tablero de impacto solo
            muestra agregados y alias demo.
          </span>
        </div>

        {/* Acceso rápido de 1 clic para el jurado */}
        <div className="mt-5 border-t border-[#E2E8F0] pt-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
            Acceso rápido para evaluación / Demo (1 clic)
          </div>
          <div className="mt-2.5 space-y-2">
            {DEMO_CARDS.map((demo) => (
              <button
                key={demo.document}
                type="button"
                disabled={Boolean(demoLoadingDoc) || isSubmitting}
                onClick={() => handleDemoClick(demo.document, demo.password)}
                className="flex w-full items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left hover:border-[#1E3A8A] hover:bg-white disabled:opacity-50"
              >
                <div>
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {demo.title}
                  </div>
                  <div className="text-[11px] text-[#475569]">
                    {demo.subtitle}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                    {demo.badge}
                  </span>
                  {demoLoadingDoc === demo.document ? (
                    <Loader2
                      className="h-4 w-4 animate-spin text-[#1E3A8A]"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="h-4 w-4 text-[#059669]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
