import React from 'react';
import type { Metadata } from 'next';
import '@/components/proof/proof.css';
import { PrivacyRequestForm } from '@/components/privacy/PrivacyRequestForm';
import { getProofReportFieldDocs } from '@/lib/crowd/report-schema';

export const metadata: Metadata = {
  title: 'Privacy — frontend.rocks',
  description:
    'Cookie-free analytics, opt-in anonymous reader proof reports, local storage preferences, and privacy requests on frontend.rocks.',
  alternates: {
    canonical: 'https://frontend.rocks/privacy/',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function PrivacyPage() {
  const reportFields = getProofReportFieldDocs();

  return (
    <article style={{ maxWidth: '720px', padding: '2rem 0 3rem' }}>
      <h1 style={{ margin: '0 0 1rem', fontSize: 'clamp(1.65rem, 3vw, 2.2rem)' }}>
        Privacy
      </h1>

      <section aria-labelledby="privacy-analytics-heading" style={{ marginTop: '1.75rem' }}>
        <h2 id="privacy-analytics-heading">Analytics</h2>
        <p style={{ lineHeight: 1.65, color: 'var(--text)' }}>
          frontend.rocks counts page views, unique visitors and a few anonymous interactions (for
          example &ldquo;a lab was used&rdquo;) with{' '}
          <a
            href="https://www.goatcounter.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            GoatCounter
          </a>
          . No cookies, no IP address stored, nothing you type is sent.
        </p>
        <p style={{ lineHeight: 1.65, color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Embedded labs hosted on third-party pages load no analytics script.
        </p>
      </section>

      <section aria-labelledby="privacy-reader-reports-heading" style={{ marginTop: '2rem' }}>
        <h2 id="privacy-reader-reports-heading">Reader reports</h2>
        <p style={{ lineHeight: 1.65, color: 'var(--text)' }}>
          When you run a page&apos;s proofs in your browser, results stay in your browser by
          default. Only if you explicitly opt in and click <strong>Send</strong> is an anonymous
          report sent to <code>/api/proof-reports</code>.
        </p>
        <p style={{ lineHeight: 1.65, color: 'var(--text)', marginTop: '0.75rem' }}>
          Exact fields sent (generated directly from the report schema):
        </p>
        <ul data-testid="privacy-report-fields" style={{ lineHeight: 1.65 }}>
          {reportFields.map((field) => (
            <li key={field.path} data-field={field.path}>
              <code>{field.path}</code> — {field.description}
            </li>
          ))}
        </ul>
        <p style={{ lineHeight: 1.65, color: 'var(--text)', marginTop: '0.75rem' }}>
          Reports are stored in Netlify Blobs. Raw reports are automatically deleted after{' '}
          <strong>90 days</strong>; daily aggregates are kept without individual report entries. The
          site never reads or stores your IP address. The hosting provider (Netlify) may apply
          infrastructure-level rate limiting on function invocations.
        </p>
        <p style={{ lineHeight: 1.65, color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Because reader reports contain no persistent identifier, no account, and no IP address, a
          deletion request cannot locate an individual report; raw reports disappear automatically
          after 90 days.
        </p>
      </section>

      <section aria-labelledby="privacy-tools-heading" style={{ marginTop: '2rem' }}>
        <h2 id="privacy-tools-heading">Paste your bug and MCP</h2>
        <p style={{ lineHeight: 1.65, color: 'var(--text)' }}>
          Neither <strong>Paste your bug</strong> nor the <strong>MCP</strong> endpoint stores the
          content you paste or query. MCP counts only the tool name invoked, without arguments.
        </p>
      </section>

      <section aria-labelledby="privacy-local-heading" style={{ marginTop: '2rem' }}>
        <h2 id="privacy-local-heading">Local preference</h2>
        <p style={{ lineHeight: 1.65, color: 'var(--text)' }}>
          If you check &ldquo;Remember my choice on this device&rdquo; in the reader report opt-in,
          the site stores <code>localStorage[&apos;fr-crowd-optin&apos;] = &apos;yes&apos;</code>{' '}
          locally in your browser. It is never sent to any server. You can clear it at any time by
          unchecking that box or clearing site data in your browser settings.
        </p>
        <p style={{ lineHeight: 1.65, color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Other local preferences (such as theme, proof mode, challenge progress, and explored
          concepts) also live strictly in your browser&apos;s <code>localStorage</code> and never
          leave your device.
        </p>
      </section>

      <section aria-labelledby="privacy-contact-heading" style={{ marginTop: '2rem' }}>
        <h2 id="privacy-contact-heading">Contact and requests</h2>
        <p style={{ lineHeight: 1.65, color: 'var(--text)' }}>
          Use the form below for privacy questions, to request deletion of an incident submission
          (include its 8-character submission code if you have it), or to request removal of a
          public credit. Indicative response time: within 30 days when a reply email is provided.
        </p>
        <PrivacyRequestForm />
      </section>
    </article>
  );
}
