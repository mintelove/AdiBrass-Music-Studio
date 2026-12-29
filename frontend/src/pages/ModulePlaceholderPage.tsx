import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Layers } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import type { NavItemConfig } from '../types/navigation';

interface ModulePlaceholderPageProps {
  module: NavItemConfig;
}

export const ModulePlaceholderPage: React.FC<ModulePlaceholderPageProps> = ({ module }) => {
  const Icon = module.icon;

  return (
    <motion.div
      key={module.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <GlassCard glow className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-neon shadow-emerald shrink-0">
            <Icon className="h-7 w-7" />
          </div>

          <div className="space-y-2 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <Layers className="h-3 w-3" />
              {module.phaseLabel}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {module.label}
            </h2>
            <p className="text-sm text-zinc-400 max-w-2xl">{module.description}</p>
          </div>

          <Link to="/" className="studio-btn-ghost self-start sm:self-center shrink-0">
            <ArrowLeft className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {module.highlights.map((item) => (
          <GlassCard key={item} className="p-5">
            <div className="h-2 w-10 rounded-full bg-emerald-500/40 mb-3" />
            <div className="font-medium text-sm text-zinc-100">{item}</div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Module workspace placeholder — business logic will be implemented in a future phase.
            </p>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="p-8 sm:p-12 text-center border-dashed border-emerald-500/25">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-white/[0.04] border border-emerald-500/20 flex items-center justify-center text-emerald-400/70 mb-4">
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="font-display text-lg font-semibold text-white">
          {module.label} Layout Ready
        </h3>
        <p className="mt-2 text-sm text-zinc-400 max-w-md mx-auto">
          This route is protected by Admin authentication and styled to match the Adi Music
          Studio design system. Data workflows are intentionally paused until requested.
        </p>
      </GlassCard>
    </motion.div>
  );
};
