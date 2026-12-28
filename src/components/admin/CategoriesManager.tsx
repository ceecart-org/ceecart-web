'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, Plus } from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';
import { AdminImageUploader } from '@/components/admin/AdminImageUploader';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

interface CategoryItem {
  id: number;
  parent_id: number | null;
  parent_name?: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_public_id: string | null;
  image_url?: string | null;
  display_order: number;
  is_active: number;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CategoriesManager({ initialCategories }: { initialCategories: CategoryItem[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLDivElement | null>(null);
  const [categories, setCategories] = useState(initialCategories);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [parentId, setParentId] = useState<string>('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [imagePublicId, setImagePublicId] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parent_id === null && c.id !== editingId),
    [categories, editingId],
  );

  const resetForm = () => {
    setEditingId(null);
    setParentId('');
    setName('');
    setSlug('');
    setSlugEdited(false);
    setDescription('');
    setImagePublicId('');
    setDisplayOrder('0');
    setIsActive(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !editingId) {
      setSlug(toSlug(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setSlugEdited(val.trim().length > 0);
    setSlug(toSlug(val));
  };

  const reload = async () => {
    const res = await fetch('/api/admin/categories', { cache: 'no-store' });
    const json = (await res.json()) as { ok: boolean; data?: CategoryItem[] };
    if (json.ok && json.data) setCategories(json.data);
    router.refresh();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const finalSlug = toSlug(slug || name);
      const payload = {
        parentId: parentId ? Number(parentId) : null,
        name,
        slug: finalSlug,
        description: description.trim() || null,
        imagePublicId: imagePublicId.trim() || null,
        displayOrder: Number(displayOrder) || 0,
        isActive,
      };
      const url = editingId ? `/api/admin/categories/${editingId}` : '/api/admin/categories';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to save category' });
        return;
      }

      const wasEdit = Boolean(editingId);
      resetForm();
      setMsg({ type: 'success', text: wasEdit ? 'Category updated.' : 'Category created.' });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (c: CategoryItem) => {
    setEditingId(c.id);
    setParentId(c.parent_id ? String(c.parent_id) : '');
    setName(c.name);
    setSlug(c.slug);
    setSlugEdited(true);
    setDescription(c.description ?? '');
    setImagePublicId(c.image_public_id ?? '');
    setDisplayOrder(String(c.display_order ?? 0));
    setIsActive(c.is_active === 1);
    setMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleActive = async (id: number, current: number) => {
    await fetch(`/api/admin/categories/${id}`, {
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
      const res = await fetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to delete category' });
        return;
      }
      setMsg({ type: 'success', text: 'Category deleted.' });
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
          <h1>Categories &amp; Subcategories</h1>
          <p>Manage main categories, nested subcategories, slugs, and ordering.</p>
        </div>
        <span className="adm-badge neutral">{categories.length} total</span>
      </div>

      {/* Add / Edit Category Card */}
      <div
        ref={formRef}
        className="adm-card"
        style={editingId ? { borderColor: 'var(--green)', borderWidth: '2px' } : undefined}
      >
        <div className="adm-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={18} color="var(--green)" />
            <h2>{editingId ? 'Edit category' : 'Add category or subcategory'}</h2>
          </div>
          {editingId ? (
            <button type="button" className="cc-linkbtn" onClick={resetForm}>
              Cancel edit
            </button>
          ) : null}
        </div>

        <form onSubmit={handleSave} className="adm-form">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '12px',
            }}
          >
            <label className="adm-field">
              Parent main category
              <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
                <option value="">None (Main Category)</option>
                {mainCategories.map((mc) => (
                  <option key={mc.id} value={mc.id}>
                    {mc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="adm-field">
              Category name
              <input
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Men's Clothing"
                required
              />
            </label>

            <label className="adm-field">
              Slug (auto-generated)
              <input
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="mens-clothing"
                required
              />
            </label>

            <label className="adm-field">
              Display order
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
              />
            </label>
          </div>

          <div className="adm-form-row" style={{ alignItems: 'start' }}>
            <label className="adm-field">
              Description (optional)
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short category overview for shoppers..."
              />
            </label>

            <AdminImageUploader
              label="Category image (auto-compressed < 1 MB)"
              folderType="categories"
              value={imagePublicId}
              onChange={setImagePublicId}
            />
          </div>

          {msg ? <div className={`cc-alert ${msg.type}`}>{msg.text}</div> : null}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              paddingTop: '4px',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Visible on storefront
            </label>

            <button className="cc-btn" type="submit" disabled={busy}>
              {busy ? 'Saving...' : editingId ? 'Save category changes' : 'Save category'}
            </button>
          </div>
        </form>
      </div>

      {/* Created Categories Table */}
      <div className="adm-card">
        <div className="adm-card-head">
          <h2>Created categories ({categories.length})</h2>
        </div>

        {categories.length === 0 ? (
          <div className="adm-empty">
            <Layers size={30} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No categories in TiDB yet.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Slug</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '44px',
                            height: '44px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            background: '#f4f7f4',
                            border: '1px solid var(--line)',
                            flex: '0 0 auto',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          {c.image_url ? (
                            <CloudinaryImage
                              src={c.image_url}
                              alt={c.name}
                              fill
                              sizes="44px"
                              style={{ objectFit: 'contain', padding: '4px' }}
                            />
                          ) : (
                            <Layers size={17} color="var(--muted)" />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{c.name}</div>
                          {c.description ? (
                            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{c.description}</div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td>
                      {c.parent_id ? (
                        <span className="adm-badge neutral">Sub of {c.parent_name ?? `#${c.parent_id}`}</span>
                      ) : (
                        <span className="adm-badge green">Main Category</span>
                      )}
                    </td>
                    <td style={{ color: 'var(--muted)' }}>/{c.slug}</td>
                    <td>{c.display_order}</td>
                    <td>
                      <span className={`adm-badge ${c.is_active === 1 ? 'green' : 'neutral'}`}>
                        {c.is_active === 1 ? 'Visible' : 'Hidden'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button type="button" className="cc-linkbtn" onClick={() => startEdit(c)}>
                          Edit
                        </button>
                        <button type="button" className="cc-linkbtn" onClick={() => void toggleActive(c.id, c.is_active)}>
                          {c.is_active === 1 ? 'Hide' : 'Show'}
                        </button>
                        <button type="button" className="cc-linkbtn" style={{ color: '#b42318' }} onClick={() => setDeleteTargetId(c.id)}>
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

      <AdminConfirmModal
        open={deleteTargetId !== null}
        title="Delete category?"
        message="This category will be removed from the catalog. Categories with active products or subcategories cannot be deleted."
        confirmLabel="Delete category"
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
