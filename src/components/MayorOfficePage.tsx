import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileBarChart2,
  KeyRound,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PasswordChangeCard } from './PasswordChangeCard.tsx';
import { UI_TEXT, pickLocalized } from '../i18n.ts';
import type { ActiveView, Bureau, Lang, SessionUser, SystemStatus } from '../types.ts';

interface MayorOfficePageProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  status: SystemStatus | null;
  bureaus: Bureau[];
  onNavigate: (view: ActiveView) => void;
  onOpenLogin: () => void;
  onPasswordChanged?: () => void | Promise<void>;
}

export const MayorOfficePage: React.FC<MayorOfficePageProps> = ({
  lang,
  token,
  user,
  status,
  bureaus,
  onNavigate,
  onOpenLogin,
  onPasswordChanged,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  if (!user || user.role !== 'mayor') {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <Lock className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 mb-2">
          {tr(
            'የከንቲባ ጽሕፈት ቤት ገጽ (ልዩ መዳረሻ)',
            'Fuula Waajjira Kantiibaa (Seensa Addaa)',
            "Mayor's Office Console (Restricted)"
          )}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {tr(
            'ቢሮዎችን ለመመልከት፣ የሰራተኛ ኮዶችን ለማስተዳደር እና ወርሃዊ ሪፖርቶችን ለመክፈት በከንቲባ ጽሕፈት ቤት የመግቢያ ኮድ ይግቡ።',
            'Biiroowwan ilaaluuf, koodii hojjettootaa bulchuu fi gabaasa ji’aa banuuf koodii seensaa Waajjira Kantiibaan seenaa.',
            "Sign in with the Mayor's Office access code to browse municipal bureaus, manage codes, and open monthly reports."
          )}
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          <KeyRound className="w-4 h-4" />
          <span>{t.signIn}</span>
        </button>
      </div>
    );
  }

  const progress = status?.currentMonthUnlockProgress;
  const pendingResets = status?.pendingPasswordResets ?? 0;

  return (
    <div className="space-y-8">
      {/* Mayor's Office Header & Primary Action Buttons */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-emerald-800 mb-1.5">
              {tr(
                'የሻሸመኔ ከተማ አስተዳደር · የከንቲባ ጽሕፈት ቤት',
                'Bulchiinsa Magaalaa Shaashamannee · Waajjira Kantiibaa',
                "Shashemene City Administration · Mayor's Office"
              )}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {tr(
                'የከንቲባ ጽሕፈት ቤት የቁጥጥርና የሪፖርት ማዕከል',
                'Giddugala To’annoo fi Gabaasaa Waajjira Kantiibaa',
                "Mayor's Office Oversight & Reporting Hub"
              )}
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {tr(
                'የከተማ አስተዳደሩን ቢሮዎች፣ የሰራተኞች መግቢያ ኮዶችን፣ የ10 ካቢኔ አባላትን፣ የተረሱ የይለፍ ቃል ጥያቄዎችን እና ወርሃዊ የጥቆማ ሪፖርቶችን ከዚህ ገጽ ያስተዳድሩ።',
                'Biiroowwan bulchiinsa magaalichaa, koodii seensaa hojjettootaa, miseensota Kaabinee 10, gaaffiiwwan jecha iccitii dagatamee fi gabaasa eeruu ji’aa fuula kana irraa bulchaa.',
                'Manage all city bureaus, employee codes, the 10 Cabinet seats, forgotten-password requests, and consolidated monthly reports from here.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('bureaus')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>{t.heroCtaBureaus}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('monthly')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileBarChart2 className="w-4 h-4" />
              <span>{t.heroCtaMonthly}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('cabinet')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.navCabinet}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('forgot')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {t.navForgot}
                {pendingResets > 0 ? ` (${pendingResets})` : ''}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.kpiBureaus}</p>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {status ? status.bureauCount : bureaus.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {tr('በስርዓቱ የተመዘገቡ መሥሪያ ቤቶች', 'Waajjiraalee sirnicha keessatti galmaa’an', 'Registered municipal bureaus')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.kpiEmployeeCodes}</p>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {status ? status.activeEmployeeCodesCount : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {tr(
              `ጠቅላላ ሰራተኞች፡ ${status?.totalEmployees ?? 0}`,
              `Hojjettoota waliigalaa: ${status?.totalEmployees ?? 0}`,
              `Total staff: ${status?.totalEmployees ?? 0}`
            )}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.kpiMonthReports}</p>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {status ? status.reportCountCurrentMonth : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {status?.currentMonth ?? '—'} · {tr('ጠቅላላ', 'Waliigala', 'All-time')}: {status?.totalReportsAllTime ?? 0}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.kpiVaultStatus}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {progress ? `${progress.verifiedCount}/${progress.totalRequired}` : '0/11'}
            </p>
            <span className={`text-xs font-semibold ${progress?.isUnlocked ? 'text-emerald-700' : 'text-amber-700'}`}>
              {progress?.isUnlocked ? t.vaultUnlocked : t.vaultLocked}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {tr('የከንቲባ + 10 ካቢኔ ማረጋገጫ', 'Mirkaneessa Kantiibaa + Kaabinee 10', "Mayor's Office + 10 Cabinet keys")}
          </p>
        </div>
      </section>

      {/* Two Quick-Access Operational Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bureaus Summary Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {tr('የከተማ አስተዳደር ቢሮዎች ማጠቃለያ', 'Cuunfaa Biiroowwan Bulchiinsa Magaalaa', 'Municipal Bureaus Snapshot')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tr(
                    'የቢሮዎችን ሥራ፣ አገልግሎት እና የሰራተኛ ኮዶችን ይመልከቱ ወይም አዲስ ቢሮ ይጨምሩ',
                    'Hojii, tajaajila fi koodii hojjettoota biiroowwanii ilaalaa yookiin biiroo haaraa dabalaa',
                    'Inspect bureau mandates, headcounts, and employee codes'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('bureaus')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.heroCtaBureaus}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">{tr('ኮድ', 'Koodii', 'Code')}</th>
                    <th className="py-2.5 px-4">{tr('የቢሮ ስም', 'Maqaa Biiroo', 'Bureau Name')}</th>
                    <th className="py-2.5 px-4 text-right">{t.employeesLabel}</th>
                    <th className="py-2.5 px-4 text-right">{t.activeCodesLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {bureaus.slice(0, 6).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{b.code}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {b.employee_count}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-800">
                        {b.active_codes_count ?? 0}
                      </td>
                    </tr>
                  ))}
                  {bureaus.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                        {tr('እስካሁን የተመዘገበ ቢሮ የለም።', 'Biiroon galmaa’e hin jiru.', 'No bureaus registered yet.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {bureaus.length > 6 && (
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                {tr(
                  `ከ${bureaus.length} ቢሮዎች 6ቱ ታይተዋል`,
                  `Biiroowwan ${bureaus.length} keessaa 6 mul’ataniiru`,
                  `Showing 6 of ${bureaus.length} bureaus`
                )}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('bureaus')}
                className="font-medium text-emerald-800 hover:underline cursor-pointer"
              >
                {tr('ሁሉንም ቢሮዎች ክፈት', 'Biiroowwan Hunda Bani', 'View all bureaus')}
              </button>
            </div>
          )}
        </div>

        {/* Monthly Report & Governance Status Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {tr('ወርሃዊ የሪፖርት ካዝና እና የአስተዳደር ሁኔታ', 'Saanduqa Gabaasa Ji’aa fi Haala Bulchiinsaa', 'Monthly Report Vault & Governance')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tr(
                  'የዚህ ወር ጥቆማዎች ትንታኔ፣ ግራፎች እና የውሳኔ ክትትል',
                  'Xiinxala eeruu ji’a kanaa, giraafota fi hordoffii murtee',
                  'Current month analytics, charts, and case follow-up'
                )}
              </p>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              <div className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-600">
                  {tr('የከንቲባ ጽሕፈት ቤት ቁልፍ', 'Cuftuu Waajjira Kantiibaa', "Mayor's Office Key")}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    progress?.mayorVerified ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {progress?.mayorVerified ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  <span>
                    {progress?.mayorVerified
                      ? tr('ተረጋግጧል', 'Mirkanaa’eera', 'Verified')
                      : tr('በመጠባበቅ ላይ', 'Eeggachaa Jira', 'Pending')}
                  </span>
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-600">
                  {tr('የ10 ካቢኔ አባላት ፊርማ', 'Mallattoo Miseensota Kaabinee 10', '10 Cabinet Signatures')}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {progress?.verifiedCabinetSeats?.length ?? 0} / 10
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-600">
                  {tr('የተረሱ የይለፍ ቃል ጥያቄዎች', 'Gaaffiiwwan Jecha Iccitii Dagatamee', 'Pending Password Resets')}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('forgot')}
                  className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold text-slate-900 hover:text-emerald-800 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>{pendingResets}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onNavigate('monthly')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileBarChart2 className="w-4 h-4" />
              <span>{t.heroCtaMonthly}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bureaus')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>{t.heroCtaBureaus}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Inline Mayor's Office Password Change Section */}
      <PasswordChangeCard
        lang={lang}
        token={token}
        user={user}
        envMayorConfigured={Boolean(status?.envMayorConfigured)}
        collapsible
        defaultExpanded
        onSuccess={onPasswordChanged}
      />
    </div>
  );
};
