import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Building2, Coins, Layers, TrendingUp } from 'lucide-react';
import { formatEtb, getCorruptionTypeLabel, getReportCategoryLabel, pickLocalized } from '../i18n.ts';
import type {
  CorruptionReportRecord,
  Lang,
  MonthlyBureauBreakdown,
  MonthlyReportResponse,
  MonthlyTypeBreakdown,
} from '../types.ts';

interface MonthlyAnalyticsChartsProps {
  lang: Lang;
  reportData: MonthlyReportResponse;
  onSelectBureauFilter?: (bureauCode: string) => void;
}

export const MonthlyAnalyticsCharts: React.FC<MonthlyAnalyticsChartsProps> = ({
  lang,
  reportData,
  onSelectBureauFilter,
}) => {
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const summary = reportData.summary;
  const byBureau: MonthlyBureauBreakdown[] = reportData.byBureau || [];
  const byType: MonthlyTypeBreakdown[] = reportData.byType || [];
  const reports: CorruptionReportRecord[] = reportData.reports || [];

  const [hoveredBureau, setHoveredBureau] = useState<string | null>(null);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const analytics = useMemo(() => {
    const totalReports = summary?.totalReports ?? 0;
    const totalAmount = summary?.totalAmountEtb ?? 0;

    // Bureau with most reports
    const activeBureausByCount = [...byBureau]
      .filter((b) => b.report_count > 0)
      .sort((a, b) => b.report_count - a.report_count || b.total_amount_etb - a.total_amount_etb);
    const topReportedBureau = activeBureausByCount[0] || null;

    // Bureau with highest ETB exposure
    const activeBureausByAmount = [...byBureau]
      .filter((b) => b.total_amount_etb > 0)
      .sort((a, b) => b.total_amount_etb - a.total_amount_etb || b.report_count - a.report_count);
    const topFinancialBureau = activeBureausByAmount[0] || null;

    // Top issue sub-type
    const topType = byType[0] || null;

    // Repeat implicated subjects (2+ reports for same suspect_name normalized)
    const subjectCounts = new Map<string, { name: string; count: number; totalEtb: number; bureau: string }>();
    for (const r of reports) {
      const key = r.suspect_name.trim().toLowerCase();
      if (!key) continue;
      const existing = subjectCounts.get(key);
      const bureauLabel = pickLocalized(lang, r.bureau_name_am, r.bureau_name_om, r.bureau_name_en);
      if (existing) {
        existing.count += 1;
        existing.totalEtb += r.amount_etb || 0;
      } else {
        subjectCounts.set(key, {
          name: r.suspect_name.trim(),
          count: 1,
          totalEtb: r.amount_etb || 0,
          bureau: bureauLabel,
        });
      }
    }
    const repeatSubjects = Array.from(subjectCounts.values())
      .filter((s) => s.count >= 2)
      .sort((a, b) => b.count - a.count || b.totalEtb - a.totalEtb);

    // Daily trend series
    const dayMap = new Map<string, { date: string; count: number; amountEtb: number }>();
    for (const r of reports) {
      const day = (r.incident_datetime || r.created_at || '').slice(0, 10);
      if (!day) continue;
      const prev = dayMap.get(day);
      if (prev) {
        prev.count += 1;
        prev.amountEtb += r.amount_etb || 0;
      } else {
        dayMap.set(day, { date: day, count: 1, amountEtb: r.amount_etb || 0 });
      }
    }
    const dailySeries = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Average exposure per corruption report
    const corruptionCount = summary?.corruptionCount ?? 0;
    const avgCorruptionEtb = corruptionCount > 0 ? totalAmount / corruptionCount : 0;

    return {
      totalReports,
      totalAmount,
      topReportedBureau,
      topFinancialBureau,
      topType,
      repeatSubjects,
      dailySeries,
      avgCorruptionEtb,
      maxBureauCount: Math.max(1, ...byBureau.map((b) => b.report_count)),
      maxBureauAmount: Math.max(1, ...byBureau.map((b) => b.total_amount_etb)),
      maxDailyCount: Math.max(1, ...dailySeries.map((d) => d.count)),
    };
  }, [byBureau, byType, lang, reports, summary]);

  // Donut chart segments for 3 categories
  const corruptionCnt = summary?.corruptionCount ?? 0;
  const ethicsCnt = summary?.ethicsCount ?? 0;
  const institutionalCnt = summary?.institutionalCount ?? 0;
  const donutTotal = Math.max(1, corruptionCnt + ethicsCnt + institutionalCnt);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    {
      key: 'CORRUPTION' as const,
      count: corruptionCnt,
      color: '#b91c1c',
      pct: Math.round((corruptionCnt / donutTotal) * 100),
    },
    {
      key: 'ETHICS' as const,
      count: ethicsCnt,
      color: '#d97706',
      pct: Math.round((ethicsCnt / donutTotal) * 100),
    },
    {
      key: 'INSTITUTIONAL' as const,
      count: institutionalCnt,
      color: '#047857',
      pct: Math.round((institutionalCnt / donutTotal) * 100),
    },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      {/* Executive Spotlight: Immediate Decision Insights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Most Reported Bureau */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>{tr('ጥቆማ የበዛበት መሥሪያ ቤት', 'Biiroo Eeruun Ittii Baay’ate', 'Most Reported Bureau')}</span>
            <Building2 className="w-4 h-4 text-red-700 shrink-0" />
          </div>
          {analytics.topReportedBureau ? (
            <div className="mt-2.5">
              <p className="text-sm font-bold text-slate-900 leading-snug">
                {pickLocalized(
                  lang,
                  analytics.topReportedBureau.name_am,
                  analytics.topReportedBureau.name_om,
                  analytics.topReportedBureau.name_en
                )}
              </p>
              <div className="mt-2 flex items-baseline justify-between text-xs font-mono tabular-nums">
                <span className="text-red-700 font-bold text-base">
                  {analytics.topReportedBureau.report_count}{' '}
                  <span className="text-xs font-normal text-slate-500">{tr('ጥቆማዎች', 'eeruu', 'reports')}</span>
                </span>
                <span className="text-slate-600">
                  {analytics.totalReports > 0
                    ? `${Math.round((analytics.topReportedBureau.report_count / analytics.totalReports) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400 mt-3">—</p>
          )}
        </div>

        {/* 2. Highest Financial Exposure Bureau */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>{tr('ከፍተኛ የገንዘብ ተጋላጭነት ያለበት', 'Biiroo Maallaqa Ol’aanaa', 'Highest Financial Hotspot')}</span>
            <Coins className="w-4 h-4 text-amber-700 shrink-0" />
          </div>
          {analytics.topFinancialBureau ? (
            <div className="mt-2.5">
              <p className="text-sm font-bold text-slate-900 leading-snug">
                {pickLocalized(
                  lang,
                  analytics.topFinancialBureau.name_am,
                  analytics.topFinancialBureau.name_om,
                  analytics.topFinancialBureau.name_en
                )}
              </p>
              <div className="mt-2 flex items-baseline justify-between text-xs font-mono tabular-nums">
                <span className="text-red-700 font-bold text-sm">
                  {formatEtb(analytics.topFinancialBureau.total_amount_etb, lang)}
                </span>
                <span className="text-slate-600">
                  {analytics.totalAmount > 0
                    ? `${Math.round((analytics.topFinancialBureau.total_amount_etb / analytics.totalAmount) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400 mt-3">{formatEtb(0, lang)}</p>
          )}
        </div>

        {/* 3. Top Reported Issue Type */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>{tr('በብዛት የቀረበ የጥቆማ አይነት', 'Gosa Eeruu Irra Deddeebi’e', 'Top Reported Issue')}</span>
            <Layers className="w-4 h-4 text-emerald-800 shrink-0" />
          </div>
          {analytics.topType ? (
            <div className="mt-2.5">
              <p className="text-xs font-medium text-slate-500">
                {getReportCategoryLabel(analytics.topType.report_category, lang)}
              </p>
              <p className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                {getCorruptionTypeLabel(analytics.topType.corruption_type, lang)}
              </p>
              <p className="mt-2 text-xs font-mono tabular-nums text-emerald-800 font-bold">
                {analytics.topType.count} {tr('ጊዜ ተጠቁሟል', 'yeroo eerame', 'reported cases')}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400 mt-3">—</p>
          )}
        </div>

        {/* 4. Priority / Repeat Mentions or Avg Exposure */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>
              {analytics.repeatSubjects.length > 0
                ? tr('በተደጋጋሚ የተጠቀሱ ስሞች', 'Maqaalee Irra Deddeebi’an', 'Repeat Priority Mentions')
                : tr('አማካይ የአንድ ሙስና መጠን', 'Giddugaleessa Maallaqa Eeruu', 'Avg Exposure / Corruption Case')}
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          </div>
          {analytics.repeatSubjects.length > 0 ? (
            <div className="mt-2.5">
              <p className="text-sm font-bold text-slate-900 truncate">{analytics.repeatSubjects[0].name}</p>
              <p className="text-xs text-slate-500 truncate mt-0.5">{analytics.repeatSubjects[0].bureau}</p>
              <p className="mt-2 text-xs font-mono tabular-nums text-red-700 font-bold">
                {analytics.repeatSubjects[0].count}x · {tr('ቅድሚያ ምርመራ', 'Qorannoo Dursaa', 'Priority Review')}
              </p>
            </div>
          ) : (
            <div className="mt-2.5">
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatEtb(analytics.avgCorruptionEtb, lang)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {tr(
                  `ያልታዩ አዲስ ጥቆማዎች፡ ${summary?.newCount ?? 0}`,
                  `Eeruu haaraa hin ilaalamin: ${summary?.newCount ?? 0}`,
                  `Unreviewed new cases: ${summary?.newCount ?? 0}`
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Visual Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 break-inside-avoid">
        {/* Chart 1: Reports Count by Bureau (Horizontal Bar Chart) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-800" />
                <span>{tr('በየመሥሪያ ቤቱ የጥቆማ ብዛት (ግራፍ)', 'Baay’ina Eeruu Biiroodhaan (Giraafii)', 'Reports by Bureau (Chart)')}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tr(
                  'ጥቆማ የበዛበትን መሥሪያ ቤት በቀላሉ ለመለየት (ቢሮውን በመጫን ማጣራት ይችላሉ)',
                  'Biiroo eeruun itti baay’ate salphaatti adda baasuuf (biiroo cuqaasuun calalaa)',
                  'Sorted highest first — click any bureau bar to filter the case ledger'
                )}
              </p>
            </div>
          </div>

          {byBureau.every((b) => b.report_count === 0) ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {tr('በዚህ ወር ምንም መረጃ የለም።', 'Ji’a kana keessa ragaan hin jiru.', 'No bureau report data for this month.')}
            </div>
          ) : (
            <div className="space-y-3">
              {[...byBureau]
                .sort((a, b) => b.report_count - a.report_count || b.total_amount_etb - a.total_amount_etb)
                .map((b, idx) => {
                  const pctWidth = Math.round((b.report_count / analytics.maxBureauCount) * 100);
                  const sharePct =
                    analytics.totalReports > 0 ? Math.round((b.report_count / analytics.totalReports) * 100) : 0;
                  const isTop = idx === 0 && b.report_count > 0;
                  const isHovered = hoveredBureau === b.bureau_code;
                  return (
                    <button
                      key={b.bureau_id}
                      type="button"
                      onMouseEnter={() => setHoveredBureau(b.bureau_code)}
                      onMouseLeave={() => setHoveredBureau(null)}
                      onClick={() => onSelectBureauFilter?.(b.bureau_code)}
                      className={`w-full text-left block rounded-lg p-1.5 -mx-1.5 transition-colors cursor-pointer ${
                        isHovered ? 'bg-slate-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-xs mb-1">
                        <span className="font-medium text-slate-800 truncate">
                          <span className="font-mono text-slate-500 mr-1.5">{b.bureau_code}</span>
                          {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                          {b.report_count}{' '}
                          <span className="text-slate-400 font-normal">({sharePct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isTop ? 'bg-red-700' : b.report_count > 0 ? 'bg-emerald-700' : 'bg-slate-200'
                          }`}
                          style={{ width: `${Math.max(b.report_count > 0 ? 4 : 0, pctWidth)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </div>

        {/* Chart 2: Financial Exposure by Bureau (Horizontal Bar Chart) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Coins className="w-4 h-4 text-red-700" />
                <span>
                  {tr(
                    'በየመሥሪያ ቤቱ የተጋለጠ የገንዘብ መጠን (ግራፍ)',
                    'Hanga Maallaqaa Biiroodhaan (Giraafii)',
                    'Financial Exposure by Bureau (Chart)'
                  )}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tr(
                  'ጠቅላላ የገንዘብ መጠን፡ ',
                  'Waliigala maallaqaa: ',
                  'Total monthly financial exposure: '
                )}
                <strong className="text-red-700 font-mono tabular-nums">{formatEtb(analytics.totalAmount, lang)}</strong>
              </p>
            </div>
          </div>

          {byBureau.every((b) => b.total_amount_etb === 0) ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {tr(
                'በዚህ ወር የገንዘብ መጠን የተመዘገበበት ጥቆማ የለም።',
                'Ji’a kana keessa eeruun hanga maallaqaa qabu hin galmoofne.',
                'No financial amount reported this month.'
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {[...byBureau]
                .filter((b) => b.total_amount_etb > 0 || b.report_count > 0)
                .sort((a, b) => b.total_amount_etb - a.total_amount_etb || b.report_count - a.report_count)
                .map((b, idx) => {
                  const pctWidth = Math.round((b.total_amount_etb / analytics.maxBureauAmount) * 100);
                  const sharePct =
                    analytics.totalAmount > 0 ? Math.round((b.total_amount_etb / analytics.totalAmount) * 100) : 0;
                  const isTop = idx === 0 && b.total_amount_etb > 0;
                  return (
                    <div key={b.bureau_id} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-slate-800 truncate">
                          <span className="font-mono text-slate-500 mr-1.5">{b.bureau_code}</span>
                          {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                          {formatEtb(b.total_amount_etb, lang)}{' '}
                          <span className="text-slate-400 font-normal">({sharePct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isTop ? 'bg-red-700' : b.total_amount_etb > 0 ? 'bg-amber-600' : 'bg-slate-200'
                          }`}
                          style={{ width: `${Math.max(b.total_amount_etb > 0 ? 4 : 0, pctWidth)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Chart 3: 3-Category SVG Donut Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-700" />
              <span>{tr('የ3ቱ ዘርፎች ስርጭት (ግራፍ)', 'Qoqqoodinsa Kutaalee 3 (Giraafii)', 'Category Split (Donut Chart)')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr(
                'የሙስና፣ የሥነ-ምግባር እና የተቋሙ ችግሮች ንጽጽር',
                'Wal-bira qabinsa malaammaltummaa, naamusaa fi rakkoolee dhaabbatichaa',
                'Proportion of Corruption, Ethics, and Institutional submissions'
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 py-4">
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 132 132" className="w-36 h-36 -rotate-90" role="img" aria-label="Category Breakdown Chart">
                <circle cx="66" cy="66" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
                {analytics.totalReports > 0 &&
                  segments.map((seg) => {
                    if (seg.count === 0) return null;
                    const segLength = (seg.count / donutTotal) * circumference;
                    const dashArray = `${segLength} ${circumference - segLength}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += segLength;
                    return (
                      <circle
                        key={seg.key}
                        cx="66"
                        cy="66"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="18"
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {analytics.totalReports}
                </span>
                <span className="text-[11px] text-slate-500">{tr('ጠቅላላ', 'Waliigala', 'Total')}</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {segments.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
                    <span className="font-medium text-slate-800 truncate">{getReportCategoryLabel(seg.key, lang)}</span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {seg.count}{' '}
                    <span className="text-slate-400 font-normal">
                      ({analytics.totalReports > 0 ? seg.pct : 0}%)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 4: Daily Reporting Timeline */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-800" />
                <span>{tr('ዕለታዊ የጥቆማ ፍሰት (ግራፍ)', 'Yaa’a Eeruu Guyyaa Guyyaan (Giraafii)', 'Daily Reporting Trend (Chart)')}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tr(
                  'ጥቆማዎች የቀረቡበት ቀንና ብዛት ታሪክ',
                  'Seenaa guyyaa fi baay’ina eeruuwwan dhiyaatanii',
                  'Volume of reports recorded per calendar date in this month'
                )}
              </p>
            </div>
            {hoveredDay && (
              <div className="text-xs font-mono tabular-nums bg-slate-900 text-white px-2.5 py-1 rounded">
                {hoveredDay}
              </div>
            )}
          </div>

          {analytics.dailySeries.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {tr('በዚህ ወር ምንም ዕለታዊ መረጃ የለም።', 'Ji’a kana keessa ragaan guyyaa hin jiru.', 'No daily activity recorded yet.')}
            </div>
          ) : (
            <div className="pt-6 pb-2">
              <div className="h-44 flex items-end gap-2 border-b border-slate-200 pb-1 px-1 overflow-x-auto">
                {analytics.dailySeries.map((day) => {
                  const barHeightPct = Math.max(12, Math.round((day.count / analytics.maxDailyCount) * 100));
                  const labelText = `${day.date} · ${day.count} ${tr('ጥቆማ', 'eeruu', 'reports')}${
                    day.amountEtb > 0 ? ` · ${formatEtb(day.amountEtb, lang)}` : ''
                  }`;
                  return (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHoveredDay(labelText)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="flex-1 min-w-[34px] max-w-[64px] h-full flex flex-col items-center justify-end group cursor-default"
                    >
                      <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700 mb-1">
                        {day.count}
                      </span>
                      <div
                        className="w-full rounded-t bg-emerald-700 group-hover:bg-slate-900 transition-colors"
                        style={{ height: `${barHeightPct}%` }}
                        title={labelText}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1.5 px-1 overflow-x-auto">
                {analytics.dailySeries.map((day) => (
                  <div
                    key={day.date}
                    className="flex-1 min-w-[34px] max-w-[64px] text-center text-[10px] font-mono tabular-nums text-slate-500 truncate"
                  >
                    {day.date.slice(5)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
