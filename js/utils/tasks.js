const TASK_META = {
  baseboard: { icon: 'fa-ruler-horizontal', colorVar: '--task-baseboard' },
  'caulking and sealing': { icon: 'fa-fill-drip', colorVar: '--task-caulking' },
  demolition: { icon: 'fa-hammer', colorVar: '--task-demolition' },
  'door installation': { icon: 'fa-door-open', colorVar: '--task-door' },
  drywall: { icon: 'fa-cube', colorVar: '--task-drywall' },
  'dumping garbage': { icon: 'fa-trash-can', colorVar: '--task-garbage' },
  electrical: { icon: 'fa-bolt', colorVar: '--task-electrical' },
  flooring: { icon: 'fa-border-all', colorVar: '--task-flooring' },
  framing: { icon: 'fa-crop-simple', colorVar: '--task-framing' },
  hvac: { icon: 'fa-fan', colorVar: '--task-hvac' },
  miscellaneous: { icon: 'fa-list', colorVar: '--task-miscellaneous' },
  painting: { icon: 'fa-paint-roller', colorVar: '--task-painting' },
  plumbing: { icon: 'fa-wrench', colorVar: '--task-plumbing' },
  'quarter round': { icon: 'fa-circle-notch', colorVar: '--task-quarter-round' },
  'site clean up': { icon: 'fa-broom', colorVar: '--task-site-clean' },
  'tile work': { icon: 'fa-border-none', colorVar: '--task-tile' },
  'trim work': { icon: 'fa-cut', colorVar: '--task-trim' },
  'van work': { icon: 'fa-van-truck', colorVar: '--task-van' }
};

export class TaskMeta {
  static getMeta(taskName) {
    if (!taskName) return { icon: 'fa-clipboard-list', colorVar: '--task-default' };
    const key = String(taskName).trim().toLowerCase();
    return TASK_META[key] || { icon: 'fa-clipboard-list', colorVar: '--task-default' };
  }

  static getIcon(taskName) {
    return TaskMeta.getMeta(taskName).icon;
  }

  static getColorVar(taskName) {
    return TaskMeta.getMeta(taskName).colorVar;
  }
}
