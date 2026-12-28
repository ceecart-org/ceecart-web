'use client';

import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

interface AdminImageUploaderProps {
  label: string;
  folderType: 'products' | 'categories' | 'banners' | 'offers';
  value: string;
  previewImageUrl?: string | null;
  onChange: (publicId: string) => void;
  required?: boolean;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const TARGET_MAX_BYTES = 950 * 1024; // Strictly under 1 MB

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), mimeType, quality));
}

/**
 * Compresses any uploaded image below 1 MB while preserving crisp visual clarity
 * using high-quality WebP/JPEG encoding and gentle dimension capping.
 */
async function compressImageUnder1MB(
  file: File,
  folderType: 'products' | 'categories' | 'banners',
): Promise<File> {
  const maxDimension = folderType === 'banners' ? 1920 : 1600;
  const img = await loadImageFromFile(file);

  const needsResize = img.width > maxDimension || img.height > maxDimension;
  if (file.size <= TARGET_MAX_BYTES && !needsResize) {
    return file;
  }

  let width = img.width;
  let height = img.height;
  if (needsResize) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;

  const outputMime = file.type === 'image/png' ? 'image/webp' : 'image/webp';
  const qualitySteps = [0.9, 0.85, 0.8, 0.74, 0.68];

  for (let pass = 0; pass < 3; pass++) {
    canvas.width = width;
    canvas.height = height;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, outputMime, q);
      if (blob && blob.size <= TARGET_MAX_BYTES) {
        const baseName = file.name.replace(/\.[^.]+$/, '');
        return new File([blob], `${baseName}.webp`, { type: outputMime });
      }
    }

    width = Math.max(600, Math.round(width * 0.82));
    height = Math.max(400, Math.round(height * 0.82));
  }

  const fallbackBlob = await canvasToBlob(canvas, 'image/jpeg', 0.72);
  if (fallbackBlob && fallbackBlob.size < file.size) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    return new File([fallbackBlob], `${baseName}.jpg`, { type: 'image/jpeg' });
  }
  return file;
}

export function AdminImageUploader({
  label,
  folderType,
  value,
  previewImageUrl = null,
  onChange,
  required = false,
}: AdminImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const activePreview = uploadedPreviewUrl ?? (value ? previewImageUrl : null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setError(null);
    setStatusText(null);
    if (!ALLOWED_TYPES.has(rawFile.type)) {
      setError('Only JPG, PNG, WebP, or AVIF images are allowed.');
      return;
    }

    setUploading(true);
    try {
      const isBanner = folderType === 'banners' || folderType === 'offers';
      let uploadFile = rawFile;

      if (!isBanner) {
        setStatusText('Optimizing image...');
        uploadFile = await compressImageUnder1MB(rawFile, 'products');
      }

      const maxAllowedBytes = isBanner ? 10 * 1024 * 1024 : 2 * 1024 * 1024;
      if (uploadFile.size > maxAllowedBytes) {
        setError(
          isBanner
            ? 'Banner image must be 10 MB or smaller.'
            : 'Image could not be compressed under 2 MB. Please choose a smaller image.',
        );
        setStatusText(null);
        return;
      }

      setStatusText(`Uploading (${Math.round(uploadFile.size / 1024)} KB)...`);

      const signRes = await fetch('/api/admin/cloudinary/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderType,
          mimeType: uploadFile.type,
          fileSize: uploadFile.size,
        }),
      });
      const signJson = (await signRes.json()) as {
        ok: boolean;
        data?: {
          apiKey: string;
          timestamp: number;
          signature: string;
          folder: string;
          uploadUrl: string;
        };
        error?: { message?: string };
      };

      if (!signRes.ok || !signJson.ok || !signJson.data) {
        setError(signJson.error?.message ?? 'Could not authorize image upload.');
        setStatusText(null);
        return;
      }

      const { apiKey, timestamp, signature, folder, uploadUrl } = signJson.data;
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('api_key', apiKey);
      formData.append('timestamp', String(timestamp));
      formData.append('signature', signature);
      formData.append('folder', folder);

      const uploadRes = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      });
      const uploadJson = (await uploadRes.json()) as {
        public_id?: string;
        secure_url?: string;
        error?: { message?: string };
      };

      if (!uploadRes.ok || !uploadJson.public_id) {
        setError(uploadJson.error?.message ?? 'Cloudinary upload failed.');
        setStatusText(null);
        return;
      }

      onChange(uploadJson.public_id);
      setUploadedPreviewUrl(uploadJson.secure_url ?? null);
      setStatusText(`Uploaded (${Math.round(uploadFile.size / 1024)} KB)`);
    } catch {
      setError('Error while optimizing or uploading image.');
      setStatusText(null);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="adm-field">
      <span>{label}</span>

      <div
        style={{
          border: '1px dashed #b9d2c1',
          borderRadius: '10px',
          padding: '12px',
          background: '#f8fbf8',
          display: 'grid',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => void handleFileChange(e)}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="cc-btn outline"
            style={{ padding: '7px 12px', fontSize: '13px' }}
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={15} />
            {uploading ? 'Processing...' : value ? 'Replace image' : 'Upload image'}
          </button>

          {value ? (
            <button
              type="button"
              className="cc-linkbtn"
              style={{ color: '#b42318', fontSize: '12px' }}
              onClick={() => setRemoveConfirmOpen(true)}
            >
              <X size={14} /> Remove
            </button>
          ) : (
            <span style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 500 }}>
              {folderType === 'banners' || folderType === 'offers'
                ? 'Original quality · max 10 MB'
                : 'Any size · auto-compressed below 1 MB'}
            </span>
          )}
        </div>

        {statusText ? (
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--green)' }}>
            {statusText}
          </div>
        ) : null}

        {activePreview ? (
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '110px',
              borderRadius: '8px',
              overflow: 'hidden',
              background: '#fff',
              border: '1px solid var(--line)',
            }}
          >
            <CloudinaryImage
              src={activePreview}
              alt={label}
              fill
              sizes="360px"
              style={{ objectFit: 'contain', padding: '6px' }}
            />
          </div>
        ) : null}

        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or enter existing Cloudinary public ID"
          required={required}
          style={{ fontSize: '12.5px' }}
        />
      </div>

      {error ? (
        <div className="cc-alert error" style={{ fontSize: '12.5px', padding: '8px 10px' }}>
          {error}
        </div>
      ) : null}

      <AdminConfirmModal
        open={removeConfirmOpen}
        title="Remove image?"
        message="This will clear the selected image from this form. Save changes to update the database."
        confirmLabel="Remove image"
        variant="danger"
        onConfirm={() => {
          onChange('');
          setUploadedPreviewUrl(null);
          setStatusText(null);
          setRemoveConfirmOpen(false);
        }}
        onCancel={() => setRemoveConfirmOpen(false)}
      />
    </div>
  );
}
