import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Lock,
  Printer,
  Save,
  Search,
  ShieldAlert,
  Unlock,
  X,
} from 'lucide-react';
import { MonthlyAnalyticsCharts } from './MonthlyAnalyticsCharts.tsx';
import { PasswordChangeCard } from './PasswordChangeCard.tsx';
import {
  REPORT_CATEGORIES,
  UI_TEXT,
  formatEtb,
  getCorruptionTypeLabel,
  getReportCategoryLabel,
  pickLocalized,
  sanitizeCsvCell,
} from '../i18n.ts';
import type {
  CabinetSeat,
  CorruptionReportRecord,
  Lang,
  MonthOption,
  MonthlyReportResponse,
  ReportCategory,
  ReviewStatus,
  SessionUser,
} from '../types.ts';

interface MonthlyReportVaultProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  currentMonth: string;
  sessionExpiredNotice?: boolean;
  onOpenLogin: () => void;
  onVaultChanged: () => Promise<void>;
  onSessionExpired?: (isCabinetTimeout?: boolean) => void;
}

export const MonthlyReportVault: React.FC<MonthlyReportVaultProps> = ({
  lang,
  token,
  user,
  currentMonth,
  sessionExpiredNotice = false,
  onOpenLogin,
  onVaultChanged,
  onSessionExpired,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const canAccess = user?.role === 'mayor' || user?.role === 'cabinet';
  const isMayor = user?.role === 'mayor';

  const [months, setMonths] = useState<MonthOption[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth || '2026-11');
  const [cabinetSeats, setCabinetSeats] = useState<CabinetSeat[]>([]);
  const [reportData, setReportData] = useState<MonthlyReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unlockFeedback, setUnlockFeedback] = useState('');

  // Code entry states
  const [singleCode, setSingleCode] = useState('');
  const [batchCodes, setBatchCodes] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Filters for unlocked view
  const [searchTerm, setSearchTerm] = useState('');
  const [bureauFilter, setBureauFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ReportCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReviewStatus>('ALL');
  const [dateFilter, setDateFilter] = useState('');

  // Mayor case review state
  const [statusDrafts, setStatusDrafts] = useState<Record<number, ReviewStatus>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [savingCaseId, setSavingCaseId] = useState<number | null>(null);
  const [savedCaseId, setSavedCaseId] = useState<number | null>(null);

  const fetchMonthsAndCabinet = async () => {
    if (!token || !canAccess) return;
    try {
      const [mRes, cRes] = await Promise.all([
        fetch('/api/monthly-reports/months', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/cabinet', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (mRes.status === 401 || cRes.status === 401) {
        const errPayload = mRes.status === 401 ? await mRes.json().catch(() => ({})) : await cRes.json().catch(() => ({}));
        setReportData(null);
        setMonths([]);
        setCabinetSeats([]);
        onSessionExpired?.(errPayload?.error === 'CABINET_SESSION_EXPIRED');
        return;
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setMonths(mData.months || []);
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        setCabinetSeats(cData.cabinet || []);
      }
    } catch {
      // ignore
    }
  };

  const fetchMonthDetail = async (month: string) => {
    if (!token || !canAccess) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/monthly-reports/${month}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.status === 401) {
        setReportData(null);
        onSessionExpired?.(data?.error === 'CABINET_SESSION_EXPIRED');
        return;
      }
      if (!res.ok) {
        setError(data.error || tr('ሪፖርቱን ማምጣት አልተቻለም።', 'Gabaasicha fiduun hin danda’amne.', 'Failed to load monthly report'));
        return;
      }
      setReportData(data);
    } catch {
      setError(tr('ሪፖርቱን ማምጣት አልተቻለም።', 'Gabaasicha fiduun hin danda’amne.', 'Network error loading monthly report.'));
    } finally {
      setLoading(false);
    }
  };

  const lastVaultInteractionRef = useRef<number>(Date.now());

  useEffect(() => {
    if (canAccess && token) {
      fetchMonthsAndCabinet();
      fetchMonthDetail(selectedMonth);
    } else {
      setReportData(null);
      setMonths([]);
      setCabinetSeats([]);
      setUnlockFeedback('');
    }
  }, [canAccess, token, selectedMonth]);

  useEffect(() => {
    if (!canAccess || !token || !reportData?.unlocked) return;

    lastVaultInteractionRef.current = Date.now();
    const VAULT_IDLE_LIMIT_MS = 2 * 60 * 60 * 1000;

    const checkVaultExpiry = () => {
      if (Date.now() - lastVaultInteractionRef.current >= VAULT_IDLE_LIMIT_MS) {
        fetchMonthDetail(selectedMonth);
        onVaultChanged().catch(() => {});
        return true;
      }
      return false;
    };

    const touchVault = () => {
      if (checkVaultExpiry()) return;
      lastVaultInteractionRef.current = Date.now();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkVaultExpiry();
      }
    };

    window.addEventListener('pointerdown', touchVault, { passive: true });
    window.addEventListener('keydown', touchVault);
    window.addEventListener('scroll', touchVault, { passive: true });
    window.addEventListener('focus', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(checkVaultExpiry, 30000);

    return () => {
      window.removeEventListener('pointerdown', touchVault);
      window.removeEventListener('keydown', touchVault);
      window.removeEventListener('scroll', touchVault);
      window.removeEventListener('focus', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, [canAccess, token, reportData?.unlocked, selectedMonth]);

  const handleSingleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !singleCode.trim()) return;
    setError('');
    setUnlockFeedback('');
    setVerifying(true);
    try {
      const res = await fetch(`/api/monthly-reports/${selectedMonth}/unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ accessCode: singleCode.trim() }),
      });
      const data = await res.json();
      if (res.status === 401 && (data?.error === 'CABINET_SESSION_EXPIRED' || data?.error === 'Session expired' || data?.error === 'Authentication required')) {
        setReportData(null);
        onSessionExpired?.(data?.error === 'CABINET_SESSION_EXPIRED');
        return;
      }
      if (!res.ok) {
        setError(
          tr(
            'ያስገቡት ኮድ የከንቲባ ጽሕፈት ቤት ወይም የካቢኔ ኮድ አይደለም።',
            'Koodiin galchitan koodii Waajjira Kantiibaa yookiin Kaabinee miti.',
            data.error || 'Code did not match Mayor or Cabinet credentials.'
          )
        );
        return;
      }
      setSingleCode('');
      const verifiedLabels = (data.verified || [])
        .map((v: { labelAm: string; labelOm: string; labelEn: string }) =>
          pickLocalized(lang, v.labelAm, v.labelOm, v.labelEn)
        )
        .join(', ');
      setUnlockFeedback(
        tr(
          `ማረጋገጫ ተቀባይነት አግኝቷል፡ ${verifiedLabels}`,
          `Mirkaneessuun milkaa’eera: ${verifiedLabels}`,
          `Verified: ${verifiedLabels}`
        )
      );
      await Promise.all([fetchMonthDetail(selectedMonth), fetchMonthsAndCabinet(), onVaultChanged()]);
    } catch {
      setError(tr('ማረጋገጥ አልተቻለም።', 'Mirkaneessuun hin danda’amne.', 'Failed to verify code.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleBatchUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const list = batchCodes
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) return;

    setError('');
    setUnlockFeedback('');
    setVerifying(true);
    try {
      const res = await fetch(`/api/monthly-reports/${selectedMonth}/unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ accessCodes: list }),
      });
      const data = await res.json();
      if (res.status === 401 && (data?.error === 'CABINET_SESSION_EXPIRED' || data?.error === 'Session expired' || data?.error === 'Authentication required')) {
        setReportData(null);
        onSessionExpired?.(data?.error === 'CABINET_SESSION_EXPIRED');
        return;
      }
      if (!res.ok) {
        setError(
          tr(
            'ከገቡት ኮዶች ውስጥ አንዱም የከንቲባ ወይም የካቢኔ ኮድ ጋር አልተዛመደም።',
            'Koodiiwwan galan keessaa tokkollee koodii Kantiibaa yookiin Kaabinee wajjin wal hin simne.',
            data.error || 'No valid codes matched.'
          )
        );
        return;
      }
      setBatchCodes('');
      const count = data.verified?.length ?? 0;
      const rejected = data.rejectedCount ?? 0;
      setUnlockFeedback(
        tr(
          `${count} ኮዶች በተሳካ ሁኔታ ተረጋግጠዋል${rejected > 0 ? ` (${rejected} ያልተዛመዱ)` : ''}።`,
          `Koodiiwwan ${count} milkaa’inaan mirkanaa’aniiru${rejected > 0 ? ` (${rejected} kan wal hin simne)` : ''}.`,
          `Verified ${count} code(s)${rejected > 0 ? ` (${rejected} unmatched)` : ''}.`
        )
      );
      await Promise.all([fetchMonthDetail(selectedMonth), fetchMonthsAndCabinet(), onVaultChanged()]);
    } catch {
      setError(tr('ኮዶችን ማረጋገጥ አልተቻለም።', 'Koodiiwwan mirkaneessuun hin danda’amne.', 'Failed to verify batch codes.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleRelock = async () => {
    if (!token || !isMayor) return;
    setError('');
    try {
      const res = await fetch(`/api/monthly-reports/${selectedMonth}/lock`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setUnlockFeedback('');
        await Promise.all([fetchMonthDetail(selectedMonth), fetchMonthsAndCabinet(), onVaultChanged()]);
      }
    } catch {
      setError(tr('ሪፖርቱን መቆለፍ አልተቻለም።', 'Gabaasicha cufuun hin danda’amne.', 'Failed to lock report.'));
    }
  };

  const getReviewStatusLabel = (status: ReviewStatus | string | undefined) => {
    switch (status) {
      case 'investigating':
        return tr('በምርመራ ላይ', 'Qorannoo Irra Jira', 'Under Investigation');
      case 'action_taken':
        return tr('እርምጃ ተወስዷል', 'Tarkaanfiin Fudhatameera', 'Action Taken');
      case 'closed':
        return tr('ተዘግቷል', 'Cufameera', 'Closed');
      default:
        return tr('አዲስ / ያልታየ', 'Haaraa / Hin Ilaalamin', 'New / Unreviewed');
    }
  };

  const handleSaveCaseReview = async (r: CorruptionReportRecord) => {
    if (!token || !isMayor) return;
    const nextStatus: ReviewStatus = statusDrafts[r.id] || r.review_status || 'new';
    const nextNote: string = noteDrafts[r.id] !== undefined ? noteDrafts[r.id] : r.mayor_note || '';
    setSavingCaseId(r.id);
    setError('');
    try {
      const res = await fetch(`/api/monthly-reports/cases/${r.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reviewStatus: nextStatus, mayorNote: nextNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ሁኔታውን ማስቀመጥ አልተቻለም።', 'Haala olkaa’uun hin danda’amne.', 'Failed to update case status.'));
        return;
      }
      setSavedCaseId(r.id);
      setTimeout(() => setSavedCaseId((prev) => (prev === r.id ? null : prev)), 2500);
      await fetchMonthDetail(selectedMonth);
    } catch {
      setError(tr('ከሰርቨር ጋር መገናኘት አልተቻለም።', 'Sarvarii wajjin wal qunnamuun hin danda’amne.', 'Network error.'));
    } finally {
      setSavingCaseId(null);
    }
  };

  const downloadMonthlyCsv = () => {
    if (!reportData?.unlocked || !reportData.reports) return;
    const header = [
      tr('የደረሰኝ ቁጥር', 'Lakk. Nagahee', 'Receipt ID'),
      tr('ወር', 'Ji’a', 'Month'),
      tr('የጥቆማ ዘርፍ', 'Kutaa Eeruu', 'Category'),
      tr('የቢሮ ኮድ', 'Koodii Biiroo', 'Bureau Code'),
      tr('የቢሮ ስም', 'Maqaa Biiroo', 'Bureau Name'),
      tr('የሚመለከተው ሰራተኛ / ርዕስ', 'Hojjetaa / Mata Duree', 'Subject / Suspect'),
      tr('የሰራተኛው የሥራ ድርሻ', 'Gahee Hojii Hojjetaa', 'Job Role'),
      tr('ዝርዝር አይነት', 'Gosa Bal’aa', 'Sub-Type'),
      tr('የገንዘብ መጠን', 'Hanga Maallaqaa', 'Amount (ETB)'),
      tr('የአቀራረብ ሁኔታ', 'Haala Eeruu', 'Disclosure Mode'),
      tr('የጠቋሚ ስም', 'Maqaa Eeraa', 'Reporter Name'),
      tr('ዝርዝር ሁኔታ / ክፍተት', 'Haala / Qaawwaa', 'Details / Loophole'),
      tr('የቀረበ መፍትሄ / ማሻሻያ', 'Furmaata / Fooyya’iinsa', 'Proposed Solution / Fix'),
      tr('የክትትል ሁኔታ', 'Haala Hordoffii', 'Review Status'),
      tr('የከንቲባ ጽሕፈት ቤት ውሳኔ', 'Yaada Waajjira Kantiibaa', "Mayor's Note"),
      tr('የተከሰተበት ቀን እና ሰዓት', 'Guyyaa fi Sa’aatii Ta’ee', 'Incident Date & Time'),
      tr('የቀረበበት ሰዓት', 'Yeroo Dhiyaate', 'Submitted At'),
    ]
      .map(sanitizeCsvCell)
      .join(',');

    const rows = reportData.reports.map((r) =>
      [
        r.receipt_id,
        r.report_month,
        getReportCategoryLabel(r.report_category, lang),
        r.bureau_code,
        pickLocalized(lang, r.bureau_name_am, r.bureau_name_om, r.bureau_name_en),
        r.suspect_name,
        r.suspect_role || '',
        getCorruptionTypeLabel(r.corruption_type, lang),
        r.amount_etb,
        r.is_anonymous ? tr('በስውር', 'Iccitiidhaan', 'Anonymous') : tr('በስም', 'Maqaadhaan', 'Named'),
        r.is_anonymous ? tr('የተደበቀ', 'Dhokfameera', 'Withheld') : r.reporter_name || '',
        r.loophole_gap,
        r.proposed_solution,
        getReviewStatusLabel(r.review_status),
        r.mayor_note || '',
        (r.incident_datetime || '').replace('T', ' '),
        r.created_at,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shashemene-monthly-report-${reportData.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!canAccess) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <Lock className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 mb-2">{t.monthlyAuthRequiredTitle}</h1>
        {sessionExpiredNotice && (
          <div className="mb-4 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 leading-relaxed">
            {tr(
              'ከ2 ሰዓት በላይ ስለቆዩ ጥቆማዎችን ለማየት እባክዎ የይለፍ ቃልዎን እንደ አዲስ ያስገቡ።',
              'Sa’aatii 2 ol waan turteef, eeruuwwan ilaaluuf maaloo jecha iccitii keessan haaraatti galchaa.',
              'More than 2 hours have elapsed since you left. Please re-enter your password to view reports.'
            )}
          </div>
        )}
        <p className="text-sm text-slate-600 leading-relaxed mb-6">{t.monthlyVaultSubtitle}</p>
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

  const progress = reportData?.unlockProgress;
  const verifiedSet = new Set(progress?.verifiedCabinetSeats || []);

  const filteredReports = (reportData?.reports || []).filter((r) => {
    if (bureauFilter !== 'ALL' && r.bureau_code !== bureauFilter) return false;
    const cat = r.report_category || 'CORRUPTION';
    if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
    const revStatus = r.review_status || 'new';
    if (statusFilter !== 'ALL' && revStatus !== statusFilter) return false;
    if (dateFilter) {
      const targetDate = (r.incident_datetime || r.created_at || '').slice(0, 10);
      if (targetDate !== dateFilter) return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    const typeLabels = [
      r.corruption_type,
      getCorruptionTypeLabel(r.corruption_type, 'am'),
      getCorruptionTypeLabel(r.corruption_type, 'om'),
      getCorruptionTypeLabel(r.corruption_type, 'en'),
    ]
      .join(' ')
      .toLowerCase();
    const catLabels = [
      cat,
      getReportCategoryLabel(cat, 'am'),
      getReportCategoryLabel(cat, 'om'),
      getReportCategoryLabel(cat, 'en'),
    ]
      .join(' ')
      .toLowerCase();
    const bureauText = [
      r.bureau_code,
      r.bureau_name_am,
      r.bureau_name_om,
      r.bureau_name_en,
    ]
      .join(' ')
      .toLowerCase();
    const dateText = [
      r.incident_datetime || '',
      (r.incident_datetime || '').replace('T', ' '),
      r.created_at || '',
      r.report_month || '',
    ]
      .join(' ')
      .toLowerCase();
    return (
      dateText.includes(q) ||
      bureauText.includes(q) ||
      typeLabels.includes(q) ||
      catLabels.includes(q) ||
      r.suspect_name.toLowerCase().includes(q) ||
      (r.suspect_role || '').toLowerCase().includes(q) ||
      r.loophole_gap.toLowerCase().includes(q) ||
      r.proposed_solution.toLowerCase().includes(q) ||
      r.receipt_id.toLowerCase().includes(q)
    );
  });

  const keyWord = tr('ቁልፍ', 'CUFTUU', 'KEY');

  return (
    <div className="space-y-6">
      {/* Header & Month Selector */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.monthlyVaultTitle}</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">{t.monthlyVaultSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          <div className="flex items-center gap-2">
            <label htmlFor="report-month-select" className="text-xs font-medium text-slate-600">
              {t.reportMonthLabel}:
            </label>
            <select
              id="report-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
            >
              {months.length > 0 ? (
                months.map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.month} ({m.reportCount} · {m.unlockProgress.verifiedCount}/11)
                  </option>
                ))
              ) : (
                <option value={selectedMonth}>{selectedMonth}</option>
              )}
            </select>
          </div>

          {reportData?.unlocked && (
            <>
              <button
                type="button"
                onClick={downloadMonthlyCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportCsvBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t.printReportBtn}</span>
              </button>
              {isMayor && (
                <button
                  type="button"
                  onClick={handleRelock}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.relockBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>
      )}
      {unlockFeedback && (
        <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
          {unlockFeedback}
        </div>
      )}

      {user?.role === 'cabinet' && (
        <PasswordChangeCard
          lang={lang}
          token={token}
          user={user}
          collapsible
          defaultExpanded={false}
          compact
          onSuccess={onVaultChanged}
        />
      )}

      {loading && !reportData ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          {t.loading}
        </div>
      ) : reportData && !reportData.unlocked ? (
        /* LOCKED STATE: 11-KEY QUORUM VAULT */
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
                  <span>
                    {tr('የሪፖርት ካዝና ተቆልፏል', 'Saanduqni Gabaasaa Cufamaa Dha', 'Report Vault Sealed')}
                  </span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {progress?.verifiedCount ?? 0} / {progress?.totalRequired ?? 11}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-1">
                  {tr(
                    `የ${selectedMonth} ወርሃዊ ሪፖርት ለመክፈት 11 የማረጋገጫ ኮዶች ያስፈልጋሉ`,
                    `Gabaasa Ji’a ${selectedMonth} Banuuf Koodiiwwan Mirkaneessaa 11 Barbaachisu`,
                    `11 Authorization Codes Required to Unseal ${selectedMonth} Summary`
                  )}
                </h2>
                <p className="text-sm text-slate-600 mt-1 tabular-nums">
                  {tr(
                    `በዚህ ወር ከ${reportData.aggregateMeta?.participatingBureaus ?? 0} ቢሮዎች ${reportData.aggregateMeta?.totalReports ?? 0} ጥቆማዎች ተሰብስበዋል። ዝርዝር ውጤቱ የሚታየው ሁሉም 11 ኮዶች ሲረጋገጡ ብቻ ነው።`,
                    `Ji’a kana keessa biiroowwan ${reportData.aggregateMeta?.participatingBureaus ?? 0} irraa eeruun ${reportData.aggregateMeta?.totalReports ?? 0} walitti qabamaniiru. Bu’aan bal’aan kan mul’atu koodiiwwan 11 hundi yeroo mirkanaa’an qofa dha.`,
                    `${reportData.aggregateMeta?.totalReports ?? 0} report(s) compiled across ${reportData.aggregateMeta?.participatingBureaus ?? 0} bureau(s). Detailed findings remain hidden until 11/11 verification.`
                  )}
                </p>
                {progress?.autoLockedAfterInactivity && (
                  <div className="mt-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                    {tr(
                      'የጥቆማው ገጽ ከ2 ሰዓት በላይ ያለ እንቅስቃሴ ስለቆየ ተዘግቷል፤ እንደገና ለመክፈት የካቢኔ አባላት የይለፍ ቃላቸውን እንደ አዲስ ያስገቡ።',
                      'Fuulli eeruu sa’aatii 2 ol erga bahamee booda waan tureef cufameera; irra deebiin banuuf miseensonni Kaabinee jecha iccitii isaanii haaraatti haa galchan.',
                      'This report page automatically closed after more than 2 hours since exit. Cabinet members must enter their passwords anew to reopen.'
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 11-Seat Verification Roster */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
                {tr(
                  'የ11 ቁልፎች ማረጋገጫ ሁኔታ',
                  'Haala Mirkaneessa Cuftuu 11',
                  '11-Key Quorum Verification Roster'
                )}
              </h3>

              <div className="divide-y divide-slate-100 mt-2">
                {/* Mayor's Office Seat 0 */}
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-slate-500">{keyWord} 00</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {tr(
                        'የከንቲባ ጽሕፈት ቤት (ዋና ቁልፍ)',
                        'Waajjira Kantiibaa (Cuftuu Olaanaa)',
                        "Mayor's Office (Primary Key)"
                      )}
                    </p>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      progress?.mayorVerified ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {progress?.mayorVerified ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tr('ተረጋግጧል', 'Mirkanaa’eera', 'Verified')}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>{tr('በመጠባበቅ ላይ', 'Eeggachaa jira', 'Pending')}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* 10 Cabinet Seats */}
                {Array.from({ length: 10 }, (_, idx) => idx + 1).map((seatNum) => {
                  const seatMeta = cabinetSeats.find((s) => s.seat_number === seatNum);
                  const isVerified = verifiedSet.has(seatNum);
                  return (
                    <div key={seatNum} className="py-2.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-slate-500">
                          {keyWord} {String(seatNum).padStart(2, '0')}
                          {seatMeta?.holder_name ? ` · ${seatMeta.holder_name}` : ''}
                        </p>
                        <p className="text-sm font-medium text-slate-800 truncate">
                          {seatMeta
                            ? pickLocalized(lang, seatMeta.title_am, seatMeta.title_om, seatMeta.title_en)
                            : tr(
                                `ካቢኔ ${String(seatNum).padStart(2, '0')}`,
                                `Kaabinee ${String(seatNum).padStart(2, '0')}`,
                                `Cabinet ${String(seatNum).padStart(2, '0')}`
                              )}
                        </p>
                      </div>
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${
                          isVerified ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isVerified ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{tr('ተረጋግጧል', 'Mirkanaa’eera', 'Verified')}</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4" />
                            <span>{tr('በመጠባበቅ ላይ', 'Eeggachaa jira', 'Pending')}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Code Verification Forms */}
            <div className="lg:col-span-5 space-y-6">
              <form onSubmit={handleSingleUnlock} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">{t.unlockSingleLabel}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {tr(
                    'እያንዳንዱ የካቢኔ አባል ወይም የከንቲባ ጽሕፈት ቤት የራሱን ኮድ በየተራ በማስገባት ፊርማውን ማረጋገጥ ይችላል።',
                    'Miseensi Kaabinee tokkoon tokkoon isaa yookiin Waajjirri Kantiibaa koodii isaa dabareedhaan galchuun mallattoo isaa mirkaneessuu danda’a.',
                    "Each Cabinet Member or the Mayor's Office can enter their individual access code one by one."
                  )}
                </p>
                <input
                  type="password"
                  value={singleCode}
                  onChange={(e) => setSingleCode(e.target.value)}
                  placeholder="SHS-CAB-01-••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>{verifying ? t.loading : t.verifyCodeBtn}</span>
                </button>
              </form>

              <form onSubmit={handleBatchUnlock} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">{t.unlockBatchLabel}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {tr(
                    'በጋራ የካቢኔ ስብሰባ ወቅት የከንቲባውንና የ10ሩን ካቢኔ ኮዶች በአንድ ላይ በመስመር ለይተው በማስገባት ሪፖርቱን ወዲያውኑ መክፈት ይችላሉ።',
                    'Yeroo walga’ii waliinii Kaabinee koodii Kantiibaa fi Kaabinee 10 sarara haaraan addaan baastanii galchuudhaan gabaasicha battalumatti banuu dandeessu.',
                    "During a joint council review, enter the Mayor's Office code and Cabinet codes separated by new lines to verify together."
                  )}
                </p>
                <textarea
                  rows={5}
                  value={batchCodes}
                  onChange={(e) => setBatchCodes(e.target.value)}
                  placeholder={tr(
                    'የከንቲባ ኮድ\nSHS-CAB-01-...\nSHS-CAB-02-...',
                    'Koodii Kantiibaa\nSHS-CAB-01-...\nSHS-CAB-02-...',
                    'MayorCode\nSHS-CAB-01-...\nSHS-CAB-02-...'
                  )}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{verifying ? t.loading : t.verifyBatchBtn}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : reportData && reportData.unlocked ? (
        /* UNLOCKED STATE: FULL CONSOLIDATED MONTHLY REPORT */
        <div className="space-y-6">
          <div className="bg-white border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {tr(
                    `የ${reportData.month} ወርሃዊ የሙስና ጥቆማ ማጠቃለያ ሪፖርት ተከፍቷል (11/11)`,
                    `Cuunfaan Gabaasa Malaammaltummaa Ji’a ${reportData.month} Banameera (11/11)`,
                    `${reportData.month} Consolidated Anti-Corruption Report Unsealed (11/11)`
                  )}
                </p>
                <p className="text-xs text-slate-600">
                  {tr(
                    'በከንቲባ ጽሕፈት ቤትና በ10 ካቢኔ አባላት ሙሉ ማረጋገጫ የጸደቀ ኦፊሴላዊ ሪፖርት',
                    'Gabaasa seera-qabeessa Waajjira Kantiibaa fi miseensota Kaabinee 10 hundaatiin mirkanaa’e',
                    "Authorized by the Mayor's Office and all 10 Cabinet Members"
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* 4-Column Executive KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                {tr('ጠቅላላ የወሩ ጥቆማዎች', 'Waliigala Eeruuwwan Ji’aa', 'Total Monthly Reports')}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                {reportData.summary?.totalReports ?? 0}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                {tr('ጠቅላላ የገንዘብ መጠን', 'Waliigala Hanga Maallaqaa', 'Total Financial Exposure')}
              </p>
              <p className="text-2xl font-bold text-red-700 mt-2 font-mono tabular-nums">
                {formatEtb(reportData.summary?.totalAmountEtb ?? 0, lang)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                {tr('ጥቆማ የቀረበባቸው ቢሮዎች', 'Biiroowwan Eeruun Irratti Dhiyaate', 'Bureaus Implicated')}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                {reportData.summary?.bureausAffected ?? 0}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                {tr('በስውር / በስም ሪፖርቶች', 'Eeruu Iccitii / Maqaadhaan', 'Anonymous / Named Split')}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                {reportData.summary?.anonymousCount ?? 0} / {reportData.summary?.namedCount ?? 0}
              </p>
            </div>
          </div>

          {/* 3-Division Breakdown Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {getReportCategoryLabel('CORRUPTION', lang)}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-red-700">
                {reportData.summary?.corruptionCount ?? 0}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {getReportCategoryLabel('ETHICS', lang)}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-amber-700">
                {reportData.summary?.ethicsCount ?? 0}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {getReportCategoryLabel('INSTITUTIONAL', lang)}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-800">
                {reportData.summary?.institutionalCount ?? 0}
              </span>
            </div>
          </div>

          {/* Executive Spotlight & Visual Charts */}
          <MonthlyAnalyticsCharts
            lang={lang}
            reportData={reportData}
            onSelectBureauFilter={(code) => setBureauFilter((prev) => (prev === code ? 'ALL' : code))}
          />

          {/* Bureau-by-Bureau Breakdown & Type Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  {tr('በየቢሮው የቀረቡ ጥቆማዎች ማጠቃለያ', 'Cuunfaa Eeruuwwanii Biiroodhaan', 'Bureau-by-Bureau Breakdown')}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">{tr('ቢሮ', 'Biiroo', 'Bureau')}</th>
                      <th className="py-2.5 px-4 text-right">{tr('ጥቆማዎች', 'Eeruuwwan', 'Reports')}</th>
                      <th className="py-2.5 px-4 text-right">{tr('በስውር', 'Iccitiin', 'Anon')}</th>
                      <th className="py-2.5 px-4 text-right">{tr('የገንዘብ መጠን', 'Maallaqa', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(reportData.byBureau || []).map((b) => (
                      <tr key={b.bureau_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4">
                          <span className="font-mono text-xs text-slate-500 mr-2">{b.bureau_code}</span>
                          <span className="font-medium text-slate-900">
                            {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {b.report_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {b.anonymous_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatEtb(b.total_amount_etb, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  {tr('በሙስና አይነት ማጠቃለያ', 'Qoqqoodinsa Gosa Malaammaltummaatiin', 'Breakdown by Corruption Type')}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">{tr('የጥቆማ አይነት', 'Gosa Eeruu', 'Type')}</th>
                      <th className="py-2.5 px-4 text-right">{tr('ብዛት', 'Baay’ina', 'Count')}</th>
                      <th className="py-2.5 px-4 text-right">{tr('ገንዘብ', 'Maallaqa', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(reportData.byType || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500 text-xs">
                          {tr(
                            'በዚህ ወር ምንም ጥቆማ አልቀረበም።',
                            'Ji’a kana keessa eeruun tokkollee hin dhiyaanne.',
                            'No reports recorded this month.'
                          )}
                        </td>
                      </tr>
                    ) : (
                      (reportData.byType || []).map((item, idx) => (
                        <tr key={`${item.report_category || 'CORRUPTION'}-${item.corruption_type}-${idx}`} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 text-slate-800">
                            <span className="block text-xs text-slate-500">
                              {getReportCategoryLabel(item.report_category, lang)}
                            </span>
                            <span>{getCorruptionTypeLabel(item.corruption_type, lang)}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                            {item.count}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {item.total_amount_etb > 0 ? formatEtb(item.total_amount_etb, lang) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Detailed Case Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {tr(
                    'ዝርዝር የጥቆማ መዝገብ እና የመፍትሄ ሀሳቦች',
                    'Galmee Bal’aa Eeruuwwanii fi Yaada Furmaataa',
                    'Detailed Case Ledger & Proposed Reforms'
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {tr(
                    `${filteredReports.length} ጥቆማዎች እየታዩ ነው`,
                    `Eeruuwwan ${filteredReports.length} mul’achaa jiru`,
                    `Showing ${filteredReports.length} report(s)`
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 no-print">
                <div className="relative flex-1 min-w-[260px] sm:w-80 sm:flex-initial">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label={tr(
                      'ጥቆማዎችን በቀን፣ በቢሮ ስም ወይም በጥቆማ አይነት ፈልግ',
                      'Eeruuwwan guyyaa, maqaa biiroo yookiin gosa eeruutiin barbaadi',
                      'Search reports by date, bureau name, or report type'
                    )}
                    placeholder={tr(
                      'በቀን (ለምሳሌ 2026-11-27)፣ በቢሮ ስም ወይም በጥቆማ አይነት ፈልግ...',
                      'Guyyaa (fkn 2026-11-27), maqaa biiroo yookiin gosa eeruun barbaadi...',
                      'Search by date (2026-11-27), bureau name, or report type...'
                    )}
                    className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      aria-label={tr('ፍለጋውን አጽዳ', 'Barbaacha haqi', 'Clear search')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ReportCategory)}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="ALL">{tr('ሁሉም ዘርፎች', 'Kutaalee Hunda', 'All Categories')}</option>
                  {REPORT_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat[lang]}
                    </option>
                  ))}
                </select>
                <select
                  value={bureauFilter}
                  onChange={(e) => setBureauFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="ALL">{tr('ሁሉም ቢሮዎች', 'Biiroowwan Hunda', 'All Bureaus')}</option>
                  {(reportData.byBureau || []).map((b) => (
                    <option key={b.bureau_code} value={b.bureau_code}>
                      {b.bureau_code} — {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ReviewStatus)}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="ALL">{tr('ሁሉም የክትትል ሁኔታ', 'Haala Hordoffii Hunda', 'All Review Statuses')}</option>
                  <option value="new">{getReviewStatusLabel('new')}</option>
                  <option value="investigating">{getReviewStatusLabel('investigating')}</option>
                  <option value="action_taken">{getReviewStatusLabel('action_taken')}</option>
                  <option value="closed">{getReviewStatusLabel('closed')}</option>
                </select>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label={tr('በቀን አጣራ', 'Guyyaan Calali', 'Filter by date')}
                  className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
                {(searchTerm || dateFilter || bureauFilter !== 'ALL' || categoryFilter !== 'ALL' || statusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setDateFilter('');
                      setBureauFilter('ALL');
                      setCategoryFilter('ALL');
                      setStatusFilter('ALL');
                    }}
                    className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                  >
                    {tr('ሁሉን አጽዳ', 'Hunda Haqi', 'Reset')}
                  </button>
                )}
              </div>
            </div>

            {filteredReports.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {tr(
                  'በዚህ ወር ወይም በተመረጠው ማጣሪያ ውስጥ የተመዘገበ ጥቆማ የለም።',
                  'Ji’a kana yookiin filannoo kana keessatti eeruun galmaa’e hin jiru.',
                  'No reports recorded for this period or filter.'
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredReports.map((r) => {
                  const cat = r.report_category || 'CORRUPTION';
                  const subjectPrefix =
                    cat === 'ETHICS'
                      ? tr('የሚመለከተው ሰራተኛ፡', 'Hojjetaa Ilaallatu:', 'Staff Member:')
                      : cat === 'INSTITUTIONAL'
                        ? tr('የተቋሙ ችግር / ክፍል፡', 'Rakkoo / Kutaa Hojii:', 'Issue / Unit:')
                        : tr('ተጠርጣሪ ሰራተኛ፡', 'Hojjetaa Shakkame:', 'Suspect:');

                  const detailHeading =
                    cat === 'ETHICS'
                      ? tr('የሥነ-ምግባር ችግሩ ዝርዝር', 'Bal’ina Rakkoo Naamusaa', 'Conduct Issue Details')
                      : cat === 'INSTITUTIONAL'
                        ? tr('በተቋሙ ያለው ችግር', 'Rakkoo Dhaabbata Keessa Jiru', 'Institutional Problem')
                        : tr('የተጠቀሙት የአሠራር ክፍተት', 'Qaawwaa Hojimaataa Fayyadaman', 'Loophole / System Gap Exploited');

                  const fixHeading =
                    cat === 'ETHICS'
                      ? tr('የቀረበ የእርምት ሀሳብ', 'Yaada Sirreeffamaa Dhiyaate', 'Recommended Corrective Action')
                      : cat === 'INSTITUTIONAL'
                        ? tr('ምን ምን ቢስተካከል ይሻላል', 'Maal Maal Yoo Sirreeffame Wayya', 'Recommended Improvements')
                        : tr('የቀረበ የመፍትሄ ሀሳብ', 'Yaada Furmaataa Dhiyaate', 'Recommended Preventive Solution');

                  const catBadgeStyle =
                    cat === 'ETHICS'
                      ? 'text-amber-800 bg-amber-50 border-amber-200'
                      : cat === 'INSTITUTIONAL'
                        ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                        : 'text-red-800 bg-red-50 border-red-200';

                  const revStatus: ReviewStatus = r.review_status || 'new';
                  const revStyle =
                    revStatus === 'action_taken'
                      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                      : revStatus === 'investigating'
                        ? 'text-amber-800 bg-amber-50 border-amber-200'
                        : revStatus === 'closed'
                          ? 'text-slate-600 bg-slate-100 border-slate-200'
                          : 'text-slate-900 bg-slate-50 border-slate-300';

                  const draftStatus = statusDrafts[r.id] || revStatus;
                  const draftNote = noteDrafts[r.id] !== undefined ? noteDrafts[r.id] : r.mayor_note || '';

                  return (
                    <div key={r.id} className="p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className={`px-2 py-0.5 font-medium border rounded ${catBadgeStyle}`}>
                              {getReportCategoryLabel(cat, lang)}
                            </span>
                            <span className={`px-2 py-0.5 font-medium border rounded ${revStyle}`}>
                              {getReviewStatusLabel(revStatus)}
                            </span>
                            <span className="font-mono font-semibold text-slate-700">{r.receipt_id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{pickLocalized(lang, r.bureau_name_am, r.bureau_name_om, r.bureau_name_en)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {tr('ቀንና ሰዓት፡', 'Guyyaa fi Sa’aatii:', 'Date & Time:')}{' '}
                              {r.incident_datetime
                                ? r.incident_datetime.replace('T', ' ')
                                : new Date(r.created_at).toLocaleString()}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {r.is_anonymous
                                ? tr('በስውር የቀረበ', 'Iccitiidhaan Kan Dhiyaate', 'Anonymous')
                                : `${tr('ጠቋሚ', 'Eeraa', 'Reporter')}: ${r.reporter_name}${
                                    r.reporter_role ? ` (${r.reporter_role})` : ''
                                  }`}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 mt-1.5">
                            {subjectPrefix} {r.suspect_name}
                            {r.suspect_role ? (
                              <span className="text-sm font-medium text-slate-600"> · {r.suspect_role}</span>
                            ) : null}
                          </h3>
                          <p className="text-xs font-medium text-slate-700 mt-0.5">
                            {getCorruptionTypeLabel(r.corruption_type, lang)}
                          </p>
                        </div>

                        {(cat === 'CORRUPTION' || r.amount_etb > 0) && (
                          <div className="sm:text-right shrink-0">
                            <p className="text-xs text-slate-500">
                              {tr('የገንዘብ መጠን', 'Hanga Maallaqaa', 'Amount')}
                            </p>
                            <p className="text-lg font-bold font-mono tabular-nums text-red-700">
                              {formatEtb(r.amount_etb, lang)}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-sm">
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                          <p className="text-xs font-semibold text-slate-700 mb-1">{detailHeading}</p>
                          <p className="text-slate-700 leading-relaxed">{r.loophole_gap}</p>
                        </div>
                        <div className="bg-emerald-50/50 border border-emerald-200 rounded-lg p-3.5">
                          <p className="text-xs font-semibold text-emerald-900 mb-1">{fixHeading}</p>
                          <p className="text-slate-800 leading-relaxed">{r.proposed_solution}</p>
                        </div>
                      </div>

                      {r.mayor_note && !isMayor && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs text-slate-700">
                          <strong className="text-slate-900">
                            {tr('የከንቲባ ጽሕፈት ቤት ውሳኔ፡', 'Murtee Waajjira Kantiibaa:', "Mayor's Office Note:")}
                          </strong>{' '}
                          {r.mayor_note}
                        </div>
                      )}

                      {isMayor && (
                        <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center gap-2.5 no-print">
                          <select
                            value={draftStatus}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({ ...prev, [r.id]: e.target.value as ReviewStatus }))
                            }
                            aria-label={tr('የክትትል ሁኔታ', 'Haala Hordoffii', 'Review Status')}
                            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg font-medium"
                          >
                            <option value="new">{getReviewStatusLabel('new')}</option>
                            <option value="investigating">{getReviewStatusLabel('investigating')}</option>
                            <option value="action_taken">{getReviewStatusLabel('action_taken')}</option>
                            <option value="closed">{getReviewStatusLabel('closed')}</option>
                          </select>
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            placeholder={tr(
                              'የከንቲባ ጽሕፈት ቤት የውሳኔ ወይም የክትትል ማስታወሻ...',
                              'Yaadannoo murtee yookiin hordoffii Waajjira Kantiibaa...',
                              "Mayor's Office follow-up note or decision..."
                            )}
                            className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={savingCaseId === r.id}
                            onClick={() => handleSaveCaseReview(r)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>
                              {savedCaseId === r.id
                                ? tr('ተቀምጧል', 'Olkaa’ameera', 'Saved')
                                : tr('ሁኔታውን አስቀምጥ', 'Haala Olkaa’i', 'Save Review')}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
