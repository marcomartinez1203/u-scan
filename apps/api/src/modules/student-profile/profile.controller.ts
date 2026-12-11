import type { RequestHandler } from 'express';
import type { readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { accountAccess } from '../auth/account-access.js';
import { currentProfile, readCatalogs, submitDeclaration } from './profile.service.js';

export function profileController(project?: ReturnType<typeof readProject>) {
  const profile: RequestHandler = async (req, res) => {
    res.locals.operation = 'student_profile';
    const { client } = await accountAccess(req, project);
    if (Object.keys(req.query).length)
      throw new ApiError(
        400,
        'INVALID_REQUEST',
        'La consulta corresponde a tu cuenta y no admite parámetros.',
      );
    if (req.method === 'POST' || req.method === 'PUT') {
      await submitDeclaration(client, req.body, req.method === 'POST');
      res
        .status(req.method === 'POST' ? 201 : 200)
        .json({ data: { saved: true }, requestId: res.locals.requestId });
      return;
    }
    res.json({ data: await currentProfile(client), requestId: res.locals.requestId });
  };
  const catalogs: RequestHandler = async (req, res) => {
    res.locals.operation = 'academic_catalogs';
    const { client } = await accountAccess(req, project);
    res.json({ data: await readCatalogs(client), requestId: res.locals.requestId });
  };
  return { profile, catalogs };
}
