import { Button } from '../../components/ui/Button';
export function Loading({ error, reload }: { error?: string | undefined; reload: () => void }) {
  return error ? (
    <div className="inst-card">
      <p role="alert">{error}</p>
      <Button onClick={reload}>Volver a consultar</Button>
    </div>
  ) : (
    <p role="status">Consultando información autorizada…</p>
  );
}
