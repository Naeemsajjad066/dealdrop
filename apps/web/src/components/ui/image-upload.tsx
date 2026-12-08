import { useState, useRef, type ChangeEvent } from 'react';
import { Upload, X, Loader2, ImageIcon } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/cn';
import { http } from '@/api/http';

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  error?: boolean;
  disabled?: boolean;
}

export function ImageUpload({ value, onChange, error, disabled }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(value ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Invalid file type. Please upload a JPEG, PNG, GIF, or WebP image.');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File too large. Maximum size is 5MB.');
      return;
    }

    setUploadError(null);
    setUploading(true);

    try {
      // Create form data
      const formData = new FormData();
      formData.append('image', file);

      // Upload to server using the specialized upload method
      const response = await http.upload<{ imageUrl: string }>('/uploads/image', formData);

      // The API returns a path like /uploads/filename.jpg
      // We need to prepend the API base to construct the full URL
      const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
      const fullUrl = `${apiBase}${response.imageUrl}`;
      
      console.log('Upload response:', response);
      console.log('Generated image URL:', fullUrl);
      
      setPreview(fullUrl);
      onChange(fullUrl);
    } catch (err) {
      console.error('Upload failed:', err);
      setUploadError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function handleRemove() {
    setPreview(null);
    onChange('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleClick() {
    fileInputRef.current?.click();
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
        onChange={handleFileChange}
        disabled={disabled || uploading}
        className="hidden"
      />

      {preview ? (
        <div className="relative group">
          <img
            src={preview}
            alt="Preview"
            className={cn(
              'w-full max-w-xs aspect-[4/3] rounded-lg border object-cover bg-surface-subtle',
              error ? 'border-danger' : 'border-border',
            )}
            onError={() => {
              setPreview(null);
              setUploadError('Failed to load image');
            }}
          />
          <div className="absolute inset-0 bg-ink/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleClick}
              disabled={disabled || uploading}
            >
              <Upload className="h-4 w-4" />
              Change
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleRemove}
              disabled={disabled || uploading}
            >
              <X className="h-4 w-4" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          disabled={disabled || uploading}
          className={cn(
            'w-full max-w-xs aspect-[4/3] rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-colors',
            error
              ? 'border-danger bg-danger/5 hover:bg-danger/10'
              : 'border-border bg-surface-subtle hover:bg-surface-inset hover:border-border-strong',
            (disabled || uploading) && 'opacity-50 cursor-not-allowed',
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-8 w-8 text-text-muted animate-spin" />
              <span className="text-sm text-text-muted">Uploading...</span>
            </>
          ) : (
            <>
              <ImageIcon className="h-8 w-8 text-text-muted" />
              <span className="text-sm font-medium text-text">Click to upload image</span>
              <span className="text-xs text-text-subtle">JPEG, PNG, GIF, or WebP (max 5MB)</span>
            </>
          )}
        </button>
      )}

      {uploadError && (
        <p className="text-xs text-danger">{uploadError}</p>
      )}
    </div>
  );
}
