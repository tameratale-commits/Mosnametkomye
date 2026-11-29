import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Send, X } from 'lucide-react';
import { UI_TEXT, pickLocalized } from '../i18n.ts';
import type { Bureau, Lang } from '../types.ts';

interface ForgotPasswordModalProps {
  lang: Lang;
  isOpen: boolean;
  bureaus: Bureau[];
  onClose: () => void;
  onSubmitted?: () => void;
}

interface ResetReceipt {
  requestCode: string;
  bureauNameAm: string;
  bureauNameOm: string;
  bureauNameEn: string;
  employeeTag: string | null;
  createdAt: string;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  lang,
  isOpen,
  bureaus,
  onClose,
  onSubmitted,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [bureauId, setBureauId] = useState<string>(bureaus[0] ? String(bureaus[0].id) : '');
  const [employeeName, setEmployeeName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<ResetReceipt | null>(null);

  if (!isOpen) return null;

  const effectiveBureauId = bureauId || (bureaus[0] ? String(bureaus[0].id) : '');

  const handleClose = () => {
    setError('');
    setReceipt(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedBureauId = Number(effectiveBureauId);
    if (!Number.isInteger(parsedBureauId) || parsedBureauId <= 0) {
      setError(
        tr(
          'እባክዎ የሚሠሩበትን መሥሪያ ቤት ይምረጡ።',
          'Maaloo waajjira keessatti hojjettan filadhaa.',
          'Please select your municipal bureau.'
        )
      );
      return;
    }

    if (employeeName.trim().length < 2) {
      setError(
        tr(
          'እባክዎ ሙሉ ስምዎን ያስገቡ።',
          'Maaloo maqaa guutuu keessan galchaa.',
          'Please enter your full name.'
        )
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bureauId: parsedBureauId,
          employeeName: employeeName.trim(),
          employeeId: employeeId.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'EMPLOYEE_ID_BUREAU_MISMATCH') {
          setError(
            tr(
              'ያስገቡት የሰራተኛ መለያ ቁጥር ከተመረጠው መሥሪያ ቤት ጋር አይዛመድም።',
              'Eenyummeessaan hojjetaa galchitan waajjira filatame wajjin hin walsimu.',
              'The entered Employee ID does not match the selected bureau.'
            )
          );
        } else {
          setError(
            data.error ||
              tr(
                'ጥያቄውን መላክ አልተቻለም።',
                'Gaafficha erguun hin danda’amne.',
                'Failed to submit password reset request.'
              )
          );
        }
        return;
      }

      setReceipt(data);
      setEmployeeName('');
      setEmployeeId('');
      setNote('');
      onSubmitted?.();
    } catch {
      setError(
        tr(
          'ከሰርቨር ጋር መገናኘት አልተቻለም።',
          'Sarvarii wajjin wal qunnamuun hin danda’amne.',
          'Failed to connect to server.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {tr('የይለፍ ቃል ረሳሁ — ማመልከቻ', 'Jecha Iccitii Dagadhe — Iyyannoo', 'Forgot Password Request')}
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {tr(
                  'ጥያቄዎ ከመሥሪያ ቤትዎ ስም ጋር ወደ ከንቲባ ጽሕፈት ቤት “የተረሳ ፓስወርድ” ገጽ ይላካል። ከዚያም ወደ ከንቲባ ጽሕፈት ቤት ሄደው አዲስ የይለፍ ቃል ይወስዳሉ።',
                  'Gaaffiin keessan maqaa waajjira keessanii waliin gara fuula “Jecha Iccitii Dagatame” Waajjira Kantiibaatti ergama. Sana booda Waajjira Kantiibaa dhaquun jecha iccitii haaraa fudhattu.',
                  "Your request will appear on the Mayor's Office Forgotten Passwords page alongside your bureau name so you can collect a new password in person."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.cancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {receipt ? (
          <div className="mt-5 space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {tr(
                      'ጥያቄዎ ወደ ከንቲባ ጽሕፈት ቤት ተልኳል',
                      'Gaaffiin Keessan Gara Waajjira Kantiibaatti Ergameera',
                      "Request Sent to Mayor's Office"
                    )}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {tr(
                      'ይህንን የጥያቄ መለያ ቁጥር ይዘው ወደ ከንቲባ ጽሕፈት ቤት በአካል ሄደው አዲሱን የይለፍ ቃልዎን ይውሰዱ።',
                      'Lakk. addaa gaaffii kana qabadhaa gara Waajjira Kantiibaa qaamaan dhaquun jecha iccitii haaraa keessan fudhaa.',
                      "Take this request code to the Mayor's Office in person to receive your newly issued password."
                    )}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-emerald-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">
                    {tr('የጥያቄ መለያ ቁጥር', 'Lakk. Addaa Gaaffii', 'Request Code')}
                  </span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{receipt.requestCode}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {tr('የመሥሪያ ቤቱ ስም', 'Maqaa Waajjiraa', 'Bureau Name')}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {pickLocalized(lang, receipt.bureauNameAm, receipt.bureauNameOm, receipt.bureauNameEn)}
                  </span>
                </div>
                {receipt.employeeTag && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block">
                      {tr('የሰራተኛ መለያ', 'Eenyummeessaa Hojjetaa', 'Employee ID')}
                    </span>
                    <span className="font-mono font-semibold text-slate-900">{receipt.employeeTag}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                {tr('ዝጋ', 'Cufi', 'Close')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="forgot-bureau" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr('የመሥሪያ ቤቱ ስም', 'Maqaa Waajjiraa (Biiroo)', 'Bureau / Office Name')}
              </label>
              <select
                id="forgot-bureau"
                required
                value={effectiveBureauId}
                onChange={(e) => setBureauId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {bureaus.length === 0 && (
                  <option value="">
                    {tr('ምንም የተመዘገበ ቢሮ የለም', 'Biiroon galmaa’e hin jiru', 'No registered bureaus')}
                  </option>
                )}
                {bureaus.map((b) => (
                  <option key={b.id} value={b.id}>
                    {pickLocalized(lang, b.name_am, b.name_om, b.name_en)} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="forgot-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr('የሰራተኛው ሙሉ ስም', 'Maqaa Guutuu Hojjetaa', 'Employee Full Name')}
              </label>
              <input
                id="forgot-name"
                type="text"
                required
                minLength={2}
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                placeholder={tr('ሙሉ ስምዎን ያስገቡ', 'Maqaa guutuu keessan galchaa', 'Enter your full name')}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="forgot-emp-id" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'የሰራተኛ መለያ ቁጥር ወይም ተራ ቁጥር (አማራጭ)',
                  'Eenyummeessaa Hojjetaa ykn Lakkoofsa Tartiibaa (Filannoo)',
                  'Employee ID or Seat Number (Optional)'
                )}
              </label>
              <input
                id="forgot-emp-id"
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                placeholder="SHS-LND-001"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="forgot-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr('ተጨማሪ ማስታወሻ (አማራጭ)', 'Yaadannoo Dabalataa (Filannoo)', 'Additional Note (Optional)')}
              </label>
              <textarea
                id="forgot-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr(
                  'ምሳሌ፡ የስራ ክፍል ወይም ስልክ ቁጥር...',
                  'Fkn: Kutaa hojii yookiin lakk. bilbilaa...',
                  'e.g., Department or contact phone...'
                )}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            {error && (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={loading || bureaus.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {loading
                    ? t.loading
                    : tr(
                        'ወደ ከንቲባ ጽሕፈት ቤት ላክ',
                        'Gara Waajjira Kantiibaatti Ergi',
                        "Send to Mayor's Office"
                      )}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
