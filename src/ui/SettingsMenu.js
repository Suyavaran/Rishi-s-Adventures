import { MenuList } from './Menu.js';
import { EFFECTS_LEVELS } from '../systems/SaveSystem.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const SIZES = [0.8, 0.9, 1, 1.15, 1.3, 1.5];
const SIZE_NAMES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function cycle(list, v, dir) {
  const i = Math.max(0, list.indexOf(v));
  return list[(i + dir + list.length) % list.length];
}

function stepIn(list, v, dir) {
  let i = list.findIndex((x) => Math.abs(x - v) < 0.001);
  if (i < 0) i = list.indexOf(1);
  return list[Math.max(0, Math.min(list.length - 1, i + dir))];
}

/**
 * Settings rows shared by the title screen and the pause menu.
 * `app` provides settings + applySettings() + saveSettings().
 */
export function buildSettingsMenu(app, onBack, opts = {}) {
  const s = () => app.settings;
  const change = (fn) => {
    fn(s());
    app.applySettings();
    app.saveSettingsSoon();
  };
  const vol = (key) => (dir) =>
    change((st) => {
      st[key] = Math.round(Math.max(0, Math.min(1, st[key] + dir * 0.1)) * 10) / 10;
    });
  const items = [
    { label: 'MUSIC', value: () => pct(s().musicVolume), onLeft: () => vol('musicVolume')(-1), onRight: () => vol('musicVolume')(1) },
    {
      label: 'SOUND FX',
      value: () => pct(s().sfxVolume),
      onLeft: () => {
        vol('sfxVolume')(-1);
        app.audio.play('coin');
      },
      onRight: () => {
        vol('sfxVolume')(1);
        app.audio.play('coin');
      },
    },
    {
      label: 'BUTTON SIZE',
      value: () => SIZE_NAMES[SIZES.findIndex((x) => Math.abs(x - s().controlSize) < 0.001)] || 'M',
      onLeft: () => change((st) => (st.controlSize = stepIn(SIZES, st.controlSize, -1))),
      onRight: () => change((st) => (st.controlSize = stepIn(SIZES, st.controlSize, 1))),
    },
    {
      label: 'BUTTON SEE-THRU',
      value: () => pct(s().controlOpacity),
      onLeft: () => change((st) => (st.controlOpacity = Math.round(Math.max(0.2, st.controlOpacity - 0.1) * 10) / 10)),
      onRight: () => change((st) => (st.controlOpacity = Math.round(Math.min(1, st.controlOpacity + 0.1) * 10) / 10)),
    },
    {
      label: 'ALWAYS RUN',
      value: () => (s().alwaysRun ? 'ON' : 'OFF'),
      onLeft: () => change((st) => (st.alwaysRun = !st.alwaysRun)),
      onRight: () => change((st) => (st.alwaysRun = !st.alwaysRun)),
    },
    {
      label: 'ASSIST MODE',
      value: () => (s().assist ? 'ON' : 'OFF'),
      onLeft: () => change((st) => (st.assist = !st.assist)),
      onRight: () => change((st) => (st.assist = !st.assist)),
      hint: 'PITS + LAVA COST A HEART, NOT A LIFE',
    },
    {
      label: 'SCREEN SHAKE',
      value: () => (s().screenShake ? 'ON' : 'OFF'),
      onLeft: () => change((st) => (st.screenShake = !st.screenShake)),
      onRight: () => change((st) => (st.screenShake = !st.screenShake)),
    },
    {
      label: 'FLASHING',
      value: () => (s().reduceFlashing ? 'LESS' : 'NORMAL'),
      onLeft: () => change((st) => (st.reduceFlashing = !st.reduceFlashing)),
      onRight: () => change((st) => (st.reduceFlashing = !st.reduceFlashing)),
    },
    {
      label: 'EFFECTS',
      value: () => s().effects.toUpperCase(),
      onLeft: () => change((st) => (st.effects = cycle(EFFECTS_LEVELS, st.effects, -1))),
      onRight: () => change((st) => (st.effects = cycle(EFFECTS_LEVELS, st.effects, 1))),
      hint: 'AUTO: FEWER EFFECTS IF IT SLOWS',
    },
    {
      label: 'SHOW FPS',
      value: () => (s().showFps ? 'ON' : 'OFF'),
      onLeft: () => change((st) => (st.showFps = !st.showFps)),
      onRight: () => change((st) => (st.showFps = !st.showFps)),
    },
    { label: 'BACK', onSelect: onBack },
  ];
  return new MenuList(items, { width: opts.width || 220, rowH: opts.rowH || 16, onBack, maxRows: opts.maxRows || 8 });
}
