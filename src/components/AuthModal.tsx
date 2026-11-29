import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { UI_TEXT } from '../i18n.ts';
import type { Bureau, Lang, SessionUser } from '../types.ts';

interface AuthModalProps {
  lang: Lang;
  isOpen: boolean;
  sessionExpiredNotice?: boolean;
  onClose: () => void;
  onOpenForgotPassword: () => void;
  onLoginSuccess: (token: string, user: SessionUser, bureau?: Bureau | null) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  lang,
  isOpen,
  sessionExpiredNotice = false,
  onClose,
  onOpenForgotPassword,
  onLoginSuccess,
}) => {
  const t = UI_TEXT[lang];
  const [accessCode, setAccessCode] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [showEmployeeId, setShowEmployeeId] = useState(false);
  const [cabinetSeat, setCabinetSeat] = useState('');
  const [showCabinetSeat, setShowCabinetSeat] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setError(
        tr(
          'እባክዎ የመግቢያ ኮድ ወይም የይለፍ ቃል ያስገቡ።',
          'Maaloo koodii seensaa yookiin jecha iccitii galchaa.',
          'Please enter your access code or password.'
        )
      );
      return;
    }

    setLoading(true);
    try {
      const seatNum = showCabinetSeat && cabinetSeat ? Number(cabinetSeat) : undefined;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessCode: trimmed,
          employeeId: showEmployeeId && employeeId.trim() ? employeeId.trim() : undefined,
          cabinetSeat: seatNum,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.requiresCabinetSeat) {
        setShowCabinetSeat(true);
        setShowEmployeeId(false);
        setError(
          tr(
            'እባክዎ የካቢኔ ወንበር ቁጥርዎን (1–10) ከዝርዝሩ ይምረጡ።',
            'Maaloo lakkoofsa teessoo Kaabinee keessanii (1–10) tarree irraa filadhaa.',
            'Please select your Cabinet seat number (1–10) alongside your password.'
          )
        );
        return;
      }
      if (res.status === 409 && data.requiresEmployeeId) {
        setShowEmployeeId(true);
        setShowCabinetSeat(false);
        setError(
          tr(
            'እባክዎ ከይለፍ ቃልዎ ጋር የሰራተኛ መለያ ቁጥርዎን (ምሳሌ፡ SHS-LND-001) ያስገቡ።',
            'Maaloo jecha iccitii keessan waliin eenyummeessaa hojjetaa (fkn: SHS-LND-001) galchaa.',
            'Please also enter your Employee ID (e.g., SHS-LND-001) along with your password.'
          )
        );
        return;
      }
      if (!res.ok) {
        setError(
          tr(
            'ያስገቡት የመግቢያ ኮድ ወይም የይለፍ ቃል ትክክል አይደለም። እባክዎ ደግመው ያረጋግጡ።',
            'Koodiin seensaa yookiin jechi iccitii galchitan sirrii miti. Maaloo irra deebi’aatii mirkaneessaa.',
            data.error || 'Invalid access code.'
          )
        );
        return;
      }
      setAccessCode('');
      setEmployeeId('');
      setShowEmployeeId(false);
      setCabinetSeat('');
      setShowCabinetSeat(false);
      onLoginSuccess(data.token, data.user, data.bureau ?? null);
      onClose();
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
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t.loginModalTitle}</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t.loginModalDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {sessionExpiredNotice && (
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
              {tr(
                'ከ2 ሰዓት በላይ ስለቆዩ ጥቆማዎችን ለማየት እባክዎ የይለፍ ቃልዎን እንደ አዲስ ያስገቡ።',
                'Sa’aatii 2 ol waan turteef, eeruuwwan ilaaluuf maaloo jecha iccitii keessan haaraatti galchaa.',
                'More than 2 hours have elapsed since you left. Please re-enter your password to view reports.'
              )}
            </div>
          )}

          {showEmployeeId && (
            <div>
              <label htmlFor="modal-employee-id" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'የሰራተኛ መለያ ቁጥር (ምሳሌ፡ SHS-LND-001)',
                  'Eenyummeessaa Hojjetaa (fkn: SHS-LND-001)',
                  'Employee ID (e.g., SHS-LND-001)'
                )}
              </label>
              <input
                id="modal-employee-id"
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                placeholder="SHS-LND-001"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          {showCabinetSeat && (
            <div>
              <label htmlFor="modal-cabinet-seat" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'የካቢኔ ወንበር ቁጥር (1–10)',
                  'Lakkoofsa Teessoo Kaabinee (1–10)',
                  'Cabinet Seat Number (1–10)'
                )}
              </label>
              <select
                id="modal-cabinet-seat"
                value={cabinetSeat}
                onChange={(e) => setCabinetSeat(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <option value="">
                  {tr('— ወንበር ይምረጡ —', '— Teessoo Filadhaa —', '— Select Seat —')}
                </option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((seat) => (
                  <option key={seat} value={String(seat)}>
                    SHS-CAB-{String(seat).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="modal-access-code" className="block text-xs font-medium text-slate-700 mb-1.5">
              {showEmployeeId || showCabinetSeat
                ? tr('የግል የይለፍ ቃል', 'Jecha Iccitii Dhuunfaa', 'Personal Password')
                : tr('የመግቢያ ኮድ ወይም የይለፍ ቃል', 'Koodii Seensaa yookiin Jecha Iccitii', 'Access Code or Password')}
            </label>
            <input
              id="modal-access-code"
              type="password"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder={t.accessCodePlaceholder}
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setShowCabinetSeat(false);
                setShowEmployeeId((v) => !v);
              }}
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
              onClick={() => {
                onClose();
                onOpenForgotPassword();
              }}
              className="text-slate-700 hover:text-emerald-800 hover:underline font-medium cursor-pointer"
            >
              {t.forgotPassword}
            </button>
          </div>

          <div className="text-xs text-slate-500 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="font-medium text-slate-700">
              {tr('የኮድ ምሳሌዎች፡', 'Gosa Koodiiwwanii:', 'Supported Code Types:')}
            </p>
            <p>{tr('· የከንቲባ ጽሕፈት ቤት ዋና ኮድ', '· Koodii Olaanaa Waajjira Kantiibaa', "· Mayor's Office Master Code")}</p>
            <p className="font-mono">
              · SHS-CAB-01-•••••• ({tr('የ10 ካቢኔ አባላት', 'Miseensota Kaabinee 10', 'Cabinet 1–10')})
            </p>
            <p className="font-mono">
              · SHS-LND-001-•••••• ({tr('የቢሮ ሰራተኞች', 'Hojjettoota Biiroo', 'Bureau Employees')})
            </p>
          </div>

          {error && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{loading ? t.loading : t.loginSubmit}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
