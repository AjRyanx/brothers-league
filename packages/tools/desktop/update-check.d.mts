export declare const newer: (a: string, b: string) => boolean;
export declare function notesFromHtml(html: string): string;
export interface LatestReleaseResult {
  version: string;
  tag: string;
  assetUrl: string;
  hasUpdate: boolean;
  ready: boolean;
  notes: string;
}
export declare function checkLatestRelease(options: {
  repository: string;
  installed: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<LatestReleaseResult>;
