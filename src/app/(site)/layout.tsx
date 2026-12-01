import React from 'react';
import { Analytics } from '@/components/layout/Analytics';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { getVisibleNav } from '@/lib/navigation';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const sections = getVisibleNav();

  return (
    <>
      <SiteHeader sections={sections} />
      <main className="container">{children}</main>
      <SiteFooter sections={sections} />
      <Analytics />
    </>
  );
}
