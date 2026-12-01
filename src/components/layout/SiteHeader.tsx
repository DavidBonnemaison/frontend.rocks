'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import type { NavSection } from '@/config/navigation';
import { Chip } from '@/components/ui/Chip/Chip';
import { Kbd } from '@/components/ui/Kbd/Kbd';
import { Logo } from '@/components/ui/Logo/Logo';
import { MobileNav } from '@/components/ui/MobileNav/MobileNav';
import { NavMenu } from '@/components/ui/NavMenu/NavMenu';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import type { CommandPaletteDialogProps } from '@/components/search/CommandPalette';
import './SiteHeader.css';

export interface SiteHeaderProps {
  sections: NavSection[];
}

function normalizePath(path: string): string {
  if (!path || path === '/') return '/';
  const clean = path.split('#')[0].split('?')[0];
  return clean.endsWith('/') ? clean : `${clean}/`;
}

function isSectionActive(section: NavSection, currentPath: string): boolean {
  const hub = normalizePath(section.hubHref);
  if (currentPath === hub || currentPath.startsWith(hub)) return true;
  return section.links.some((link) => {
    const target = normalizePath(link.href);
    if (target === '/') return currentPath === '/';
    return currentPath === target || currentPath.startsWith(target);
  });
}

function subscribeNoop(): () => void {
  return () => {};
}

function getShortcutLabel(): string {
  if (typeof navigator === 'undefined') return '⌘K';
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl K';
}

function getServerShortcutLabel(): string {
  return '⌘K';
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function SiteHeader({ sections }: SiteHeaderProps) {
  const pathname = usePathname();
  const currentPath = normalizePath(pathname ?? '/');
  const shortcut = useSyncExternalStore(
    subscribeNoop,
    getShortcutLabel,
    getServerShortcutLabel,
  );

  const [PaletteComponent, setPaletteComponent] =
    useState<React.ComponentType<CommandPaletteDialogProps> | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');
  const [openSeq, setOpenSeq] = useState(0);
  const paletteRequestedRef = React.useRef(false);

  const openSearch = (prefill = '') => {
    setInitialQuery(prefill);
    setOpenSeq((n) => n + 1);
    setSearchOpen(true);
    if (!paletteRequestedRef.current) {
      paletteRequestedRef.current = true;
      void import('@/components/search/CommandPalette').then((mod) => {
        setPaletteComponent(() => mod.CommandPaletteDialog);
      });
    }
  };

  useEffect(() => {
    const triggerOpen = (prefill = '') => {
      setInitialQuery(prefill);
      setOpenSeq((n) => n + 1);
      setSearchOpen(true);
      if (!paletteRequestedRef.current) {
        paletteRequestedRef.current = true;
        void import('@/components/search/CommandPalette').then((mod) => {
          setPaletteComponent(() => mod.CommandPaletteDialog);
        });
      }
    };

    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => {
          if (prev) return false;
          triggerOpen('');
          return true;
        });
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditableElement(e.target)) {
        e.preventDefault();
        triggerOpen('');
      }
    }

    function onOpenSearchEvent(e: Event) {
      const detail = (e as CustomEvent<{ query?: string } | undefined>).detail;
      triggerOpen(detail?.query ?? '');
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('fr:open-search', onOpenSearchEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('fr:open-search', onOpenSearchEvent);
    };
  }, []);

  const mobileSections = sections.map((section) => ({
    label: section.label,
    hubHref: section.hubHref,
    items: section.links.map(({ href, title, description }) => ({ href, title, description })),
  }));

  const secondaryLinks = (
    <div className="site-secondary-tabs">
      <Chip href="/proof/">Proof</Chip>
      <Chip href="/rss.xml">RSS</Chip>
      <Chip href="/for-agents/" tone="inverse">
        For agents
      </Chip>
    </div>
  );

  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="site-brand" aria-label="frontend.rocks — Home">
            <Logo variant="wordmark" height={24} className="site-brand-wordmark" />
            <Logo variant="mark" height={24} className="site-brand-mark" />
          </a>

          <nav className="site-nav-desktop" aria-label="Primary navigation">
            {sections.map((section) => (
              <NavMenu
                key={section.id}
                label={section.label}
                hubHref={section.hubHref}
                active={isSectionActive(section, currentPath)}
                items={section.links.map(({ href, title, description }) => ({
                  href,
                  title,
                  description,
                }))}
              />
            ))}
          </nav>

          <div className="site-header-actions">
            <button
              type="button"
              className="site-search-trigger meta"
              data-testid="cmdk-trigger"
              onClick={() => openSearch('')}
            >
              <Search size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="site-search-placeholder">Search…</span>
              <span className="site-search-kbd" aria-hidden="true">
                <Kbd>{shortcut}</Kbd>
              </span>
            </button>

            <ThemeToggle compact />

            <div className="site-mobile-nav-wrap">
              <MobileNav
                sections={mobileSections}
                footer={
                  <div className="site-mobile-footer-stack">
                    <ThemeToggle />
                    {secondaryLinks}
                  </div>
                }
              />
            </div>
          </div>
        </div>
      </header>

      <nav className="site-secondary-bar" aria-label="Site utilities">
        <div className="container site-secondary-bar-inner">{secondaryLinks}</div>
      </nav>

      {PaletteComponent ? (
        <PaletteComponent
          key={openSeq}
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          initialQuery={initialQuery}
        />
      ) : null}
    </>
  );
}
