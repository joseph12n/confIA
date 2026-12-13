/**
 * Constantes de sesión compartidas entre el runtime de Node y el middleware
 * (edge). `session.ts` importa `next/headers`, que no existe en el borde, así
 * que el nombre de la cookie vive aquí para poder importarlo desde ambos lados.
 */
export const SESSION_COOKIE = "confia_session";
