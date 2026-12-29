import React from 'react';
import { cn } from '../utils/cn';
import { usePreferences } from '../contexts/PreferencesContext';

const STYLE_MAP: Record<string, string> = {
  // Artist & Genre statuses
  Active: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300',
  Inactive: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
  Archived: 'border-amber-500/35 bg-amber-500/10 text-amber-300',

  // Project & Track statuses
  Registered: 'border-sky-400/35 bg-sky-500/12 text-sky-300',
  Planning: 'border-indigo-400/35 bg-indigo-500/12 text-indigo-300',
  'Awaiting Artist Contact': 'border-amber-400/40 bg-amber-500/12 text-amber-300',
  'Appointment Scheduled': 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  'Ready for Recording': 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Pending: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
  'In Recording': 'border-emerald-neon/45 bg-emerald-500/20 text-emerald-neon',
  'Recording Completed': 'border-teal-400/35 bg-teal-500/15 text-teal-300',
  Mixing: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
  Mastering: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
  Completed: 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200',
  Cancelled: 'border-rose-500/35 bg-rose-500/12 text-rose-300',

  // Appointment statuses
  Scheduled: 'border-sky-400/35 bg-sky-500/12 text-sky-300',
  Confirmed: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  'Artist Arrived': 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  'Recording Started': 'border-emerald-neon/50 bg-emerald-500/20 text-emerald-neon',
  Rescheduled: 'border-amber-400/40 bg-amber-500/12 text-amber-200',
  'No Show': 'border-rose-500/40 bg-rose-500/15 text-rose-300',

  // Contact statuses
  'Not Contacted': 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
  Contacted: 'border-sky-400/35 bg-sky-500/12 text-sky-300',
  'Rescheduling Requested': 'border-amber-400/40 bg-amber-500/12 text-amber-200',

  // Priority
  Normal: 'border-zinc-600/40 bg-white/[0.04] text-zinc-300',
  Urgent: 'border-rose-400/45 bg-rose-500/15 text-rose-300',

  // Types
  Single: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Album: 'border-cyan-400/35 bg-cyan-500/10 text-cyan-200',

  // Payment & Expense Statuses
  Unpaid: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
  'Partially Paid': 'border-amber-400/40 bg-amber-500/12 text-amber-300',
  Paid: 'border-emerald-400/45 bg-emerald-500/20 text-emerald-neon',
  'Partially Refunded': 'border-amber-400/40 bg-amber-500/12 text-amber-200',
  Refunded: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200',
  Voided: 'border-zinc-500/35 bg-zinc-500/10 text-zinc-400 line-through',
};

interface StatusBadgeProps {
  value: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ value, className }) => {
  const { t } = usePreferences();
  const label = t(`status.${value}`, value);

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        STYLE_MAP[value] || 'border-zinc-600/40 bg-white/5 text-zinc-300',
        className
      )}
    >
      {label}
    </span>
  );
};
