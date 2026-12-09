import React, { useState } from 'react';
import { AiFillGithub } from 'react-icons/ai';
import { FiMail, FiCalendar, FiFileText, FiCopy, FiCheck } from 'react-icons/fi';
import { profile, skillGroups, certifications } from '../data/profile';
import { Reveal, Eyebrow, Arrow } from '../ui';

// Brand colours that disappear on a dark background (Next.js black, Django
// green) fall back to the text colour in dark mode via CSS.
const isDark = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.22;
};

export function Skills() {
  const total = skillGroups.reduce((n, g) => n + g.items.length, 0);
  return (
    <section id="skills" className="section section-skills" data-shape="orbits" data-side="right">
      <div className="container">
        <div className="col col-right col-skills">
          <Reveal>
            <Eyebrow index="04">Skills</Eyebrow>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="h2">
              The stack I <span className="grad">ship with.</span>
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="body skills-intro">
              {total} tools across {skillGroups.length} areas, every one of them used in the projects and roles on
              this page.
            </p>
          </Reveal>
          <div className="skill-groups">
            {skillGroups.map((g, i) => (
              <Reveal key={g.title} delay={120 + i * 60} className="skill-group">
                <div className="skill-group-head">
                  <span className="skill-group-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{g.title}</h3>
                </div>
                <p className="skill-group-blurb">{g.blurb}</p>
                <ul className="skill-pills">
                  {g.items.map(({ name, icon: Icon, color }) => (
                    <li
                      key={name}
                      className={color && isDark(color) ? 'is-inky' : ''}
                      style={color ? { '--c': color } : undefined}
                    >
                      <Icon aria-hidden="true" />
                      {name}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Certifications() {
  return (
    <section id="certifications" className="section" data-shape="orbits" data-side="right">
      <div className="container">
        <div className="col col-right col-wide">
          <Reveal>
            <Eyebrow index="05">Certifications</Eyebrow>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="h2">
              Always <span className="grad">learning.</span>
            </h2>
          </Reveal>
          <ul className="certs">
            {certifications.map((c, i) => {
              const Icon = c.icon;
              const inner = (
                <>
                  <span className={`cert-icon ${isDark(c.color) ? 'is-inky' : ''}`} style={{ '--c': c.color }}>
                    <Icon aria-hidden="true" />
                  </span>
                  <span className="cert-text">
                    <span className="cert-title">{c.title}</span>
                    <span className="cert-meta">
                      {c.org} · {c.issued}
                    </span>
                  </span>
                  {c.credentialUrl && (
                    <span className="cert-go">
                      Verify <Arrow size={12} />
                    </span>
                  )}
                </>
              );
              return (
                <Reveal as="li" key={c.title} delay={40 + i * 30}>
                  {c.credentialUrl ? (
                    <a className="cert" href={c.credentialUrl} target="_blank" rel="noreferrer">
                      {inner}
                    </a>
                  ) : (
                    <div className="cert">{inner}</div>
                  )}
                </Reveal>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Contact() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this address:', profile.email);
    }
  };
  return (
    <section id="contact" className="section contact" data-shape="signal" data-side="center">
      <div className="container">
        <Reveal>
          <Eyebrow index="06">Contact</Eyebrow>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="display display-contact">
            Have an AI idea? <br />
            <span className="grad">Let's ship it.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="lead lead-center">
            AI agents, workflow automation, LLMs in an existing product, or production ML. Tell me the goal and I'll
            tell you how I'd build it.
          </p>
        </Reveal>
        <Reveal delay={180} className="contact-actions">
          <a className="btn btn-solid" href={profile.calLink} target="_blank" rel="noreferrer">
            <FiCalendar /> Book a call
          </a>
          <a className="btn" href={`mailto:${profile.email}`}>
            <FiMail /> Email me
          </a>
          <button type="button" className="btn btn-ghost" onClick={copy}>
            {copied ? <FiCheck /> : <FiCopy />} {copied ? 'Copied' : profile.email}
          </button>
        </Reveal>
        <Reveal delay={240} className="contact-links">
          <a href={profile.socials.github} target="_blank" rel="noreferrer">
            <AiFillGithub /> GitHub
          </a>
          <a href={profile.resumeUrl} target="_blank" rel="noreferrer">
            <FiFileText /> Résumé
          </a>
        </Reveal>
      </div>
      <footer className="footer">
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <span>Built with React and Three.js. Every particle is live.</span>
      </footer>
    </section>
  );
}
