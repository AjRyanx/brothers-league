/** A signing or a farewell over the whole screen: the picture of moment.ts and whom it is about. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SmallMoment } from '@bl/server/protocol';
import { Badge } from '../bits.tsx';
import { clubOf, get, set, useApp } from '../state.ts';
import { matchFiles } from './jacket.ts';
import { bossFiles } from './men-files.ts';
import { Moment } from './moment.ts';

export function MomentShow({ moment }: { moment: SmallMoment }) {
  const me = useApp().home?.manager.club, box = useRef<HTMLDivElement>(null), [says, setSays] = useState(''), club = clubOf(moment.club), signing = moment.kind === 'signing';
  const shut = () => set({ moments: get().moments?.slice(1) });
  useEffect(() => {
    let gone = false, show: Moment | undefined;
    Promise.all([signing ? bossFiles() : matchFiles(), signing ? matchFiles() : Promise.resolve(undefined)]).then(([files, kitFiles]) => {
      if (gone || !box.current) return;
      show = new Moment(box.current, moment, clubOf(moment.club), files, kitFiles ?? files);
    }).catch((e: unknown) => { console.warn('the scene could not be shown', e); setSays('This cannot be shown in 3D on this computer.'); });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); };
    addEventListener('keydown', key);
    return () => { gone = true; removeEventListener('keydown', key); show?.end(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(<div className="parade gala" role="dialog" aria-label={signing ? 'A new signing' : 'A farewell'} ref={box}>
    {says && <p>{says}</p>}
    <div className="card winner"><h2>{signing ? 'New signing' : 'Farewell'}</h2><div className={moment.club === me ? 'who mine' : 'who'}><Badge club={club} size={28} /><span><b>{moment.name}</b><small>{signing ? `${club.name}, number ${moment.number}, ${moment.age} years old` : `Stops playing at ${moment.age}, a ${club.name} man to the end`}</small></span></div></div>
    <div className="keys"><button autoFocus onClick={shut}>Close</button></div>
  </div>, document.body);
}
