// Decides what the particle field shows. Kept free of three.js so the main
// bundle can import it; the engine attaches itself once its chunk has loaded.
import { PROJECT_SHAPES } from './shapes';

const state = {
  engine: null,
  section: { shape: 'neural', side: 1, work: false, id: 'home' },
  activeProject: null,
  hoverProject: null,
  key: 'neural',
  notifiedSection: 'home',
  listeners: new Set(),
  timer: 0,
};

function resolve() {
  const { engine, section, hoverProject, activeProject } = state;
  let key = section.shape;
  if (section.work) {
    const id = hoverProject || activeProject;
    key = (id && PROJECT_SHAPES[id]) || 'agents';
  }
  if (key !== state.key || section.id !== state.notifiedSection) {
    state.key = key;
    state.notifiedSection = section.id;
    state.listeners.forEach((fn) => fn(key, section.id));
  }
  // Coalesce: while scrolling fast, sections and projects fly past in quick
  // succession. Morph once things settle instead of for every row.
  if (engine) {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => engine.setTarget(key, section.side), 110);
  }
}

export const director = {
  attach(engine) {
    state.engine = engine;
    resolve();
  },
  detach() {
    state.engine = null;
  },
  get engine() {
    return state.engine;
  },
  get key() {
    return state.key;
  },
  get sectionId() {
    return state.section.id;
  },
  /** Called with (shape key, section id) whenever either changes. */
  subscribe(fn) {
    state.listeners.add(fn);
    return () => state.listeners.delete(fn);
  },
  setSection(shape, side, work = false, id = shape) {
    const s = state.section;
    if (s.shape === shape && s.side === side && s.work === work && s.id === id) return;
    state.section = { shape, side, work, id };
    resolve();
  },
  setActiveProject(id) {
    if (state.activeProject === id) return;
    state.activeProject = id;
    resolve();
  },
  setHoverProject(id) {
    if (state.hoverProject === id) return;
    state.hoverProject = id;
    resolve();
  },
};
