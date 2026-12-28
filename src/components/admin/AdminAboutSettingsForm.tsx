'use client';

import React, { useState } from 'react';
import type { AboutPageContent } from '@/lib/services/about-service';
import { AdminImageUploader } from '@/components/admin/AdminImageUploader';

export function AdminAboutSettingsForm({
  initialContent,
}: {
  initialContent: AboutPageContent;
}) {
  const [heroKicker, setHeroKicker] = useState(initialContent.heroKicker);
  const [heroTitle, setHeroTitle] = useState(initialContent.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(initialContent.heroSubtitle);
  const [storyHeading, setStoryHeading] = useState(initialContent.storyHeading);
  const [storyBody, setStoryBody] = useState(initialContent.storyBody);
  const [missionTitle, setMissionTitle] = useState(initialContent.missionTitle);
  const [missionBody, setMissionBody] = useState(initialContent.missionBody);
  const [visionTitle, setVisionTitle] = useState(initialContent.visionTitle);
  const [visionBody, setVisionBody] = useState(initialContent.visionBody);
  const [imagePublicId, setImagePublicId] = useState(initialContent.imagePublicId ?? '');
  const [seoTitle, setSeoTitle] = useState(initialContent.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initialContent.seoDescription);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/about', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          heroKicker,
          heroTitle,
          heroSubtitle,
          storyHeading,
          storyBody,
          missionTitle,
          missionBody,
          visionTitle,
          visionBody,
          imagePublicId: imagePublicId || null,
          seoTitle,
          seoDescription,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to save About page settings.' });
        return;
      }
      setMsg({ type: 'success', text: 'About page content and image saved.' });
    } catch {
      setMsg({ type: 'error', text: 'Network error while saving About page settings.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-card" style={{ marginTop: '20px' }}>
      <div className="adm-card-head">
        <h2>About Page &amp; Brand Story</h2>
      </div>

      <form className="adm-form" onSubmit={(e) => void handleSave(e)}>
        <div className="adm-form-row">
          <label className="adm-field">
            Hero kicker
            <input value={heroKicker} onChange={(e) => setHeroKicker(e.target.value)} required />
          </label>
          <label className="adm-field">
            Hero title
            <input value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} required />
          </label>
        </div>

        <label className="adm-field">
          Hero subtitle
          <textarea rows={2} value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} required />
        </label>

        <div className="adm-form-row" style={{ alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: '12px' }}>
            <label className="adm-field">
              Story heading
              <input value={storyHeading} onChange={(e) => setStoryHeading(e.target.value)} required />
            </label>
            <label className="adm-field">
              Brand story (use blank line between paragraphs)
              <textarea rows={5} value={storyBody} onChange={(e) => setStoryBody(e.target.value)} required />
            </label>
          </div>

          <AdminImageUploader
            label="About page showcase image (Cloudinary)"
            folderType="offers"
            value={imagePublicId}
            previewImageUrl={initialContent.imageUrl}
            onChange={setImagePublicId}
          />
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            Mission title
            <input value={missionTitle} onChange={(e) => setMissionTitle(e.target.value)} required />
          </label>
          <label className="adm-field">
            Vision title
            <input value={visionTitle} onChange={(e) => setVisionTitle(e.target.value)} required />
          </label>
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            Mission description
            <textarea rows={3} value={missionBody} onChange={(e) => setMissionBody(e.target.value)} required />
          </label>
          <label className="adm-field">
            Vision description
            <textarea rows={3} value={visionBody} onChange={(e) => setVisionBody(e.target.value)} required />
          </label>
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            SEO title
            <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={160} required />
          </label>
          <label className="adm-field">
            SEO meta description
            <input value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} maxLength={320} required />
          </label>
        </div>

        {msg ? <div className={`cc-alert ${msg.type}`}>{msg.text}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="cc-btn" type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save About page'}
          </button>
        </div>
      </form>
    </div>
  );
}
