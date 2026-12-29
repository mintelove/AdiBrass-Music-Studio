import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualDatePicker } from '../components/DualDatePicker';
import { financeService } from '../services/financeService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import {
  PAYMENT_METHODS,
  type ExpenseCategory,
  type ExpenseRecord,
  type PaymentMethod,
} from '../types/finance';

export const ExpensesPage: React.FC = () => {
  const { t, formatDate } = usePreferences();

  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editing, setEditing] = useState<ExpenseRecord | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getAddisAbabaTodayStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [voidTarget, setVoidTarget] = useState<ExpenseRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catList, expList] = await Promise.all([
        financeService.listCategories(),
        financeService.listExpenses({
          search: search.trim() || undefined,
          categoryId: catFilter || undefined,
          limit: 60,
        }),
      ]);
      setCategories(catList);
      setExpenses(expList.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [search, catFilter]);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 250);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const resetForm = () => {
    setEditing(null);
    setDescription('');
    setAmount('');
    setReferenceNumber('');
    setNotes('');
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!categoryId || !description.trim() || Number(amount) <= 0) {
      setError('Category, description, and amount (> 0) are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        categoryId,
        description: description.trim(),
        amount: Number(amount),
        expenseDate,
        paymentMethod,
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim(),
      };
      const res = editing
        ? await financeService.updateExpense(editing.expenseId, payload)
        : await financeService.createExpense(payload);
      setFeedback(res.message);
      resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setError(null);
    try {
      const res = await financeService.createCategory({ name: newCategoryName.trim() });
      setFeedback(res.message);
      setNewCategoryName('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add category.');
    }
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || voidReason.trim().length < 3) {
      setError('Please provide a void reason.');
      return;
    }
    setError(null);
    try {
      const res = await financeService.voidExpense(voidTarget.expenseId, voidReason.trim());
      setFeedback(res.message);
      setVoidTarget(null);
      setVoidReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to void expense.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('nav.expenses')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('finance.expensesSubtitle')}</p>
        </div>
        <button type="button" onClick={() => window.print()} className="studio-btn-ghost text-xs">
          <Printer className="h-4 w-4" />
          <span>{t('receipt.print')}</span>
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-neon" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
        <GlassCard className="p-6 lg:col-span-2 space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">
            {editing ? `${t('common.edit')} ${editing.expenseId}` : t('finance.addExpense')}
          </h3>
          <form onSubmit={handleSaveExpense} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="studio-input"
              >
                <option value="">{t('finance.selectCategory')}</option>
                {categories
                  .filter((c) => c.status === 'Active' || editing?.categoryId === c.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`${t('finance.amount')} (ETB) *`}
                className="studio-input"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('finance.description')}
                className="studio-input sm:col-span-2"
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="studio-input"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder={t('finance.reference')}
                className="studio-input"
              />
            </div>

            <DualDatePicker
              value={expenseDate}
              onChange={setExpenseDate}
              label={t('finance.expenseDate')}
            />

            <div className="flex justify-end gap-2">
              {editing && (
                <button type="button" onClick={resetForm} className="studio-btn-ghost">
                  {t('common.cancel')}
                </button>
              )}
              <button type="submit" disabled={saving} className="studio-btn-primary">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                <span>{editing ? t('common.save') : t('finance.addExpense')}</span>
              </button>
            </div>
          </form>
        </GlassCard>

        {/* Custom Category Form */}
        <GlassCard className="p-6 h-fit space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">
            {t('finance.addCategory')}
          </h3>
          <form onSubmit={handleAddCategory} className="space-y-3">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder={t('finance.categoryName')}
              className="studio-input text-sm"
            />
            <button type="submit" className="studio-btn-primary w-full text-xs">
              <Plus className="h-4 w-4" />
              <span>{t('finance.addCategory')}</span>
            </button>
          </form>
          <div className="pt-3 border-t border-emerald-500/15 flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
            {categories.map((c) => (
              <span
                key={c.id}
                className="rounded-full border border-emerald-500/20 bg-black/30 px-2.5 py-1 text-[11px] text-zinc-300"
              >
                {c.name}
              </span>
            ))}
          </div>
        </GlassCard>
      </div>

      {voidTarget && (
        <GlassCard className="p-5 border-rose-500/35 space-y-3 print:hidden">
          <h4 className="font-display font-semibold text-white">
            {t('finance.voidExpense')} — {voidTarget.expenseId} ({formatETB(voidTarget.amount)})
          </h4>
          <form onSubmit={handleVoid} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder={t('finance.voidReason')}
              className="studio-input flex-1 text-xs"
            />
            <button type="button" onClick={() => setVoidTarget(null)} className="studio-btn-ghost text-xs">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white min-h-[44px]"
            >
              {t('finance.confirmVoid')}
            </button>
          </form>
        </GlassCard>
      )}

      {/* Expense Table */}
      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-emerald-500/15 flex flex-col sm:flex-row gap-3 print:hidden">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${t('common.search')}...`}
              className="studio-input pl-9 text-xs"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="studio-input text-xs sm:w-52"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-neon" />
          </div>
        ) : expenses.length === 0 ? (
          <div className="p-12 text-center text-sm text-zinc-400">{t('common.noResults')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">{t('finance.description')}</th>
                  <th className="px-4 py-3 text-right">{t('finance.amount')}</th>
                  <th className="px-4 py-3">{t('finance.method')}</th>
                  <th className="px-4 py-3">{t('finance.expenseDate')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3 text-right print:hidden">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                {expenses.map((exp) => (
                  <tr key={exp.id} className={exp.status === 'Voided' ? 'opacity-55' : ''}>
                    <td className="px-4 py-3 font-mono text-xs text-emerald-300">{exp.expenseId}</td>
                    <td className="px-4 py-3 text-zinc-200">{exp.categoryName}</td>
                    <td className="px-4 py-3 text-zinc-300">
                      {exp.description}
                      {exp.voidReason && (
                        <div className="text-[10px] text-rose-300">Voided: {exp.voidReason}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-white tabular-nums whitespace-nowrap">
                      {formatETB(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400">{exp.paymentMethod}</td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {formatDate(exp.expenseDate)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={exp.status} />
                    </td>
                    <td className="px-4 py-3 text-right print:hidden">
                      {exp.status === 'Active' && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(exp);
                              setCategoryId(exp.categoryId);
                              setDescription(exp.description);
                              setAmount(String(exp.amount));
                              setExpenseDate(exp.expenseDate);
                              setPaymentMethod(exp.paymentMethod);
                              setReferenceNumber(exp.referenceNumber || '');
                              setNotes(exp.notes || '');
                            }}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoidTarget(exp)}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
