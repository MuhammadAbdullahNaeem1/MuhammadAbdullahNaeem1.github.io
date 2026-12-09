import React, { useEffect, useRef, useState } from 'react';
import { FiSun, FiMoon, FiUser, FiBriefcase, FiAward, FiMail } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import { useActiveSection, useTheme } from '../hooks';

const items = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'work', label: 'Work' },
  { id: 'skills', label: 'Skills' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'contact', label: 'Contact' },
];
const ids = ['home', ...items.map((i) => i.id)];

// Bottom tab bar on phones (as in the previous design). Five tabs fit a phone
// comfortably; Experience stays reachable from the menu.
const tabs = [
  { id: 'about', label: 'About', Icon: FiUser },
  { id: 'work', label: 'Work', Icon: FiBriefcase },
  { id: 'skills', label: 'Skills', Icon: HiOutlineSparkles },
  { id: 'certifications', label: 'Certs', Icon: FiAward },
  { id: 'contact', label: 'Contact', Icon: FiMail },
];

export default function Nav() {
  const active = useActiveSection(ids);
  const [theme, toggleTheme] = useTheme();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef(null);
  const tabbar = useRef(null);

  // The progress bar is written straight to the DOM once per frame; React only
  // re-renders when the header crosses the "scrolled" threshold.
  //
  // The same once-per-frame pass tucks the phone tab bar away while scrolling
  // down and brings it back on the way up (and at the top and bottom). It only
  // toggles a class when the direction changes; the slide itself is a
  // GPU transform.
  useEffect(() => {
    let raf = 0;
    let lastY = window.scrollY;
    let tucked = false;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      setScrolled(y > 30);

      const dy = y - lastY;
      let next = tucked;
      if (y < 80 || y > max - 40) next = false;
      else if (dy > 6) next = true;
      else if (dy < -6) next = false;
      if (Math.abs(dy) > 6 || next !== tucked) lastY = y;
      if (next !== tucked) {
        tucked = next;
        if (tabbar.current) tabbar.current.dataset.tucked = tucked ? 'true' : 'false';
      }
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', open);
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
        <div className="nav-progress" ref={bar} />
        <div className="nav-inner">
          <a href="#home" className="nav-brand" onClick={close} aria-label="M. Abdullah Naeem, back to top">
            {/* The spark from the browser-tab icon, in the current section's colours. */}
            <svg className="nav-spark" viewBox="0 0 40 40" aria-hidden="true">
              <defs>
                <linearGradient id="nav-spark-fill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" style={{ stopColor: 'var(--e1)' }} />
                  <stop offset="100%" style={{ stopColor: 'var(--e2)' }} />
                </linearGradient>
              </defs>
              <path
                d="M20 2C21.4 13.5 26.5 18.6 38 20 26.5 21.4 21.4 26.5 20 38 18.6 26.5 13.5 21.4 2 20 13.5 18.6 18.6 13.5 20 2Z"
                fill="url(#nav-spark-fill)"
              />
            </svg>
            <span className="nav-name">Abdullah Naeem</span>
          </a>
          <nav aria-label="Sections" className="nav-menu">
            <ul>
              {items.map((i, k) => (
                <li key={i.id} style={{ '--i': k }}>
                  <a
                    href={`#${i.id}`}
                    className={active === i.id ? 'is-active' : ''}
                    aria-current={active === i.id ? 'true' : undefined}
                    onClick={close}
                  >
                    <span className="nav-num">0{k + 1}</span>
                    {i.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="nav-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <FiSun /> : <FiMoon />}
            </button>
            <button
              type="button"
              className="icon-btn nav-toggle"
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>
      <nav ref={tabbar} className={`tabbar ${open ? 'is-hidden' : ''}`} aria-label="Section shortcuts">
        {tabs.map(({ id, label, Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            className={active === id ? 'is-active' : ''}
            aria-current={active === id ? 'true' : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
