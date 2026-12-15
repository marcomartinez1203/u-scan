import type { RequestHandler } from 'express';
import { staffActions, type StaffView, type StaffAction } from '@u-scan/shared';
import type { readProject } from '../../database/supabase.js';
import { accountAccess } from '../auth/account-access.js';
import { readInput, writeInput, invalid, operation } from './institutional.schema.js';
import { query, command, denied } from './institutional.service.js';

type Route = StaffAction | StaffView | 'access';
const isWrite = (name: Route): name is StaffAction => staffActions.some((a) => a === name);
export function institutionalController(
  route: Route,
  project?: ReturnType<typeof readProject>,
): RequestHandler {
  return async (req, res) => {
    res.locals.operation = 'institutional_' + route;
    const account = await accountAccess(req, project);
    const { advisor, coordinator } = account.access;
    if (!advisor && !coordinator) throw denied();
    if (Object.keys(req.query).length || (route === 'access' && req.body !== undefined))
      throw invalid();
    const data =
      route === 'access'
        ? { advisor, coordinator }
        : isWrite(route)
          ? await command(
              account,
              route,
              writeInput(route, req.body),
              operation(req.get('Idempotency-Key')),
            )
          : await query(account, route, readInput(route, req.body));
    res.json({ data, requestId: res.locals.requestId });
  };
}
