import React, { useState } from 'react';
import { profile, aboutMe, experience } from '../data/profile';
import { Reveal, Eyebrow, Arrow } from '../ui';
import headshot from '../assets/headshot.webp';

// The one title used across the page. Forward Deployed Engineer: the engineer
// who embeds with a client team and takes AI from idea to production.
const TITLE = 'Forward Deployed Engineer';

export function Hero() {
  return (
    <section id="home" className="section hero" data-shape="neural" data-side="left">
      <div className="container">
        <div className="col">
          <Reveal delay={80}>
            <h1 className="display">
              <span className="sr-only">M. </span>Abdullah
              <br />
              <span className="grad">Naeem</span>
            </h1>
          </Reveal>
          <Reveal delay={150}>
            <p className="role-line">{TITLE}</p>
          </Reveal>
          <Reveal delay={210}>
            <p className="lead">
              I work inside your team, from the first call to production, and ship AI agents, RAG systems and
              machine-learning products that hold up: they reason, use tools, cite their sources, and hand off to a
              human when they're not sure.
            </p>
          </Reveal>
          <Reveal delay={270}>
            <dl className="metrics">
              <div>
                <dt>24/7</dt>
                <dd>agents that answer calls, sort inboxes and triage tickets after hours</dd>
              </div>
              <div>
                <dt>0.2s</dt>
                <dd>voice-agent replies, fast enough that callers talk to it like a receptionist</dd>
              </div>
              <div>
                <dt>5+ yrs</dt>
                <dd>shipping software for clients, from freelance to enterprise</dd>
              </div>
            </dl>
          </Reveal>
          <Reveal delay={330} className="cta-row">
            <a className="btn btn-solid" href="#work">
              See the work
            </a>
            <a className="btn" href={profile.calLink} target="_blank" rel="noreferrer">
              Book a call <Arrow />
            </a>
            <a className="btn btn-ghost" href={profile.resumeUrl} target="_blank" rel="noreferrer">
              Résumé
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const paragraphs = aboutMe.description.split(/<br\s*\/?>\s*<br\s*\/?>/i).map((p) => p.trim());
const focus = [
  'Agentic AI',
  'RAG',
  'Multi-agent systems',
  'LangGraph',
  'Workflow automation',
  'Voice agents',
  'Predictive ML',
  'Federated learning',
  'Explainable AI (SHAP)',
];

export function About() {
  return (
    <section id="about" className="section about" data-shape="terrain" data-side="right">
      <div className="container">
        <div className="col col-right">
          <Reveal>
            <Eyebrow index="01">About</Eyebrow>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="h2">
              Building intelligent systems for <span className="grad">measurable growth.</span>
            </h2>
          </Reveal>
          <Reveal delay={90} className="headshot-row">
            <img className="headshot" src={headshot} alt={profile.name} width="480" height="600" loading="lazy" decoding="async" />
            <div className="headshot-text">
              <p className="headshot-name">{profile.name}</p>
              <p className="headshot-role">{TITLE}</p>
              <div className="headshot-links">
                <a href={profile.calLink} target="_blank" rel="noreferrer">
                  Book a call <Arrow size={12} />
                </a>
                <a href={profile.resumeUrl} target="_blank" rel="noreferrer">
                  Résumé <Arrow size={12} />
                </a>
              </div>
            </div>
          </Reveal>
          {paragraphs.slice(1, 5).map((p, i) => (
            <Reveal key={i} delay={100 + i * 50}>
              <p className="body">{p}</p>
            </Reveal>
          ))}
          <Reveal delay={320}>
            <ul className="chips" aria-label="Focus areas">
              {focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={360}>
            <p className="body body-strong">{paragraphs[paragraphs.length - 1]}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Job({ job, index }) {
  const [open, setOpen] = useState(index === 0);
  const long = job.desc.length > 180;
  return (
    <Reveal as="li" delay={index * 60} className={`job ${index === 0 ? 'is-current' : ''}`}>
      <span className="job-dot" aria-hidden="true" />
      <p className="job-period">{job.period}</p>
      <h3 className="job-role">
        {job.role} <span>· {job.company}</span>
      </h3>
      <p className={`job-desc ${open || !long ? 'is-open' : ''}`}>{job.desc}</p>
      {long && (
        <button type="button" className="link-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </Reveal>
  );
}

export function Experience() {
  return (
    <section id="experience" className="section" data-shape="helix" data-side="left">
      <div className="container">
        <div className="col col-wide">
          <Reveal>
            <Eyebrow index="02">Experience</Eyebrow>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="h2">
              From freelance builds to <span className="grad">enterprise AI.</span>
            </h2>
          </Reveal>
          <ol className="timeline">
            {experience.map((job, i) => (
              <Job key={job.company + job.period} job={job} index={i} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
