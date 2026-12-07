/** Launch parameters (Stake Engine launch URL and replay URL). */
export interface LaunchParams {
  sessionID: string | null;
  rgsUrl: string | null;
  lang: string;
  currency: string | null;
  device: 'desktop' | 'mobile' | 'tablet' | null;
  social: boolean;
  demo: boolean;
  replay: null | { game: string; version: string; mode: string; event: string; amount: bigint | null };
  /** Local demo transport (no RGS): `?local=1`, or no rgs_url in a demo/dev build. */
  local: boolean;
}

export function readParams(search: string, demoBuild: boolean): LaunchParams {
  const p = new URLSearchParams(search);
  const flag = (k: string) => p.get(k) === 'true' || p.get(k) === '1';
  const device = p.get('device');
  let amount: bigint | null = null;
  const rawAmount = p.get('amount');
  if (rawAmount && /^\d{1,18}$/.test(rawAmount)) amount = BigInt(rawAmount);
  const replay = flag('replay')
    ? {
        game: p.get('game') ?? '',
        version: p.get('version') ?? '',
        mode: p.get('mode') ?? '',
        event: p.get('event') ?? '',
        amount,
      }
    : null;
  const rgsUrl = p.get('rgs_url');
  return {
    sessionID: p.get('sessionID'),
    rgsUrl,
    lang: (p.get('lang') ?? 'en').toLowerCase(),
    currency: p.get('currency'),
    device: device === 'desktop' || device === 'mobile' || device === 'tablet' ? device : null,
    social: flag('social'),
    demo: flag('demo'),
    replay,
    local: demoBuild && (flag('local') || !rgsUrl),
  };
}
