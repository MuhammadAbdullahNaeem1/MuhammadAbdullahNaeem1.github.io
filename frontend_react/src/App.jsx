import React from 'react';
import Nav from './sections/Nav';
import { Hero, About, Experience } from './sections/Intro';
import Work from './sections/Work';
import { Skills, Certifications, Contact } from './sections/Outro';
import FieldCanvas from './field/FieldCanvas';
import EdgeGlow from './field/EdgeGlow';
import { useSectionShapes } from './hooks';

export default function App() {
  useSectionShapes();
  return (
    <>
      <a className="skip" href="#about">
        Skip to content
      </a>
      <div className="backdrop" aria-hidden="true" />
      <FieldCanvas />
      <Nav />
      <EdgeGlow />
      <main>
        <Hero />
        <About />
        <Experience />
        <Work />
        <Skills />
        <Certifications />
        <Contact />
      </main>
    </>
  );
}
