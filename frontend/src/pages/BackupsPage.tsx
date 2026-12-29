import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  History,
  Loader2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { systemService, type BackupRecordItem } from '../services/systemService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BackupsPage: React.FC = () => {
  const { t, formatDateTime } = usePreferences();

  const [backups, setBackups] = useState<BackupRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<BackupRecordItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [restoreTarget, setRestoreTarget] = useState<BackupRecordItem | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [restoring, setRestoring] = useState(false);

  const loadBackups = useCallback(async () => {
    setLoading(true);
    try {
      setBackups(await systemService.listBackups());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load backups.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await systemService.createBackup();
      setFeedback(res.message);
      await loadBackups();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Backup failed.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const msg = await systemService.deleteBackup(deleteTarget.backupId);
      setFeedback(msg);
      setDeleteTarget(null);
      await loadBackups();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget) return;
    setRestoring(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await systemService.restoreBackup(restoreTarget.backupId, confirmPhrase.trim());
      setFeedback(res.message);
      setRestoreTarget(null);
      setConfirmPhrase('');
      await loadBackups();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('backups.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('backups.subtitle')}</p>
        </div>

        <button
          type="button"
          disabled={creating}
          onClick={handleCreate}
          className="studio-btn-primary self-start sm:self-center"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <DatabaseBackup className="h-4 w-4" />
          )}
          <span>{creating ? t('backups.creating') : t('backups.createManual')}</span>
        </button>
      </div>

      <GlassCard className="p-4 border-emerald-500/25 text-xs text-zinc-300">
        <strong className="text-emerald-300">Security Guarantee:</strong> Backups use gzip-compressed
        JSON archives with SHA-256 checksums stored outside public folders. <code>.env</code> files,
        MongoDB credentials, Firebase private keys, and Admin password hashes are never included.
      </GlassCard>

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-neon shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {restoreTarget && (
        <GlassCard className="p-6 border-rose-500/45 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-rose-400 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                {t('backups.restoreTitle')} — {restoreTarget.backupId}
              </h3>
              <p className="text-xs text-rose-200 mt-1">
                Restoring may overwrite current collection data. A pre-restore safety snapshot will be
                created automatically before restoration begins.
              </p>
            </div>
          </div>

          <form onSubmit={handleRestore} className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">
                Type <strong className="font-mono text-rose-300">RESTORE_DATABASE</strong> to confirm:
              </label>
              <input
                type="text"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder="RESTORE_DATABASE"
                className="studio-input font-mono text-sm max-w-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRestoreTarget(null);
                  setConfirmPhrase('');
                }}
                className="studio-btn-ghost text-xs"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={restoring || confirmPhrase !== 'RESTORE_DATABASE'}
                className="rounded-xl bg-rose-500 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                {restoring ? t('common.loading') : t('backups.confirmRestore')}
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-neon" />
          </div>
        ) : backups.length === 0 ? (
          <div className="p-12 text-center text-sm text-zinc-400">{t('backups.empty')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Backup ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">SHA-256</th>
                  <th className="px-4 py-3">Created By</th>
                  <th className="px-4 py-3">Created At</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                {backups.map((b) => (
                  <tr key={b.id} className="hover:bg-emerald-500/[0.03]">
                    <td className="px-4 py-3 font-mono text-xs text-emerald-300">{b.backupId}</td>
                    <td className="px-4 py-3 text-xs text-zinc-300 capitalize">
                      {b.type.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-200 tabular-nums">
                      {formatBytes(b.sizeBytes)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-zinc-500">
                      {b.checksumSha256?.slice(0, 14)}…
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300">{b.createdBy}</td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {formatDateTime(b.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={systemService.downloadBackupUrl(b.backupId)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-neon hover:bg-emerald-500/10"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setRestoreTarget(b)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-amber-500/10"
                          title="Restore"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('backups.deleteTitle')}
        description={
          deleteTarget
            ? `Permanently delete backup archive ${deleteTarget.backupId}?`
            : ''
        }
        confirmLabel={t('common.delete')}
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
