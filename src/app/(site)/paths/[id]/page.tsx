import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/ui/Breadcrumb/Breadcrumb';
import { PathStepsList, type PathStepItem } from '@/components/paths/PathStepsList';
import '@/components/paths/Paths.css';
import { getAllConcepts, getLearningPaths } from '@/lib/content-loader';
import { SITE_URL } from '@/lib/seo-schema';

export function generateStaticParams() {
  return getLearningPaths().map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const pathItem = getLearningPaths().find((p) => p.id === id);
  if (!pathItem) return { title: 'Path not found | frontend.rocks' };

  return {
    title: `${pathItem.title} | Paths | frontend.rocks`,
    description: pathItem.description,
    alternates: {
      canonical: `${SITE_URL}/paths/${pathItem.id}/`,
    },
  };
}

export default async function PathDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pathItem = getLearningPaths().find((p) => p.id === id);
  if (!pathItem) notFound();

  const conceptMap = new Map(getAllConcepts().map((c) => [c.frontmatter.id, c]));
  const steps: PathStepItem[] = pathItem.concepts
    .map((cid) => conceptMap.get(cid))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c) => ({
      id: c.frontmatter.id,
      title: c.frontmatter.title,
      tldr: c.frontmatter.summary_tldr,
    }));

  return (
    <div className="paths-page">
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Paths', href: '/paths/' },
          { label: pathItem.title },
        ]}
      />

      <header className="paths-header">
        <h1 className="paths-title">{pathItem.title}</h1>
        <p className="paths-subtitle">{pathItem.description}</p>
        <p className="meta path-detail-meta">
          {steps.length} concepts · {pathItem.estimatedMinutes} min
        </p>
      </header>

      <PathStepsList pathId={pathItem.id} steps={steps} />
    </div>
  );
}
