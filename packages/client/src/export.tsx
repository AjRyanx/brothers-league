/** "Export for AI": what this manager can see, saved as one file on this computer */
import { useEffect, useRef, useState } from 'react';
import { call } from './net.ts';
import { fail } from './state.ts';

const CHOICES = [['team', 'My team', 'Squad, tactics, matches and tables'], ['opponent', 'My team and next opponent', 'The same, and every player of theirs'], ['league', 'The whole league', 'Every club and player. A big file']] as const;
export function ExportButton() {
  const [open, setOpen] = useState(false), [said, setSaid] = useState<string>(), [busy, setBusy] = useState(false), box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); };
  }, [open]);
  const save = (scope: (typeof CHOICES)[number][0]) => { setBusy(true); call('export', { scope }).then(({ file, text }) => { const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' })), a = document.createElement('a'); a.href = url; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setSaid(`Saved as ${file}, in your downloads.`); }).catch(fail).finally(() => setBusy(false)); };
  return <span className="pop export" ref={box}><button type="button" className="bt" aria-expanded={open} title="Your players, matches and the other clubs as one file to give to an AI" onClick={() => { setSaid(undefined); setOpen(!open); }}>Export for AI ▾</button>
    {open && <div className="popin" role="dialog" aria-label="Export for AI"><ul>{CHOICES.map(([scope, name, what]) => <li key={scope}><button type="button" disabled={busy} onClick={() => save(scope)}><b>{name}</b><br /><small className="soft">{what}</small></button></li>)}</ul>{said && <p className="small soft" role="status">{said}</p>}</div>}</span>;
}
