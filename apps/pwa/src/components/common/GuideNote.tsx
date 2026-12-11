import { TukiMascot } from './TukiMascot';
import type { ReactNode } from 'react';
export function GuideNote({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="guide-note">
      <TukiMascot decorative />
      <div>
        {title && <strong>{title}</strong>}
        <p>{children}</p>
      </div>
    </div>
  );
}
