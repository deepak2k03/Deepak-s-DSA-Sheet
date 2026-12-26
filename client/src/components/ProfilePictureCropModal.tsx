import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import { AlertCircle, Loader2, Minus, Plus, RotateCcw, X } from 'lucide-react';

interface ProfilePictureCropModalProps {
  imageSrc: string;
  isOpen: boolean;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (croppedAreaPixels: Area) => Promise<void> | void;
}

export const ProfilePictureCropModal: React.FC<ProfilePictureCropModalProps> = ({
  imageSrc,
  isOpen,
  saving,
  error,
  onCancel,
  onSave,
}) => {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      submitLockRef.current = false;
    }
  }, [isOpen, imageSrc]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, onCancel]);

  const handleCropComplete = useCallback((_croppedArea: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleReset = () => {
    if (saving) return;
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  const adjustZoom = (delta: number) => {
    if (saving) return;
    setZoom((prev) => Math.min(3, Math.max(1, Number((prev + delta).toFixed(2)))));
  };

  const handleConfirmSave = async () => {
    if (saving || submitLockRef.current || !croppedAreaPixels) return;
    submitLockRef.current = true;
    try {
      await onSave(croppedAreaPixels);
    } finally {
      submitLockRef.current = false;
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => {
        if (!saving) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-avatar-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-xl)] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 id="crop-avatar-title" className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Edit profile picture
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Circular Crop Preview Stage */}
        <div className="p-5 space-y-4">
          <div className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden bg-slate-950 border border-[var(--border-subtle)]">
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              minZoom={1}
              maxZoom={3}
              aspect={1}
              cropShape="round"
              showGrid={false}
              restrictPosition={true}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
            />
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving || zoom <= 1}
              onClick={() => adjustZoom(-0.15)}
              aria-label="Zoom out"
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-40 transition-colors"
            >
              <Minus size={14} />
            </button>

            <input
              type="range"
              aria-label="Zoom level"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              disabled={saving}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-emerald-600 cursor-pointer h-1.5 bg-[var(--bg-surface-muted)] rounded-lg"
            />

            <button
              type="button"
              disabled={saving || zoom >= 3}
              onClick={() => adjustZoom(0.15)}
              aria-label="Zoom in"
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-40 transition-colors"
            >
              <Plus size={14} />
            </button>

            <button
              type="button"
              disabled={saving || (zoom === 1 && crop.x === 0 && crop.y === 0)}
              onClick={handleReset}
              aria-label="Reset crop"
              title="Reset position and zoom"
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-40 transition-colors"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="button-secondary !px-4 !py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !croppedAreaPixels}
            onClick={handleConfirmSave}
            className="button-primary !px-4 !py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
