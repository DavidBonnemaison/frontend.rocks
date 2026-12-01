import React from 'react';
import type { NavSection } from '@/config/navigation';
import { Logo } from '@/components/ui/Logo/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import { BuiltWith } from './BuiltWith';
import './SiteFooter.css';

export interface SiteFooterProps {
  sections: NavSection[];
}

const MACHINE_LINKS = [
  { href: '/for-agents/', label: 'For agents' },
  { href: '/llms.txt', label: 'llms.txt' },
  { href: '/llms-full.txt', label: 'llms-full.txt' },
  { href: '/graph.json', label: 'graph.json' },
  { href: '/rss.xml', label: 'RSS' },
  { href: '/proof/', label: 'Proof' },
  { href: '/privacy/', label: 'Privacy' },
] as const;

export function SiteFooter({ sections }: SiteFooterProps) {
  return (
    <footer className="site-footer">
      <div className="container site-footer-stack">
        <div className="site-footer-columns">
          {sections.map((section) => (
            <nav
              key={section.id}
              className="site-footer-col"
              aria-labelledby={`footer-col-${section.id}`}
            >
              <h2 id={`footer-col-${section.id}`} className="site-footer-heading caps">
                {section.label}
              </h2>
              <ul role="list" className="site-footer-list">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="site-footer-link meta">
                      {link.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <nav className="site-footer-col" aria-labelledby="footer-col-machines">
            <h2 id="footer-col-machines" className="site-footer-heading caps">
              Machines
            </h2>
            <ul role="list" className="site-footer-list">
              {MACHINE_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="site-footer-link meta">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <BuiltWith />

        <div className="site-footer-bottom">
          <div className="site-footer-identity">
            <a href="/" className="site-footer-brand" aria-label="frontend.rocks">
              <Logo variant="mark" height={20} />
              <span className="meta">frontend.rocks</span>
            </a>
            <span className="site-footer-license meta">Code MIT · Content CC BY 4.0</span>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
