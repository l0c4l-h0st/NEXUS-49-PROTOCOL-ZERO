/**
 * The rules of a bonus level in a few short lines, each with the symbol it is
 * about (null: a multiplier badge). Shown on the bonus card and in the rules.
 */
import type { LevelKey } from './game/events';
import { LEVEL_TITLES } from './game/player.svelte';
import { GAME } from './gameData';

export interface RuleLine {
  icon: string | null;
  text: string;
}

type T = (key: string, vars?: Record<string, string | number>) => string;

export function levelRules(level: LevelKey, t: T): RuleLine[] {
  const lv = GAME.levels[level];
  if (!lv) return [];
  const out: RuleLine[] = [];
  if (lv.cascade === 'ladder' && lv.ladder) out.push({ icon: null, text: t('rule.ladder', { list: lv.ladder.map((m) => `×${m}`).join(' → ') }) });
  if (lv.cascade === 'persistent') out.push({ icon: 'MW', text: t('rule.persistent', { step: lv.persistentStep ?? 1, cap: lv.persistentCap ?? 0 }) });
  if (lv.phases.length > 1)
    out.push({
      icon: null,
      text: t('rule.phases', {
        list: lv.phases.map((p, i) => (i === 0 ? `×${p.globalMult}` : t('rule.phaseFrom', { m: p.globalMult, n: p.fromSpin }))).join(' · '),
      }),
    });
  if (lv.mobileWilds > 0) out.push({ icon: 'DW', text: t(`rule.drones.${lv.mobileWilds === 1 ? 'one' : 'many'}`, { n: lv.mobileWilds }) });
  if (lv.crates) out.push({ icon: 'CR', text: t('rule.crates') });
  if (lv.rewrite) out.push({ icon: null, text: t('rule.rewrite') });
  if (lv.events) out.push({ icon: 'MC', text: t('rule.events', { list: `${Math.min(...lv.events.overrideCounts)}–${Math.max(...lv.events.overrideCounts)}` }) });
  if (!lv.mobileWilds && lv.stickyTurns) out.push({ icon: 'SW', text: t('rule.sticky', { n: lv.stickyTurns }) });
  if (lv.levelUpOn && lv.nextLevel) out.push({ icon: 'SC', text: t('rule.levelUp', { n: lv.levelUpOn, level: LEVEL_TITLES[lv.nextLevel as LevelKey] }) });
  else if (lv.retrigger['2']) out.push({ icon: 'SC', text: t('rule.retrigger', { n: lv.retrigger['2'] }) });
  out.push({ icon: 'EC', text: t(lv.energyReward[0] === 'spins' ? 'rule.energySpins' : 'rule.energyMult', { n: lv.energyEvery }) });
  return out;
}
