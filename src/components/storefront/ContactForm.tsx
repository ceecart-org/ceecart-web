'use client';

import React, { useState } from 'react';

export function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Product enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/storefront/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setStatus({
          type: 'error',
          text: json.error?.message ?? 'Could not send enquiry.',
        });
        return;
      }
      setStatus({
        type: 'success',
        text: json.message ?? 'Your message has been sent.',
      });
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setStatus({
        type: 'error',
        text: 'Network error while sending message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="cc-contactform" onSubmit={handleSubmit}>
      <label>
        Full name
        <input
          name="name"
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={submitting}
        />
      </label>

      <label>
        Email address
        <input
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={submitting}
        />
      </label>

      <label className="wide">
        Subject
        <select
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={submitting}
        >
          <option>Product enquiry</option>
          <option>Order support</option>
          <option>Delivery &amp; returns</option>
          <option>General enquiry</option>
        </select>
      </label>

      <label className="wide">
        Your message
        <textarea
          name="message"
          rows={4}
          required
          placeholder="How can we help you?"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={submitting}
        />
      </label>

      {status ? (
        <div className={`cc-alert wide ${status.type}`}>{status.text}</div>
      ) : null}

      <button className="cc-btn wide" type="submit" disabled={submitting}>
        {submitting ? 'Sending...' : 'Send message →'}
      </button>
    </form>
  );
}
