import React, { useState } from 'react';
import { Building2, CheckCircle2, EyeOff, KeyRound, Scale, Send, ShieldAlert, UserCheck } from 'lucide-react';
import {
  CORRUPTION_TYPES,
  ETHICS_TYPES,
  INSTITUTIONAL_TYPES,
  REPORT_CATEGORIES,
  UI_TEXT,
  getReportCategoryLabel,
  pickLocalized,
} from '../i18n.ts';
import type { Bureau, Lang, ReportCategory, SessionUser } from '../types.ts';

interface ReportSubmissionProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  employeeBureau: Bureau | null;
  currentMonth: string;
  onLoginSuccess: (token: string, user: SessionUser, bureau?: Bureau | null) => void;
  onOpenChangePassword: () => void;
  onOpenForgotPassword: () => void;
  onReportSubmitted: () => Promise<void>;
}

function getCurrentLocalDateTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export const ReportSubmission: React.FC<ReportSubmissionProps> = ({
  lang,
  token,
  user,
  employeeBureau,
  currentMonth,
  onLoginSuccess,
  onOpenChangePassword,
  onOpenForgotPassword,
  onReportSubmitted,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  // Inline Employee Login State
  const [loginCode, setLoginCode] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [showEmployeeId, setShowEmployeeId] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Report Form State
  const [reportCategory, setReportCategory] = useState<ReportCategory>('CORRUPTION');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [reporterName, setReporterName] = useState('');
  const [reporterRole, setReporterRole] = useState('');
  const [suspectName, setSuspectName] = useState('');
  const [suspectRole, setSuspectRole] = useState('');
  const [corruptionType, setCorruptionType] = useState(CORRUPTION_TYPES[0].value);
  const [amountEtb, setAmountEtb] = useState('');
  const [loopholeGap, setLoopholeGap] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [incidentDatetime, setIncidentDatetime] = useState(getCurrentLocalDateTime);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{
    receiptId: string;
    reportMonth: string;
    incidentDatetime: string;
    reportCategory: ReportCategory;
    isAnonymous: boolean;
  } | null>(null);

  const activeSubTypes =
    reportCategory === 'ETHICS'
      ? ETHICS_TYPES
      : reportCategory === 'INSTITUTIONAL'
        ? INSTITUTIONAL_TYPES
        : CORRUPTION_TYPES;

  const handleCategoryChange = (nextCategory: ReportCategory) => {
    setReportCategory(nextCategory);
    setSubmitError('');
    if (nextCategory === 'ETHICS') {
      setCorruptionType(ETHICS_TYPES[0].value);
      setAmountEtb('');
    } else if (nextCategory === 'INSTITUTIONAL') {
      setCorruptionType(INSTITUTIONAL_TYPES[0].value);
      setAmountEtb('');
    } else {
      setCorruptionType(CORRUPTION_TYPES[0].value);
    }
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const trimmed = loginCode.trim();
    if (!trimmed) {
      setLoginError(
        tr(
          'እባክዎ የሰራተኛ መግቢያ ኮድ ወይም የይለፍ ቃል ያስገቡ።',
          'Maaloo koodii seensaa yookiin jecha iccitii hojjetaa galchaa.',
          'Please enter your employee access code or password.'
        )
      );
      return;
    }
    setLoggingIn(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessCode: trimmed,
          employeeId: showEmployeeId && employeeId.trim() ? employeeId.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.requiresEmployeeId) {
        setShowEmployeeId(true);
        setLoginError(
          tr(
            'እባክዎ ከይለፍ ቃልዎ ጋር የሰራተኛ መለያ ቁጥርዎን (ምሳሌ፡ SHS-LND-001) ያስገቡ።',
            'Maaloo jecha iccitii keessan waliin eenyummeessaa hojjetaa (fkn: SHS-LND-001) galchaa.',
            'Please also enter your Employee ID (e.g., SHS-LND-001) along with your password.'
          )
        );
        return;
      }
      if (!res.ok) {
        setLoginError(
          tr(
            'ያስገቡት ኮድ ወይም የይለፍ ቃል አልተገኘም። እባክዎ ትክክለኛ ኮድ ያስገቡ።',
            'Koodiin yookiin jechi iccitii galchitan hin argamne. Maaloo isa sirrii galchaa.',
            data.error || 'Invalid employee code.'
          )
        );
        return;
      }
      if (data.user?.role !== 'employee') {
        setLoginError(
          tr(
            'ይህ ገጽ ለቢሮ ሰራተኞች የጥቆማ መስጫ ነው። እባክዎ የሰራተኛ መግቢያ ኮድ ይጠቀሙ።',
            'Fuulli kun eeruu hojjettoota biiroo qofaafi. Maaloo koodii seensaa hojjetaa fayyadamaa.',
            'Please sign in with a Bureau Employee access code to submit a report.'
          )
        );
        return;
      }
      setLoginCode('');
      setEmployeeId('');
      setShowEmployeeId(false);
      onLoginSuccess(data.token, data.user, data.bureau ?? null);
    } catch {
      setLoginError(
        tr('ከሰርቨር ጋር መገናኘት አልተቻለም።', 'Sarvarii wajjin wal qunnamuun hin danda’amne.', 'Network error.')
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitError('');

    const parsedAmount = reportCategory === 'CORRUPTION' ? (amountEtb === '' ? 0 : Number(amountEtb)) : 0;
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setSubmitError(
        tr(
          'እባክዎ ትክክለኛ የገንዘብ መጠን ያስገቡ።',
          'Maaloo hanga maallaqaa sirrii ta’e galchaa.',
          'Please enter a valid non-negative amount.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const derivedMonth = incidentDatetime.slice(0, 7) || currentMonth || '2026-11';
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reportCategory,
          isAnonymous,
          reporterName: isAnonymous ? undefined : reporterName.trim(),
          reporterRole: isAnonymous ? undefined : reporterRole.trim(),
          suspectName: suspectName.trim(),
          suspectRole: suspectRole.trim(),
          corruptionType,
          amountEtb: parsedAmount,
          loopholeGap: loopholeGap.trim(),
          proposedSolution: proposedSolution.trim(),
          incidentDatetime,
          reportMonth: derivedMonth,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(
          data.error || tr('ጥቆማውን መላክ አልተቻለም።', 'Eeruu erguun hin danda’amne.', 'Failed to submit report')
        );
        return;
      }
      setReceipt({
        receiptId: data.receiptId,
        reportMonth: data.reportMonth,
        incidentDatetime: data.incidentDatetime || incidentDatetime,
        reportCategory: data.reportCategory || reportCategory,
        isAnonymous: data.isAnonymous,
      });
      setReporterName('');
      setReporterRole('');
      setSuspectName('');
      setSuspectRole('');
      setAmountEtb('');
      setLoopholeGap('');
      setProposedSolution('');
      setIncidentDatetime(getCurrentLocalDateTime());
      await onReportSubmitted();
    } catch {
      setSubmitError(tr('ጥቆማውን መላክ አልተቻለም።', 'Eeruu erguun hin danda’amne.', 'Failed to submit report.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!user || user.role !== 'employee') {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8">
        <div className="pb-5 border-b border-slate-200">
          <p className="text-xs font-medium text-emerald-800 mb-1.5">
            {tr(
              'የሰራተኞች ደኅንነቱ የተጠበቀ መጠቆምያ',
              'Karaa Eeruu Hojjettootaa Nageenyi Isaa Eegame',
              'Protected Employee Reporting Channel'
            )}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{t.reportAuthRequiredTitle}</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">{t.reportAuthRequiredBody}</p>
        </div>

        <form onSubmit={handleEmployeeLogin} className="mt-6 space-y-4">
          {showEmployeeId && (
            <div>
              <label htmlFor="emp-id-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'የሰራተኛ መለያ ቁጥር (ምሳሌ፡ SHS-LND-001)',
                  'Eenyummeessaa Hojjetaa (fkn: SHS-LND-001)',
                  'Employee ID (e.g., SHS-LND-001)'
                )}
              </label>
              <input
                id="emp-id-input"
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                placeholder="SHS-LND-001"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          <div>
            <label htmlFor="emp-code-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              {showEmployeeId
                ? tr('የግል የይለፍ ቃል', 'Jecha Iccitii Dhuunfaa', 'Personal Password')
                : tr('የሰራተኛ መግቢያ ኮድ ወይም የይለፍ ቃል', 'Koodii Seensaa yookiin Jecha Iccitii Hojjetaa', 'Employee Access Code or Password')}
            </label>
            <input
              id="emp-code-input"
              type="password"
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value)}
              placeholder="SHS-LND-001-••••••"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowEmployeeId((v) => !v)}
              className="text-emerald-800 hover:underline font-medium cursor-pointer"
            >
              {showEmployeeId
                ? tr('ያለ መለያ ቁጥር በኮድ ብቻ ግባ', 'Eenyummeessaa malee koodiin seeni', 'Sign in with code only')
                : tr(
                    'የይለፍ ቃል ቀይረዋል? በመለያ ቁጥር ይግቡ',
                    'Jecha iccitii jijjiirtaniittuu? Eenyummeessaan seenaa',
                    'Changed password? Enter Employee ID'
                  )}
            </button>
            <button
              type="button"
              onClick={onOpenForgotPassword}
              className="text-slate-700 hover:text-emerald-800 hover:underline font-medium cursor-pointer"
            >
              {t.forgotPassword}
            </button>
          </div>

          {loginError && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {loggingIn ? t.loading : tr('በሰራተኛ ኮድ ግባ', 'Koodii Hojjetaan Seeni', 'Sign In as Employee')}
            </span>
          </button>
        </form>
      </div>
    );
  }

  const subjectLabel =
    reportCategory === 'ETHICS'
      ? tr('የሥነ-ምግባር ጥሰት የፈጸመው ሰራተኛ / ኃላፊ ስም', 'Maqaa Hojjetaa / Hoogganaa Naamusa Cabsee', 'Employee / Official Involved')
      : reportCategory === 'INSTITUTIONAL'
        ? tr('የተቋሙ ችግር ርዕስ ወይም የሚመለከተው የሥራ ክፍል', 'Mata Duree Rakkichaa ykn Kutaa Hojii Ilaallatu', 'Issue Title or Affected Unit')
        : t.suspectNameLabel;

  const subjectPlaceholder =
    reportCategory === 'ETHICS'
      ? tr('የሰራተኛው ሙሉ ስም', 'Maqaa guutuu hojjetaa', 'Full name of the employee involved')
      : reportCategory === 'INSTITUTIONAL'
        ? tr('ምሳሌ፡ የሰነድ ማህደር ክፍል ወይም የአገልግሎት ዴስክ', 'Fkn: Kutaa Kuusaa Sanadootaa ykn Tajaajila Maamiltootaa', 'e.g., Records Unit or Customer Service Desk')
        : tr('የተጠርጣሪው ሰራተኛ ስም', 'Maqaa guutuu hojjetaa shakkamuu', 'Full name of implicated official/staff');

  const subjectRoleLabel =
    reportCategory === 'ETHICS'
      ? tr('የሰራተኛው የሥራ ድርሻ', 'Gahee Hojii Hojjetaa', "Employee's Job Role / Position")
      : reportCategory === 'INSTITUTIONAL'
        ? tr(
            'የሚመለከተው የሥራ ድርሻ (አማራጭ)',
            'Gahee Hojii Ilaallatu (Filannoo)',
            'Relevant Job Role / Position (Optional)'
          )
        : tr(
            'የተጠርጣሪው ሰራተኛ የሥራ ድርሻ',
            'Gahee Hojii Hojjetaa Shakkamuu',
            "Implicated Employee's Job Role / Position"
          );

  const subjectRolePlaceholder =
    reportCategory === 'ETHICS'
      ? tr('ምሳሌ፡ የቢሮ ባለሙያ፣ የቡድን መሪ፣ ጸሐፊ', 'Fkn: Ogeessa Biiroo, Dursaa Garee', 'e.g., Senior Officer, Team Leader')
      : reportCategory === 'INSTITUTIONAL'
        ? tr('ምሳሌ፡ የአገልግሎት ዴስክ ኃላፊ...', 'Fkn: Itti Gaafatamaa Tajaajila Maamiltootaa...', 'e.g., Service Desk Supervisor...')
        : tr('ምሳሌ፡ የመሬት ባለሙያ፣ የግዥ ኃላፊ፣ ሂሳብ ሹም', 'Fkn: Ogeessa Lafaa, Itti Gaafatamaa Bittaa', 'e.g., Land Officer, Procurement Lead');

  const subTypeLabel =
    reportCategory === 'ETHICS'
      ? tr('የሥነ-ምግባር ችግር አይነት', 'Gosa Rakkoo Naamusaa', 'Ethics / Conduct Category')
      : reportCategory === 'INSTITUTIONAL'
        ? tr('የተቋሙ ችግር ዘርፍ', 'Gosa Rakkoo Dhaabbatichaa', 'Institutional Problem Area')
        : t.corruptionTypeLabel;

  const detailsLabel =
    reportCategory === 'ETHICS'
      ? tr(
          'የሥነ-ምግባር ችግሩ ዝርዝር (መዘግየት፣ መቅረት፣ ማወክ፣ ሰራተኛ ማሳደም፣ ሥራን በአግባብ አለመሥራት)',
          'Bal’ina Rakkoo Naamusaa (barfachuu, hafuu, jeequu, kakaasuu, hojii sirnaan hojjechuu dhabuu)',
          'Detailed Description of Workplace Conduct Issue'
        )
      : reportCategory === 'INSTITUTIONAL'
        ? tr('በተቋሙ ውስጥ ያለው ችግር ምንድን ነው?', 'Rakkoon Dhaabbata Keessa Jiru Maali?', 'What Problem Exists in the Institution?')
        : t.loopholeLabel;

  const detailsPlaceholder =
    reportCategory === 'ETHICS'
      ? tr(
          'ሰራተኛው በሥራ ሰዓት አለመግባቱን፣ መቅረቱን፣ ሰራተኞችን ማወኩን ወይም ሥራውን በአግባብ አለመሥራቱን በዝርዝር ይግለጹ...',
          'Hojjetaan yeroo hojiitti seenuu dhabuu, hafuu, hojjettoota jeequu yookiin hojii sirnaan hojjechuu dhabuu isaa bal’inaan ibsaa...',
          'Describe the tardiness, absenteeism, harassment, work stoppage incitement, or negligence...'
        )
      : reportCategory === 'INSTITUTIONAL'
        ? tr(
            'በመሥሪያ ቤቱ ውስጥ ያለውን የአሠራር፣ የቁሳቁስ፣ የሰው ኃይል ወይም የአገልግሎት አሰጣጥ ችግር በዝርዝር ይግለጹ...',
            'Rakkoo hojimaataa, meeshaalee, humna namaa yookiin kenninsa tajaajilaa waajjira keessa jiru bal’inaan ibsaa...',
            'Describe the current operational, resource, staffing, or service delivery bottleneck...'
          )
        : tr(
            'ሙስናው እንዲፈጸም ያስቻለው የአሠራር፣ የቁጥጥር ወይም የመመሪያ ክፍተት ምንድን ነው?',
            'Malaammaltummaan kun akka raawwatamu kan dandeessise qaawwaan hojimaataa, to’annoo yookiin qajeelfamaa maali?',
            'Describe the procedural, supervision, or system gap that enabled this misconduct...'
          );

  const solutionLabel =
    reportCategory === 'ETHICS'
      ? tr(
          'ምን አይነት የሥነ-ምግባር እርምጃ ወይም መፍትሄ ያስፈልጋል?',
          'Tarkaanfii Sirreeffamaa Yookiin Furmaata Akkamii Barbaachisa?',
          'Recommended Corrective Action'
        )
      : reportCategory === 'INSTITUTIONAL'
        ? tr('ምን ምን ቢስተካከል ተቋሙ ይሻሻላል?', 'Maal Maal Yoo Sirreeffame Dhaabbatichi Fooyya’a?', 'What Should Be Fixed or Improved?')
        : t.solutionLabel;

  const solutionPlaceholder =
    reportCategory === 'ETHICS'
      ? tr(
          'በቀጣይ የሥራ ዲሲፕሊን እንዲከበርና ሰራተኞች ተረጋግተው እንዲሠሩ ምን እርምጃ ቢወሰድ ይሻላል?',
          'Naamusi hojii akka kabajamuuf fi hojjettoonni tasgabbiin akka hojjetaniif tarkaanfiin akkamii fudhatamuu qaba?',
          'What disciplinary, supervisory, or workplace measure do you recommend?'
        )
      : reportCategory === 'INSTITUTIONAL'
        ? tr(
            'የተጠቀሰው የተቋሙ ችግር እንዲፈታ ምን ምን ቢስተካከልና ቢደረግ ይሻላል?',
            'Rakkoon dhaabbatichaa kun akka furamuuf maal maal yoo sirreeffamee fi hojjetame wayya?',
            'Specify concrete changes, resources, or process fixes needed to improve the institution...'
          )
        : tr(
            'ይህ ክፍተት በቀጣይ እንዳይደገም ምን አይነት የአሠራር ማሻሻያ ወይም መፍትሄ ያስፈልጋል?',
            'Qaawwaan kun gara fuulduraatti akka hin irra deebi’amneef fooyya’iinsi hojimaataa yookiin furmaanni akkamii barbaachisa?',
            'What administrative reform, digital control, or oversight measure do you recommend?'
          );

  const categoryIcon = (cat: ReportCategory) => {
    if (cat === 'ETHICS') return <Scale className="w-4 h-4 shrink-0" />;
    if (cat === 'INSTITUTIONAL') return <Building2 className="w-4 h-4 shrink-0" />;
    return <ShieldAlert className="w-4 h-4 shrink-0" />;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Bureau Context Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {tr('የተረጋገጠ የሰራተኛ መግቢያ', 'Seensa Hojjetaa Mirkanaa’e', 'Verified Employee Session')} ·{' '}
              <span className="font-mono">{user.employeeTag || employeeBureau?.code}</span>
            </p>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              {employeeBureau
                ? pickLocalized(lang, employeeBureau.name_am, employeeBureau.name_om, employeeBureau.name_en)
                : pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs font-medium text-emerald-800 font-mono">
              {pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)}
            </p>
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{tr('የይለፍ ቃል ቀይር', 'Jecha Iccitii Jijjiiri', 'Change Password')}</span>
            </button>
          </div>
        </div>

        {employeeBureau && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-slate-800 block mb-1">{t.dutiesLabel}</span>
              <p className="leading-relaxed">
                {pickLocalized(lang, employeeBureau.duties_am, employeeBureau.duties_om, employeeBureau.duties_en)}
              </p>
            </div>
            <div>
              <span className="font-semibold text-slate-800 block mb-1">{t.servicesLabel}</span>
              <p className="leading-relaxed">
                {pickLocalized(lang, employeeBureau.services_am, employeeBureau.services_om, employeeBureau.services_en)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Receipt Confirmation */}
      {receipt && (
        <div className="bg-white border border-emerald-300 rounded-xl p-6">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-900">
                {tr(
                  'ጥቆማዎ በተሳካ ሁኔታ ተመዝግቧል',
                  'Eeruun Keessan Milkaa’inaan Galmaa’eera',
                  'Report Recorded Securely'
                )}
              </h2>
              <p className="text-sm text-slate-600">
                {tr(
                  'ጥቆማው በወርሃዊ የከንቲባው ሪፖርት ውስጥ የተካተተ ሲሆን፣ የሚከፈተውም የከንቲባው ጽሕፈት ቤትና 10ሩ ካቢኔ አባላት ኮድ ሲገባ ብቻ ነው።',
                  'Eeruun kun gabaasa ji’aa Waajjira Kantiibaa keessatti kan hammatame yoo ta’u, kan banamus koodiin Waajjira Kantiibaa fi miseensota Kaabinee 10 yeroo galan qofa dha.',
                  "Your report has been sealed into the monthly consolidated ledger and can only be viewed after the Mayor's Office and all 10 Cabinet codes are verified."
                )}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs font-mono text-slate-800">
                <span>
                  {tr('የደረሰኝ ቁጥር፡', 'Lakk. Nagahee:', 'Receipt ID:')} <strong>{receipt.receiptId}</strong>
                </span>
                <span>·</span>
                <span>
                  {tr('ዘርፍ፡', 'Kutaa:', 'Category:')} <strong>{getReportCategoryLabel(receipt.reportCategory, lang)}</strong>
                </span>
                <span>·</span>
                <span>
                  {tr('ቀን እና ሰዓት፡', 'Guyyaa fi Sa’aatii:', 'Date & Time:')}{' '}
                  <strong>{receipt.incidentDatetime.replace('T', ' ')}</strong>
                </span>
                <span>·</span>
                <span>
                  {receipt.isAnonymous
                    ? tr('ሁኔታ፡ በስውር', 'Haala: Iccitiidhaan', 'Mode: Anonymous')
                    : tr('ሁኔታ፡ በስም', 'Haala: Maqaadhaan', 'Mode: Named')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3-Division Category Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {tr(
              '1. የጥቆማውን ክፍል ይምረጡ (በሦስት የተከፈለ)',
              '1. Kutaa Eeruu Filadhaa (Bakka Saditti Qoodame)',
              '1. Select Report Division (3 Categories)'
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'ጥቆማዎ የሙስና፣ የሥነ-ምግባር ወይም የተቋሙን ችግሮች የሚመለከት መሆኑን ከሦስቱ አንዱን ይምረጡ።',
              'Eeruun keessan malaammaltummaa, naamusa hojii yookiin rakkoolee dhaabbatichaa keessaa tokko filadhaa.',
              'Choose whether your submission concerns corruption, workplace ethics, or institutional problems.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" role="tablist" aria-label="Report Categories">
          {REPORT_CATEGORIES.map((cat, idx) => {
            const selected = reportCategory === cat.value;
            const title = cat[lang];
            const desc = lang === 'om' ? cat.descOm : lang === 'en' ? cat.descEn : cat.descAm;
            return (
              <button
                key={cat.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleCategoryChange(cat.value)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  selected
                    ? 'bg-emerald-50/70 border-emerald-700 ring-1 ring-emerald-700'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-2 text-sm font-bold ${
                      selected ? 'text-emerald-900' : 'text-slate-900'
                    }`}
                  >
                    {categoryIcon(cat.value)}
                    <span>
                      0{idx + 1}. {title}
                    </span>
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Submission Form */}
      <form onSubmit={handleSubmitReport} className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {t.reportFormTitle} — {getReportCategoryLabel(reportCategory, lang)}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {tr(
                'ሁሉንም መረጃዎች በትክክል ይሙሉ። በስውር ከመረጡ ስምዎ በጭራሽ አይቀመጥም።',
                'Odeeffannoo hundaa sirriitti guutaa. Iccitiidhaan yoo filattan maqaan keessan gonkumaa hin kuufamu.',
                'Provide accurate details. In Anonymous mode, your identity is never recorded in the database.'
              )}
            </p>
          </div>
        </div>

        {/* Identity Mode Segmented Control */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">{t.identityModeLabel}</label>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setIsAnonymous(true)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                isAnonymous ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{t.anonymousMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAnonymous(false)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                !isAnonymous ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{t.namedMode}</span>
            </button>
          </div>
        </div>

        {!isAnonymous && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.reporterNameLabel}</label>
              <input
                type="text"
                required={!isAnonymous}
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder={tr('ሙሉ ስምዎን ያስገቡ', 'Maqaa guutuu keessan galchaa', 'Enter your full name')}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.reporterRoleLabel}</label>
              <input
                type="text"
                value={reporterRole}
                onChange={(e) => setReporterRole(e.target.value)}
                placeholder={tr('ምሳሌ፡ የፋይናንስ ባለሙያ', 'Fkn: Ogeessa Faayinaansii', 'e.g., Senior Officer')}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{subjectLabel}</label>
            <input
              type="text"
              required
              minLength={2}
              value={suspectName}
              onChange={(e) => setSuspectName(e.target.value)}
              placeholder={subjectPlaceholder}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{subjectRoleLabel}</label>
            <input
              type="text"
              required={reportCategory !== 'INSTITUTIONAL'}
              minLength={reportCategory !== 'INSTITUTIONAL' ? 2 : undefined}
              value={suspectRole}
              onChange={(e) => setSuspectRole(e.target.value)}
              placeholder={subjectRolePlaceholder}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{subTypeLabel}</label>
            <select
              value={corruptionType}
              onChange={(e) => setCorruptionType(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {activeSubTypes.map((ct) => (
                <option key={ct.value} value={ct.value}>
                  {ct[lang]}
                </option>
              ))}
            </select>
          </div>

          {reportCategory === 'CORRUPTION' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.amountEtbLabel}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={amountEtb}
                onChange={(e) => setAmountEtb(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          <div className={reportCategory === 'CORRUPTION' ? 'md:col-span-2' : ''}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="incident-datetime-input" className="block text-xs font-medium text-slate-700">
                {tr('የተከሰተበት ቀን እና ሰዓት', 'Guyyaa fi Sa’aatii Ta’ee', 'Date & Time of Incident')}
              </label>
              <button
                type="button"
                onClick={() => setIncidentDatetime(getCurrentLocalDateTime())}
                className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
              >
                {tr('የአሁኑ ሰዓት', 'Sa’aatii Ammaa', 'Set to Now')}
              </button>
            </div>
            <input
              id="incident-datetime-input"
              type="datetime-local"
              required
              value={incidentDatetime}
              onChange={(e) => setIncidentDatetime(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            <p className="text-xs text-slate-500 mt-1">
              {tr(
                'በማንኛውም ቀን እና ሰዓት ጥቆማ ማቅረብ ይችላሉ፤ ሪፖርቱ በራስ-ሰር በወሩ ማጠቃለያ ውስጥ ይካተታል።',
                'Guyyaa fi sa’aatii kamiyyuu keessatti eeruu dhiyeessuu dandeessu; gabaasni ofumaan cuunfaa ji’aa keessatti hammatama.',
                'You may report at any time with exact date & time; it is automatically included in the monthly summary.'
              )}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">{detailsLabel}</label>
          <textarea
            required
            minLength={5}
            rows={4}
            value={loopholeGap}
            onChange={(e) => setLoopholeGap(e.target.value)}
            placeholder={detailsPlaceholder}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">{solutionLabel}</label>
          <textarea
            required
            minLength={5}
            rows={4}
            value={proposedSolution}
            onChange={(e) => setProposedSolution(e.target.value)}
            placeholder={solutionPlaceholder}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        {submitError && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            {submitError}
          </div>
        )}

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? t.loading : t.submitReportBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

