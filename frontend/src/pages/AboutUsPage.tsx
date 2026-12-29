import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  Code2,
  Compass,
  Cpu,
  HeartHandshake,
  Layers,
  Lightbulb,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  Zap,
} from 'lucide-react';
import { cn } from '../utils/cn';
import { MaMAppStudioLogo } from '../components/MaMAppStudioLogo';

interface AboutUsPageProps {
  /** Rendered full-screen without DashboardLayout when visited directly while signed out */
  standalone?: boolean;
}

const COMPANY_EMAIL = 'mamappstudio00@gmail.com';
const COMPANY_PHONE = '0916733489';

const CORE_VALUES = [
  {
    title: 'Innovation',
    description: 'Turning bold ideas into intelligent, future-ready digital solutions.',
    icon: Lightbulb,
  },
  {
    title: 'Excellence',
    description: 'Crafting high-quality, resilient software down to every interaction.',
    icon: Award,
  },
  {
    title: 'Integrity',
    description: 'Building trust through honest work, security, and dependability.',
    icon: ShieldCheck,
  },
  {
    title: 'Creativity',
    description: 'Blending thoughtful design with strategic engineering to stand apart.',
    icon: Sparkles,
  },
  {
    title: 'Customer Satisfaction',
    description: 'Putting real user needs and measurable impact at the center of every build.',
    icon: HeartHandshake,
  },
  {
    title: 'Continuous Improvement',
    description: 'Evolving constantly with modern technology and sharper engineering.',
    icon: RefreshCw,
  },
] as const;

const FOCUS_PILLARS = [
  { label: 'Business Management Systems', icon: Layers },
  { label: 'Mobile Applications', icon: Zap },
  { label: 'Custom Software', icon: Code2 },
  { label: 'Digital Platforms', icon: Cpu },
] as const;

const CIRCUIT_PARTICLES = [
  { top: '12%', left: '8%', size: 4, delay: '0s', duration: '6.5s' },
  { top: '24%', right: '10%', size: 5, delay: '1.1s', duration: '7.4s' },
  { top: '42%', left: '5%', size: 3, delay: '0.6s', duration: '5.8s' },
  { top: '58%', right: '7%', size: 4, delay: '1.8s', duration: '8.1s' },
  { top: '76%', left: '12%', size: 5, delay: '0.9s', duration: '7.2s' },
  { top: '86%', right: '15%', size: 3, delay: '2.2s', duration: '6.2s' },
  { top: '18%', left: '48%', size: 3, delay: '1.4s', duration: '7.8s' },
  { top: '68%', left: '54%', size: 4, delay: '0.3s', duration: '6.9s' },
] as const;

export const AboutUsPage: React.FC<AboutUsPageProps> = ({ standalone = false }) => {
  const prefersReducedMotion = useReducedMotion();
  const currentYear = new Date().getFullYear();

  const reveal = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.15 },
          transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <div
      data-testid="about-us-page"
      className={cn(
        'mam-about-root relative w-full overflow-x-clip text-zinc-100',
        standalone
          ? 'min-h-dvh bg-[#000000]'
          : 'rounded-3xl border border-[#00ff55]/20 bg-[#000000] shadow-[0_24px_70px_rgba(0,0,0,0.75)]'
      )}
    >
      {/* Subtle Digital Circuit & Ambient Green Lighting Background */}
      <div className="mam-circuit-bg pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="mam-ambient-orb mam-ambient-orb-top" />
        <div className="mam-ambient-orb mam-ambient-orb-mid" />
        <div className="mam-ambient-orb mam-ambient-orb-bottom" />

        {/* Subtle glowing circuit traces */}
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.14]"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          viewBox="0 0 1200 1000"
        >
          <defs>
            <linearGradient id="mamCircuitLine" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00ff55" stopOpacity="0" />
              <stop offset="50%" stopColor="#22ff66" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#00ff55" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 160 H260 L300 200 H520" stroke="url(#mamCircuitLine)" strokeWidth="1.2" fill="none" />
          <path d="M1200 220 H940 L900 180 H680" stroke="url(#mamCircuitLine)" strokeWidth="1.2" fill="none" />
          <path d="M0 520 H180 L220 480 H420" stroke="url(#mamCircuitLine)" strokeWidth="1" fill="none" />
          <path d="M1200 620 H980 L940 660 H740" stroke="url(#mamCircuitLine)" strokeWidth="1" fill="none" />
          <path d="M100 840 H380 L420 800 H640" stroke="url(#mamCircuitLine)" strokeWidth="1" fill="none" />
          <circle cx="520" cy="200" r="3.5" fill="#22ff66" />
          <circle cx="680" cy="180" r="3.5" fill="#22ff66" />
          <circle cx="420" cy="480" r="3" fill="#22ff66" />
          <circle cx="740" cy="660" r="3" fill="#22ff66" />
          <circle cx="640" cy="800" r="3" fill="#22ff66" />
        </svg>

        {/* Floating glowing particles */}
        {CIRCUIT_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="mam-particle"
            style={{
              top: p.top,
              left: 'left' in p ? p.left : undefined,
              right: 'right' in p ? p.right : undefined,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>

      {/* Standalone header for direct unauthenticated URL visits */}
      {standalone && (
        <header className="relative z-20 sticky top-0 border-b border-[#00ff55]/18 bg-black/80 backdrop-blur-xl safe-top safe-x">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#00ff55]/30 bg-[#00ff55]/10 px-3 py-2 text-xs sm:text-sm font-medium text-[#9effbe] hover:bg-[#00ff55]/20 hover:border-[#00ff55]/55 transition-all min-h-[38px]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">Back to Studio</span>
            </Link>
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-display font-semibold tracking-wide text-white truncate">
              <MaMAppStudioLogo size="xs" glow />
              <span>
                MaM <span className="text-[#22ff66]">App Studio</span>
              </span>
            </div>
          </div>
        </header>
      )}

      {/* Page Content Container */}
      <div
        className={cn(
          'relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10 sm:space-y-14',
          standalone ? 'py-10 sm:py-16 safe-bottom safe-x' : 'py-8 sm:py-12'
        )}
      >
        {/* 1. HERO SECTION */}
        <section className="text-center flex flex-col items-center pt-2 sm:pt-4">
          {/* Official Circular Glowing MaM App Studio Logo */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="mb-6 sm:mb-8 flex items-center justify-center"
          >
            <MaMAppStudioLogo size="xl" glow testId="mam-official-logo" />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="space-y-3 sm:space-y-4 max-w-3xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00ff55]/35 bg-[#00ff55]/10 px-3.5 py-1 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-[#7dffaa]">
              <Code2 className="h-3.5 w-3.5 shrink-0" />
              <span>Software &amp; Digital Innovation</span>
            </div>

            <h1 className="font-display font-extrabold tracking-tight text-white text-3xl min-[375px]:text-4xl sm:text-5xl md:text-6xl leading-[1.08] break-words">
              MaM <span className="text-[#22ff66] drop-shadow-[0_0_24px_rgba(34,255,102,0.5)]">App Studio</span>
            </h1>

            <p className="text-base sm:text-xl md:text-2xl font-medium text-[#b8ffd0] leading-relaxed px-1">
              Your Vision. Our Innovation. Limitless Possibilities.
            </p>

            {/* Quick Hero Contact CTAs */}
            <div className="pt-3 flex flex-col min-[414px]:flex-row items-stretch min-[414px]:items-center justify-center gap-3 w-full max-w-md mx-auto">
              <a
                href={`tel:${COMPANY_PHONE}`}
                className="mam-cta-green inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold min-h-[46px] flex-1"
              >
                <Phone className="h-4 w-4 shrink-0" />
                <span>Call Us</span>
              </a>
              <a
                href={`mailto:${COMPANY_EMAIL}`}
                className="mam-cta-outline inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold min-h-[46px] flex-1"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>Email Us</span>
              </a>
            </div>
          </motion.div>

          {/* Subtle expertise pills */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-7 sm:mt-9 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-3xl"
          >
            {FOCUS_PILLARS.map(({ label, icon: Icon }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] sm:text-xs text-zinc-200"
              >
                <Icon className="h-3.5 w-3.5 text-[#22ff66] shrink-0" />
                <span>{label}</span>
              </span>
            ))}
          </motion.div>
        </section>

        {/* 2. COMPANY INTRODUCTION & ABSTRACT */}
        <motion.section {...reveal(0.04)}>
          <div className="mam-neon-card rounded-3xl p-5 sm:p-8 lg:p-10 space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-[#00ff55]/14 border border-[#00ff55]/35 flex items-center justify-center text-[#22ff66] shrink-0">
                <Cpu className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
                  About MaM App Studio
                </h2>
                <p className="text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[#66ff99]/80">
                  Company Abstract
                </p>
              </div>
            </div>

            <div className="space-y-4 text-sm sm:text-base text-zinc-200/95 leading-relaxed">
              <p className="font-semibold text-[#a6ffc5]">
                MaM App Studio — Your Vision. Our Innovation. Limitless Possibilities.
              </p>
              <p>
                MaM App Studio is a forward-thinking software development and digital innovation
                company dedicated to transforming ideas into powerful, intelligent, and
                user-centered digital solutions.
              </p>
              <p>
                Founded by Mintesnot Milkias, MaM App Studio combines creativity, technology, and
                strategic thinking to develop modern applications that solve real-world problems,
                simplify complex processes, and empower businesses and individuals to achieve more.
              </p>
              <p>
                We specialize in designing and developing innovative software solutions, including
                business management systems, mobile applications, custom software, and digital
                platforms. We are committed to delivering technology that is practical, reliable,
                secure, scalable, and built for the future.
              </p>
              <p>
                At MaM App Studio, we believe every great idea deserves the right technology to
                bring it to life. Our mission is to bridge the gap between imagination and reality
                through smart, creative, and impactful software solutions.
              </p>
            </div>
          </div>
        </motion.section>

        {/* 3. MISSION & VISION CARDS */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <motion.div {...reveal(0.05)} className="mam-neon-card rounded-3xl p-5 sm:p-7 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#00ff55]/15 border border-[#00ff55]/40 flex items-center justify-center text-[#22ff66] shadow-[0_0_20px_rgba(0,255,85,0.2)] shrink-0">
                <Target className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Our Mission
              </h2>
            </div>
            <p className="text-sm sm:text-base text-zinc-200/95 leading-relaxed">
              To empower businesses and individuals through accessible, innovative, and
              high-quality digital solutions that make everyday operations smarter, easier, and
              more efficient.
            </p>
          </motion.div>

          <motion.div {...reveal(0.1)} className="mam-neon-card rounded-3xl p-5 sm:p-7 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#00ff55]/15 border border-[#00ff55]/40 flex items-center justify-center text-[#22ff66] shadow-[0_0_20px_rgba(0,255,85,0.2)] shrink-0">
                <Compass className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Our Vision
              </h2>
            </div>
            <p className="text-sm sm:text-base text-zinc-200/95 leading-relaxed">
              To become a trusted leader in digital innovation, recognized for creating
              transformative technology that inspires progress and connects people with new
              possibilities.
            </p>
          </motion.div>
        </section>

        {/* 4. CORE VALUES SECTION */}
        <motion.section {...reveal(0.06)} className="space-y-5 sm:space-y-6">
          <div className="text-center space-y-2">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#22ff66]">
              What Drives Us
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Our Core Values
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {CORE_VALUES.map(({ title, description, icon: Icon }) => (
              <div
                key={title}
                className="mam-neon-card rounded-2xl p-5 space-y-3 group"
              >
                <div className="h-10 w-10 rounded-xl bg-[#00ff55]/12 border border-[#00ff55]/35 flex items-center justify-center text-[#22ff66] group-hover:shadow-[0_0_22px_rgba(34,255,102,0.35)] transition-shadow shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-white">
                  {title}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* 5. FOUNDER & CEO PROFILE */}
        <motion.section {...reveal(0.06)}>
          <div className="mam-neon-card rounded-3xl p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-7 text-center sm:text-left">
              <div className="relative shrink-0">
                <div
                  className="absolute -inset-2 rounded-full bg-[#00ff55]/20 blur-xl"
                  aria-hidden="true"
                />
                <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full border-2 border-[#00ff55]/55 bg-gradient-to-br from-[#06240f] via-[#041108] to-black flex items-center justify-center shadow-[0_0_32px_rgba(0,255,85,0.28)]">
                  <UserCheck className="h-11 w-11 sm:h-12 sm:w-12 text-[#22ff66]" />
                </div>
              </div>

              <div className="space-y-2.5 min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff55]/35 bg-[#00ff55]/10 px-3 py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#7dffaa]">
                  Leadership
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
                  Mintesnot Milkias
                </h2>
                <p className="text-sm sm:text-base font-semibold text-[#22ff66]">
                  Founder &amp; CEO — MaM App Studio
                </p>
                <p className="text-sm text-zinc-300 leading-relaxed max-w-2xl">
                  Leading MaM App Studio with a blend of creativity, technology, and strategic
                  thinking to craft practical, reliable, secure, and scalable digital solutions
                  that solve real-world problems and empower businesses and individuals.
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* 6. CONTACT INFORMATION SECTION */}
        <motion.section {...reveal(0.06)}>
          <div className="mam-neon-card rounded-3xl p-6 sm:p-8 lg:p-10 space-y-6">
            <div className="text-center space-y-2">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#22ff66]">
                Get In Touch
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Contact MaM App Studio
              </h2>
              <p className="text-sm text-zinc-300 max-w-xl mx-auto">
                Have an idea or project in mind? Reach out directly to turn your vision into
                reality.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Phone Card */}
              <div className="rounded-2xl border border-[#00ff55]/25 bg-black/60 p-4 sm:p-5 flex flex-col gap-4 justify-between">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 min-w-0">
                  <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-[#00ff55]/15 border border-[#00ff55]/35 flex items-center justify-center text-[#22ff66] shrink-0">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Phone
                    </div>
                    <a
                      href={`tel:${COMPANY_PHONE}`}
                      className="block text-base min-[360px]:text-lg sm:text-xl font-bold text-white hover:text-[#22ff66] transition-colors tabular-nums whitespace-nowrap"
                    >
                      {COMPANY_PHONE}
                    </a>
                  </div>
                </div>
                <a
                  href={`tel:${COMPANY_PHONE}`}
                  className="mam-cta-green w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold min-h-[46px]"
                >
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>Call Us</span>
                </a>
              </div>

              {/* Email Card */}
              <div className="rounded-2xl border border-[#00ff55]/25 bg-black/60 p-4 sm:p-5 flex flex-col gap-4 justify-between">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 min-w-0">
                  <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-[#00ff55]/15 border border-[#00ff55]/35 flex items-center justify-center text-[#22ff66] shrink-0">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 w-full flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Email
                    </div>
                    <a
                      href={`mailto:${COMPANY_EMAIL}`}
                      className="block text-[12.5px] min-[360px]:text-sm sm:text-base font-bold text-white hover:text-[#22ff66] transition-colors whitespace-nowrap overflow-hidden text-ellipsis"
                      title={COMPANY_EMAIL}
                    >
                      {COMPANY_EMAIL}
                    </a>
                  </div>
                </div>
                <a
                  href={`mailto:${COMPANY_EMAIL}`}
                  className="mam-cta-outline w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold min-h-[46px]"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>Email Us</span>
                </a>
              </div>
            </div>
          </div>
        </motion.section>

        {/* 7. CLOSING SECTION */}
        <motion.section {...reveal(0.05)} className="text-center space-y-4 pt-2 pb-4">
          <div
            className="mx-auto h-px w-full max-w-md bg-gradient-to-r from-transparent via-[#00ff55]/70 to-transparent shadow-[0_0_18px_rgba(0,255,85,0.55)]"
            aria-hidden="true"
          />
          <p className="font-display text-lg sm:text-2xl font-bold text-white px-2">
            Your Vision. <span className="text-[#22ff66]">Our Innovation.</span> Limitless Possibilities.
          </p>
          <p className="text-xs sm:text-sm text-zinc-400">
            © {currentYear} MaM App Studio. All rights reserved.
          </p>
        </motion.section>
      </div>
    </div>
  );
};

export default AboutUsPage;
