import { useState } from 'react';
import { StatusMessage } from '../components/common/StatusMessage';
import { Button } from '../components/ui/Button';
import { PageLayout } from '../layouts/PageLayout';

export function StarterPage() {
  const [verified, setVerified] = useState(false);

  return (
    <PageLayout title="Entorno de prueba">
      <p>
        Esta pantalla provisional permite comprobar la navegación, el uso del teclado y la
        adaptación a diferentes tamaños de pantalla.
      </p>
      <section aria-labelledby="interaction-title" className="content-section">
        <h2 id="interaction-title">Prueba de interacción</h2>
        <p>Activa el botón con un toque, un clic o la tecla Enter para comprobar la respuesta.</p>
        <Button onClick={() => setVerified(true)}>Comprobar interacción</Button>
        <StatusMessage>{verified ? 'La interacción funciona correctamente.' : ''}</StatusMessage>
      </section>
      <p className="secondary-text">Esta prueba no solicita ni guarda datos personales.</p>
    </PageLayout>
  );
}
