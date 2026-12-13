import { getAuthConfig } from "@/lib/auth/config";
import { DEMO_ACCOUNTS } from "@/lib/auth/demo-accounts";
import { hashDocument } from "@/lib/auth/password";

/**
 * Hashes de documento de las cuentas demo, para excluir sus prácticas de las
 * métricas reales. Se calculan en el servidor con AUTH_PEPPER (nunca salen).
 * Dueño: Juan Felipe.
 */
export function demoDocumentHashes(): string[] {
  const config = getAuthConfig();
  if (!config) return [];
  return DEMO_ACCOUNTS.map((account) => hashDocument(account.document, config.pepper));
}
