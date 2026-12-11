import tuki from '../../assets/images/mascot/tuki.svg?inline';
export function TukiMascot({ decorative = false }: { decorative?: boolean }) {
  return (
    <img
      className="tuki-mascot"
      src={tuki}
      width="96"
      height="96"
      alt={decorative ? '' : 'Tuki, la tortuga guía de U-Scan'}
    />
  );
}
