import {
  DEMO_ACCOUNTS,
  hashDocument,
  hashPassword,
} from "@/lib/auth";
import { isDatabaseConfigured, query } from "@/lib/db";
import { getMockStore } from "@/lib/mocks";
import type { AuthUser, UserRole } from "@/lib/schemas";

export class DuplicateDocumentError extends Error {
  constructor() {
    super("Ya existe una cuenta registrada con este documento.");
    this.name = "DuplicateDocumentError";
  }
}

export interface StoredAuthUser extends AuthUser {
  documentHash: string;
  passwordHash: string;
  lastPracticeAt: string | null;
}

declare global {
  var __confiaAuthMockUsers: StoredAuthUser[] | undefined;
}

function getMockUserStore(): StoredAuthUser[] {
  if (!globalThis.__confiaAuthMockUsers) {
    globalThis.__confiaAuthMockUsers = DEMO_ACCOUNTS.map((demo) => ({
      id: demo.id,
      documentHash: hashDocument(demo.document),
      passwordHash: hashPassword(demo.password),
      displayName: demo.displayName,
      role: demo.role,
      entityId: demo.entityId,
      entityName: demo.entityName,
      verifiedInstitution: demo.verifiedInstitution,
      points: demo.points,
      sessionsCompleted: demo.sessionsCompleted,
      streakDays: demo.streakDays,
      lastPracticeAt: new Date(Date.now() - 86_400_000).toISOString(),
    }));
  }
  return globalThis.__confiaAuthMockUsers;
}

function toPublicUser(u: StoredAuthUser): AuthUser {
  return {
    id: u.id,
    displayName: u.displayName,
    role: u.role,
    entityId: u.entityId,
    entityName: u.entityName,
    verifiedInstitution: u.verifiedInstitution,
    points: u.points,
    sessionsCompleted: u.sessionsCompleted,
    streakDays: u.streakDays,
  };
}

interface UserRow {
  id: string;
  document_hash: string;
  password_hash: string;
  display_name: string;
  role: UserRole;
  entity_id: string;
  entity_name: string;
  verified_institution: boolean;
  points: number;
  sessions_completed: number;
  streak_days: number;
  last_practice_at: Date | null;
}

function mapUserRow(row: UserRow): StoredAuthUser {
  return {
    id: row.id,
    documentHash: row.document_hash,
    passwordHash: row.password_hash,
    displayName: row.display_name,
    role: row.role,
    entityId: row.entity_id,
    entityName: row.entity_name,
    verifiedInstitution: row.verified_institution,
    points: Number(row.points),
    sessionsCompleted: Number(row.sessions_completed),
    streakDays: Number(row.streak_days),
    lastPracticeAt: row.last_practice_at
      ? row.last_practice_at instanceof Date
        ? row.last_practice_at.toISOString()
        : new Date(row.last_practice_at).toISOString()
      : null,
  };
}

export async function findEntityById(
  entityId: string
): Promise<{ id: string; slug: string; name: string } | null> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await query<{ id: string; slug: string; name: string }>(
        `SELECT id, slug, name FROM entities WHERE id = $1`,
        [entityId]
      );
      if (rows[0]) return rows[0];
    } catch {
      // Fallback a catálogo mock si el UUID no está o falla conexión
    }
  }
  const ent = getMockStore().entities.find((e) => e.id === entityId);
  return ent ? { id: ent.id, slug: ent.slug, name: ent.name } : null;
}

export async function findUserByDocumentHash(
  documentHash: string
): Promise<StoredAuthUser | null> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await query<UserRow>(
        `SELECT u.id, u.document_hash, u.password_hash, u.display_name, u.role,
                u.entity_id, e.name AS entity_name, u.verified_institution,
                u.points, u.sessions_completed, u.streak_days, u.last_practice_at
           FROM users u
           JOIN entities e ON e.id = u.entity_id
          WHERE u.document_hash = $1`,
        [documentHash]
      );
      if (rows[0]) return mapUserRow(rows[0]);
      // Si la BD está configurada pero no tenía la tabla/usuario demo aún, buscar en mock solo para cuentas demo si falla query
      return null;
    } catch (err) {
      console.error("[auth-store] Error consultando usuario por document_hash:", err);
    }
  }

  return (
    getMockUserStore().find((u) => u.documentHash === documentHash) ?? null
  );
}

export async function findUserById(userId: string): Promise<AuthUser | null> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await query<UserRow>(
        `SELECT u.id, u.document_hash, u.password_hash, u.display_name, u.role,
                u.entity_id, e.name AS entity_name, u.verified_institution,
                u.points, u.sessions_completed, u.streak_days, u.last_practice_at
           FROM users u
           JOIN entities e ON e.id = u.entity_id
          WHERE u.id = $1`,
        [userId]
      );
      return rows[0] ? toPublicUser(mapUserRow(rows[0])) : null;
    } catch (err) {
      console.error("[auth-store] Error consultando usuario por id:", err);
    }
  }

  const found = getMockUserStore().find((u) => u.id === userId);
  return found ? toPublicUser(found) : null;
}

export async function createUser(params: {
  documentHash: string;
  passwordHash: string;
  displayName: string;
  role: UserRole;
  entityId: string;
  entityName: string;
  verifiedInstitution: boolean;
}): Promise<AuthUser> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await query<{ id: string }>(
        `INSERT INTO users (
           document_hash, password_hash, display_name, role, entity_id, verified_institution
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          params.documentHash,
          params.passwordHash,
          params.displayName,
          params.role,
          params.entityId,
          params.verifiedInstitution,
        ]
      );
      const created = rows[0];
      if (created) {
        return {
          id: created.id,
          displayName: params.displayName,
          role: params.role,
          entityId: params.entityId,
          entityName: params.entityName,
          verifiedInstitution: params.verifiedInstitution,
          points: 0,
          sessionsCompleted: 0,
          streakDays: 0,
        };
      }
    } catch (err) {
      const pgCode =
        typeof err === "object" && err !== null && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      if (pgCode === "23505") {
        throw new DuplicateDocumentError();
      }
      console.error("[auth-store] Error creando usuario en PostgreSQL:", err);
    }
  }

  const store = getMockUserStore();
  if (store.some((u) => u.documentHash === params.documentHash)) {
    throw new DuplicateDocumentError();
  }

  const newUser: StoredAuthUser = {
    id: crypto.randomUUID(),
    documentHash: params.documentHash,
    passwordHash: params.passwordHash,
    displayName: params.displayName,
    role: params.role,
    entityId: params.entityId,
    entityName: params.entityName,
    verifiedInstitution: params.verifiedInstitution,
    points: 0,
    sessionsCompleted: 0,
    streakDays: 0,
    lastPracticeAt: null,
  };
  store.push(newUser);
  return toPublicUser(newUser);
}

function computeNextStreak(
  currentStreak: number,
  lastPracticeAt: string | null
): number {
  if (!lastPracticeAt) return 1;
  const lastDate = new Date(lastPracticeAt);
  const now = new Date();
  const lastDay = Date.UTC(
    lastDate.getUTCFullYear(),
    lastDate.getUTCMonth(),
    lastDate.getUTCDate()
  );
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.round((today - lastDay) / 86_400_000);
  if (diffDays <= 0) return Math.max(1, currentStreak);
  if (diffDays === 1) return currentStreak + 1;
  return 1;
}

export async function awardUserPoints(
  userId: string,
  pointsDelta: number
): Promise<{ totalPoints: number; streakDays: number } | null> {
  if (isDatabaseConfigured()) {
    try {
      const existing = await query<{
        points: number;
        streak_days: number;
        last_practice_at: Date | null;
      }>(
        `SELECT points, streak_days, last_practice_at FROM users WHERE id = $1`,
        [userId]
      );
      if (existing[0]) {
        const nextStreak = computeNextStreak(
          Number(existing[0].streak_days),
          existing[0].last_practice_at
            ? existing[0].last_practice_at.toISOString()
            : null
        );
        const updated = await query<{ points: number; streak_days: number }>(
          `UPDATE users
              SET points = points + $2,
                  sessions_completed = sessions_completed + 1,
                  streak_days = $3,
                  last_practice_at = NOW()
            WHERE id = $1
            RETURNING points, streak_days`,
          [userId, pointsDelta, nextStreak]
        );
        if (updated[0]) {
          return {
            totalPoints: Number(updated[0].points),
            streakDays: Number(updated[0].streak_days),
          };
        }
      }
    } catch (err) {
      console.error("[auth-store] Error sumando puntos en PostgreSQL:", err);
    }
  }

  const user = getMockUserStore().find((u) => u.id === userId);
  if (!user) return null;
  user.streakDays = computeNextStreak(user.streakDays, user.lastPracticeAt);
  user.points += pointsDelta;
  user.sessionsCompleted += 1;
  user.lastPracticeAt = new Date().toISOString();
  return { totalPoints: user.points, streakDays: user.streakDays };
}
