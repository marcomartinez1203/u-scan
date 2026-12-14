import type { Request } from 'express';
import { z } from 'zod';
import { serverClient, type readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';

const permissions = z.object({
  student: z.boolean(),
  advisor: z.boolean(),
  coordinator: z.boolean(),
});
export async function accountAccess(req: Request, project?: ReturnType<typeof readProject>) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
  return verifiedAccount(token, project);
}

export async function verifiedAccount(
  token: string | undefined,
  project?: ReturnType<typeof readProject>,
) {
  const unauthorized = () =>
    new ApiError(401, 'ACCESS_DENIED', 'La sesión no es válida. Inicia sesión de nuevo.');
  if (!token) throw unauthorized();
  if (!project) throw new ApiError(503, 'AUTH_UNAVAILABLE', 'No se pudo verificar la sesión.');
  const identity = await serverClient(project).auth.getUser(token);
  if (identity.error) {
    if ([400, 401, 403, 404].includes(identity.error.status ?? 0)) throw unauthorized();
    throw new ApiError(503, 'AUTH_UNAVAILABLE', 'No se pudo verificar la sesión.');
  }
  const user = identity.data.user;
  if (!user?.id || user.is_anonymous || !user.email_confirmed_at) throw unauthorized();
  const client = serverClient(project, token);
  const { data, error, status } = await client.rpc('uscan_my_access').single();
  if (status === 401) throw unauthorized();
  const access = permissions.safeParse(data);
  if (error || !access.success)
    throw new ApiError(503, 'ACCESS_UNAVAILABLE', 'No se pudieron verificar los permisos.');
  return { client, access: access.data, userId: user.id };
}
