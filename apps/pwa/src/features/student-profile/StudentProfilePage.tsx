import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { AcademicCatalogs, StudentProfile } from '@u-scan/shared';
import { PageLayout } from '../../layouts/PageLayout';
import { GuideNote } from '../../components/common/GuideNote';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/context';
import { readProfile, readCatalogs, saveProfile, profileError } from './profile-api';
import './profile.css';

export function StudentProfilePage({ edit = false }: { edit?: boolean }) {
  const { session } = useAuth();
  return (
    session && (
      <Profile
        key={session.user.id + String(edit)}
        token={session.access_token}
        email={session.user.email}
        edit={edit}
      />
    )
  );
}

type View = { profile: StudentProfile; catalogs?: AcademicCatalogs };
function Profile({
  token,
  email,
  edit,
}: {
  token: string;
  email: string | undefined;
  edit: boolean;
}) {
  const nav = useNavigate(),
    location = useLocation();
  const [view, setView] = useState<View>();
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const mutation = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false),
    [saveError, setSaveError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const profile = await readProfile(token, controller.signal);
      const catalogs =
        edit && profile.binding === 'pending'
          ? await readCatalogs(token, controller.signal)
          : undefined;
      if (!controller.signal.aborted) setView({ profile, ...(catalogs && { catalogs }) });
    }
    void load().catch((err: unknown) => {
      if (!controller.signal.aborted) setLoadError(profileError(err));
    });
    return () => {
      controller.abort();
      mutation.current?.abort();
    };
  }, [token, edit, attempt]);
  function reload() {
    setView(undefined);
    setSaveError('');
    setLoadError('');
    setAttempt((n) => n + 1);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!view?.catalogs || mutation.current || !navigator.onLine) return;
    const data = new FormData(event.currentTarget);
    const programId = String(data.get('program') ?? ''),
      entryPeriodId = String(data.get('period') ?? '');
    if (
      !view.catalogs.programs.some((p) => p.id === programId) ||
      !view.catalogs.periods.some((p) => p.id === entryPeriodId)
    ) {
      setSaveError('Selecciona un programa y un periodo del catálogo.');
      return;
    }
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    setSaveError('');
    try {
      await saveProfile(
        token,
        { programId, entryPeriodId },
        !view.profile.academic,
        controller.signal,
      );
      if (!controller.signal.aborted)
        await nav('/perfil', { replace: true, state: { saved: true } });
    } catch (error) {
      if (!controller.signal.aborted) setSaveError(profileError(error));
    } finally {
      mutation.current = null;
      setBusy(false);
    }
  }
  const profile = view?.profile,
    record = profile?.academic,
    catalogs = view?.catalogs;
  const empty = catalogs && (!catalogs.programs.length || !catalogs.periods.length);
  return (
    <PageLayout title={edit ? 'Identificación estudiantil' : 'Mi perfil estudiantil'}>
      <section className="auth-panel student-profile">
        {loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <Button onClick={reload}>Reintentar</Button>
          </>
        ) : !profile ? (
          <p role="status">Consultando tu perfil…</p>
        ) : (
          <>
            {!edit && location.state?.saved && (
              <p role="status">Tus datos académicos se guardaron.</p>
            )}
            <GuideNote
              title={
                profile.binding === 'linked'
                  ? 'Vinculación institucional confirmada'
                  : 'Vinculación institucional pendiente'
              }
            >
              {profile.binding === 'linked'
                ? 'La Universidad administra los datos de tu vinculación.'
                : 'Puedes declarar tus datos de ingreso. El recorrido se habilita cuando la Universidad vincula tu cuenta.'}
            </GuideNote>
            {email && (
              <div>
                <strong>Correo de la cuenta</strong>
                <p>{email}</p>
              </div>
            )}
            {catalogs ? (
              <form onSubmit={submit} aria-busy={busy}>
                <label>
                  Programa académico
                  <select
                    required
                    name="program"
                    defaultValue={record?.programId ?? ''}
                    disabled={!catalogs.programs.length || busy}
                  >
                    <option value="">Selecciona un programa</option>
                    {catalogs.programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Periodo de ingreso
                  <select
                    required
                    name="period"
                    defaultValue={record?.entryPeriodId ?? ''}
                    disabled={!catalogs.periods.length || busy}
                  >
                    <option value="">Selecciona un periodo</option>
                    {catalogs.periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                </label>
                {empty && (
                  <p role="status">
                    La Universidad aún debe publicar{' '}
                    {!catalogs.programs.length && !catalogs.periods.length
                      ? 'los programas y los periodos'
                      : !catalogs.programs.length
                        ? 'los programas'
                        : 'los periodos'}{' '}
                    de ingreso para completar la identificación.
                  </p>
                )}
                {saveError && <p role="alert">{saveError}</p>}
                <Button type="submit" disabled={!!empty || busy}>
                  {busy ? 'Guardando…' : 'Guardar datos académicos'}
                </Button>
                {(saveError || empty) && <Button onClick={reload}>Volver a consultar</Button>}
              </form>
            ) : (
              <>
                {record ? (
                  <dl>
                    <dt>Programa académico</dt>
                    <dd>{record.programName}</dd>
                    <dt>Periodo de ingreso</dt>
                    <dd>{record.periodCode}</dd>
                  </dl>
                ) : (
                  <p>Aún no has declarado tus datos de ingreso.</p>
                )}
                {!edit && profile.binding === 'pending' && (
                  <Link to="/identificacion" className="button">
                    {record ? 'Actualizar datos académicos' : 'Completar identificación'}
                  </Link>
                )}
              </>
            )}
          </>
        )}
        {!edit && (
          <Link className="action-link" to="/autorizaciones">
            Mis autorizaciones
          </Link>
        )}
        <Link to={edit ? '/perfil' : '/cuenta'}>
          {edit ? 'Volver a mi perfil' : 'Volver a mi cuenta'}
        </Link>
      </section>
    </PageLayout>
  );
}
