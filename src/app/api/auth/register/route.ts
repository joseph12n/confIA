import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSessionToken,
  getRoleHomePath,
  hashDocument,
  hashPassword,
  isHttpsRequest,
  validateInstitutionCode,
} from "@/lib/auth";
import {
  createUser,
  DuplicateDocumentError,
  findEntityById,
} from "@/lib/auth-store";
import {
  AuthSuccessResponseSchema,
  RegisterRequestSchema,
} from "@/lib/schemas";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es JSON válido." },
      { status: 400 }
    );
  }

  const parsed = RegisterRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Datos de registro inválidos. Revisa los campos.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const entity = await findEntityById(parsed.data.entityId);
    if (!entity) {
      return NextResponse.json(
        { error: "La entidad seleccionada no existe." },
        { status: 404 }
      );
    }

    const codeCheck = validateInstitutionCode(
      parsed.data.institutionCode,
      entity.slug,
      parsed.data.role
    );
    if (!codeCheck.valid) {
      return NextResponse.json(
        {
          error:
            "El código institucional no coincide con la entidad seleccionada. Déjalo vacío si no cuentas con uno.",
        },
        { status: 400 }
      );
    }

    const user = await createUser({
      documentHash: hashDocument(parsed.data.document),
      passwordHash: hashPassword(parsed.data.password),
      displayName: parsed.data.displayName,
      role: parsed.data.role,
      entityId: entity.id,
      entityName: entity.name,
      verifiedInstitution: codeCheck.verified,
    });

    const payload = AuthSuccessResponseSchema.parse({
      user,
      redirectTo: getRoleHomePath(user.role),
    });

    const res = NextResponse.json(payload, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
    const token = createSessionToken(user.id, user.role);
    res.cookies.set({
      ...buildSessionCookieOptions(undefined, isHttpsRequest(req)),
      value: token,
    });
    return res;
  } catch (err) {
    if (err instanceof DuplicateDocumentError) {
      return NextResponse.json(
        {
          error:
            "Ya existe una cuenta registrada con este documento. Inicia sesión.",
        },
        { status: 409 }
      );
    }
    console.error("[/api/auth/register] Error inesperado:", err);
    return NextResponse.json(
      { error: "No fue posible completar el registro." },
      { status: 500 }
    );
  }
}
