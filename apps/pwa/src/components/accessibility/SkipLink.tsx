export function SkipLink({ targetId }: { targetId: string }) {
  return (
    <a
      className="skip-link"
      href={`#${targetId}`}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (target) {
          event.preventDefault();
          target.focus();
          target.scrollIntoView({ block: 'start' });
        }
      }}
    >
      Saltar al contenido
    </a>
  );
}
