'use client';

import React, { useState } from 'react';

export const PRIVACY_FORM_NAME = 'privacy-request';

export const PRIVACY_REQUEST_TYPES = [
  { value: 'question', label: 'General privacy question' },
  { value: 'delete-reader-reports', label: 'Question about reader reports' },
  { value: 'delete-incident-submission', label: 'Delete an incident submission' },
  { value: 'remove-credit', label: 'Remove or edit a public credit' },
] as const;

export const PRIVACY_FORM_FIELD_NAMES = [
  'form-name',
  'bot-field',
  'request-type',
  'submission-code',
  'message',
  'reply-to',
] as const;

export function PrivacyRequestForm() {
  const [requestType, setRequestType] = useState<string>('question');
  const [submissionCode, setSubmissionCode] = useState('');
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'submitting') return;
    setStatus('submitting');

    const body = new URLSearchParams();
    body.set('form-name', PRIVACY_FORM_NAME);
    body.set('bot-field', '');
    body.set('request-type', requestType);
    body.set('submission-code', submissionCode.trim());
    body.set('message', message.trim());
    body.set('reply-to', replyTo.trim());

    try {
      const res = await fetch('/__forms.html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (res.ok) {
        setStatus('sent');
        setSubmissionCode('');
        setMessage('');
        setReplyTo('');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  return (
    <form
      name={PRIVACY_FORM_NAME}
      method="POST"
      onSubmit={(e) => void handleSubmit(e)}
      data-testid="privacy-request-form"
      style={{
        display: 'grid',
        gap: '1rem',
        marginTop: '1rem',
        padding: '1.25rem',
        border: '1px solid var(--color-rule, var(--border))',
        background: 'var(--color-paper-sunk, var(--surface-2))',
      }}
    >
      <input type="hidden" name="form-name" value={PRIVACY_FORM_NAME} />
      <p hidden>
        <label>
          Do not fill this out: <input type="text" name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>

      <div>
        <label htmlFor="privacy-request-type" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
          Request type
        </label>
        <select
          id="privacy-request-type"
          name="request-type"
          value={requestType}
          onChange={(e) => setRequestType(e.target.value)}
          required
          style={{ width: '100%', padding: '0.5rem' }}
        >
          {PRIVACY_REQUEST_TYPES.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="privacy-submission-code" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
          Submission code <span style={{ fontWeight: 400 }}>(optional, 8 characters)</span>
        </label>
        <input
          id="privacy-submission-code"
          type="text"
          name="submission-code"
          value={submissionCode}
          onChange={(e) => setSubmissionCode(e.target.value)}
          maxLength={8}
          autoComplete="off"
          style={{ width: '100%', padding: '0.5rem' }}
        />
      </div>

      <div>
        <label htmlFor="privacy-message" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
          Message <span style={{ fontWeight: 400 }}>(up to 1,000 characters)</span>
        </label>
        <textarea
          id="privacy-message"
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          rows={4}
          required
          style={{ width: '100%', padding: '0.5rem' }}
        />
      </div>

      <div>
        <label htmlFor="privacy-reply-to" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
          Reply email <span style={{ fontWeight: 400 }}>(optional, only if you want a reply)</span>
        </label>
        <input
          id="privacy-reply-to"
          type="email"
          name="reply-to"
          value={replyTo}
          onChange={(e) => setReplyTo(e.target.value)}
          style={{ width: '100%', padding: '0.5rem' }}
        />
      </div>

      <div>
        <button
          type="submit"
          className="run-proofs-button"
          disabled={status === 'submitting'}
          data-testid="privacy-submit-button"
        >
          {status === 'submitting' ? 'Sending…' : 'Send request'}
        </button>
      </div>

      {status === 'sent' && (
        <p role="status" data-testid="privacy-form-status" style={{ margin: 0 }}>
          Request received. Indicative response time: within 30 days if you provided a reply email.
        </p>
      )}
      {status === 'error' && (
        <p role="status" data-testid="privacy-form-status" style={{ margin: 0 }}>
          Could not send your request right now. Please try again later.
        </p>
      )}
    </form>
  );
}
