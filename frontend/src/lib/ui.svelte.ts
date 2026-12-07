/** Overlay state shared by the presenter and the Svelte components. */
import type { EventOf, LevelKey } from './game/events';

export interface CrateState {
  id: number;
  ev: EventOf<'crateOpen'>;
  picked: number | null;
  resolve: () => void;
}

export class UiState {
  banner = $state<{ title: string; detail?: string; tone?: string; id: number } | null>(null);
  crate = $state<CrateState | null>(null);
  level = $state<LevelKey>('base');
  panel = $state<null | 'rules' | 'settings' | 'features' | 'dev'>(null);
  autoCrate = $state(false);
  private bannerId = 0;

  showBanner(title: string, detail?: string, tone?: string) {
    this.banner = { title, detail, tone, id: ++this.bannerId };
    return this.bannerId;
  }

  hideBanner(id: number) {
    if (this.banner?.id === id) this.banner = null;
  }
}

export const ui = new UiState();
