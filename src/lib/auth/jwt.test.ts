import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SignJWT } from "jose";
import {
  SESSION_AUDIENCE,
  SESSION_ISSUER,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "./jwt";

const secret = new TextEncoder().encode("secreto-de-prueba-con-mas-de-32-caracteres");
const otherSecret = new TextEncoder().encode("otro-secreto-de-prueba-con-32-caracteres");

const claims: SessionClaims = {
  userId: "11111111-1111-4111-8111-111111111111",
  role: "server",
  entityId: "22222222-2222-4222-8222-222222222222",
  mustChangePassword: true,
};

async function forgeToken(
  overrides: Record<string, unknown>,
  options: { expired?: boolean; secretKey?: Uint8Array } = {}
): Promise<string> {
  const builder = new SignJWT(overrides)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(overrides.sub ?? claims.userId))
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt();

  builder.setExpirationTime(options.expired ? "-10s" : "1h");
  return builder.sign(options.secretKey ?? secret);
}

describe("signSessionToken y verifySessionToken", () => {
  it("devuelve los claims tras la ida y vuelta", async () => {
    const token = await signSessionToken(claims, secret);
    assert.equal(await verifySessionToken(token, secret).then((value) => value?.userId), claims.userId);
    assert.deepEqual(await verifySessionToken(token, secret), claims);
  });

  it("rechaza un token firmado con otro secreto", async () => {
    const token = await signSessionToken(claims, otherSecret);
    assert.equal(await verifySessionToken(token, secret), null);
  });

  it("rechaza un token con la firma alterada", async () => {
    const token = await signSessionToken(claims, secret);
    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -4)}AAAA`;
    assert.equal(await verifySessionToken(tampered, secret), null);
  });

  it("rechaza un token expirado", async () => {
    const token = await forgeToken({ sub: claims.userId }, { expired: true });
    assert.equal(await verifySessionToken(token, secret), null);
  });

  it("rechaza un token sin rol válido", async () => {
    const token = await forgeToken({ sub: claims.userId, role: "superadmin" });
    assert.equal(await verifySessionToken(token, secret), null);
  });

  it("rechaza un token sin mustChangePassword booleano", async () => {
    const token = await forgeToken({ sub: claims.userId, role: "server", mustChangePassword: "sí" });
    assert.equal(await verifySessionToken(token, secret), null);
  });

  it("rechaza texto que no es un JWT", async () => {
    assert.equal(await verifySessionToken("no-es-un-token", secret), null);
    assert.equal(await verifySessionToken("", secret), null);
  });

  it("acepta entityId nulo para usuarios sin entidad", async () => {
    const token = await signSessionToken({ ...claims, entityId: null }, secret);
    const verified = await verifySessionToken(token, secret);
    assert.equal(verified?.entityId, null);
  });
});
