'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, HelpCircle, Image as ImageIcon, Plus } from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';
import { AdminImageUploader } from '@/components/admin/AdminImageUploader';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import {
  RedirectUrlField,
  type RedirectCategoryOption,
} from '@/components/admin/RedirectUrlField';

interface OfferItem {
  id: number;
  tag: string;
  heading: string;
  description: string;
  button_text: string;
  button_url: string;
  image_public_id: string | null;
  image_url?: string | null;
  variant: 'default' | 'accent' | 'deep';
  is_active: number;
  sort_order: number;
}

interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
}

export function ContentManager({
  initialOffers,
  initialFaqs,
  categories,
}: {
  initialOffers: OfferItem[];
  initialFaqs: FaqItem[];
  categories: RedirectCategoryOption[];
}) {
  const router = useRouter();
  const [offers, setOffers] = useState(initialOffers);
  const [faqs, setFaqs] = useState(initialFaqs);

  const offerFormRef = useRef<HTMLDivElement | null>(null);
  const [editingOfferId, setEditingOfferId] = useState<number | null>(null);
  const [tag, setTag] = useState('');
  const [heading, setHeading] = useState('');
  const [desc, setDesc] = useState('');
  const [btnText, setBtnText] = useState('');
  const [btnUrl, setBtnUrl] = useState('');
  const [imagePublicId, setImagePublicId] = useState('');
  const [variant, setVariant] = useState<'default' | 'accent' | 'deep'>('default');
  const [sortOrder, setSortOrder] = useState('0');
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerMsg, setOfferMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [faqBusy, setFaqBusy] = useState(false);
  const [faqMsg, setFaqMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const resetOfferForm = () => {
    setEditingOfferId(null);
    setTag('');
    setHeading('');
    setDesc('');
    setBtnText('');
    setBtnUrl('');
    setImagePublicId('');
    setVariant('default');
    setSortOrder('0');
  };

  const reload = async () => {
    const res = await fetch('/api/admin/content', { cache: 'no-store' });
    const json = (await res.json()) as {
      ok: boolean;
      data?: { offers: OfferItem[]; faqs: FaqItem[] };
    };
    if (json.ok && json.data) {
      setOffers(json.data.offers);
      setFaqs(json.data.faqs);
    }
    router.refresh();
  };

  const saveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imagePublicId.trim() && !heading.trim()) {
      setOfferMsg({
        type: 'error',
        text: 'Please upload a promotional banner image or enter a heading.',
      });
      return;
    }

    setOfferBusy(true);
    setOfferMsg(null);
    try {
      const payload = editingOfferId
        ? {
            id: editingOfferId,
            tag: tag.trim(),
            heading: heading.trim(),
            description: desc.trim(),
            buttonText: btnText.trim(),
            buttonUrl: btnUrl.trim(),
            imagePublicId: imagePublicId.trim() || null,
            variant,
            sortOrder: Number(sortOrder) || 0,
            isActive: true,
          }
        : {
            kind: 'offer',
            tag: tag.trim(),
            heading: heading.trim(),
            description: desc.trim(),
            buttonText: btnText.trim(),
            buttonUrl: btnUrl.trim(),
            imagePublicId: imagePublicId.trim() || null,
            variant,
            sortOrder: Number(sortOrder) || 0,
            isActive: true,
          };

      const res = await fetch('/api/admin/content', {
        method: editingOfferId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setOfferMsg({ type: 'error', text: json.error?.message ?? 'Failed to save offer.' });
        return;
      }

      const wasEdit = Boolean(editingOfferId);
      resetOfferForm();
      setOfferMsg({
        type: 'success',
        text: wasEdit ? 'Promotional offer updated.' : 'Promotional offer saved.',
      });
      await reload();
    } finally {
      setOfferBusy(false);
    }
  };

  const startEditOffer = (o: OfferItem) => {
    setEditingOfferId(o.id);
    setTag(o.tag ?? '');
    setHeading(o.heading ?? '');
    setDesc(o.description ?? '');
    setBtnText(o.button_text ?? '');
    setBtnUrl(o.button_url ?? '');
    setImagePublicId(o.image_public_id ?? '');
    setVariant(o.variant ?? 'default');
    setSortOrder(String(o.sort_order ?? 0));
    setOfferMsg(null);
    offerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    setFaqBusy(true);
    setFaqMsg(null);
    try {
      const res = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'faq',
          question,
          answer,
          isActive: true,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setFaqMsg({ type: 'error', text: json.error?.message ?? 'Failed to save FAQ.' });
        return;
      }
      setQuestion('');
      setAnswer('');
      setFaqMsg({ type: 'success', text: 'FAQ saved.' });
      await reload();
    } finally {
      setFaqBusy(false);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'offer' | 'faq'; id: number } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const removeItem = async (kind: 'offer' | 'faq', id: number) => {
    setDeleting(true);
    try {
      if (kind === 'offer' && editingOfferId === id) resetOfferForm();
      await fetch('/api/admin/content', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id }),
      });
      await reload();
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Offers &amp; FAQs</h1>
          <p>
            Manage promotional offer banners (&ldquo;More reasons to shop&rdquo;) and homepage FAQs.
          </p>
        </div>
        <span className="adm-badge neutral">
          {offers.length} offers · {faqs.length} FAQs
        </span>
      </div>

      {/* Add / Edit Promotional Offer Form */}
      <div
        ref={offerFormRef}
        className="adm-card"
        style={editingOfferId ? { borderColor: 'var(--green)', borderWidth: '2px' } : undefined}
      >
        <div className="adm-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={18} color="var(--green)" />
            <h2>{editingOfferId ? 'Edit promotional banner / offer' : 'Add promotional banner / offer'}</h2>
          </div>
          {editingOfferId ? (
            <button type="button" className="cc-linkbtn" onClick={resetOfferForm}>
              Cancel edit
            </button>
          ) : (
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
              All text fields are optional — upload a banner image or add text
            </span>
          )}
        </div>

        <form onSubmit={saveOffer} className="adm-form">
          <div className="adm-form-row" style={{ alignItems: 'start' }}>
            <AdminImageUploader
              label="Promotional banner image (optional)"
              folderType="offers"
              value={imagePublicId}
              onChange={setImagePublicId}
            />

            <div className="adm-form">
              <div className="adm-form-row">
                <label className="adm-field">
                  Tag (optional)
                  <input
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    placeholder="e.g. Featured"
                  />
                </label>
                <label className="adm-field">
                  Style variant
                  <select
                    value={variant}
                    onChange={(e) => setVariant(e.target.value as 'default' | 'accent' | 'deep')}
                  >
                    <option value="default">Default green</option>
                    <option value="accent">Accent green</option>
                    <option value="deep">Deep forest</option>
                  </select>
                </label>
              </div>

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
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Optional short promotional copy"
                />
              </label>
            </div>
          </div>

          <div className="adm-form-row" style={{ alignItems: 'start' }}>
            <div className="adm-form-row">
              <label className="adm-field">
                Button text (optional)
                <input
                  value={btnText}
                  onChange={(e) => setBtnText(e.target.value)}
                  placeholder="e.g. Shop now"
                />
              </label>

              <label className="adm-field">
                Display order
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </label>
            </div>

            <RedirectUrlField
              label="Redirect URL (optional)"
              value={btnUrl}
              onChange={setBtnUrl}
              categories={categories}
              placeholder="e.g. /shop or /categories/toys"
            />
          </div>

          {offerMsg ? <div className={`cc-alert ${offerMsg.type}`}>{offerMsg.text}</div> : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="cc-btn" type="submit" disabled={offerBusy}>
              {offerBusy
                ? 'Saving...'
                : editingOfferId
                  ? 'Save offer changes'
                  : 'Save promotional offer'}
            </button>
          </div>
        </form>
      </div>

      {/* Created Promotional Offers Table */}
      <div className="adm-card">
        <div className="adm-card-head">
          <h2>Created promotional offers ({offers.length})</h2>
        </div>

        {offers.length === 0 ? (
          <div className="adm-empty">
            <FileText size={28} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No promotional offers published yet.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Offer / Banner</th>
                  <th>Tag</th>
                  <th>Button &amp; Redirect</th>
                  <th>Order</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '88px',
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
                          {o.image_url ? (
                            <CloudinaryImage
                              src={o.image_url}
                              alt={o.heading || 'Promotional banner'}
                              fill
                              sizes="88px"
                              style={{ objectFit: 'cover' }}
                            />
                          ) : (
                            <ImageIcon size={18} color="var(--muted)" />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {o.heading.trim() ? o.heading : 'Image-only promotional banner'}
                          </div>
                          {o.image_public_id ? (
                            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                              {o.image_public_id}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td>
                      {o.tag.trim() ? (
                        <span className="adm-badge green">{o.tag}</span>
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>—</span>
                      )}
                    </td>
                    <td style={{ fontSize: '13px' }}>
                      {o.button_text.trim() || o.button_url.trim() ? (
                        <span>
                          <strong>{o.button_text || 'Banner link'}</strong> →{' '}
                          <span style={{ color: 'var(--muted)' }}>{o.button_url || '—'}</span>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>—</span>
                      )}
                    </td>
                    <td>{o.sort_order}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          type="button"
                          className="cc-linkbtn"
                          onClick={() => startEditOffer(o)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="cc-linkbtn"
                          style={{ color: '#b42318' }}
                          onClick={() => setDeleteTarget({ kind: 'offer', id: o.id })}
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

      {/* Add FAQ Form */}
      <div className="adm-card">
        <div className="adm-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HelpCircle size={18} color="var(--green)" />
            <h2>Add FAQ</h2>
          </div>
        </div>

        <form onSubmit={addFaq} className="adm-form">
          <label className="adm-field">
            Question
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. How long does delivery take?"
              required
            />
          </label>
          <label className="adm-field">
            Answer
            <textarea
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Provide a clear, helpful answer..."
              required
            />
          </label>

          {faqMsg ? <div className={`cc-alert ${faqMsg.type}`}>{faqMsg.text}</div> : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="cc-btn" type="submit" disabled={faqBusy}>
              {faqBusy ? 'Saving...' : 'Save FAQ'}
            </button>
          </div>
        </form>
      </div>

      {/* Published FAQs Table */}
      <div className="adm-card">
        <div className="adm-card-head">
          <h2>Published FAQs ({faqs.length})</h2>
        </div>

        {faqs.length === 0 ? (
          <div className="adm-empty">
            <FileText size={28} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No FAQs published yet.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Answer</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {faqs.map((f) => (
                  <tr key={f.id}>
                    <td style={{ fontWeight: 700 }}>{f.question}</td>
                    <td style={{ color: 'var(--muted)' }}>{f.answer}</td>
                    <td>
                      <button
                        type="button"
                        className="cc-linkbtn"
                        style={{ color: '#b42318' }}
                        onClick={() => setDeleteTarget({ kind: 'faq', id: f.id })}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminConfirmModal
        open={deleteTarget !== null}
        title={deleteTarget?.kind === 'offer' ? 'Delete promotional offer?' : 'Delete FAQ?'}
        message="This item will be permanently removed from the storefront."
        confirmLabel="Delete"
        variant="danger"
        busy={deleting}
        onConfirm={() => {
          if (deleteTarget) void removeItem(deleteTarget.kind, deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
