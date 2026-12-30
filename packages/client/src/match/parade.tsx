/** The bus parade over the whole screen: it goes round until he closes it. See parade.ts. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ClubView } from '@bl/server/protocol';
import { call } from '../net.ts';
import { matchFiles } from './jacket.ts';
import { bossFiles } from './men-files.ts';
import { Parade } from './parade.ts';

export function ParadeShow({ club, shut }: { club: ClubView; shut: () => void }) {
  const box = useRef<HTMLDivElement>(null), [says, setSays] = useState('The bus is coming.');
  useEffect(() => {
    let parade: Parade | undefined, gone = false;
    Promise.all([call('parade'), matchFiles(), bossFiles()]).then(([view, files, suits]) => {
      if (gone || !box.current) return;
      if (!view) { setSays('There is no parade.'); return; }
      parade = new Parade(box.current, view, club, files, suits); setSays('');
    }).catch((e: unknown) => { console.warn('the parade could not be shown', e); setSays('The parade cannot be shown on this computer.'); });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); };
    addEventListener('keydown', key);
    return () => { gone = true; removeEventListener('keydown', key); parade?.end(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // beside the whole app, or it would lie under the top bar
  return createPortal(<div className="parade" role="dialog" aria-label="The bus parade" ref={box}>{says && <p>{says}</p>}<button className="ready" autoFocus onClick={shut}>Close</button></div>, document.body);
}
