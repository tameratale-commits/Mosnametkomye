import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, KeyRound, Lock } from 'lucide-react';
import { UI_TEXT, pickLocalized } from '../i18n.ts';
import type { Lang, SessionUser } from '../types.ts';

interface PasswordChangeCardProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  envMayorConfigured?: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  compact?: boolean;
  onSuccess?: () => void | Promise<void>;
  onCancel?: () => void;
}

export const PasswordChangeCard: React.FC<PasswordChangeCardProps> = ({
  lang,
  token,
  user,
  envMayorConfigured = false,
  collapsible = false,
  defaultExpanded = true,
  compact = false,
  onSuccess,
  onCancel,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user || !token) return null;

  const isMayor = user.role === 'mayor';
  const isCabinet = user.role === 'cabinet';
  const isMayorLockedByEnv = isMayor && envMayorConfigured;

  const title = isMayor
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
      : tr(
          'የሰራተኛ የይለፍ ቃል መቀየሪያ',
          'Jijjiirraa Jecha Iccitii Hojjetaa',
          'Change Employee Password'
        );

  const subtitle = isMayor
    ? tr(
        'የመጀመሪያውን ወይም የቀድሞውን የከንቲባ ጽሕፈት ቤት ኮድ በማስገባት አዲስ የግል የይለፍ ቃል ያስቀምጡ።',
        'Koodii yookiin jecha iccitii Waajjira Kantiibaa jalqabaa galchuudhaan jecha iccitii dhuunfaa haaraa qopheessaa.',
        "Enter your initial or current Mayor's Office code to set a new personal password."
      )
    : isCabinet
      ? tr(
          'የመጀመሪያውን የካቢኔ ኮድዎን (ወይም የቀድሞውን የይለፍ ቃል) በማስገባት የግል የይለፍ ቃልዎን ይቀይሩ።',
          'Koodii Kaabinee keessan isa jalqabaa (yookiin jecha iccitii duraanii) galchuudhaan jecha iccitii dhuunfaa keessan jijjiiraa.',
          'Enter your initial Cabinet access code (or previous password) to set a new personal password.'
        )
      : tr(
          'የቀድሞውን የመግቢያ ኮድ ወይም የይለፍ ቃል በማስገባት ወደ አዲስ የግል የይለፍ ቃል ይቀይሩ።',
          'Koodii seensaa yookiin jecha iccitii duraanii galchuudhaan gara jecha iccitii dhuunfaa haaraatti jijjiiraa.',
          'Enter your previous access code or password to set a new personal password.'
        );

  const seatTag =
    isCabinet && user.seatNumber ? `SHS-CAB-${String(user.seatNumber).padStart(2, '0')}` : null;

  const accountBadgeLabel = isMayor
    ? tr('የከንቲባ ጽሕፈት ቤት', 'Waajjira Kantiibaa', "Mayor's Office")
    : isCabinet
      ? tr('የካቢኔ ወንበር መለያ', 'Eenyummeessaa Teessoo Kaabinee', 'Cabinet Seat ID')
      : tr('የሰራተኛ መለያ ቁጥር', 'Eenyummeessaa Hojjetaa', 'Employee ID');

  const accountBadgeValue = isMayor
    ? pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)
    : isCabinet
      ? `${seatTag || ''} · ${pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn)}`
      : user.employeeTag || pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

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
              'ያስገቡት የመጀመሪያው / የቀድሞው የይለፍ ቃል ትክክል አይደለም።',
              'Jechi iccitii jalqabaa / duraanii galchitan sirrii miti.',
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
              'አዲሱ የይለፍ ቃል ከ6 እስከ 128 ፊደላት/ቁጥሮች መሆን አለበት።',
              'Jechi iccitii haaraan qubee/lakkoofsa 6 hanga 128 ta’uu qaba.',
              'New password must be between 6 and 128 characters.'
            )
          );
        } else if (data.error === 'ENV_MAYOR_PASSWORD_LOCKED') {
          setError(
            tr(
              'የከንቲባ ጽሕፈት ቤት የይለፍ ቃል በሲስተም ቅንብር (environment) የተቆለፈ ስለሆነ ከዚህ ገጽ መቀየር አይቻልም።',
              'Jechi iccitii Waajjira Kantiibaa qindaa’ina sirnaatiin waan eegameef fuula kana irraa jijjiiruun hin danda’amu.',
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

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      if (isMayor) {
        setSuccessMessage(
          tr(
            'የከንቲባ ጽሕፈት ቤት የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል! ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ መግባት እና ወርሃዊ ሪፖርት መክፈት ይችላሉ።',
            'Jechi iccitii Waajjira Kantiibaa keessan milkaa’inaan jijjiirameera! Amma booda jecha iccitii haaraan seenuu fi gabaasa ji’aa banuu dandeessu.',
            "Mayor's Office password updated successfully! Use your new password to sign in and verify monthly reports."
          )
        );
      } else if (isCabinet) {
        const tag = data.seatTag || seatTag || '';
        setSuccessMessage(
          tr(
            `የካቢኔ የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል! (${tag}) ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ መግባት እና ወርሃዊ ሪፖርት መፈረም ይችላሉ።`,
            `Jechi iccitii Kaabinee keessan milkaa’inaan jijjiirameera! (${tag}) Amma booda jecha iccitii haaraa keessaniin seenuu fi gabaasa ji’aa mallatteessuu dandeessu.`,
            `Cabinet password updated successfully! (${tag}) Use your new password to sign in and verify monthly reports.`
          )
        );
      } else {
        const tag = data.employeeTag || user.employeeTag || '';
        setSuccessMessage(
          tr(
            `የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል! ከአሁን በኋላ በአዲሱ የይለፍ ቃልዎ (እና በመለያ ቁጥርዎ ${tag}) መግባት ይችላሉ።`,
            `Jechi iccitii keessan milkaa’inaan jijjiirameera! Amma booda jecha iccitii haaraa keessaniin (akkasumas eenyummeessaa ${tag}) seenuu dandeessu.`,
            `Your password has been updated successfully! You can now sign in using your new password (and Employee ID ${tag}).`
          )
        );
      }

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
    <section
      className={`bg-white border border-slate-200 rounded-xl no-print ${
        compact ? 'p-5' : 'p-6'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{subtitle}</p>
          </div>
        </div>

        {collapsible && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {expanded
                ? tr('ዝጋ', 'Cufi', 'Hide')
                : tr('የይለፍ ቃል ቀይር', 'Jecha Iccitii Jijjiiri', 'Change Password')}
            </span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {(!collapsible || expanded) && (
        <div className="mt-5 pt-4 border-t border-slate-200 space-y-4">
          <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>{accountBadgeLabel}</span>
            <span className="font-mono font-semibold text-slate-900">{accountBadgeValue}</span>
          </div>

          {isMayorLockedByEnv && (
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              {tr(
                'ማሳሰቢያ፡ የከንቲባ ጽሕፈት ቤት ኮድ በሲስተሙ የአካባቢ ቅንብር የተሰጠ ከሆነ ከዚህ ቅጽ መቀየር አይችልም።',
                'Hubachiisa: Koodiin Waajjira Kantiibaa qindaa’ina naannoo sirnaatiin yoo kenname fuula kana irraa jijjiiramuu hin danda’u.',
                "Note: When the Mayor's Office passcode is managed by environment configuration, changing it from this form is disabled."
              )}
            </div>
          )}

          {successMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900 leading-relaxed space-y-1">
                <p className="font-semibold">
                  {tr(
                    'የይለፍ ቃልዎ ተቀይሯል!',
                    'Jechi iccitii keessan jijjiirameera!',
                    'Password Updated!'
                  )}
                </p>
                <p>{successMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr(
                    'የመጀመሪያው / የቀድሞው የይለፍ ቃል',
                    'Jecha Iccitii Jalqabaa / Duraanii',
                    'Initial / Previous Password'
                  )}
                </label>
                <input
                  type="password"
                  required
                  disabled={isMayorLockedByEnv}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr(
                    'አዲስ የይለፍ ቃል (ቢያንስ 6)',
                    'Jecha Iccitii Haaraa (yoo xiqqaate 6)',
                    'New Password (min 6 chars)'
                  )}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  disabled={isMayorLockedByEnv}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr(
                    'አዲሱን የይለፍ ቃል ያረጋግጡ',
                    'Jecha Iccitii Haaraa Mirkaneessi',
                    'Confirm New Password'
                  )}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  disabled={isMayorLockedByEnv}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  {t.cancel}
                </button>
              )}
              <button
                type="submit"
                disabled={saving || isMayorLockedByEnv}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Lock className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                <span>
                  {saving
                    ? t.loading
                    : tr('አዲሱን የይለፍ ቃል አስቀምጥ', 'Jecha Iccitii Haaraa Olkaa’i', 'Save New Password')}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
