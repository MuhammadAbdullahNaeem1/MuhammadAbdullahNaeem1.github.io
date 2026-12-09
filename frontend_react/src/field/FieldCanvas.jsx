import React, { useEffect, useRef } from 'react';
import { director } from './director';
import { PAGE_COVER_EVENT, pageCovered } from '../utils/pageCover';

/**
 * Fixed full-screen canvas behind the page. three.js and the engine load in
 * their own chunk after first paint; if WebGL is unavailable the page simply
 * has no background field.
 */
export default function FieldCanvas() {
  const host = useRef(null);

  useEffect(() => {
    let engine = null;
    let disposed = false;
    const cleanups = [];

    import('./engine')
      .then(({ ParticleField }) => {
        if (disposed || !host.current) return;
        try {
          engine = new ParticleField(host.current);
        } catch {
          return; // no WebGL
        }
        director.attach(engine);
        engine.warm();
        if (import.meta.env.DEV) window.__field = engine; // handy when debugging

        const theme = new MutationObserver(() => engine.applyTheme());
        theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        cleanups.push(() => theme.disconnect());

        const cover = () => engine.setPaused(pageCovered());
        window.addEventListener(PAGE_COVER_EVENT, cover);
        cleanups.push(() => window.removeEventListener(PAGE_COVER_EVENT, cover));

        const ndc = (e) => [(e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1];
        const move = (e) => {
          const [x, y] = ndc(e);
          engine.setPointer(x, y, e.pointerType === 'mouse');
        };
        const leave = () => engine.setPointer(0, 0, false);
        const down = (e) => {
          if (e.target.closest('a,button,input,textarea,select,label,summary,video,[role="button"],[role="dialog"]')) return;
          const [x, y] = ndc(e);
          engine.pulse(x, y);
        };
        window.addEventListener('pointermove', move, { passive: true });
        window.addEventListener('pointerdown', down);
        document.documentElement.addEventListener('pointerleave', leave);
        cleanups.push(() => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerdown', down);
          document.documentElement.removeEventListener('pointerleave', leave);
        });
      })
      .catch(() => {});

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
      director.detach();
      engine?.destroy();
    };
  }, []);

  return <div ref={host} className="field" aria-hidden="true" />;
}
