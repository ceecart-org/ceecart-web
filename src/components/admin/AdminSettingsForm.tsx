'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';

export function AdminSettingsForm({
  initialName,
  initialEmail,
}: {
  initialName: string;
  initialEmail: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          currentPassword,
          newPassword: newPassword.trim() || '',
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        reauthRequired?: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Could not update credentials' });
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setMsg({ type: 'success', text: json.message ?? 'Updated successfully.' });
      if (json.reauthRequired) {
        setTimeout(() => {
          router.push('/admin/login');
          router.refresh();
        }, 1200);
      } else {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-card" style={{ maxWidth: '560px' }}>
      <div className="adm-card-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={19} color="var(--green)" />
          <h2>Admin Credentials &amp; Profile</h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="adm-form">
        <label className="adm-field">
          Full name
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </label>

        <label className="adm-field">
          Admin email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>

        <label className="adm-field">
          Current password (required to confirm changes)
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>

        <label className="adm-field">
          New password (optional · min 12 characters)
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={12}
            placeholder="Leave blank to keep current password"
            autoComplete="new-password"
          />
        </label>

        {msg ? <div className={`cc-alert ${msg.type}`}>{msg.text}</div> : null}

        <button className="cc-btn" type="submit" disabled={busy}>
          {busy ? 'Updating...' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}
