'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon } from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';
import { AdminImageUploader } from '@/components/admin/AdminImageUploader';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import {
  RedirectUrlField,
  type RedirectCategoryOption,
} from '@/components/admin/RedirectUrlField';

interface BannerItem {
  id: number;
  heading: string;
  description: string | null;
  button_text: string | null;
  button_url: string | null;
  desktop_public_id: string;
  image_url?: string | null;
  is_active: number;
  sort_order: number;
}

export function BannersManager({
  initialBanners,
  categories,
}: {
  initialBanners: BannerItem[];
  categories: RedirectCategoryOption[];
}) {
  const router = useRouter();
  const [banners, setBanners] = useState(initialBanners);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [heading, setHeading] = useState('');
  const [description, setDescription] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');
  const [desktopPublicId, setDesktopPublicId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setHeading('');
    setDescription('');
    setButtonText('');
    setButtonUrl('');
    setDesktopPublicId('');
    setSortOrder('0');
    setIsActive(true);
  };

  const reload = async () => {
    const res = await fetch('/api/admin/banners', { cache: 'no-store' });
    const json = (await res.json()) as { ok: boolean; data?: BannerItem[] };
    if (json.ok && json.data) setBanners(json.data);
    router.refresh();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktopPublicId.trim()) {
      setMsg({ type: 'error', text: 'Please upload a banner image first.' });
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const payload = {
        heading: heading.trim() || '',
        description: description.trim() || null,
        buttonText: buttonText.trim() || null,
        buttonUrl: buttonUrl.trim() || null,
        desktopPublicId: desktopPublicId.trim(),
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };

      const url = editingId ? `/api/admin/banners/${editingId}` : '/api/admin/banners';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to save banner' });
        return;
      }

      const wasEdit = Boolean(editingId);
      resetForm();
      setMsg({ type: 'success', text: wasEdit ? 'Banner saved.' : 'Banner created and saved.' });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (b: BannerItem) => {
    setEditingId(b.id);
    setHeading(b.heading ?? '');
    setDescription(b.description ?? '');
    setButtonText(b.button_text ?? '');
    setButtonUrl(b.button_url ?? '');
    setDesktopPublicId(b.desktop_public_id);
    setSortOrder(String(b.sort_order));
    setIsActive(b.is_active === 1);
    setMsg(null);
  };

  const toggleActive = async (id: number, current: number) => {
    await fetch(`/api/admin/banners/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: current !== 1 }),
    });
    await reload();
  };

  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async (id: number) => {
    setDeleting(true);
    try {
      if (editingId === id) resetForm();
      await fetch(`/api/admin/banners/${id}`, { method: 'DELETE' });
      await reload();
    } finally {
      setDeleting(false);
      setDeleteTargetId(null);
    }
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Hero Banners</h1>
          <p>Upload an image-only banner or optionally add heading, description, and CTA link.</p>
        </div>
        <span className="adm-badge neutral">{banners.length} banners</span>
      </div>

      <div className="adm-split">
        <div className="adm-card">
          <div className="adm-card-head">
            <h2>{editingId ? 'Edit hero banner' : 'Add hero banner'}</h2>
            {editingId ? (
              <button type="button" className="cc-linkbtn" onClick={resetForm}>
                Cancel edit
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSave} className="adm-form">
            <AdminImageUploader
              label="Banner image (required)"
              folderType="banners"
              value={desktopPublicId}
              onChange={setDesktopPublicId}
              required
            />

            <label className="adm-field">
              Heading (optional)
              <input
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                placeholder="Leave blank for image-only banner"
              />
            </label>

            <label className="adm-field">
              Description (optional)
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional subtitle"
              />
            </label>

            <label className="adm-field">
              Button text (optional)
              <input
                value={buttonText}
                onChange={(e) => setButtonText(e.target.value)}
                placeholder="e.g. Shop now"
              />
            </label>

            <RedirectUrlField
              label="Button / banner redirect URL (optional)"
              value={buttonUrl}
              onChange={setButtonUrl}
              categories={categories}
              placeholder="e.g. /shop or /categories/fashion"
            />

            <div className="adm-form-row">
              <label className="adm-field">
                Sort order
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  paddingTop: '20px',
                }}
              >
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active on storefront
              </label>
            </div>

            {msg ? <div className={`cc-alert ${msg.type}`}>{msg.text}</div> : null}

            <button className="cc-btn" type="submit" disabled={busy}>
              {busy ? 'Saving...' : editingId ? 'Save banner changes' : 'Save banner'}
            </button>
          </form>
        </div>

        <div className="adm-card">
          <div className="adm-card-head">
            <h2>Configured banners</h2>
          </div>

          {banners.length === 0 ? (
            <div className="adm-empty">
              <ImageIcon size={30} color="var(--green)" style={{ margin: '0 auto' }} />
              <p>
                No banners configured yet. The homepage banner section stays hidden until an
                active banner is saved.
              </p>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Banner</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {banners.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              position: 'relative',
                              width: '96px',
                              height: '48px',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              background: '#f4f7f4',
                              border: '1px solid var(--line)',
                              flex: '0 0 auto',
                              display: 'grid',
                              placeItems: 'center',
                            }}
                          >
                            {b.image_url ? (
                              <CloudinaryImage
                                src={b.image_url}
                                alt={b.heading || 'Hero banner'}
                                fill
                                sizes="96px"
                                style={{ objectFit: 'cover' }}
                              />
                            ) : (
                              <ImageIcon size={18} color="var(--muted)" />
                            )}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700 }}>
                              {b.heading.trim() ? b.heading : 'Image-only banner'}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                              {b.desktop_public_id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{b.sort_order}</td>
                      <td>
                        <span className={`adm-badge ${b.is_active === 1 ? 'green' : 'neutral'}`}>
                          {b.is_active === 1 ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <button type="button" className="cc-linkbtn" onClick={() => startEdit(b)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="cc-linkbtn"
                            onClick={() => void toggleActive(b.id, b.is_active)}
                          >
                            {b.is_active === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="cc-linkbtn"
                            style={{ color: '#b42318' }}
                            onClick={() => setDeleteTargetId(b.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <AdminConfirmModal
        open={deleteTargetId !== null}
        title="Delete hero banner?"
        message="This banner will be permanently removed from the storefront."
        confirmLabel="Delete banner"
        variant="danger"
        busy={deleting}
        onConfirm={() => {
          if (deleteTargetId !== null) void handleDelete(deleteTargetId);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </>
  );
}
