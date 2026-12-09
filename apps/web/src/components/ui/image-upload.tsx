import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/cn';
import { http } from '@/api/http';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  error?: boolean;
  disabled?: boolean;
  id?: string;
  'aria-describedby'?: string;
  className?: string;
}

export function ImageUpload({
  value,
  onChange,
  error,
  disabled,
  id,
  'aria-describedby': ariaDescribedBy,
  className,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(value || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreview(value || null);
  }, [value]);

  async function processFile(file: File) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError('Invalid file type. Please upload a JPEG, PNG, GIF, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError('File too large. Maximum size is 5MB.');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const response = await http.upload<{ imageUrl: string }>('/uploads/image', formData);
      const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
      const fullUrl = `${apiBase}${response.imageUrl}`;
      setPreview(fullUrl);
      onChange(fullUrl);
    } catch {
      setUploadError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  }

  function handleDragOver(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    if (!disabled && !uploading) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function handleRemove() {
    setPreview(null);
    setUploadError(null);
    onChange('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const uploadErrId = id ? `${id}-upload-error` : undefined;
  const describedBy = [ariaDescribedBy, uploadError ? uploadErrId : undefined]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
        onChange={handleFileChange}
        disabled={disabled || uploading}
        className="hidden"
        tabIndex={-1}
      />

      {preview ? (
        <div className="flex flex-col gap-2">
          <div className="relative w-full aspect-video rounded-[var(--radius-lg)] border border-divider overflow-hidden bg-bg-sunken">
            <img
              src={preview}
              alt="Deal preview"
              className="w-full h-full object-cover object-center"
              onError={() => {
                setPreview(null);
                setUploadError('Failed to load image preview.');
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              id={id}
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || uploading}
              aria-describedby={describedBy}
              className="flex-1 gap-1.5"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Replace
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleRemove}
              disabled={disabled || uploading}
              className="gap-1.5 text-danger hover:text-danger"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={disabled || uploading}
          aria-invalid={error || !!uploadError}
          aria-describedby={describedBy}
          className={cn(
            'w-full aspect-video rounded-[var(--radius-lg)] border-2 border-dashed',
            'flex flex-col items-center justify-center gap-1.5 px-4 text-center',
            'transition-colors duration-[var(--duration-fast)] cursor-pointer',
            'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
            isDragging
              ? 'border-accent bg-accent-tint'
              : error || uploadError
                ? 'border-danger bg-danger-subtle hover:bg-danger-subtle'
                : 'border-divider bg-bg-sunken hover:bg-surface hover:border-border-input',
            (disabled || uploading) && 'opacity-50 cursor-not-allowed',
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-6 w-6 text-ink-muted animate-spin" aria-hidden="true" />
              <span className="text-sm font-medium text-ink-muted">Uploading…</span>
            </>
          ) : (
            <>
              <ImageIcon className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              <span className="text-sm font-medium text-navy-700">
                Drop image here or click to upload
              </span>
              <span className="text-xs text-ink-muted">JPEG, PNG, GIF, or WebP · max 5 MB</span>
            </>
          )}
        </button>
      )}

      {uploadError && (
        <p id={uploadErrId} className="text-xs text-danger" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
}
