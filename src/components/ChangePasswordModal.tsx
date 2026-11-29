import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Lock, X } from 'lucide-react';
import { UI_TEXT, pickLocalized } from '../i18n.ts';
import type { Lang, SessionUser } from '../types.ts';

interface ChangePasswordModalProps {
  lang: Lang;
  isOpen: boolean;
  token: string | null;
  user: SessionUser | null;
  envMayorConfigured?: boolean;
  onSuccess?: () => void | Promise<void>;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  lang,
  isOpen,
  token,
  user,
  envMayorConfigured = false,
  onSuccess,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen || !user) return null;

  const isMayor = user.role === 'mayor';
  const isCabinet = user.role === 'cabinet';
  const isMayorLockedByEnv = isMayor && envMayorConfigured;
  const seatTag = isCabinet && user.seatNumber ? `SHS-CAB-${String(user.seatNumber).padStart(2, '0')}` : null;

  const modalTitle = isMayor
    ? tr(
        'የከንቲባ ጽሕፈት ቤት የይለፍ ቃል መቀየሪያ',
        'Jijjiirraa Jecha Iccitii Waajjira Kantiibaa',
        "Change Mayor's Office Password"
      )
    : isCabinet
      ? tr(
          'የካቢኔ አባል የግል የይለፍ ቃል መቀየሪያ',
          'Jijjiirraa Jecha Iccitii Miseensa Kaabinee',
          'Change Cabinet Member Password'
        )
      : tr('የሰራተኛ የይለፍ ቃል መቀየሪያ', 'Jijjiirraa Jecha Iccitii Hojjetaa', 'Change Employee Password');

  const modalSubtitle = isMayor
    ? tr(
        'የመጀመሪያውን ወይም የቀድሞውን የከንቲባ ጽሕፈት ቤት ኮድ በማስገባት አዲስ የግል የይለፍ ቃል ያስቀምጡ።',
        'Koodii yookiin jecha iccitii Waajjira Kantiibaa jalqabaa galchuudhaan jecha iccitii dhuunfaa haaraa qopheessaa.',
        "Enter your initial or current Mayor's Office code to set a new personal password."
      )
    : isCabinet
      ? tr(
          'የመጀመሪያውን የካቢኔ ኮድዎን ወይም የቀድሞውን የይለፍ ቃል በማስገባት የግል የይለፍ ቃልዎን ይቀይሩ።',
          'Koodii Kaabinee keessan isa jalqabaa yookiin jecha iccitii duraanii galchuudhaan jecha iccitii dhuunfaa keessan jijjiiraa.',
          'Enter your initial Cabinet access code or previous password to set a new personal password.'
        )
      : tr(
          'የቀድሞውን የመግቢያ ኮድ ወይም የይለፍ ቃል በማስገባት ወደ አዲስ የግል የይለፍ ቃል ይቀይሩ።',
          'Koodii seensaa yookiin jecha iccitii duraanii galchuudhaan gara jecha iccitii dhuunfaa haaraatti jijjiiraa.',
          'Enter your previous access code or password to set a new personal password.'
        );

  const handleClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccessInfo(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSuccessInfo(null);

    if (!currentPassword.trim()) {
      setError(
        tr(
          'እባክዎ የመጀመሪያውን ወይም የቀድሞውን የይለፍ ቃል ያስገቡ።',
          'Maaloo jecha iccitii jalqabaa yookiin duraanii galchaa.',
          'Please enter your initial or previous password.'
        )
      );
      return;
    }

    if (newPassword.trim().length < 6) {
      setError(
        tr(
          'አዲሱ የይለፍ ቃል ቢያንስ 6 ፊደላት ወይም ቁጥሮች መሆን አለበት።',
          'Jechi iccitii haaraan yoo xiqqaate qubee yookiin lakkoofsa 6 qabaachuu qaba.',
          'New password must be at least 6 characters.'
        )
      );
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      setError(
        tr(
          'አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም።',
          'Jechi iccitii haaraanii fi mirkaneessaan wal hin fakkaatan.',
          'New password and confirmation do not match.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'INVALID_CURRENT_PASSWORD') {
          setError(
            tr(
              'ያስገቡት የቀድሞው የይለፍ ቃል / ኮድ ትክክል አይደለም።',
              'Jechi iccitii duraanii / koodiin galchitan sirrii miti.',
              'Your previous password/code is incorrect.'
            )
          );
        } else if (data.error === 'SAME_PASSWORD') {
          setError(
            tr(
              'አዲሱ የይለፍ ቃል ከቀድሞው የተለየ መሆን አለበት።',
              'Jechi iccitii haaraan isa duraanii irraa adda ta’uu qaba.',
              'New password must be different from your previous password.'
            )
          );
        } else if (data.error === 'NEW_PASSWORD_LENGTH') {
          setError(
            tr(
              'አዲሱ የይለፍ ቃል ቢያንስ 6 ፊደላት ወይም ቁጥሮች መሆን አለበት።',
              'Jechi iccitii haaraan yoo xiqqaate qubee yookiin lakkoofsa 6 qabaachuu qaba.',
              'New password must be between 6 and 128 characters.'
            )
          );
        } else if (data.error === 'ENV_MAYOR_PASSWORD_LOCKED') {
          setError(
            tr(
              'የከንቲባ ጽሕፈት ቤት የይለፍ ቃል በሲስተም ቅንብር የተቆለፈ ስለሆነ ከዚህ መቀየር አይቻልም።',
              'Jechi iccitii Waajjira Kantiibaa qindaa’ina sirnaatiin waan eegameef as irraa jijjiiruun hin danda’amu.',
              "The Mayor's Office passcode is locked by server configuration and cannot be changed here."
            )
          );
        } else {
          setError(
            tr(
              'የይለፍ ቃሉን መቀየር አልተቻለም።',
              'Jecha iccitii jijjiiruun hin danda’amne.',
              data.error || 'Failed to update password.'
            )
          );
        }
        return;
      }

      if (isMayor) {
        setSuccessInfo(
          tr(
            'ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ ወደ ከንቲባ ጽሕፈት ቤት መግባት እና ወርሃዊ ሪፖርት መክፈት ይችላሉ።',
            'Amma booda jecha iccitii haaraan gara Waajjira Kantiibaatti seenuu fi gabaasa ji’aa banuu dandeessu.',
            "You can now sign in to the Mayor's Office and authorize monthly reports with your new password."
          )
        );
      } else if (isCabinet) {
        const tag = data.seatTag || seatTag || '';
        setSuccessInfo(
          tr(
            `ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ (${tag}) መግባት እና ወርሃዊ ሪፖርት መፈረም ይችላሉ።`,
            `Amma booda jecha iccitii haaraa keessaniin (${tag}) seenuu fi gabaasa ji’aa mallatteessuu dandeessu.`,
            `You can now sign in and verify monthly reports using your new password (${tag}).`
          )
        );
      } else {
        const tag = data.employeeTag || user.employeeTag || '';
        setSuccessInfo(
          tr(
            `ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ (እና በመለያ ቁጥርዎ ${tag}) መግባት ይችላሉ።`,
            `Amma booda jecha iccitii haaraa keessaniin (akkasumas eenyummeessaa ${tag}) seenuu dandeessu.`,
            `You can now sign in using your new password (and Employee ID ${tag}).`
          )
        );
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onSuccess) {
        await onSuccess();
      }
    } catch {
      setError(
        tr(
          'ከሰርቨር ጋር መገናኘት አልተቻለም።',
          'Sarvarii wajjin wal qunnamuun hin danda’amne.',
          'Network error connecting to server.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{modalTitle}</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{modalSubtitle}</p>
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

        <div className="mt-4 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-center justify-between gap-2">
          <span>
            {isMayor
              ? tr('የከንቲባ ጽሕፈት ቤት', 'Waajjira Kantiibaa', "Mayor's Office")
              : isCabinet
                ? tr('የካቢኔ መለያ', 'Eenyummeessaa Kaabinee', 'Cabinet Seat')
                : tr('የሰራተኛ መለያ ቁጥር', 'Eenyummeessaa Hojjetaa', 'Employee ID')}
          </span>
          <span className="font-mono font-semibold text-slate-900 truncate">
            {isMayor
              ? pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)
              : isCabinet
                ? seatTag || pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)
                : user.employeeTag || pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)}
          </span>
        </div>

        {isMayorLockedByEnv && (
          <div className="mt-4 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
            {tr(
              'ማሳሰቢያ፡ የከንቲባ ጽሕፈት ቤት ኮድ በሲስተሙ የአካባቢ ቅንብር የተቆለፈ ስለሆነ ከዚህ መቀየር አይችልም።',
              'Hubachiisa: Koodiin Waajjira Kantiibaa qindaa’ina naannoo sirnaatiin waan eegameef as irraa jijjiiramuu hin danda’u.',
              "Note: The Mayor's Office passcode is locked by environment configuration and cannot be changed here."
            )}
          </div>
        )}

        {successInfo ? (
          <div className="mt-5 space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-900 space-y-1">
                <p className="font-semibold">
                  {tr(
                    'የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል!',
                    'Jechi iccitii keessan milkaa’inaan jijjiirameera!',
                    'Your password has been updated successfully!'
                  )}
                </p>
                <p className="text-xs text-emerald-800 leading-relaxed">{successInfo}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                {tr('ዝጋ', 'Cufi', 'Done')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="prev-password-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'የመጀመሪያው / የቀድሞው የይለፍ ቃል (ወይም ኮድ)',
                  'Jecha Iccitii Jalqabaa / Duraanii (yookiin Koodii)',
                  'Initial / Previous Password (or Access Code)'
                )}
              </label>
              <input
                id="prev-password-input"
                type="password"
                required
                disabled={isMayorLockedByEnv}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                autoFocus
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
              />
            </div>

            <div>
              <label htmlFor="new-password-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'አዲስ የይለፍ ቃል (ቢያንስ 6 ፊደላት/ቁጥሮች)',
                  'Jecha Iccitii Haaraa (yoo xiqqaate qubee/lakkoofsa 6)',
                  'New Password (min 6 characters)'
                )}
              </label>
              <input
                id="new-password-input"
                type="password"
                required
                minLength={6}
                disabled={isMayorLockedByEnv}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
              />
            </div>

            <div>
              <label htmlFor="confirm-new-password-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                {tr(
                  'አዲሱን የይለፍ ቃል በድጋሚ ያረጋግጡ',
                  'Jecha Iccitii Haaraa Irra Deebiin Mirkaneessi',
                  'Confirm New Password'
                )}
              </label>
              <input
                id="confirm-new-password-input"
                type="password"
                required
                minLength={6}
                disabled={isMayorLockedByEnv}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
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
                disabled={saving || isMayorLockedByEnv}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Lock className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                <span>
                  {saving
                    ? t.loading
                    : tr('የይለፍ ቃል ቀይር', 'Jecha Iccitii Jijjiiri', 'Save New Password')}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
