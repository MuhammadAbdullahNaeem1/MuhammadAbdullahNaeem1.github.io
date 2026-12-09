import React from 'react';
import { useReveal } from './hooks';

export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const [ref, seen] = useReveal();
  return (
    <Tag ref={ref} className={`reveal ${seen ? 'is-in' : ''} ${className}`} style={{ '--d': `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

export function Eyebrow({ index, children }) {
  return (
    <p className="eyebrow">
      {index && <span className="eyebrow-index">{index}</span>}
      {children}
    </p>
  );
}

export function Arrow({ size = 14 }) {
  return (
    <svg className="arrow" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3 11 11 3M5 3h6v6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
