import React, { useState } from 'react';
import { Building2, Check, Copy, Download, FileWarning, KeyRound, Lock, Printer, ShieldCheck } from 'lucide-react';
import { UI_TEXT, pickLocalized, sanitizeCsvCell } from '../i18n.ts';
import type { ActiveView, GeneratedCabinetCode, Lang, SessionUser, SystemStatus } from '../types.ts';

interface OverviewSectionProps {
  lang: Lang;
  status: SystemStatus | null;
  user: SessionUser | null;
  onNavigate: (view: ActiveView) => void;
  onOpenLogin: () => void;
  onBootstrapSuccess: (token: string, user: SessionUser, cabinetCodes: GeneratedCabinetCode[]) => void;
  newlyGeneratedCabinet: GeneratedCabinetCode[] | null;
  onDismissCabinetSheet: () => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  lang,
  status,
  user,
  onNavigate,
  onOpenLogin,
  onBootstrapSuccess,
  newlyGeneratedCabinet,
  onDismissCabinetSheet,
}) => {
  const t = UI_TEXT[lang];
  const [imgFailed, setImgFailed] = useState(false);
  const [mayorCode, setMayorCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [setupError, setSetupError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedTestIdx, setCopiedTestIdx] = useState<number | null>(null);
  const [copiedAllTest, setCopiedAllTest] = useState(false);

  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    const trimmed = mayorCode.trim();
    if (trimmed.length < 6) {
      setSetupError(
        tr(
          'የከንቲባ ጽሕፈት ቤት ኮድ ቢያንስ 6 ፊደላት ወይም ቁጥሮች መሆን አለበት።',
          'Koodiin seensaa Waajjira Kantiibaa yoo xiqqaate qubee yookiin lakkoofsa 6 qabaachuu qaba.',
          "Mayor's Office access code must be at least 6 characters."
        )
      );
      return;
    }
    if (trimmed !== confirmCode.trim()) {
      setSetupError(
        tr(
          'ያስገቧቸው ሁለት ኮዶች አይመሳሰሉም።',
          'Koodiiwwan lamaan galchitan wal hin fakkaatan.',
          'Access codes do not match.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mayorCode: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSetupError(
          data.error ||
            tr('ማስጀመር አልተቻለም።', 'Sirnicha eegalchiisuun hin danda’amne.', 'Initialization failed.')
        );
        return;
      }
      onBootstrapSuccess(data.token, data.user, data.cabinetCodes);
      setMayorCode('');
      setConfirmCode('');
    } catch {
      setSetupError(
        tr(
          'ከሰርቨር ጋር መገናኘት አልተቻለም።',
          'Sarvarii wajjin wal qunnamuun hin danda’amne.',
          'Network error connecting to server.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const downloadCabinetCsv = (codes: GeneratedCabinetCode[]) => {
    const header = [
      tr('ተ.ቁ', 'Lakk.', 'Seat'),
      tr('የካቢኔ ዘርፍ', 'Damee Kaabinee', 'Sector Title'),
      tr('የኃላፊ ስም', 'Maqaa Itti Gaafatamaa', 'Holder Name'),
      tr('የመግቢያ ኮድ', 'Koodii Seensaa', 'Access Code'),
    ]
      .map(sanitizeCsvCell)
      .join(',');
    const lines = codes.map((c) =>
      [c.seatNumber, pickLocalized(lang, c.titleAm, c.titleOm, c.titleEn), c.holderName, c.code]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shashemene-10-cabinet-codes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyCode = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const copyTestCode = async (code: string, seatNum: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTestIdx(seatNum);
      setTimeout(() => setCopiedTestIdx(null), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const copyAllTestCodes = async (codes: Array<{ code: string }>) => {
    try {
      await navigator.clipboard.writeText(codes.map((c) => c.code).join('\n'));
      setCopiedAllTest(true);
      setTimeout(() => setCopiedAllTest(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-10">
      {/* First-Run Bootstrap Banner when not initialized */}
      {status && !status.initialized && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-emerald-800 mb-2">
              {tr(
                'የመጀመሪያ ጊዜ ማስጀመሪያ · የከንቲባ ጽሕፈት ቤት',
                'Jalqabsiisa Yeroo Jalqabaa · Waajjira Kantiibaa',
                "Initial Setup · Mayor's Office"
              )}
            </p>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">{t.setupTitle}</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{t.setupDesc}</p>

            <form onSubmit={handleBootstrap} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.mayorCodeLabel}</label>
                <input
                  type="password"
                  value={mayorCode}
                  onChange={(e) => setMayorCode(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.mayorCodeConfirmLabel}</label>
                <input
                  type="password"
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 font-mono"
                />
              </div>

              {setupError && (
                <div className="md:col-span-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                  {setupError}
                </div>
              )}

              <div className="md:col-span-2 flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{submitting ? t.loading : t.setupSubmit}</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* Newly Generated 10 Cabinet Codes Distribution Sheet */}
      {newlyGeneratedCabinet && newlyGeneratedCabinet.length > 0 && (
        <section className="bg-white border border-emerald-200 rounded-xl p-6 lg:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {tr(
                  'የ10 ካቢኔ አባላት የመግቢያ ኮዶች በተሳካ ሁኔታ ተመንጭተዋል',
                  'Koodiiwwan Seensaa Miseensota Kaabinee 10 Milkaa’inaan Maddisiifamaniiru',
                  '10 Cabinet Member Access Codes Generated'
                )}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {tr(
                  'እነዚህን ኮዶች ለ10ሩ የካቢኔ አባላት ለማከፋፈል አሁኑኑ ያውርዱ ወይም ያትሙ። ለደኅንነት ሲባል ከዚህ ገጽ ከወጡ በኋላ ሙሉ ኮዶቹ በግልጽ አይታዩም።',
                  'Koodiiwwan kunneen miseensota Kaabinee 10f raabsuuf amma buufadhaa yookiin maxxansaa. Nageenyaaf jecha fuula kana erga baatanii booda koodiin guutuun ifatti hin mul’atu.',
                  'Download or print these 10 Cabinet codes now for secure distribution. For security, plaintext codes are only shown upon generation.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
              <button
                type="button"
                onClick={() => downloadCabinetCsv(newlyGeneratedCabinet)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportCsvBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{tr('አትም', 'Maxxansi', 'Print')}</span>
              </button>
              <button
                type="button"
                onClick={onDismissCabinetSheet}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tr('ዝጋ', 'Cufi', 'Close')}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">{tr('የካቢኔ ዘርፍ', 'Damee Kaabinee', 'Cabinet Sector')}</th>
                  <th className="py-2.5 pr-4">{tr('የመግቢያ ኮድ', 'Koodii Seensaa', 'Access Code')}</th>
                  <th className="py-2.5 text-right no-print">{tr('ቅዳ', 'Garagalchi', 'Copy')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {newlyGeneratedCabinet.map((item) => (
                  <tr key={item.seatNumber} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-500">
                      {String(item.seatNumber).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {pickLocalized(lang, item.titleAm, item.titleOm, item.titleEn)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-emerald-900 font-medium">
                      {item.code}
                    </td>
                    <td className="py-2.5 text-right no-print">
                      <button
                        type="button"
                        onClick={() => copyCode(item.code, item.seatNumber)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                      >
                        {copiedIdx === item.seatNumber ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>
                          {copiedIdx === item.seatNumber
                            ? tr('ተቀድቷል', 'Garagalfameera', 'Copied')
                            : tr('ቅዳ', 'Garagalchi', 'Copy')}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-3">{t.officeSubtitle}</p>
            <h1
              className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-snug mb-4"
              style={{ textWrap: 'balance' }}
            >
              {t.heroTitle}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl mb-8">{t.heroBody}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {user?.role === 'mayor' ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('mayor')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t.navMayor}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bureaus')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  <span>{t.heroCtaBureaus}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('monthly')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>{t.heroCtaMonthly}</span>
                </button>
              </>
            ) : user?.role === 'cabinet' ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('monthly')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>{t.heroCtaMonthly}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileWarning className="w-4 h-4" />
                  <span>{t.heroCtaReport}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileWarning className="w-4 h-4" />
                  <span>{t.heroCtaReport}</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{t.signIn}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-900 border border-slate-200 rounded-xl overflow-hidden min-h-[260px] relative">
          {!imgFailed ? (
            <img
              src="/src/assets/images/shashemene_civic_hall_1795685344510.jpg"
              alt={tr(
                'የሻሸመኔ ከተማ አስተዳደር የከንቲባ ጽሕፈት ቤት ሕንፃ',
                'Gamoo Waajjira Kantiibaa Bulchiinsa Magaalaa Shaashamannee',
                "Shashemene City Administration Mayor's Office Building"
              )}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-900 to-emerald-950 text-white">
              <ShieldCheck className="w-12 h-12 text-emerald-400 mb-3" />
              <p className="text-sm font-medium">{t.brandName}</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-5">
            <p className="text-xs font-medium text-emerald-300">
              {tr('ሻሸመኔ ከተማ · ኦሮሚያ ክልል', 'Magaalaa Shaashamannee · Naannoo Oromiyaa', 'Shashemene City · Oromia')}
            </p>
            <p className="text-sm font-semibold text-white mt-0.5">
              {user
                ? pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)
                : tr(
                    'የመግቢያ ሁኔታ፡ እንግዳ (በኮድ ይግቡ)',
                    'Haala Seensaa: Keessummaa (Koodiin Seenaa)',
                    'Access Status: Guest (Sign in with code)'
                  )}
            </p>
          </div>
        </div>
      </section>

      {/* 3-Step Architecture Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">{t.howItWorksTitle}</h2>
          {!user && status?.initialized && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t.signIn}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-2">{t.step1Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.step1Body}</p>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-2">{t.step2Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.step2Body}</p>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-2">{t.step3Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.step3Body}</p>
          </div>
        </div>
      </section>

      {/* 10 Cabinet Codes Reference Card for Testing */}
      {status?.cabinetTestCodes && status.cabinetTestCodes.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {tr(
                  'የ10ሩ ካቢኔ አባላት የመግቢያ ኮዶች (ለሙከራ)',
                  'Koodiiwwan Seensaa Miseensota Kaabinee 10 (Yaaliif)',
                  '10 Cabinet Member Access Codes (For Testing)'
                )}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {tr(
                  'ሲስተሙን ለመሞከር እና ወርሃዊ ሪፖርትን ለመክፈት እነዚህን 10 የካቢኔ ኮዶች መቅዳትና መጠቀም ይችላሉ።',
                  'Sirnichaa fi baninsa gabaasa ji’aa yaaluuf koodiiwwan Kaabinee 10 kanneen garagalchitanii fayyadamuu dandeessu.',
                  'Copy and use these 10 Cabinet access codes to test Cabinet sign-in and 11-key report unlocking.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyAllTestCodes(status.cabinetTestCodes!)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
            >
              {copiedAllTest ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedAllTest
                  ? tr('ሁሉም ተቀድተዋል', 'Hundi Garagalfamaniiru', 'All 10 Copied')
                  : tr('ሁሉንም 10 ኮዶች ቅዳ', 'Koodiiwwan 10 Hunda Garagalchi', 'Copy All 10 Codes')}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-5">
            {status.cabinetTestCodes.map((cab) => (
              <div
                key={cab.seatNumber}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 truncate">
                    {pickLocalized(lang, cab.titleAm, cab.titleOm, cab.titleEn)}
                  </p>
                  <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {cab.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyTestCode(cab.code, cab.seatNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors shrink-0 cursor-pointer no-print"
                >
                  {copiedTestIdx === cab.seatNumber ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedTestIdx === cab.seatNumber
                      ? tr('ተቀድቷል', 'Garagalfameera', 'Copied')
                      : tr('ቅዳ', 'Garagalchi', 'Copy')}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
