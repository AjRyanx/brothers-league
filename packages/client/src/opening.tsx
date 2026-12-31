import { Component, use, useState, type ReactNode } from 'react';
import { call, readyReplies } from './net.ts';

// Start independent reads together. Only the first render waits for them.
// Mounted editors keep their local changes and refresh through their effects.
export function useOpening<const T extends readonly Promise<unknown>[]>(load: () => T) {
  const [opening] = useState(() => {
    const requests = load();
    return { requests, ready: readyReplies(requests) };
  });
  return (opening.ready ?? opening.requests.map((request) => use(request))) as { [I in keyof T]: Awaited<T[I]> };
}
export function warmPages(club: number, division: 1 | 2) {
  const batches = [
    () => [call('team', {}), call('squad', { club }), call('fixtures', { club }), call('table', { division })],
    () => [call('money'), call('market'), call('shortlist'), call('deals')],
    () => [call('brief', undefined), call('recruit', undefined)],
    () => [call('staff'), call('works'), call('history'), call('record'), call('youth')],
  ];
  let stopped = false;
  const next = async () => {
    const batch = batches.shift();
    if (stopped || !batch) return;
    await Promise.allSettled(batch());
    if (!stopped && batches.length) timer = setTimeout(next, 60);
  };
  let timer = setTimeout(next, 80);
  return () => { stopped = true; clearTimeout(timer); };
}

export class PageError extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    return this.state.error ? <section role="alert"><p>{this.state.error.message}</p>
      <button className="bt" onClick={() => this.setState({ error: undefined })}>Try again</button></section> : this.props.children;
  }
}
