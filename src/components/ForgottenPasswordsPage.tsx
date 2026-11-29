import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Lock, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { UI_TEXT, pickLocalized } from '../i18n.ts';
import type { Lang, PasswordResetRequest, SessionUser } from '../types.ts';

interface ForgottenPasswordsPageProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  onOpenLogin: () => void;
  onUpdated: () => Promise<void>;
}

interface IssuedPasswordSheet {
  recoveryCode: string;
  employeeTag: string;
  employeeName: string;
  bureauNameAm: string;
  bureauNameOm: string;
  bureauNameEn: string;
  resolvedAt: string;
}

export const ForgottenPasswordsPage: React.FC<ForgottenPasswordsPageProps> = ({
  lang,
  token,
  user,
  onOpenLogin,
  onUpdated,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [slotInputs, setSlotInputs] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [issuedSheet, setIssuedSheet] = useState<IssuedPasswordSheet | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadRequests = useCallback(async () => {
    if (!token || user?.role !== 'mayor') return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/mayor/forgot-passwords', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('መረጃውን መጫን አልተቻለም።', 'Odeeffannoo fe’uun hin danda’amne.', 'Failed to load requests.'));
        return;
      }
      setRequests(data.requests || []);
    } catch {
      setError(tr('ከሰርቨር ጋር መገናኘት አልተቻለም።', 'Sarvarii wajjin wal qunnamuun hin danda’amne.', 'Network error.'));
    } finally {
      setLoading(false);
    }
  }, [token, user?.role]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleIssue = async (reqItem: PasswordResetRequest) => {
    if (!token) return;
    setError('');

    let employeeIndex: number | undefined;
    if (!reqItem.employee_code_id) {
      const rawVal = (slotInputs[reqItem.id] || '').trim();
      const parsed = Number(rawVal);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > Math.max(1, reqItem.bureau_active_codes)) {
        setError(
          tr(
            `እባክዎ ለዚህ ሰራተኛ ትክክለኛ የተራ ቁጥር (ከ1 እስከ ${reqItem.bureau_active_codes}) ያስገቡ።`,
            `Maaloo hojjetaa kanaaf lakkoofsa tartiibaa sirrii (1 hanga ${reqItem.bureau_active_codes}) galchaa.`,
            `Please enter a valid employee index (1 to ${reqItem.bureau_active_codes}) before issuing.`
          )
        );
        return;
      }
      employeeIndex = parsed;
    }

    setBusyId(reqItem.id);
    try {
      const res = await fetch(`/api/mayor/forgot-passwords/${reqItem.id}/issue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(employeeIndex !== undefined ? { employeeIndex } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error === 'EMPLOYEE_SLOT_REQUIRED'
            ? tr(
                'ለዚህ መሥሪያ ቤት የሰራተኛ ተራ ቁጥር ያስገቡ (ወይም በመጀመሪያ የሰራተኞች ኮድ ያመንጩ)።',
                'Biiroo kanaaf lakkoofsa tartiibaa hojjetaa galchaa (yookiin dura koodii hojjettootaa maddisiisaa).',
                'Select an active employee slot index (or generate employee codes for this bureau first).'
              )
            : data.error || tr('አዲስ የይለፍ ቃል ማዘጋጀት አልተቻለም።', 'Jecha iccitii haaraa qopheessuun hin danda’amne.', 'Failed to issue recovery password.')
        );
        return;
      }

      setIssuedSheet(data);
      setCopiedCode(false);
      await loadRequests();
      await onUpdated();
    } catch {
      setError(tr('ከሰርቨር ጋር መገናኘት አልተቻለም።', 'Sarvarii wajjin wal qunnamuun hin danda’amne.', 'Network error.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (id: number) => {
    if (!token) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/mayor/forgot-passwords/${id}/dismiss`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await loadRequests();
        await onUpdated();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  if (!user || user.role !== 'mayor' || !token) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-lg font-bold text-slate-900">
          {tr(
            'የተረሳ ፓስወርድ ገጽ ለከንቲባ ጽሕፈት ቤት ብቻ የተፈቀደ ነው',
            'Fuulli Jecha Iccitii Dagatame Waajjira Kantiibaa Qofaaf Eeyyamama',
            "Forgotten Passwords Page Requires Mayor's Office Sign-In"
          )}
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          {tr(
            'የይለፍ ቃል የረሱ ሰራተኞችን ዝርዝር ከመሥሪያ ቤታቸው ስም ጋር ለማየት እና አዲስ የይለፍ ቃል ለመስጠት በከንቲባ ጽሕፈት ቤት ኮድ ይግቡ።',
            'Tarree hojjettoota jecha iccitii dagatanii maqaa waajjira isaanii wajjin ilaaluu fi jecha iccitii haaraa kennuuf koodii Waajjira Kantiibaan seenaa.',
            "Sign in with the Mayor's Office code to view employee password reset requests and issue recovery codes."
          )}
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
        >
          <KeyRound className="w-4 h-4" />
          <span>{t.signIn}</span>
        </button>
      </div>
    );
  }

  const filteredRequests = requests.filter((r) => {
    if (filter === 'pending') return r.status === 'pending';
    if (filter === 'resolved') return r.status !== 'pending';
    return true;
  });

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <p className="text-xs font-medium text-emerald-800 mb-1">
            {tr('የከንቲባ ጽሕፈት ቤት · የይለፍ ቃል ድጋፍ', 'Waajjira Kantiibaa · Deeggarsa Jecha Iccitii', "Mayor's Office · Credential Recovery")}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">{t.navForgot}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {tr(
              'የይለፍ ቃላቸውን የረሱ ሰራተኞች ከመሥሪያ ቤታቸው ስም ጋር እዚህ ይታያሉ። ሰራተኛው በአካል ሲመጣ አዲስ የይለፍ ቃል አዘጋጅተው ይስጡት።',
              'Hojjettoonni jecha iccitii dagatan maqaa waajjira isaanii wajjin asitti mul’atu. Yeroo hojjetaan qaamaan dhufu jecha iccitii haaraa qopheessitanii kennitu.',
              'Employees who forgot their password appear here with their bureau name. Issue a new recovery password when the employee visits in person.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tr('ሁሉም', 'Hunda', 'All')} ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('pending')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                filter === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tr('በመጠባበቅ ላይ', 'Eeggachaa Jira', 'Pending')} ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('resolved')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                filter === 'resolved' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tr('የተስተናገዱ', 'Xumurame', 'Resolved')} ({requests.length - pendingCount})
            </button>
          </div>

          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{tr('አድስ', 'Haaromsi', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Newly Issued Recovery Password Hand-Over Sheet */}
      {issuedSheet && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200">
            <div>
              <p className="text-xs font-semibold text-emerald-800">
                {tr('አዲስ የመልሶ ማግኛ የይለፍ ቃል ተዘጋጅቷል', 'Jechi Iccitii Haaraan Qophaa’eera', 'Recovery Password Issued')}
              </p>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{issuedSheet.employeeName}</h2>
              <p className="text-xs text-slate-700 mt-0.5">
                {pickLocalized(lang, issuedSheet.bureauNameAm, issuedSheet.bureauNameOm, issuedSheet.bureauNameEn)}
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => handleCopy(issuedSheet.recoveryCode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? tr('ተቀድቷል', 'Garagalfameera', 'Copied') : tr('ኮዱን ቅዳ', 'Koodii Garagalchi', 'Copy Code')}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{tr('አትም', 'Maxxansi', 'Print')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-emerald-200 rounded-lg p-4">
            <div>
              <span className="text-xs text-slate-500 block">
                {tr('የሰራተኛ መለያ ቁጥር', 'Eenyummeessaa Hojjetaa', 'Employee ID')}
              </span>
              <span className="text-base font-mono font-bold text-slate-900">{issuedSheet.employeeTag}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">
                {tr('አዲስ የመግቢያ ኮድ / የይለፍ ቃል (ለሰራተኛው የሚሰጥ)', 'Koodii / Jecha Iccitii Haaraa', 'New Access Code / Password')}
              </span>
              <span className="text-lg font-mono font-bold text-emerald-900 tracking-wide">
                {issuedSheet.recoveryCode}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600 no-print">
            <span>
              {tr(
                'ማሳሰቢያ፡ ይህ ኮድ ለደህንነት ሲባል አንድ ጊዜ ብቻ ይታያል። ሰራተኛው ከገባ በኋላ የግል የይለፍ ቃሉን መቀየር ይችላል።',
                'Hubachiisa: Nageenyaaf koodiin kun yeroo tokko qofa mul’ata. Hojjetaan erga seenee booda jecha iccitii dhuunfaa isaa jijjiiruu danda’a.',
                'Security note: This code is displayed once. The employee can change it to a personal password after signing in.'
              )}
            </span>
            <button
              type="button"
              onClick={() => setIssuedSheet(null)}
              className="text-slate-700 hover:underline font-medium shrink-0 ml-4 cursor-pointer"
            >
              {tr('ዝጋ', 'Cufi', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 no-print">
          {error}
        </div>
      )}

      {/* Requests Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        {loading && requests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t.loading}</div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {tr(
              'ምንም የተረሳ የይለፍ ቃል ጥያቄ የለም።',
              'Gaaffiin jecha iccitii dagatamee hin jiru.',
              'No forgotten password requests found.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">{tr('የጥያቄ ቁጥር', 'Lakk. Gaaffii', 'Request Code')}</th>
                  <th className="py-3 px-4">{tr('የመሥሪያ ቤቱ ስም', 'Maqaa Waajjiraa', 'Bureau Name')}</th>
                  <th className="py-3 px-4">{tr('የሰራተኛው ስም እና መለያ', 'Maqaa fi Eenyummeessaa Hojjetaa', 'Employee & ID')}</th>
                  <th className="py-3 px-4">{tr('ሁኔታ', 'Haala', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tr('እርምጃ', 'Tarkaanfii', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRequests.map((reqItem) => {
                  const bureauName = pickLocalized(
                    lang,
                    reqItem.bureau_name_am,
                    reqItem.bureau_name_om,
                    reqItem.bureau_name_en
                  );
                  const statusLabel =
                    reqItem.status === 'pending'
                      ? tr('በመጠባበቅ ላይ', 'Eeggachaa Jira', 'Pending')
                      : reqItem.status === 'issued'
                        ? tr('አዲስ ኮድ ተሰጥቷል', 'Koodiin Haaraan Kennameera', 'Issued')
                        : tr('ተሰርዟል', 'Haqameera', 'Dismissed');

                  const statusClass =
                    reqItem.status === 'pending'
                      ? 'text-amber-800 bg-amber-50 border-amber-200'
                      : reqItem.status === 'issued'
                        ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                        : 'text-slate-600 bg-slate-100 border-slate-200';

                  return (
                    <tr key={reqItem.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 text-xs">{reqItem.request_code}</div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {new Date(reqItem.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{bureauName}</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {reqItem.bureau_code} · {tr('ንቁ ኮዶች፡', 'Koodii hojjetan:', 'Active codes:')}{' '}
                          {reqItem.bureau_active_codes}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{reqItem.employee_name}</div>
                        {reqItem.employee_tag && (
                          <div className="text-xs font-mono text-slate-600 mt-0.5">{reqItem.employee_tag}</div>
                        )}
                        {reqItem.note && <div className="text-xs text-slate-500 mt-1 max-w-xs">{reqItem.note}</div>}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 text-xs font-medium border rounded ${statusClass}`}
                        >
                          {statusLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {reqItem.status === 'pending' ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {!reqItem.employee_code_id && reqItem.bureau_active_codes > 0 && (
                              <input
                                type="number"
                                min={1}
                                max={reqItem.bureau_active_codes}
                                value={slotInputs[reqItem.id] || ''}
                                onChange={(e) =>
                                  setSlotInputs((prev) => ({ ...prev, [reqItem.id]: e.target.value }))
                                }
                                placeholder={`#1-${reqItem.bureau_active_codes}`}
                                aria-label={tr('የሰራተኛ ተራ ቁጥር', 'Lakk. Tartiibaa Hojjetaa', 'Employee Index')}
                                className="w-24 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md font-mono tabular-nums"
                              />
                            )}
                            {!reqItem.employee_code_id && reqItem.bureau_active_codes === 0 ? (
                              <span className="text-xs text-amber-800">
                                {tr('በመጀመሪያ ኮድ ያመንጩ', 'Dura koodii maddisiisaa', 'Generate codes first')}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === reqItem.id}
                                onClick={() => handleIssue(reqItem)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>
                                  {tr('አዲስ የይለፍ ቃል አዘጋጅ', 'Jecha Iccitii Haaraa Qopheessi', 'Issue New Password')}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === reqItem.id}
                              onClick={() => handleDismiss(reqItem.id)}
                              title={tr('ሰርዝ', 'Haqi', 'Dismiss')}
                              className="p-1.5 text-slate-500 hover:text-red-700 bg-slate-100 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                            {reqItem.resolved_at ? new Date(reqItem.resolved_at).toLocaleDateString() : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
