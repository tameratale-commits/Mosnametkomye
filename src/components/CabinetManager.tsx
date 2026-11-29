import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, KeyRound, Printer, RefreshCw } from 'lucide-react';
import { PasswordChangeCard } from './PasswordChangeCard.tsx';
import { UI_TEXT, pickLocalized, sanitizeCsvCell } from '../i18n.ts';
import type { CabinetSeat, GeneratedCabinetCode, Lang, SessionUser } from '../types.ts';

interface CabinetManagerProps {
  lang: Lang;
  token: string | null;
  user: SessionUser | null;
  onOpenLogin: () => void;
  onPasswordChanged?: () => void | Promise<void>;
  onSessionExpired?: (isCabinetTimeout?: boolean) => void;
}

export const CabinetManager: React.FC<CabinetManagerProps> = ({
  lang,
  token,
  user,
  onOpenLogin,
  onPasswordChanged,
  onSessionExpired,
}) => {
  const t = UI_TEXT[lang];
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [seats, setSeats] = useState<CabinetSeat[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editingSeat, setEditingSeat] = useState<number | null>(null);
  const [holderInput, setHolderInput] = useState('');
  const [titleAmInput, setTitleAmInput] = useState('');
  const [titleOmInput, setTitleOmInput] = useState('');
  const [titleEnInput, setTitleEnInput] = useState('');
  const [generatedSingle, setGeneratedSingle] = useState<{ seatNumber: number; code: string } | null>(null);
  const [generatedBatch, setGeneratedBatch] = useState<GeneratedCabinetCode[] | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isMayor = user?.role === 'mayor';
  const canView = user?.role === 'mayor' || user?.role === 'cabinet';

  const fetchSeats = async () => {
    if (!token || !canView) {
      setSeats([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/cabinet', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.status === 401) {
        setSeats([]);
        onSessionExpired?.(data?.error === 'CABINET_SESSION_EXPIRED');
        return;
      }
      if (!res.ok) {
        setError(data.error || tr('መረጃውን ማምጣት አልተቻለም።', 'Odeeffannoo fiduun hin danda’amne.', 'Failed to load cabinet seats'));
        return;
      }
      setSeats(data.cabinet || []);
    } catch {
      setError(tr('መረጃውን ማምጣት አልተቻለም።', 'Odeeffannoo fiduun hin danda’amne.', 'Network error loading cabinet seats.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeats();
  }, [token, user?.role]);

  const handleSaveSeat = async (seatNumber: number, regenerateCode: boolean) => {
    if (!token || !isMayor) return;
    setError('');
    try {
      const res = await fetch(`/api/cabinet/${seatNumber}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          holder_name: holderInput,
          title_am: titleAmInput,
          title_om: titleOmInput,
          title_en: titleEnInput,
          regenerateCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ለውጡን ማስቀመጥ አልተቻለም።', 'Jijjiirama olkaa’uun hin danda’amne.', 'Failed to update seat'));
        return;
      }
      if (data.generatedCode) {
        setGeneratedSingle({ seatNumber, code: data.generatedCode });
      }
      setEditingSeat(null);
      await fetchSeats();
    } catch {
      setError(tr('ለውጡን ማስቀመጥ አልተቻለም።', 'Jijjiirama olkaa’uun hin danda’amne.', 'Failed to save changes.'));
    }
  };

  const handleRegenerateAll = async () => {
    if (!token || !isMayor) return;
    setError('');
    try {
      const res = await fetch('/api/cabinet/regenerate-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ኮዶችን ማመንጨት አልተቻለም።', 'Koodii maddisiisuun hin danda’amne.', 'Failed to regenerate cabinet codes'));
        return;
      }
      setGeneratedBatch(data.cabinetCodes || []);
      await fetchSeats();
    } catch {
      setError(tr('ኮዶችን ማመንጨት አልተቻለም።', 'Koodii maddisiisuun hin danda’amne.', 'Failed to regenerate codes.'));
    }
  };

  const copyText = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignore
    }
  };

  const downloadCsv = (codes: GeneratedCabinetCode[]) => {
    const header = [
      tr('ተ.ቁ', 'Lakk.', 'Seat'),
      tr('የካቢኔ ዘርፍ', 'Damee Kaabinee', 'Sector'),
      tr('የኃላፊ ስም', 'Maqaa Itti Gaafatamaa', 'Holder Name'),
      tr('የመግቢያ ኮድ', 'Koodii Seensaa', 'Access Code'),
    ]
      .map(sanitizeCsvCell)
      .join(',');
    const rows = codes.map((c) =>
      [c.seatNumber, pickLocalized(lang, c.titleAm, c.titleOm, c.titleEn), c.holderName, c.code]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shashemene-cabinet-codes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!canView) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto text-center">
        <KeyRound className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900 mb-2">
          {tr('የ10 ካቢኔ አባላት አስተዳደር', 'Bulchiinsa Miseensota Kaabinee 10', '10 Cabinet Members Access Management')}
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          {tr(
            'የ10ሩ ካቢኔ አባላትን መረጃ እና የመግቢያ ኮዶች ለማየት በከንቲባ ጽሕፈት ቤት ወይም በካቢኔ ኮድ ይግቡ።',
            'Odeeffannoo fi koodii seensaa miseensota Kaabinee 10 ilaaluuf koodii Waajjira Kantiibaa yookiin Kaabineen seenaa.',
            "Sign in with a Mayor's Office or Cabinet Member access code to inspect the 10 Cabinet seats."
          )}
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          {t.signIn}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr('የ10 ካቢኔ አባላት እና የመግቢያ ኮዶች', 'Miseensota Kaabinee 10 fi Koodiiwwan Seensaa', '10 Cabinet Members & Access Codes')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {tr(
              'ወርሃዊ የሙስና ጥቆማ ማጠቃለያን ለመክፈት የከንቲባ ጽሕፈት ቤት ኮድ እና የእነዚህ 10 ካቢኔ አባላት ኮዶች ያስፈልጋሉ።',
              'Cuunfaa gabaasa eeruu malaammaltummaa ji’aa banuuf koodiin Waajjira Kantiibaa fi koodiiwwan miseensota Kaabinee 10 kanaa barbaachisu.',
              "Monthly consolidated reports unlock only when the Mayor's Office code and all 10 Cabinet codes are entered."
            )}
          </p>
        </div>
        {isMayor && (
          <button
            type="button"
            onClick={handleRegenerateAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {tr('ለ10ሩም ካቢኔ አዲስ ኮድ አመንጭ', 'Kaabinee 10 Hundaaf Koodii Haaraa Maddisiisi', 'Generate New Codes for All 10 Seats')}
            </span>
          </button>
        )}
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>
      )}

      {generatedSingle && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {tr(
                `ካቢኔ ${String(generatedSingle.seatNumber).padStart(2, '0')} — አዲስ የመግቢያ ኮድ`,
                `Kaabinee ${String(generatedSingle.seatNumber).padStart(2, '0')} — Koodii Seensaa Haaraa`,
                `Cabinet Seat ${generatedSingle.seatNumber} — New Access Code`
              )}
            </p>
            <p className="text-lg font-mono font-semibold text-slate-900 mt-1">{generatedSingle.code}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(generatedSingle.code)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
            >
              {copiedCode === generatedSingle.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedCode === generatedSingle.code
                  ? tr('ተቀድቷል', 'Garagalfameera', 'Copied')
                  : tr('ኮዱን ቅዳ', 'Koodicha Garagalchi', 'Copy Code')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setGeneratedSingle(null)}
              className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {tr('ዝጋ', 'Cufi', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

      {generatedBatch && (
        <div className="bg-white border border-emerald-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {tr('አዲስ የ10 ካቢኔ ኮዶች ዝርዝር', 'Tarree Koodiiwwan Kaabinee 10 Haaraa', 'Newly Generated 10 Cabinet Codes')}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {tr(
                  'ለካቢኔ አባላት ለማከፋፈል አሁኑኑ ያውርዱ ወይም ያትሙ።',
                  'Miseensota Kaabineef raabsuuf amma buufadhaa yookiin maxxansaa.',
                  'Download or print for immediate distribution.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => downloadCsv(generatedBatch)}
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
                <span>{tr('አትም', 'Maxxansi', 'Print')}</span>
              </button>
              <button
                type="button"
                onClick={() => setGeneratedBatch(null)}
                className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {tr('ዝጋ', 'Cufi', 'Close')}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            {generatedBatch.map((c) => (
              <div key={c.seatNumber} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="min-w-0 pr-3">
                  <p className="text-xs text-slate-500 truncate">
                    {pickLocalized(lang, c.titleAm, c.titleOm, c.titleEn)}
                  </p>
                  <p className="text-sm font-mono font-semibold text-slate-900 mt-0.5">{c.code}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(c.code)}
                  className="p-2 text-slate-600 hover:text-slate-900 rounded cursor-pointer shrink-0 no-print"
                  title={tr('ቅዳ', 'Garagalchi', 'Copy')}
                >
                  {copiedCode === c.code ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">{tr('የካቢኔ ዘርፍ', 'Damee Kaabinee', 'Cabinet Sector')}</th>
                <th className="py-3 px-4">{tr('የኃላፊ ስም', 'Maqaa Itti Gaafatamaa', 'Holder Name')}</th>
                <th className="py-3 px-4">{tr('የኮድ ሁኔታ', 'Haala Koodii', 'Code Status')}</th>
                {isMayor && <th className="py-3 px-4 text-right no-print">{tr('ተግባር', 'Gocha', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {t.loading}
                  </td>
                </tr>
              ) : (
                seats.map((seat) => {
                  const isEditing = editingSeat === seat.seat_number;
                  return (
                    <tr key={seat.seat_number} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                        {String(seat.seat_number).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={titleAmInput}
                              onChange={(e) => setTitleAmInput(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                              placeholder="Amharic title"
                            />
                            <input
                              type="text"
                              value={titleOmInput}
                              onChange={(e) => setTitleOmInput(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                              placeholder="Maqaa Damee (Afaan Oromoo)"
                            />
                            <input
                              type="text"
                              value={titleEnInput}
                              onChange={(e) => setTitleEnInput(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                              placeholder="English title"
                            />
                          </div>
                        ) : (
                          <span className="font-medium text-slate-900">
                            {pickLocalized(lang, seat.title_am, seat.title_om, seat.title_en)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {isEditing ? (
                          <input
                            type="text"
                            value={holderInput}
                            onChange={(e) => setHolderInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                            placeholder={tr('የኃላፊ ስም ያስገቡ', 'Maqaa itti gaafatamaa galchaa', 'Enter name')}
                          />
                        ) : (
                          seat.holder_name || (
                            <span className="text-slate-400">
                              {tr('አልተሞላም', 'Hin guutamne', 'Unassigned')}
                            </span>
                          )
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {seat.has_code ? (
                          seat.code_prefix
                        ) : (
                          <span className="text-amber-700">
                            {tr('ኮድ አልተመነጨም', 'Koodiin hin maddisiifamne', 'Not generated')}
                          </span>
                        )}
                      </td>
                      {isMayor && (
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveSeat(seat.seat_number, false)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded cursor-pointer"
                              >
                                {t.save}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSeat(null)}
                                className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                {t.cancel}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSeat(seat.seat_number);
                                  setHolderInput(seat.holder_name);
                                  setTitleAmInput(seat.title_am);
                                  setTitleOmInput(seat.title_om || '');
                                  setTitleEnInput(seat.title_en);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                              >
                                {tr('አስተካክል', 'Sirreessi', 'Edit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setHolderInput(seat.holder_name);
                                  setTitleAmInput(seat.title_am);
                                  setTitleOmInput(seat.title_om || '');
                                  setTitleEnInput(seat.title_en);
                                  handleSaveSeat(seat.seat_number, true);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer"
                              >
                                {tr('ኮድ አድስ', 'Koodii Haaromsi', 'Rotate Code')}
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {user?.role === 'cabinet' && (
        <PasswordChangeCard
          lang={lang}
          token={token}
          user={user}
          collapsible
          defaultExpanded
          onSuccess={onPasswordChanged}
        />
      )}
    </div>
  );
};
