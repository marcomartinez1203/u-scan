import type { AcademicCatalogs, StudentProfile } from '@u-scan/shared';
import { ApiError } from '../../errors/api-error.js';
import { academicSelection } from './profile.schema.js';
import {
  readIdentification,
  readPeriods,
  readPrograms,
  saveDeclaration,
  type ProfileClient,
} from './profile.repository.js';

export async function readCatalogs(client: ProfileClient): Promise<AcademicCatalogs> {
  const [programs, periods] = await Promise.all([readPrograms(client), readPeriods(client)]);
  return { programs, periods };
}

export async function currentProfile(client: ProfileClient): Promise<StudentProfile> {
  const row = await readIdentification(client);
  return {
    binding: row?.linked ? 'linked' : 'pending',
    academic: row
      ? {
          programId: row.program_id,
          programName: row.program_name,
          entryPeriodId: row.entry_period_id,
          periodCode: row.period_code,
        }
      : null,
  };
}

export async function submitDeclaration(client: ProfileClient, body: unknown, create: boolean) {
  const selection = academicSelection.safeParse(body);
  if (!selection.success)
    throw new ApiError(400, 'INVALID_SELECTION', 'Selecciona un programa y un periodo válidos.');
  await saveDeclaration(client, selection.data, create);
}
