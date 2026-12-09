import React, { useEffect } from 'react';
import { director } from './director';

/**
 * Section colours. Every section (and every project inside Work) has its own
 * colour pair, defined in styles.scss on <html data-section data-field>. This
 * keeps those attributes in step with the page and adds `is-flash` on <html>
 * for a moment after each change.
 *
 * - Phones: renders the "edge lighting" rim (light travels around the screen).
 * - Desktop: the rim is hidden; the same colours tint the top progress bar and
 *   the background glow, with one soft flash per change. Nothing keeps moving.
 */
export default function EdgeGlow() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const apply = (key, section) => {
      root.dataset.field = key;
      root.dataset.section = section;
    };
    apply(director.key, director.sectionId);
    const off = director.subscribe((key, section) => {
      apply(key, section);
      root.classList.add('is-flash');
      clearTimeout(timer);
      timer = setTimeout(() => root.classList.remove('is-flash'), 1400);
    });
    return () => {
      off();
      clearTimeout(timer);
      root.classList.remove('is-flash');
    };
  }, []);

  return (
    <div className="edge-glow" aria-hidden="true">
      <div className="edge-glow-halo">
        <i />
      </div>
      <div className="edge-glow-line">
        <i />
      </div>
    </div>
  );
}
