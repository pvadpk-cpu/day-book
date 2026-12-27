import { useEffect, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import type { AppData } from '../types';
import { parseAndValidateBackup } from '../utils/storageUtils';

interface BackupModalProps {
  open: boolean;
  entryCount: number;
  reminderCount: number;
  onClose: () => void;
  onExportJson: () => void;
  onRestoreData: (incoming: AppData, mode: 'merge' | 'replace') => void;
}

export function BackupModal({
  open,
  entryCount,
  reminderCount,
  onClose,
  onExportJson,
  onRestoreData,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatusMessage(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        setStatusMessage({ type: 'error', text: result.error });
        return;
      }
      onRestoreData(result.data, restoreMode);
      setStatusMessage({
        type: 'success',
        text: `Restored ${result.data.entries.length} ${
          result.data.entries.length === 1 ? 'entry' : 'entries'
        } and ${result.data.reminders.length} ${
          result.data.reminders.length === 1 ? 'reminder' : 'reminders'
        } (${restoreMode === 'merge' ? 'merged with existing' : 'replaced previous data'}).`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Could not read that file. Please select a valid Daybook JSON backup.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#201E1B]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ECE7DC] pb-4">
          <div>
            <h2 id="backup-modal-title" className="font-serif text-xl font-medium text-[#201E1B]">
              Backup &amp; Restore
            </h2>
            <p className="tabular-nums mt-1 text-xs text-[#59534B]">
              Stored locally on this browser · {entryCount}{' '}
              {entryCount === 1 ? 'entry' : 'entries'} · {reminderCount}{' '}
              {reminderCount === 1 ? 'reminder' : 'reminders'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Export section */}
        <section className="mt-5">
          <h3 className="text-sm font-semibold text-[#201E1B]">Download a backup</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#59534B]">
            Save a complete JSON snapshot of all diary entries, rich text, reminders, and alerts to your device.
          </p>
          <button
            type="button"
            onClick={() => {
              onExportJson();
              setStatusMessage({
                type: 'success',
                text: 'JSON backup download started.',
              });
            }}
            className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2B4C3F] px-4 py-2 text-sm font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON backup
          </button>
        </section>

        {/* Restore section */}
        <section className="mt-6 border-t border-[#ECE7DC] pt-5">
          <h3 className="text-sm font-semibold text-[#201E1B]">Restore from JSON</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#59534B]">
            Choose how imported items should be applied to your current notebook.
          </p>

          <div className="mt-3 inline-flex rounded-lg bg-[#EFECE4] p-1">
            <button
              type="button"
              onClick={() => setRestoreMode('merge')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                restoreMode === 'merge'
                  ? 'bg-[#FCFBF8] text-[#201E1B] shadow-sm'
                  : 'text-[#59534B] hover:text-[#201E1B]'
              }`}
            >
              Merge with existing
            </button>
            <button
              type="button"
              onClick={() => setRestoreMode('replace')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                restoreMode === 'replace'
                  ? 'bg-[#FCFBF8] text-[#201E1B] shadow-sm'
                  : 'text-[#59534B] hover:text-[#201E1B]'
              }`}
            >
              Replace all data
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="sr-only"
            id="backup-file-input"
          />

          <div className="mt-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-4 py-2 text-sm font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Choose JSON file
            </button>
          </div>
        </section>

        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 rounded-lg border px-4 py-2.5 text-xs leading-relaxed ${
              statusMessage.type === 'error'
                ? 'border-[#8B2D36]/30 bg-[#8B2D36]/8 text-[#8B2D36]'
                : 'border-[#2B4C3F]/25 bg-[#2B4C3F]/8 text-[#2B4C3F]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>
    </div>
  );
}
