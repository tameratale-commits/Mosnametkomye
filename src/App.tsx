import { useCallback, useEffect, useRef, useState } from 'react';
import { Globe, KeyRound, LogOut } from 'lucide-react';
import { AuthModal } from './components/AuthModal.tsx';
import { BureausDirectory } from './components/BureausDirectory.tsx';
import { CabinetManager } from './components/CabinetManager.tsx';
import { ChangePasswordModal } from './components/ChangePasswordModal.tsx';
import { ForgotPasswordModal } from './components/ForgotPasswordModal.tsx';
import { ForgottenPasswordsPage } from './components/ForgottenPasswordsPage.tsx';
import { MayorOfficePage } from './components/MayorOfficePage.tsx';
import { MonthlyReportVault } from './components/MonthlyReportVault.tsx';
import { OverviewSection } from './components/OverviewSection.tsx';
import { ReportSubmission } from './components/ReportSubmission.tsx';
import { UI_TEXT, pickLocalized } from './i18n.ts';
import type {
  ActiveView,
  Bureau,
  GeneratedCabinetCode,
  Lang,
  SessionUser,
  SystemStatus,
} from './types.ts';

const CABINET_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export default function App() {
  const [lang, setLang] = useState<Lang>('om');
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [bureaus, setBureaus] = useState<Bureau[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [employeeBureau, setEmployeeBureau] = useState<Bureau | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [newlyGeneratedCabinet, setNewlyGeneratedCabinet] = useState<GeneratedCabinetCode[] | null>(null);

  const lastCabinetActivityRef = useRef<number>(Date.now());
  const lastCabinetReportAccessRef = useRef<number>(Date.now());

  const t = UI_TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
  }, [lang, t.pageTitle]);

  const loadPublicData = useCallback(async () => {
    try {
      const [statusRes, bureausRes] = await Promise.all([fetch('/api/system/status'), fetch('/api/bureaus')]);
      if (statusRes.ok) {
        setStatus(await statusRes.json());
      }
      if (bureausRes.ok) {
        const bData = await bureausRes.json();
        setBureaus(bData.bureaus || []);
      }
    } catch {
      // network error handled gracefully
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  const expireCabinetSession = useCallback(
    (openPrompt = true) => {
      if (token) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {
          // ignore
        });
      }
      setToken(null);
      setUser(null);
      setEmployeeBureau(null);
      setNewlyGeneratedCabinet(null);
      setChangePasswordOpen(false);
      setSessionExpiredNotice(true);
      if (openPrompt) {
        setAuthModalOpen(true);
      }
    },
    [token]
  );

  useEffect(() => {
    if (user?.role !== 'cabinet') return;

    const now = Date.now();
    lastCabinetActivityRef.current = now;
    lastCabinetReportAccessRef.current = now;

    const checkTimeout = () => {
      if (Date.now() - lastCabinetActivityRef.current >= CABINET_IDLE_TIMEOUT_MS) {
        expireCabinetSession(true);
        return true;
      }
      return false;
    };

    const recordActivity = () => {
      if (checkTimeout()) return;
      lastCabinetActivityRef.current = Date.now();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkTimeout();
      }
    };

    window.addEventListener('pointerdown', recordActivity, { passive: true });
    window.addEventListener('keydown', recordActivity);
    window.addEventListener('scroll', recordActivity, { passive: true });
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const intervalId = window.setInterval(checkTimeout, 30000);

    return () => {
      window.removeEventListener('pointerdown', recordActivity);
      window.removeEventListener('keydown', recordActivity);
      window.removeEventListener('scroll', recordActivity);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [user?.role, expireCabinetSession]);

  const handleNavigate = (view: ActiveView) => {
    if (user?.role === 'cabinet') {
      const now = Date.now();
      const idleElapsed = now - lastCabinetActivityRef.current >= CABINET_IDLE_TIMEOUT_MS;
      const reportElapsed = view === 'monthly' && now - lastCabinetReportAccessRef.current >= CABINET_IDLE_TIMEOUT_MS;
      if (idleElapsed || reportElapsed) {
        setActiveView(view);
        expireCabinetSession(true);
        return;
      }
      lastCabinetActivityRef.current = now;
      if (view === 'monthly') {
        lastCabinetReportAccessRef.current = now;
      }
    }
    setActiveView(view);
  };

  const handleLoginSuccess = (newToken: string, loggedUser: SessionUser, bureau?: Bureau | null) => {
    const now = Date.now();
    lastCabinetActivityRef.current = now;
    lastCabinetReportAccessRef.current = now;
    setSessionExpiredNotice(false);
    setToken(newToken);
    setUser(loggedUser);
    setEmployeeBureau(bureau ?? null);
    if (loggedUser.role === 'employee') {
      setActiveView('report');
    } else if (loggedUser.role === 'cabinet') {
      setActiveView('monthly');
    } else if (loggedUser.role === 'mayor') {
      setActiveView('mayor');
    }
    loadPublicData();
  };

  const handleBootstrapSuccess = (
    newToken: string,
    loggedUser: SessionUser,
    cabinetCodes: GeneratedCabinetCode[]
  ) => {
    setSessionExpiredNotice(false);
    setToken(newToken);
    setUser(loggedUser);
    setNewlyGeneratedCabinet(cabinetCodes);
    loadPublicData();
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore
      }
    }
    setToken(null);
    setUser(null);
    setEmployeeBureau(null);
    setNewlyGeneratedCabinet(null);
    setSessionExpiredNotice(false);
    setActiveView('overview');
  };

  const navLinkClass = (view: ActiveView) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 border-b-2 ${
      activeView === view
        ? 'text-slate-900 border-emerald-800'
        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
    }`;

  const guestBannerText =
    lang === 'om'
      ? 'Waajjira Kantiibaa · Waltajjii Uummataa fi Hojjettootaa'
      : lang === 'en'
        ? "Mayor's Office · Anti-Corruption Portal"
        : 'የከንቲባ ጽሕፈት ቤት · የህዝብና የሰራተኞች መድረክ';

  const footerLeft =
    lang === 'om'
      ? '© 2026 Bulchiinsa Magaalaa Shaashamannee — Waajjira Kantiibaa'
      : lang === 'en'
        ? "© 2026 Shashemene City Administration — Mayor's Office"
        : '© 2026 የሻሸመኔ ከተማ አስተዳደር — የከንቲባ ጽሕፈት ቤት';

  const footerRight =
    lang === 'om'
      ? 'Malaammaltummaa ittisuun tajaajila uummataa iftoomaa fi itti gaafatamummaa qabu haa ijaarru'
      : lang === 'en'
        ? 'Building transparent and accountable municipal public service'
        : 'ሙስናን በመከላከል ግልጽና ተጠያቂ የሕዝብ አገልግሎት እንገንባ';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            {t.brandName}
          </button>

          {/* Zone 2: Clean Single-Line Text Navigation Links */}
          <nav className="hidden md:flex items-center gap-5">
            <button type="button" onClick={() => handleNavigate('overview')} className={navLinkClass('overview')}>
              {t.navOverview}
            </button>
            {user?.role === 'mayor' && (
              <button type="button" onClick={() => handleNavigate('mayor')} className={navLinkClass('mayor')}>
                {t.navMayor}
              </button>
            )}
            {user?.role === 'mayor' && (
              <button type="button" onClick={() => handleNavigate('bureaus')} className={navLinkClass('bureaus')}>
                {t.navBureaus}
              </button>
            )}
            {user?.role !== 'mayor' && (
              <button type="button" onClick={() => handleNavigate('report')} className={navLinkClass('report')}>
                {t.navReport}
              </button>
            )}
            {(user?.role === 'mayor' || user?.role === 'cabinet') && (
              <button type="button" onClick={() => handleNavigate('monthly')} className={navLinkClass('monthly')}>
                {t.navMonthly}
              </button>
            )}
            {(user?.role === 'mayor' || user?.role === 'cabinet') && (
              <button type="button" onClick={() => handleNavigate('cabinet')} className={navLinkClass('cabinet')}>
                {t.navCabinet}
              </button>
            )}
            {user?.role === 'mayor' && (
              <button type="button" onClick={() => handleNavigate('forgot')} className={navLinkClass('forgot')}>
                {t.navForgot}
                {status?.pendingPasswordResets ? ` (${status.pendingPasswordResets})` : ''}
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSessionExpiredNotice(false);
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Sub-Toolbar (Language Switcher, Mobile Nav, Session Context) */}
      <div className="bg-white border-b border-slate-200/80 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="font-medium text-slate-800">
              {user ? pickLocalized(lang, user.labelAm, user.labelOm, user.labelEn) : guestBannerText}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Mobile view switcher */}
            <div className="flex md:hidden items-center gap-2 overflow-x-auto">
              <select
                aria-label={lang === 'om' ? 'Filannoo Fuulaa' : lang === 'en' ? 'Navigation' : 'ማውጫ'}
                value={activeView}
                onChange={(e) => handleNavigate(e.target.value as ActiveView)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md"
              >
                <option value="overview">{t.navOverview}</option>
                {user?.role === 'mayor' && <option value="mayor">{t.navMayor}</option>}
                {user?.role === 'mayor' && <option value="bureaus">{t.navBureaus}</option>}
                {user?.role !== 'mayor' && <option value="report">{t.navReport}</option>}
                {(user?.role === 'mayor' || user?.role === 'cabinet') && (
                  <option value="monthly">{t.navMonthly}</option>
                )}
                {(user?.role === 'mayor' || user?.role === 'cabinet') && (
                  <option value="cabinet">{t.navCabinet}</option>
                )}
                {user?.role === 'mayor' && (
                  <option value="forgot">
                    {t.navForgot}
                    {status?.pendingPasswordResets ? ` (${status.pendingPasswordResets})` : ''}
                  </option>
                )}
              </select>
            </div>

            {user && (
              <button
                type="button"
                onClick={() => setChangePasswordOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {lang === 'om'
                    ? 'Jecha Iccitii Jijjiiri'
                    : lang === 'en'
                      ? 'Change Password'
                      : 'የይለፍ ቃል ቀይር'}
                </span>
              </button>
            )}

            {/* 3-Language Segmented Control */}
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
              <Globe className="w-3.5 h-3.5 text-slate-500 ml-2 mr-1 shrink-0" />
              <button
                type="button"
                onClick={() => setLang('om')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'om' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Afaan Oromoo
              </button>
              <button
                type="button"
                onClick={() => setLang('am')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'am' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                አማርኛ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeView === 'overview' && (
          <OverviewSection
            lang={lang}
            status={status}
            user={user}
            onNavigate={handleNavigate}
            onOpenLogin={() => {
              setSessionExpiredNotice(false);
              setAuthModalOpen(true);
            }}
            onBootstrapSuccess={handleBootstrapSuccess}
            newlyGeneratedCabinet={newlyGeneratedCabinet}
            onDismissCabinetSheet={() => setNewlyGeneratedCabinet(null)}
          />
        )}

        {activeView === 'mayor' && (
          <MayorOfficePage
            lang={lang}
            token={token}
            user={user}
            status={status}
            bureaus={bureaus}
            onNavigate={handleNavigate}
            onOpenLogin={() => setAuthModalOpen(true)}
            onPasswordChanged={loadPublicData}
          />
        )}

        {activeView === 'bureaus' && (
          <BureausDirectory
            lang={lang}
            bureaus={bureaus}
            user={user}
            token={token}
            onRefresh={loadPublicData}
          />
        )}

        {activeView === 'report' && (
          <ReportSubmission
            lang={lang}
            token={token}
            user={user}
            employeeBureau={employeeBureau}
            currentMonth={status?.currentMonth || '2026-11'}
            onLoginSuccess={handleLoginSuccess}
            onOpenChangePassword={() => setChangePasswordOpen(true)}
            onOpenForgotPassword={() => setForgotPasswordOpen(true)}
            onReportSubmitted={loadPublicData}
          />
        )}

        {activeView === 'monthly' && (
          <MonthlyReportVault
            lang={lang}
            token={token}
            user={user}
            currentMonth={status?.currentMonth || '2026-11'}
            sessionExpiredNotice={sessionExpiredNotice}
            onOpenLogin={() => setAuthModalOpen(true)}
            onVaultChanged={loadPublicData}
            onSessionExpired={() => expireCabinetSession(true)}
          />
        )}

        {activeView === 'cabinet' && (
          <CabinetManager
            lang={lang}
            token={token}
            user={user}
            onOpenLogin={() => setAuthModalOpen(true)}
            onPasswordChanged={loadPublicData}
            onSessionExpired={() => expireCabinetSession(true)}
          />
        )}

        {activeView === 'forgot' && (
          <ForgottenPasswordsPage
            lang={lang}
            token={token}
            user={user}
            onOpenLogin={() => setAuthModalOpen(true)}
            onUpdated={loadPublicData}
          />
        )}
      </main>

      {/* Clean Institutional Footer */}
      <footer className="bg-white border-t border-slate-200 py-5 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>{footerLeft}</p>
          <p>{footerRight}</p>
        </div>
      </footer>

      <AuthModal
        lang={lang}
        isOpen={authModalOpen}
        sessionExpiredNotice={sessionExpiredNotice}
        onClose={() => setAuthModalOpen(false)}
        onOpenForgotPassword={() => setForgotPasswordOpen(true)}
        onLoginSuccess={handleLoginSuccess}
      />

      <ForgotPasswordModal
        lang={lang}
        isOpen={forgotPasswordOpen}
        bureaus={bureaus}
        onClose={() => setForgotPasswordOpen(false)}
        onSubmitted={loadPublicData}
      />

      <ChangePasswordModal
        lang={lang}
        isOpen={changePasswordOpen}
        token={token}
        user={user}
        envMayorConfigured={Boolean(status?.envMayorConfigured)}
        onSuccess={loadPublicData}
        onClose={() => setChangePasswordOpen(false)}
      />
    </div>
  );
}
