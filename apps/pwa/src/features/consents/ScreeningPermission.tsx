import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { HttpError } from '../../services/http-client';
import { useAuth } from '../auth/context';
import { checkScreening } from './consent-api';

export function ScreeningPermission() {
  const { session } = useAuth(),
    token = session?.access_token;
  const [state, setState] = useState<'checking' | 'allowed' | 'required' | 'error'>('checking');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void checkScreening(token, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setState('allowed');
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted)
          setState(err instanceof HttpError && err.status === 403 ? 'required' : 'error');
      });
    return () => controller.abort();
  }, [token, attempt]);
  return (
    <div>
      <p role="status">
        {state === 'checking'
          ? 'Consultando autorización…'
          : state === 'allowed'
            ? 'Tienes autorización vigente para el tamizaje. La actividad aún no está habilitada.'
            : state === 'required'
              ? 'Para participar necesitas una autorización de tamizaje vigente.'
              : 'No se pudo verificar la autorización para participar.'}
      </p>
      {state === 'error' && (
        <Button
          onClick={() => {
            setState('checking');
            setAttempt((n) => n + 1);
          }}
        >
          Reintentar
        </Button>
      )}
      <Link to="/autorizaciones">Consultar mis autorizaciones</Link>
    </div>
  );
}
