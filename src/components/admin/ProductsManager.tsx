'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Package, Plus, Search, Upload } from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';
import { AdminImageUploader } from '@/components/admin/AdminImageUploader';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { formatINR, toPaise } from '@/lib/utils/money';

interface CategoryOption {
  id: number;
  parent_id: number | null;
  name: string;
}

interface ProductItem {
  id: number;
  category_id: number;
  subcategory_id?: number | null;
  category_name: string;
  subcategory_name?: string | null;
  name: string;
  slug: string;
  sku: string;
  description?: string | null;
  price: string | number;
  mrp: string | number;
  stock: number;
  weight_grams?: number | null;
  meta_title?: string | null;
  meta_description?: string | null;
  is_active: number;
  primary_public_id?: string | null;
  primary_image_url?: string | null;
  review_reviewer_name?: string | null;
  review_rating?: number | null;
  review_text?: string | null;
  review_is_active?: number | null;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateUniqueSku(nameValue: string): string {
  const prefix =
    nameValue
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'ITEM';
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `CC-${prefix}-${suffix}`;
}

export function ProductsManager({
  initialProducts,
  categories,
}: {
  initialProducts: ProductItem[];
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLDivElement | null>(null);
  const mainCategories = useMemo(
    () => categories.filter((c) => c.parent_id === null),
    [categories],
  );

  const [products, setProducts] = useState(initialProducts);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number>(
    mainCategories[0]?.id ?? categories[0]?.id ?? 0,
  );
  const [subcategoryId, setSubcategoryId] = useState<string>('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [sku, setSku] = useState(() => generateUniqueSku(''));
  const [skuEdited, setSkuEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [mrpRupees, setMrpRupees] = useState('');
  const [stock, setStock] = useState('10');
  const [weightGrams, setWeightGrams] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [imagePublicId, setImagePublicId] = useState('');
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState('Verified Buyer');
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewText, setReviewText] = useState('');
  const [reviewActive, setReviewActive] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingRowId, setUploadingRowId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'no_image'>('all');

  const availableSubcategories = useMemo(
    () => categories.filter((c) => c.parent_id === categoryId),
    [categories, categoryId],
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter === 'active' && p.is_active !== 1) return false;
      if (statusFilter === 'inactive' && p.is_active === 1) return false;
      if (statusFilter === 'no_image' && p.primary_image_url) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        (p.subcategory_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    setCategoryId(mainCategories[0]?.id ?? categories[0]?.id ?? 0);
    setSubcategoryId('');
    setName('');
    setSlug('');
    setSlugEdited(false);
    setSku(generateUniqueSku(''));
    setSkuEdited(false);
    setDescription('');
    setPriceRupees('');
    setMrpRupees('');
    setStock('10');
    setWeightGrams('');
    setMetaTitle('');
    setMetaDescription('');
    setImagePublicId('');
    setImagePreviewUrl(null);
    setReviewerName('Verified Buyer');
    setReviewRating('5');
    setReviewText('');
    setReviewActive(true);
    setIsActive(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !editingId) {
      setSlug(toSlug(val));
    }
    if (!skuEdited && !editingId) {
      setSku(generateUniqueSku(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setSlugEdited(val.trim().length > 0);
    setSlug(toSlug(val));
  };

  const handleSkuChange = (val: string) => {
    setSkuEdited(val.trim().length > 0);
    setSku(val.toUpperCase());
  };

  const handleCategoryChange = (nextId: number) => {
    setCategoryId(nextId);
    setSubcategoryId('');
  };

  const reload = async () => {
    const res = await fetch('/api/admin/products', { cache: 'no-store' });
    const json = (await res.json()) as { ok: boolean; data?: ProductItem[] };
    if (json.ok && json.data) setProducts(json.data);
    router.refresh();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      setMsg({ type: 'error', text: 'Please create a main category first before saving a product.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const finalSlug = toSlug(slug || name);
      const payload = {
        categoryId,
        subcategoryId: subcategoryId ? Number(subcategoryId) : null,
        name,
        slug: finalSlug,
        sku,
        description,
        priceRupees: Number(priceRupees),
        mrpRupees: Number(mrpRupees || priceRupees),
        stock: Number(stock),
        weightGrams: weightGrams ? Number(weightGrams) : null,
        metaTitle: metaTitle.trim() || null,
        metaDescription: metaDescription.trim() || null,
        imagePublicId: imagePublicId.trim() || null,
        isActive,
        reviewerName: reviewerName.trim() || 'Verified Buyer',
        reviewRating: Number(reviewRating) || 5,
        reviewText: reviewText.trim() || null,
        reviewActive,
      };
      const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to save product' });
        return;
      }

      const wasEdit = Boolean(editingId);
      resetForm();
      setMsg({
        type: 'success',
        text: wasEdit ? 'Product changes saved.' : 'Product created and added to catalog.',
      });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (p: ProductItem) => {
    setEditingId(p.id);
    setCategoryId(p.category_id);
    setSubcategoryId(p.subcategory_id ? String(p.subcategory_id) : '');
    setName(p.name);
    setSlug(p.slug);
    setSlugEdited(true);
    setSku(p.sku);
    setSkuEdited(true);
    setDescription(p.description ?? '');
    setPriceRupees(String(p.price));
    setMrpRupees(String(p.mrp));
    setStock(String(p.stock));
    setWeightGrams(p.weight_grams ? String(p.weight_grams) : '');
    setMetaTitle(p.meta_title ?? '');
    setMetaDescription(p.meta_description ?? '');
    setImagePublicId(p.primary_public_id ?? '');
    setImagePreviewUrl(p.primary_image_url ?? null);
    setReviewerName(p.review_reviewer_name ?? 'Verified Buyer');
    setReviewRating(p.review_rating ? String(p.review_rating) : '5');
    setReviewText(p.review_text ?? '');
    setReviewActive(p.review_is_active !== 0);
    setIsActive(p.is_active === 1);
    setMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleActive = async (id: number, current: number) => {
    await fetch(`/api/admin/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: current !== 1 }),
    });
    await reload();
  };

  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const toggleReviewActive = async (id: number, current: number | null | undefined) => {
    await fetch(`/api/admin/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewActive: current !== 1 }),
    });
    await reload();
  };

  const handleDelete = async (id: number) => {
    setDeleting(true);
    try {
      if (editingId === id) resetForm();
      const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to delete product' });
        return;
      }
      setMsg({ type: 'success', text: 'Product deleted.' });
      await reload();
    } finally {
      setDeleting(false);
      setDeleteTargetId(null);
    }
  };

  const handleQuickImageUpload = async (productId: number, file: File) => {
    setUploadingRowId(productId);
    setMsg(null);
    try {
      const signRes = await fetch('/api/admin/cloudinary/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderType: 'products',
          mimeType: file.type,
          fileSize: Math.min(file.size, 2 * 1024 * 1024),
        }),
      });
      const signJson = (await signRes.json()) as {
        ok: boolean;
        data?: { apiKey: string; timestamp: number; signature: string; folder: string; uploadUrl: string };
        error?: { message?: string };
      };
      if (!signRes.ok || !signJson.ok || !signJson.data) {
        setMsg({ type: 'error', text: signJson.error?.message ?? 'Could not authorize upload.' });
        return;
      }

      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', signJson.data.apiKey);
      fd.append('timestamp', String(signJson.data.timestamp));
      fd.append('signature', signJson.data.signature);
      fd.append('folder', signJson.data.folder);

      const upRes = await fetch(signJson.data.uploadUrl, { method: 'POST', body: fd });
      const upJson = (await upRes.json()) as { public_id?: string; error?: { message?: string } };
      if (!upRes.ok || !upJson.public_id) {
        setMsg({ type: 'error', text: upJson.error?.message ?? 'Cloudinary upload failed.' });
        return;
      }

      const saveRes = await fetch(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagePublicId: upJson.public_id }),
      });
      if (!saveRes.ok) {
        setMsg({ type: 'error', text: 'Uploaded image but failed to save to product.' });
        return;
      }
      setMsg({ type: 'success', text: 'Product image uploaded and saved.' });
      await reload();
    } finally {
      setUploadingRowId(null);
    }
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Products</h1>
          <p>Create or edit products with main &amp; subcategories, auto SKU, and inventory.</p>
        </div>
        <span className="adm-badge neutral">{products.length} products</span>
      </div>

      {/* Add / Edit Product Card */}
      <div
        ref={formRef}
        className="adm-card"
        style={editingId ? { borderColor: 'var(--green)', borderWidth: '2px' } : undefined}
      >
        <div className="adm-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={18} color="var(--green)" />
            <h2>{editingId ? 'Edit product' : 'Add new product'}</h2>
          </div>
          {editingId ? (
            <button type="button" className="cc-linkbtn" onClick={resetForm}>
              Cancel edit
            </button>
          ) : categories.length === 0 ? (
            <Link href="/admin/categories" className="cc-linkbtn" style={{ color: '#b42318' }}>
              Create a category first →
            </Link>
          ) : null}
        </div>

        <form onSubmit={handleSave} className="adm-form">
          <div className="adm-form-row">
            <label className="adm-field">
              Product name
              <input
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Cotton Crewneck T-Shirt"
                required
              />
            </label>
            <label className="adm-field">
              Slug (auto-generated)
              <input
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="cotton-crewneck-t-shirt"
                required
              />
            </label>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '12px',
            }}
          >
            <label className="adm-field">
              Main category
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(Number(e.target.value))}
                disabled={mainCategories.length === 0}
              >
                {mainCategories.length === 0 ? (
                  <option value={0}>No categories available</option>
                ) : (
                  mainCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="adm-field">
              Subcategory (optional)
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={availableSubcategories.length === 0}
              >
                <option value="">
                  {availableSubcategories.length === 0 ? 'No subcategories' : 'None'}
                </option>
                {availableSubcategories.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="adm-field">
              SKU (auto-generated)
              <input
                value={sku}
                onChange={(e) => handleSkuChange(e.target.value)}
                placeholder="CC-ITEM-XXXXX"
                required
              />
            </label>

            <label className="adm-field">
              Selling price (₹)
              <input
                type="number"
                step="0.01"
                min="1"
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                required
              />
            </label>

            <label className="adm-field">
              MRP (₹)
              <input
                type="number"
                step="0.01"
                min="1"
                value={mrpRupees}
                onChange={(e) => setMrpRupees(e.target.value)}
                placeholder="Same as price"
              />
            </label>

            <label className="adm-field">
              Stock quantity
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
              />
            </label>

            <label className="adm-field">
              Weight (grams)
              <input
                type="number"
                min="1"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="Optional"
              />
            </label>
          </div>

          <div className="adm-form-row" style={{ alignItems: 'start' }}>
            <label className="adm-field">
              Description
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe key features, material, and specifications..."
                required
              />
            </label>

            <AdminImageUploader
              label="Product image (auto-compressed < 1 MB)"
              folderType="products"
              value={imagePublicId}
              previewImageUrl={imagePreviewUrl}
              onChange={setImagePublicId}
            />
          </div>

          <details style={{ fontSize: '13px', color: 'var(--muted)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--ink)' }}>
              SEO metadata (optional)
            </summary>
            <div className="adm-form-row" style={{ marginTop: '10px' }}>
              <label className="adm-field">
                SEO title
                <input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} maxLength={160} />
              </label>
              <label className="adm-field">
                SEO description
                <input value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} maxLength={320} />
              </label>
            </div>
          </details>

          <div
            style={{
              border: '1px solid var(--line)',
              borderRadius: '12px',
              padding: '14px',
              background: '#fbfdfb',
              display: 'grid',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ fontSize: '13.5px' }}>Product review (optional)</strong>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                <span>Review status:</span>
                <select
                  value={reviewActive ? 'active' : 'closed'}
                  onChange={(e) => setReviewActive(e.target.value === 'active')}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    padding: '4px 10px',
                    fontSize: '12.5px',
                    background: '#fff',
                  }}
                >
                  <option value="active">Active (Visible on storefront)</option>
                  <option value="closed">Closed (Hidden)</option>
                </select>
              </label>
            </div>

            <div className="adm-form-row">
              <label className="adm-field">
                Reviewer name
                <input
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Verified Buyer"
                  maxLength={120}
                />
              </label>
              <label className="adm-field">
                Rating
                <select value={reviewRating} onChange={(e) => setReviewRating(e.target.value)}>
                  <option value="5">5 ★ (Excellent)</option>
                  <option value="4">4 ★ (Very good)</option>
                  <option value="3">3 ★ (Good)</option>
                  <option value="2">2 ★ (Fair)</option>
                  <option value="1">1 ★ (Poor)</option>
                </select>
              </label>
            </div>

            <label className="adm-field">
              Review text
              <textarea
                rows={2}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Add a featured customer review for this product..."
                maxLength={2000}
              />
            </label>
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
              Publish as active on storefront
            </label>

            <button className="cc-btn" type="submit" disabled={busy || mainCategories.length === 0}>
              {busy ? 'Saving...' : editingId ? 'Save product changes' : 'Save product'}
            </button>
          </div>
        </form>
      </div>

      {/* Created Products Table */}
      <div className="adm-card">
        <div className="adm-card-head" style={{ flexWrap: 'wrap' }}>
          <h2>Created products ({filteredProducts.length})</h2>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} color="var(--muted)" style={{ position: 'absolute', left: '10px' }} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, SKU, or category..."
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: '8px',
                  padding: '6px 10px 6px 30px',
                  fontSize: '13px',
                  background: '#fbfdfb',
                }}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive' | 'no_image')}
              style={{
                border: '1px solid var(--line)',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '13px',
                background: '#fff',
              }}
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="no_image">Needs image</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="adm-empty">
            <Package size={30} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No matching products in TiDB.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Selling Price</th>
                  <th>MRP</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '50px',
                            height: '50px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            background: '#f4f7f4',
                            border: '1px solid var(--line)',
                            flex: '0 0 auto',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          {p.primary_image_url ? (
                            <CloudinaryImage
                              src={p.primary_image_url}
                              alt={p.name}
                              fill
                              sizes="50px"
                              style={{ objectFit: 'contain', padding: '4px' }}
                            />
                          ) : (
                            <Package size={18} color="var(--muted)" />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{p.name}</div>
                          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                            {p.sku} · /{p.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{p.category_name}</div>
                      {p.subcategory_name ? (
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                          {p.subcategory_name}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <strong>{formatINR(toPaise(Number(p.price)))}</strong>
                    </td>
                    <td>
                      <span style={{ color: 'var(--muted)' }}>{formatINR(toPaise(Number(p.mrp)))}</span>
                    </td>
                    <td>{p.stock}</td>
                    <td>
                      <span className={`adm-badge ${p.is_active === 1 ? 'green' : 'neutral'}`}>
                        {p.is_active === 1 ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <label
                          className="cc-linkbtn"
                          style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Upload size={13} />
                          <span>
                            {uploadingRowId === p.id
                              ? 'Uploading...'
                              : p.primary_image_url
                                ? 'Change image'
                                : 'Add image'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            style={{ display: 'none' }}
                            disabled={uploadingRowId === p.id}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) void handleQuickImageUpload(p.id, f);
                            }}
                          />
                        </label>
                        <button type="button" className="cc-linkbtn" onClick={() => startEdit(p)}>
                          Edit
                        </button>
                        <button type="button" className="cc-linkbtn" onClick={() => void toggleActive(p.id, p.is_active)}>
                          {p.is_active === 1 ? 'Deactivate' : 'Activate'}
                        </button>
                        {p.review_text ? (
                          <button
                            type="button"
                            className="cc-linkbtn"
                            onClick={() => void toggleReviewActive(p.id, p.review_is_active)}
                          >
                            {p.review_is_active === 1 ? 'Close review' : 'Activate review'}
                          </button>
                        ) : null}
                        <button type="button" className="cc-linkbtn" style={{ color: '#b42318' }} onClick={() => setDeleteTargetId(p.id)}>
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
        title="Delete product?"
        message="This product will be removed from your catalog and storefront."
        confirmLabel="Delete product"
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
