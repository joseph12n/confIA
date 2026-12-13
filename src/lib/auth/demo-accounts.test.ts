import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEMO_ACCOUNTS,
  findDemoAccountByRole,
  isDemoAccountsEnabled,
} from "@/lib/auth/demo-accounts";

const ENV_KEYS = ["DEMO_ACCOUNTS", "NEXT_PUBLIC_APP_ENV"] as const;

describe("demo-accounts", () => {
  const snapshot = new Map<string, string | undefined>(
    ENV_KEYS.map((key) => [key, process.env[key]])
  );

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = snapshot.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it("habilita cuentas demo cuando DEMO_ACCOUNTS=1 y NEXT_PUBLIC_APP_ENV=demo", () => {
    process.env.DEMO_ACCOUNTS = "1";
    process.env.NEXT_PUBLIC_APP_ENV = "demo";
    assert.equal(isDemoAccountsEnabled(), true);
  });

  it("deshabilita cuentas demo en producción real incluso si DEMO_ACCOUNTS=1", () => {
    process.env.DEMO_ACCOUNTS = "1";
    process.env.NEXT_PUBLIC_APP_ENV = "production";
    assert.equal(isDemoAccountsEnabled(), false);
  });

  it("deshabilita cuentas demo si DEMO_ACCOUNTS no es 1", () => {
    delete process.env.DEMO_ACCOUNTS;
    process.env.NEXT_PUBLIC_APP_ENV = "demo";
    assert.equal(isDemoAccountsEnabled(), false);

    process.env.DEMO_ACCOUNTS = "0";
    assert.equal(isDemoAccountsEnabled(), false);
  });

  it("encuentra exactamente una cuenta por cada rol permitido", () => {
    assert.equal(DEMO_ACCOUNTS.length, 3);
    assert.equal(findDemoAccountByRole("server")?.entitySlug, "red-cade");
    assert.equal(
      findDemoAccountByRole("entity_lead")?.entitySlug,
      "secretaria-habitat"
    );
    assert.equal(findDemoAccountByRole("admin")?.entitySlug, null);
  });
});
