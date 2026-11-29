import React, { useState } from 'react';
import { Check, Copy, Download, Edit3, KeyRound, Plus, Printer, Search, Users, X } from 'lucide-react';
import { UI_TEXT, pickLocalized, sanitizeCsvCell } from '../i18n.ts';
import type { Bureau, GeneratedEmployeeCode, Lang, SessionUser } from '../types.ts';

interface BureausDirectoryProps {
  lang: Lang;
  bureaus: Bureau[];
  user: SessionUser | null;
  token: string | null;
  onRefresh: () => Promise<void>;
}

export const BureausDirectory: React.FC<BureausDirectoryProps> = ({
  lang,
  bureaus,
  user,
  token,
  onRefresh,
}) => {
  const t = UI_TEXT[lang];
  const isMayor = user?.role === 'mayor';
  const tr = (am: string, om: string, en: string) => (lang === 'om' ? om : lang === 'en' ? en : am);

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingBureau, setEditingBureau] = useState<Bureau | null>(null);
  const [codeGenBureau, setCodeGenBureau] = useState<Bureau | null>(null);
  const [employeeCountInput, setEmployeeCountInput] = useState('20');
  const [generatedBatch, setGeneratedBatch] = useState<{
    bureau: Bureau;
    codes: GeneratedEmployeeCode[];
  } | null>(null);
  const [maskedCodesView, setMaskedCodesView] = useState<{
    bureau: Bureau;
    codes: Array<{ id: number; employee_index: number; code_masked: string; submissions_count: number }>;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Add / Edit form states
  const [formCode, setFormCode] = useState('');
  const [formNameAm, setFormNameAm] = useState('');
  const [formNameOm, setFormNameOm] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formDutiesAm, setFormDutiesAm] = useState('');
  const [formDutiesOm, setFormDutiesOm] = useState('');
  const [formDutiesEn, setFormDutiesEn] = useState('');
  const [formServicesAm, setFormServicesAm] = useState('');
  const [formServicesOm, setFormServicesOm] = useState('');
  const [formServicesEn, setFormServicesEn] = useState('');
  const [formEmpCount, setFormEmpCount] = useState('0');

  const filtered = bureaus.filter((b) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      b.code.toLowerCase().includes(q) ||
      b.name_am.toLowerCase().includes(q) ||
      (b.name_om || '').toLowerCase().includes(q) ||
      b.name_en.toLowerCase().includes(q) ||
      b.services_am.toLowerCase().includes(q) ||
      (b.services_om || '').toLowerCase().includes(q) ||
      b.duties_am.toLowerCase().includes(q) ||
      (b.duties_om || '').toLowerCase().includes(q)
    );
  });

  const resetForm = () => {
    setFormCode('');
    setFormNameAm('');
    setFormNameOm('');
    setFormNameEn('');
    setFormDutiesAm('');
    setFormDutiesOm('');
    setFormDutiesEn('');
    setFormServicesAm('');
    setFormServicesOm('');
    setFormServicesEn('');
    setFormEmpCount('0');
    setError('');
  };

  const handleAddBureau = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/bureaus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: formCode.trim().toUpperCase(),
          name_am: formNameAm.trim(),
          name_om: formNameOm.trim(),
          name_en: formNameEn.trim(),
          duties_am: formDutiesAm.trim(),
          duties_om: formDutiesOm.trim(),
          duties_en: formDutiesEn.trim(),
          services_am: formServicesAm.trim(),
          services_om: formServicesOm.trim(),
          services_en: formServicesEn.trim(),
          employee_count: Number(formEmpCount) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ቢሮውን መመዝገብ አልተቻለም።', 'Biiroo galmeessuun hin danda’amne.', 'Failed to add bureau'));
        return;
      }
      setShowAddForm(false);
      resetForm();
      if (data.generatedCodes && data.generatedCodes.length > 0) {
        setGeneratedBatch({ bureau: data.bureau, codes: data.generatedCodes });
      }
      await onRefresh();
    } catch {
      setError(tr('ቢሮውን መመዝገብ አልተቻለም።', 'Biiroo galmeessuun hin danda’amne.', 'Failed to create bureau.'));
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingBureau) return;
    setError('');
    setSaving(true);
    try {
      const res = await fetch(`/api/bureaus/${editingBureau.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name_am: formNameAm.trim(),
          name_om: formNameOm.trim(),
          name_en: formNameEn.trim(),
          duties_am: formDutiesAm.trim(),
          duties_om: formDutiesOm.trim(),
          duties_en: formDutiesEn.trim(),
          services_am: formServicesAm.trim(),
          services_om: formServicesOm.trim(),
          services_en: formServicesEn.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ለውጡን ማስቀመጥ አልተቻለም።', 'Jijjiirama olkaa’uun hin danda’amne.', 'Failed to update bureau'));
        return;
      }
      setEditingBureau(null);
      resetForm();
      await onRefresh();
    } catch {
      setError(tr('ለውጡን ማስቀመጥ አልተቻለም።', 'Jijjiirama olkaa’uun hin danda’amne.', 'Failed to update bureau.'));
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !codeGenBureau) return;
    setError('');
    const count = Number(employeeCountInput);
    if (!Number.isInteger(count) || count < 1 || count > 1000) {
      setError(
        tr(
          'የሰራተኞች ብዛት ከ1 እስከ 1000 መሆን አለበት።',
          'Baay’inni hojjettootaa 1 hanga 1000 gidduu ta’uu qaba.',
          'Employee count must be 1 to 1000.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/bureaus/${codeGenBureau.id}/generate-codes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ employeeCount: count }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ኮዶችን ማመንጨት አልተቻለም።', 'Koodii maddisiisuun hin danda’amne.', 'Failed to generate employee codes'));
        return;
      }
      setGeneratedBatch({ bureau: data.bureau, codes: data.generatedCodes });
      setCodeGenBureau(null);
      await onRefresh();
    } catch {
      setError(tr('ኮዶችን ማመንጨት አልተቻለም።', 'Koodii maddisiisuun hin danda’amne.', 'Failed to generate codes.'));
    } finally {
      setSaving(false);
    }
  };

  const handleViewMaskedCodes = async (bureau: Bureau) => {
    if (!token) return;
    setError('');
    try {
      const res = await fetch(`/api/bureaus/${bureau.id}/codes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || tr('ዝርዝሩን ማምጣት አልተቻለም።', 'Tarree koodii fiduun hin danda’amne.', 'Failed to load codes'));
        return;
      }
      setMaskedCodesView({ bureau, codes: data.codes || [] });
    } catch {
      setError(tr('ዝርዝሩን ማምጣት አልተቻለም።', 'Tarree koodii fiduun hin danda’amne.', 'Failed to load masked codes.'));
    }
  };

  const downloadEmployeeCsv = (bureau: Bureau, codes: GeneratedEmployeeCode[]) => {
    const header = [
      tr('የቢሮ ኮድ', 'Koodii Biiroo', 'Bureau Code'),
      tr('የቢሮ ስም', 'Maqaa Biiroo', 'Bureau Name'),
      tr('የሰራተኛ ቁጥር', 'Lakk. Hojjetaa', 'Employee #'),
      tr('የመግቢያ ኮድ', 'Koodii Seensaa', 'Access Code'),
    ]
      .map(sanitizeCsvCell)
      .join(',');
    const bureauLabel = pickLocalized(lang, bureau.name_am, bureau.name_om, bureau.name_en);
    const rows = codes.map((c) =>
      [bureau.code, bureauLabel, String(c.employeeIndex).padStart(3, '0'), c.code].map(sanitizeCsvCell).join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shashemene-${bureau.code.toLowerCase()}-employee-codes.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.bureausTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.bureausSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchBureaus}
              className="pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg w-64 sm:w-72 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
          {isMayor && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setEditingBureau(null);
                setShowAddForm(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addBureau}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>
      )}

      {/* Newly Generated Employee Codes Sheet */}
      {generatedBatch && (
        <section className="bg-white border border-emerald-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-emerald-800 font-mono">
                {generatedBatch.bureau.code} · {generatedBatch.codes.length}{' '}
                {tr('የሰራተኞች መግቢያ ኮዶች', 'Koodiiwwan Seensaa Hojjettootaa', 'Employee Access Codes')}
              </p>
              <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                {pickLocalized(
                  lang,
                  generatedBatch.bureau.name_am,
                  generatedBatch.bureau.name_om,
                  generatedBatch.bureau.name_en
                )}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {tr(
                  'እነዚህን ኮዶች ለቢሮው ሰራተኞች ለማከፋፈል አሁኑኑ በCSV ያውርዱ ወይም ያትሙ። ገጹ ከተዘጋ በኋላ ሙሉ ኮዶቹ በሚስጥር ይቀመጣሉ።',
                  'Koodiiwwan kunneen hojjettoota biiroof raabsuuf amma CSV’n buufadhaa yookiin maxxansaa. Fuulli kun erga cufamee booda koodiiwwan iccitiidhaan olkaa’amu.',
                  'Download or print these codes now for distribution to bureau staff. Plaintext codes are hidden once this sheet is dismissed.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => downloadEmployeeCsv(generatedBatch.bureau, generatedBatch.codes)}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4 max-h-96 overflow-y-auto pr-1">
            {generatedBatch.codes.map((c) => (
              <div
                key={c.employeeIndex}
                className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              >
                <div>
                  <span className="text-slate-500 font-mono tabular-nums mr-2">
                    #{String(c.employeeIndex).padStart(3, '0')}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">{c.code}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode(c.code)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer no-print"
                  title={tr('ቅዳ', 'Garagalchi', 'Copy')}
                >
                  {copiedCode === c.code ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Masked Codes Modal/Drawer */}
      {maskedCodesView && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {pickLocalized(
                  lang,
                  maskedCodesView.bureau.name_am,
                  maskedCodesView.bureau.name_om,
                  maskedCodesView.bureau.name_en
                )}{' '}
                — {tr('ንቁ የሰራተኛ ኮዶች', 'Koodiiwwan Hojjettootaa Hojjetan', 'Active Employee Codes')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {tr(
                  `ጠቅላላ ${maskedCodesView.codes.length} ኮዶች ተመዝግበዋል`,
                  `Waliigala koodiiwwan ${maskedCodesView.codes.length} galmaa'aniiru`,
                  `${maskedCodesView.codes.length} codes registered`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMaskedCodesView(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {maskedCodesView.codes.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              {tr(
                'ለዚህ ቢሮ ገና የሰራተኛ ኮድ አልተመነጨም።',
                'Biiroo kanaaf amma illee koodiin hojjetaa hin maddisiifamne.',
                'No employee codes have been generated for this bureau yet.'
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4 max-h-72 overflow-y-auto">
              {maskedCodesView.codes.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                >
                  <span className="font-mono text-slate-800">{c.code_masked}</span>
                  <span className="text-slate-500 tabular-nums">
                    {tr(`ጥቆማ: ${c.submissions_count}`, `Eeruu: ${c.submissions_count}`, `Reports: ${c.submissions_count}`)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Add / Edit Bureau Form */}
      {(showAddForm || editingBureau) && isMayor && (
        <section className="bg-white border border-slate-300 rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingBureau
                ? tr('የቢሮ መረጃ ማስተካከያ', 'Odeeffannoo Biiroo Sirreessuu', 'Edit Bureau Details')
                : tr('አዲስ የከተማ አስተዳደር ቢሮ መመዝገቢያ', 'Biiroo Bulchiinsa Magaalaa Haaraa Galmeessuu', 'Register New Municipal Bureau')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setEditingBureau(null);
              }}
              className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={editingBureau ? handleEditSave : handleAddBureau} className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
            {!editingBureau && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {tr('የቢሮ መለያ ኮድ (ምሳሌ፡ WTR)', 'Koodii Addaa Biiroo (fkn: WTR)', 'Bureau Short Code (e.g., WTR)')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                  placeholder="WTR"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono uppercase"
                />
              </div>
            )}

            {!editingBureau && (
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {tr(
                    'የሰራተኞች ብዛት (ወዲያውኑ ኮድ እንዲመነጭ)',
                    'Baay’ina Hojjettootaa (Koodii battalumatti maddisiisuuf)',
                    'Initial Employee Count (Auto-generates codes)'
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={formEmpCount}
                  onChange={(e) => setFormEmpCount(e.target.value)}
                  className="w-full max-w-xs px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ስም (በአማርኛ)', 'Maqaa Biiroo (Afaan Amaaraatiin)', 'Bureau Name (Amharic)')}
              </label>
              <input
                type="text"
                required={lang === 'am'}
                value={formNameAm}
                onChange={(e) => setFormNameAm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ስም (በኦሮሚኛ)', 'Maqaa Biiroo (Afaan Oromootiin)', 'Bureau Name (Afaan Oromoo)')}
              </label>
              <input
                type="text"
                required={lang === 'om'}
                value={formNameOm}
                onChange={(e) => setFormNameOm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ስም (በእንግሊዝኛ)', 'Maqaa Biiroo (Afaan Ingiliffaatiin)', 'Bureau Name (English)')}
              </label>
              <input
                type="text"
                required={lang === 'en'}
                value={formNameEn}
                onChange={(e) => setFormNameEn(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ሥራዎች (በአማርኛ)', 'Hojiiwwan Biiroo (Afaan Amaaraatiin)', 'Core Duties (Amharic)')}
              </label>
              <textarea
                required={lang === 'am'}
                rows={3}
                value={formDutiesAm}
                onChange={(e) => setFormDutiesAm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ሥራዎች (በኦሮሚኛ)', 'Hojiiwwan Biiroo (Afaan Oromootiin)', 'Core Duties (Afaan Oromoo)')}
              </label>
              <textarea
                required={lang === 'om'}
                rows={3}
                value={formDutiesOm}
                onChange={(e) => setFormDutiesOm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የቢሮው ሥራዎች (በእንግሊዝኛ)', 'Hojiiwwan Biiroo (Afaan Ingiliffaatiin)', 'Core Duties (English)')}
              </label>
              <textarea
                required={lang === 'en'}
                rows={3}
                value={formDutiesEn}
                onChange={(e) => setFormDutiesEn(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የሚሰጡት አገልግሎቶች (በአማርኛ)', 'Tajaajila Kennamu (Afaan Amaaraatiin)', 'Services (Amharic)')}
              </label>
              <textarea
                required={lang === 'am'}
                rows={3}
                value={formServicesAm}
                onChange={(e) => setFormServicesAm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የሚሰጡት አገልግሎቶች (በኦሮሚኛ)', 'Tajaajila Kennamu (Afaan Oromootiin)', 'Services (Afaan Oromoo)')}
              </label>
              <textarea
                required={lang === 'om'}
                rows={3}
                value={formServicesOm}
                onChange={(e) => setFormServicesOm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {tr('የሚሰጡት አገልግሎቶች (በእንግሊዝኛ)', 'Tajaajila Kennamu (Afaan Ingiliffaatiin)', 'Services (English)')}
              </label>
              <textarea
                required={lang === 'en'}
                rows={3}
                value={formServicesEn}
                onChange={(e) => setFormServicesEn(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-3 flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setEditingBureau(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                {saving ? t.loading : t.save}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Employee Count & Code Generation Modal */}
      {codeGenBureau && isMayor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{t.generateCodesBtn}</h3>
                <p className="text-xs text-slate-600 mt-1">
                  {pickLocalized(lang, codeGenBureau.name_am, codeGenBureau.name_om, codeGenBureau.name_en)} (
                  {codeGenBureau.code})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCodeGenBureau(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateCodes} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr(
                    'በዚህ መሥሪያ ቤት ያሉ ሰራተኞች ብዛት',
                    'Baay’ina hojjettoota waajjira kana keessa jiranii',
                    'Number of Employees in this Bureau'
                  )}
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={employeeCountInput}
                  onChange={(e) => setEmployeeCountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  {tr(
                    'ቁጥሩ ሲገባ ስርዓቱ ለእያንዳንዱ ሰራተኛ ልዩ የመግቢያ ኮድ ያመነጫል (ነባር ኮዶች በአዲስ ይተካሉ)።',
                    'Lakkoofsi kun yeroo galu sirnichi hojjetaa tokkoon tokkoon isaaf koodii seensaa addaa ni maddisiisa (koodiiwwan duraanii haaraan bakka bu’u).',
                    'Generates a unique access code for each employee (replaces previous codes for this bureau).'
                  )}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCodeGenBureau(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{saving ? t.loading : t.generateCodesBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bureaus Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.length === 0 ? (
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            {tr(
              'ከፍለጋው ጋር የሚዛመድ ቢሮ አልተገኘም።',
              'Biiroon barbaacha keessan wajjin wal simu hin argamne.',
              'No bureaus match your search query.'
            )}
          </div>
        ) : (
          filtered.map((b) => (
            <article key={b.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-2">
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-slate-700">{b.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.employeesLabel}: {b.employee_count}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={b.active_codes_count ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                      {t.activeCodesLabel}: {b.active_codes_count ?? 0}
                    </span>
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  {pickLocalized(lang, b.name_am, b.name_om, b.name_en)}
                </h2>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1">{t.dutiesLabel}</p>
                    <p className="text-slate-700 leading-relaxed">
                      {pickLocalized(lang, b.duties_am, b.duties_om, b.duties_en)}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-500 mb-1">{t.servicesLabel}</p>
                    <p className="text-slate-700 leading-relaxed">
                      {pickLocalized(lang, b.services_am, b.services_om, b.services_en)}
                    </p>
                  </div>
                </div>
              </div>

              {isMayor && (
                <div className="flex flex-wrap items-center gap-2 pt-5 mt-5 border-t border-slate-100 no-print">
                  <button
                    type="button"
                    onClick={() => {
                      setCodeGenBureau(b);
                      setEmployeeCountInput(String(b.employee_count > 0 ? b.employee_count : 20));
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.generateCodesBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewMaskedCodes(b)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{t.viewCodesBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setEditingBureau(b);
                      setFormNameAm(b.name_am);
                      setFormNameOm(b.name_om || '');
                      setFormNameEn(b.name_en);
                      setFormDutiesAm(b.duties_am);
                      setFormDutiesOm(b.duties_om || '');
                      setFormDutiesEn(b.duties_en);
                      setFormServicesAm(b.services_am);
                      setFormServicesOm(b.services_om || '');
                      setFormServicesEn(b.services_en);
                      setError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.editBureauBtn}</span>
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
};
