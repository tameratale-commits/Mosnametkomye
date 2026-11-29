import type { Lang, ReportCategory } from './types.ts';

export const REPORT_CATEGORIES: Array<{
  value: ReportCategory;
  am: string;
  om: string;
  en: string;
  descAm: string;
  descOm: string;
  descEn: string;
}> = [
  {
    value: 'CORRUPTION',
    am: 'የሙስና ጥቆማ',
    om: 'Eeruu Malaammaltummaa',
    en: 'Corruption Report',
    descAm: 'ጉቦ፣ የመንግስት ገንዘብ ምዝበራ፣ ህገ-ወጥ መሬት፣ ጨረታ ማጭበርበርና ሁሉንም የሙስና አይነቶች',
    descOm: 'Matta’aa, hanna maallaqa mootummaa, lafa seeraan alaa, gowwoomsaa caalbaasii fi gosa malaammaltummaa hunda',
    descEn: 'Bribery, embezzlement, illegal land allocation, tender fraud, and all forms of corruption',
  },
  {
    value: 'ETHICS',
    am: 'የሥነ-ምግባር ጥቆማ',
    om: 'Eeruu Naamusaa',
    en: 'Ethics & Conduct Report',
    descAm: 'በሥራ ሰዓት አለመግባት፣ ሰራተኞችን ማወክ፣ መቅረት፣ ሰራተኛ ማሳደም፣ ሥራን በአግባብ አለመሥራት ወዘተ',
    descOm: 'Yeroo hojiitti seenuu dhabuu, hojjettoota jeequu, hafuu, hojjettoota kakaasuu, hojii sirnaan hojjechuu dhabuu fi kkf',
    descEn: 'Tardiness, absenteeism, disrupting colleagues, inciting strikes, negligence, and workplace misconduct',
  },
  {
    value: 'INSTITUTIONAL',
    am: 'የተቋሙ ችግሮች',
    om: 'Rakkoolee Dhaabbatichaa',
    en: 'Institutional Issues',
    descAm: 'በመሥሪያ ቤቱ ውስጥ ያለበት ችግር፣ የአሠራር ክፍተትና ምን ምን ቢስተካከል እንደሚሻል ማቅረቢያ',
    descOm: 'Rakkoo waajjira keessa jiru, hanqina hojimaataa fi maal maal yoo sirreeffame akka fooyya’u dhiyeessuu',
    descEn: 'Workplace bottlenecks, resource or coordination problems, and what should be improved',
  },
];

export function getReportCategoryLabel(category: ReportCategory | string | undefined, lang: Lang): string {
  const found = REPORT_CATEGORIES.find((c) => c.value === (category || 'CORRUPTION'));
  if (!found) return REPORT_CATEGORIES[0][lang];
  return found[lang];
}

export const CORRUPTION_TYPES: Array<{ value: string; am: string; om: string; en: string }> = [
  {
    value: 'BRIBERY',
    am: 'ጉቦ መቀበል እና መጠየቅ',
    om: 'Matta’aa Fudhachuu fi Gaafachuu',
    en: 'Soliciting or Accepting Bribery',
  },
  {
    value: 'EMBEZZLEMENT',
    am: 'የመንግስት ገንዘብና ንብረት ምዝበራ',
    om: 'Hanna Maallaqaa fi Qabeenya Mootummaa',
    en: 'Embezzlement of Public Funds',
  },
  {
    value: 'ILLEGAL_LAND',
    am: 'ህገ-ወጥ የመሬት ድልድልና ፈቃድ መስጠት',
    om: 'Qoodinsa Lafaa fi Hayyama Seeraan Alaa Kennuu',
    en: 'Illegal Land Allocation & Permits',
  },
  {
    value: 'PROCUREMENT_FRAUD',
    am: 'የመንግስት ግዥና ጨረታ ማጭበርበር',
    om: 'Gowwoomsaa Bittaa fi Caalbaasii Mootummaa',
    en: 'Procurement & Tender Fraud',
  },
  {
    value: 'ABUSE_OF_POWER',
    am: 'ሥልጣንን ያለአግባብ መጠቀም',
    om: 'Aangoo Seeraan Ala Fayyadamuu',
    en: 'Abuse of Official Power',
  },
  {
    value: 'NEPOTISM',
    am: 'አድሎአዊነትና በዝምድና መሥራት',
    om: 'Loogii fi Firaaniin Hojjechuu',
    en: 'Nepotism & Favoritism',
  },
  {
    value: 'DELIBERATE_DELAY',
    am: 'ለጥቅም ሲባል የሕዝብ አገልግሎት ማዘግየት',
    om: 'Faayidaaf Jedhanii Tajaajila Uummataa Harkifachiisuu',
    en: 'Deliberate Service Delay for Gain',
  },
  {
    value: 'DOCUMENT_FORGERY',
    am: 'ኦፊሴላዊ ሰነድ ማጭበርበርና ማጥፋት',
    om: 'Sanada Seeraa Fakkeessuu fi Balleessuu',
    en: 'Document Forgery & Tampering',
  },
  {
    value: 'OTHER',
    am: 'ሌላ የሙስና ወይም የብልሹ አሠራር ድርጊት',
    om: 'Gocha Malaammaltummaa Yookiin Hojimaata Badaa Biraa',
    en: 'Other Corruption or Malpractice',
  },
];

export const ETHICS_TYPES: Array<{ value: string; am: string; om: string; en: string }> = [
  {
    value: 'ETHICS_TARDINESS',
    am: 'በሥራ ሰዓት አለመግባትና ማርፈድ',
    om: 'Yeroo Hojiitti Seenuu Dhabuu fi Barfachuu',
    en: 'Tardiness & Failure to Report on Time',
  },
  {
    value: 'ETHICS_ABSENTEEISM',
    am: 'ያለ ፈቃድ ከሥራ መቅረት',
    om: 'Hayyama Malee Hojii Irraa Hafuu',
    en: 'Unexcused Absenteeism',
  },
  {
    value: 'ETHICS_HARASSMENT',
    am: 'ሰራተኞችን ማወክ፣ ማስፈራራትና ክብር መንካት',
    om: 'Hojjettoota Jeequu, Doorsisuu fi Kabaja Tuquu',
    en: 'Disrupting or Harassing Colleagues',
  },
  {
    value: 'ETHICS_INSTIGATION',
    am: 'ሰራተኛ ማሳደምና የሥራ አድማ ማነሳሳት',
    om: 'Hojjettoota Kakaasuu fi Hojii Dhaabuu Qindeessuu',
    en: 'Inciting Staff Strikes or Work Stoppage',
  },
  {
    value: 'ETHICS_NEGLIGENCE',
    am: 'ሥራን በአግባብ አለመሥራትና ቸልተኝነት',
    om: 'Hojii Sirnaan Hojjechuu Dhabuu fi Dagannaa',
    en: 'Negligence & Improper Execution of Duties',
  },
  {
    value: 'ETHICS_DISRESPECT',
    am: 'ተገልጋይን ማጉላላትና የሥነ-ምግባር ጉድለት',
    om: 'Tajaajilamtoota Rakkisuu fi Hanqina Naamusaa',
    en: 'Mistreating Citizens & Unethical Conduct',
  },
  {
    value: 'ETHICS_OTHER',
    am: 'ሌላ የሥነ-ምግባር ችግር',
    om: 'Rakkoo Naamusaa Biraa',
    en: 'Other Workplace Ethics Issue',
  },
];

export const INSTITUTIONAL_TYPES: Array<{ value: string; am: string; om: string; en: string }> = [
  {
    value: 'INST_WORKFLOW',
    am: 'የአሠራርና የአገልግሎት አሰጣጥ ውስብስብነት',
    om: 'Walxaxinsa Hojimaataa fi Kenninsa Tajaajilaa',
    en: 'Service & Workflow Bottlenecks',
  },
  {
    value: 'INST_RESOURCES',
    am: 'የቢሮ ቁሳቁስ፣ ቴክኖሎጂና ግብዓት እጥረት',
    om: 'Hanqina Meeshaalee Biiroo, Teeknoolojii fi Galteewwanii',
    en: 'Shortage of Office Equipment, Tech & Resources',
  },
  {
    value: 'INST_STAFFING',
    am: 'የሰው ኃይል እጥረትና የተዛባ የሥራ ክፍፍል',
    om: 'Hanqina Humna Namaa fi Qoodinsa Hojii Wal hin Gixxee',
    en: 'Staffing Shortages & Imbalanced Workload',
  },
  {
    value: 'INST_MANAGEMENT',
    am: 'የአመራር፣ የውሳኔ አሰጣጥና የቅንጅት ክፍተት',
    om: 'Hanqina Hoggansaa, Murtee Kennuu fi Qindoominaa',
    en: 'Leadership, Decision-Making & Coordination Gaps',
  },
  {
    value: 'INST_FACILITY',
    am: 'የሥራ ቦታ ምቹ አለመሆንና የመሠረተ ልማት ችግር',
    om: 'Mijachuu Dhabuu Iddoo Hojii fi Rakkoo Bu’uuraalee',
    en: 'Workplace Environment & Infrastructure Issues',
  },
  {
    value: 'INST_POLICY',
    am: 'የመመሪያ፣ የደንብና የግልጽነት ጉድለት',
    om: 'Hanqina Qajeelfamaa, Danbii fi Iftoominaa',
    en: 'Policy, Regulation & Transparency Gaps',
  },
  {
    value: 'INST_OTHER',
    am: 'ሌላ የተቋሙ ችግር',
    om: 'Rakkoo Dhaabbatichaa Biraa',
    en: 'Other Institutional Issue',
  },
];

// Supports both canonical codes ('BRIBERY') and any legacy stored strings
const LEGACY_TYPE_MAP: Record<string, string> = {
  'ጉቦ መቀበል / Bribery': 'BRIBERY',
  'የመንግስት ገንዘብ ምዝበራ / Embezzlement': 'EMBEZZLEMENT',
  'የመሬት ወረራና ህገ-ወጥ ፈቃድ / Illegal Land Permit': 'ILLEGAL_LAND',
  'የግዥና ጨረታ ማጭበርበር / Procurement Fraud': 'PROCUREMENT_FRAUD',
  'ሥልጣንን ያለአግባብ መጠቀም / Abuse of Power': 'ABUSE_OF_POWER',
  'አድሎአዊነትና ዝምድና / Nepotism': 'NEPOTISM',
  'ሆን ብሎ አገልግሎት ማዘግየት / Deliberate Delay': 'DELIBERATE_DELAY',
  'ሰነድ ማጭበርበር / Document Forgery': 'DOCUMENT_FORGERY',
  'ሌላ / Other': 'OTHER',
};

const ALL_SUBTYPES = [...CORRUPTION_TYPES, ...ETHICS_TYPES, ...INSTITUTIONAL_TYPES];

export function getCorruptionTypeLabel(rawType: string, lang: Lang): string {
  const key = LEGACY_TYPE_MAP[rawType] || rawType;
  const found = ALL_SUBTYPES.find((ct) => ct.value === key);
  if (!found) return rawType;
  return found[lang];
}

export function pickLocalized<T extends string>(
  lang: Lang,
  amVal: T | undefined | null,
  omVal: T | undefined | null,
  enVal: T | undefined | null
): string {
  if (lang === 'om') return (omVal && omVal.trim()) || enVal || amVal || '';
  if (lang === 'en') return (enVal && enVal.trim()) || omVal || amVal || '';
  return (amVal && amVal.trim()) || enVal || omVal || '';
}

export const UI_TEXT = {
  am: {
    pageTitle: 'የሻሸመኔ ከተማ አስተዳደር — የሙስና መጠቆምያ ሥርዓት',
    brandName: 'የሻሸመኔ ከተማ አስተዳደር',
    officeSubtitle: 'የከንቲባ ጽሕፈት ቤት · የሰራተኞች የሙስና መጠቆምያ እና ወርሃዊ ሪፖርት ሥርዓት',
    navOverview: 'መነሻ',
    navMayor: 'የከንቲባ ጽሕፈት ቤት',
    navBureaus: 'ቢሮዎችና ኮዶች',
    navReport: 'ጥቆማ መስጫ',
    navMonthly: 'ወርሃዊ ሪፖርት',
    navCabinet: '10 ካቢኔ',
    navForgot: 'የተረሳ ፓስወርድ',
    forgotPassword: 'የይለፍ ቃል ረሳሁ',
    signIn: 'በኮድ ይግቡ',
    signOut: 'ውጣ',
    heroTitle: 'ግልጽና ተጠያቂ የሆነ የከተማ አስተዳደር ለመገንባት የሰራተኞች የሙስና መጠቆምያ ሥርዓት',
    heroBody:
      'በሻሸመኔ ከተማ አስተዳደር ስር በሚገኙ ሁሉም ቢሮዎች ውስጥ የሚስተዋሉ የሙስና ድርጊቶችን ሰራተኞች በተሰጣቸው ልዩ ኮድ በስምም ሆነ በስውር የሚጠቁሙበት፣ ወርሃዊ ውጤቱም በከንቲባው ጽሕፈት ቤትና በ10 ካቢኔ አባላት ኮድ ብቻ የሚከፈት ኦፊሴላዊ ሥርዓት ነው።',
    heroCtaReport: 'ጥቆማ አስገባ',
    heroCtaBureaus: 'ቢሮዎችን ተመልከት',
    heroCtaMonthly: 'ጥቆማዎችን ተመልከት',
    kpiBureaus: 'የተመዘገቡ ቢሮዎች',
    kpiEmployeeCodes: 'የተመነጩ የሰራተኛ ኮዶች',
    kpiMonthReports: 'የዚህ ወር ጥቆማዎች',
    kpiVaultStatus: 'የወሩ ሪፖርት ቁልፍ',
    vaultLocked: 'ተቆልፏል',
    vaultUnlocked: 'ተከፍቷል',
    setupTitle: 'የመጀመሪያ የስርዓት ማስጀመሪያ (የከንቲባ ጽሕፈት ቤት)',
    setupDesc:
      'ስርዓቱን ለመጀመሪያ ጊዜ ለማስጀመር የከንቲባ ጽሕፈት ቤት ዋና የመግቢያ ኮድ ያዘጋጁ። ስርዓቱ ወዲያውኑ ለ10 ካቢኔ አባላት ልዩ የመግቢያ ኮዶችን ያመነጫል።',
    mayorCodeLabel: 'የከንቲባ ጽሕፈት ቤት መግቢያ ኮድ (ቢያንስ 6 ፊደላት/ቁጥሮች)',
    mayorCodeConfirmLabel: 'ኮዱን በድጋሚ ያረጋግጡ',
    setupSubmit: 'ስርዓቱን አስጀምርና 10 የካቢኔ ኮዶችን አመንጭ',
    howItWorksTitle: 'ሥርዓቱ እንዴት ይሰራል',
    step1Title: '01. የከንቲባ ጽሕፈት ቤትና 10 ካቢኔ',
    step1Body:
      'ለከንቲባ ጽሕፈት ቤት እና ለ10 ካቢኔ አባላት የመግቢያ ኮዶች ይሰጣሉ። እነዚህ 11 ቁልፎች ወርሃዊ የጥቆማ ማጠቃለያ ሪፖርትን ለመክፈት የግድ ያስፈልጋሉ።',
    step2Title: '02. ቢሮዎችና የሰራተኞች ኮድ',
    step2Body:
      'በከተማው ስር ያሉ ቢሮዎች ሥራቸውና አገልግሎታቸው ይመዘገባል። የሰራተኞች ብዛት ሲገባ ስርዓቱ ለእያንዳንዱ ሰራተኛ ልዩ የመግቢያ ኮድ ያመነጫል።',
    step3Title: '03. በስምም ሆነ በስውር ጥቆማ',
    step3Body:
      'ሰራተኛው በተሰጠው ኮድ ገብቶ በስም ወይም በስውር የሙስና ፈጻሚውን ስም፣ የሙስና አይነት፣ የገንዘብ መጠን፣ ክፍተቱንና መፍትሄውን ያቀርባል።',
    loginModalTitle: 'በተሰጠዎት ኮድ ወደ ሥርዓቱ ይግቡ',
    loginModalDesc:
      'የከንቲባ ጽሕፈት ቤት ኮድ፣ የካቢኔ አባል ኮድ (SHS-CAB-...) ወይም የቢሮ ሰራተኛ ኮድ (SHS-...) ያስገቡ።',
    accessCodePlaceholder: 'የመግቢያ ኮድዎን ያስገቡ...',
    loginSubmit: 'ግባ',
    cancel: 'ተመለስ',
    save: 'አስቀምጥ',
    loading: 'በመጫን ላይ...',
    bureausTitle: 'የሻሸመኔ ከተማ አስተዳደር ቢሮዎች ማውጫ',
    bureausSubtitle: 'የእያንዳንዱ መሥሪያ ቤት ኃላፊነት፣ የሚሰጡት አገልግሎት እና የተመዘገቡ ሰራተኞች ብዛት',
    searchBureaus: 'በቢሮ ስም፣ ኮድ ወይም አገልግሎት ፈልግ...',
    addBureau: 'አዲስ ቢሮ ጨምር',
    dutiesLabel: 'የቢሮው ዋና ሥራዎች',
    servicesLabel: 'የሚሰጡት አገልግሎቶች',
    employeesLabel: 'የሰራተኞች ብዛት',
    activeCodesLabel: 'ንቁ ኮዶች',
    generateCodesBtn: 'የሰራተኞች ኮድ አመንጭ',
    editBureauBtn: 'መረጃ አስተካክል',
    viewCodesBtn: 'ኮዶችን ተመልከት',
    reportAuthRequiredTitle: 'ጥቆማ ለማስገባት የሰራተኛ መግቢያ ኮድ ያስፈልጋል',
    reportAuthRequiredBody:
      'ከመሥሪያ ቤትዎ የተሰጠዎትን ልዩ የሰራተኛ ኮድ (ምሳሌ፡ SHS-LND-001-...) በማስገባት በስምም ሆነ በስውር የሙስና ጥቆማ ማቅረብ ይችላሉ።',
    reportFormTitle: 'የሰራተኞች የሙስና መጠቆምያ ቅጽ',
    identityModeLabel: 'የጥቆማ ማቅረቢያ ሁኔታ',
    anonymousMode: 'በስውር (ማንነቴ አይገለጽም)',
    namedMode: 'በስም (ስሜ ይመዘገባል)',
    reporterNameLabel: 'የጠቋሚው ሙሉ ስም',
    reporterRoleLabel: 'የሥራ ድርሻ (አማራጭ)',
    suspectNameLabel: 'የሙስና ድርጊት የፈጸመው ሰራተኛ / ኃላፊ ሙሉ ስም',
    corruptionTypeLabel: 'የሙስና አይነት',
    amountEtbLabel: 'የገንዘብ መጠን (በኢትዮጵያ ብር)',
    loopholeLabel: 'የተጠቀሙት የአሠራር ክፍተት',
    solutionLabel: 'በቀጣይ ምን አይነት መፍትሄ ያስፈልጋል',
    reportMonthLabel: 'የሪፖርት ወር',
    submitReportBtn: 'ጥቆማውን በሚስጥር ላክ',
    monthlyVaultTitle: 'ወርሃዊ የሙስና ጥቆማ ማጠቃለያ እና የ11 ቁልፎች ካዝና',
    monthlyVaultSubtitle:
      'የሁሉም መሥሪያ ቤቶች ወርሃዊ ጥቆማ ውጤት የሚከፈተው የከንቲባው ጽሕፈት ቤት ኮድ እና የ10 ካቢኔ አባላት ኮዶች (11/11) ሲገቡ ብቻ ነው።',
    monthlyAuthRequiredTitle: 'ወርሃዊ ሪፖርትን ለማየት የከንቲባ ጽሕፈት ቤት ወይም የካቢኔ ኮድ ይግቡ',
    unlockSingleLabel: 'ነጠላ ኮድ ማረጋገጫ (የከንቲባ ወይም የካቢኔ አባል ኮድ)',
    unlockBatchLabel: 'በአንድ ጊዜ ብዙ ኮዶችን ያረጋግጡ (በመስመር ወይም በኮማ ይለዩ)',
    verifyCodeBtn: 'ኮድ አረጋግጥ',
    verifyBatchBtn: 'ኮዶችን በጋራ አረጋግጥ',
    relockBtn: 'ሪፖርቱን እንደገና ቆልፍ',
    printReportBtn: 'ሪፖርቱን አትም',
    exportCsvBtn: 'CSV አውርድ',
  },
  om: {
    pageTitle: 'Bulchiinsa Magaalaa Shaashamannee — Sirna Eeruu Malaammaltummaa',
    brandName: 'Bulchiinsa Magaalaa Shaashamannee',
    officeSubtitle: 'Waajjira Kantiibaa · Sirna Eeruu Malaammaltummaa Hojjettootaa fi Gabaasa Ji’aa',
    navOverview: 'Seensa',
    navMayor: 'Waajjira Kantiibaa',
    navBureaus: 'Biiroowwanii fi Koodii',
    navReport: 'Eeruu Kenni',
    navMonthly: 'Gabaasa Ji’aa',
    navCabinet: 'Kaabinee 10',
    navForgot: 'Jecha Iccitii Dagatame',
    forgotPassword: 'Jecha Iccitii Dagadhe',
    signIn: 'Koodiin Seeni',
    signOut: 'Ba’i',
    heroTitle: 'Bulchiinsa Magaalaa Iftoomaa fi Itti Gaafatamummaa Qabu Ijaaruuf Sirna Eeruu Malaammaltummaa Hojjettootaa',
    heroBody:
      'Biiroowwan Bulchiinsa Magaalaa Shaashamannee jalatti argaman hunda keessatti gochaalee malaammaltummaa mul’atan hojjettoonni koodii addaa isaaniif kennameen maqaanis ta’e iccitiidhaan kan eeran, bu’aan gabaasa ji’aas koodii Waajjira Kantiibaa fi miseensota Kaabinee 10 qofaan kan banamu sirna seera-qabeessa dha.',
    heroCtaReport: 'Eeruu Galchi',
    heroCtaBureaus: 'Biiroowwan Ilaali',
    heroCtaMonthly: 'Eeruuwwan Ilaali',
    kpiBureaus: 'Biiroowwan Galmaa’an',
    kpiEmployeeCodes: 'Koodii Hojjettootaa Maddisiifaman',
    kpiMonthReports: 'Eeruuwwan Ji’a Kanaa',
    kpiVaultStatus: 'Haala Qulfii Gabaasa Ji’aa',
    vaultLocked: 'Cufamaa Dha',
    vaultUnlocked: 'Banamaa Dha',
    setupTitle: 'Jalqabsiisa Sirnaa Isa Jalqabaa (Waajjira Kantiibaa)',
    setupDesc:
      'Sirnicha yeroo jalqabaaf eegalchiisuuf koodii seensaa olaanaa Waajjira Kantiibaa qopheessaa. Sirnichi battalumatti miseensota Kaabinee 10f koodii seensaa addaa ni maddisiisa.',
    mayorCodeLabel: 'Koodii Seensaa Waajjira Kantiibaa (yoo xiqqaate qubee/lakkoofsa 6)',
    mayorCodeConfirmLabel: 'Koodicha Irra Deebiin Mirkaneessi',
    setupSubmit: 'Sirna Eegalchiisiitii Koodii Kaabinee 10 Maddisiisi',
    howItWorksTitle: 'Sirnichi Akkamitti Hojjeta',
    step1Title: '01. Waajjira Kantiibaa fi Kaabinee 10',
    step1Body:
      'Waajjira Kantiibaa fi miseensota Kaabinee 10f koodiin seensaa ni kennama. Cuftoonni 11 kunneen cuunfaa gabaasa eeruu ji’aa banuuf dirqama barbaachisu.',
    step2Title: '02. Biiroowwanii fi Koodii Hojjettootaa',
    step2Body:
      'Biiroowwan magaalichaa hundi hojii fi tajaajila isaanii wajjin ni galmaa’u. Baay’inni hojjettootaa yeroo kennamu sirnichi hojjetaa tokkoon tokkoon isaaf koodii seensaa addaa ni maddisiisa.',
    step3Title: '03. Eeruu Maqaan Yookiin Iccitiidhaan',
    step3Body:
      'Hojjetaan koodii isaaf kennameen seenuun maqaan yookiin iccitiidhaan maqaa nama malaammaltummaa raawwatee, gosa malaammaltummaa, hanga maallaqaa, qaawwaa fayyadamanii fi furmaata isaa ni dhiyeessa.',
    loginModalTitle: 'Koodii Isiniif Kennameen Gara Sirnaatti Seenaa',
    loginModalDesc:
      'Koodii Waajjira Kantiibaa, koodii Miseensa Kaabinee (SHS-CAB-...) yookiin koodii Hojjetaa Biiroo (SHS-...) galchaa.',
    accessCodePlaceholder: 'Koodii seensaa keessan galchaa...',
    loginSubmit: 'Seeni',
    cancel: 'Deebi’i',
    save: 'Olkaa’i',
    loading: 'Fe’aa jira...',
    bureausTitle: 'Tarree Biiroowwan Bulchiinsa Magaalaa Shaashamannee',
    bureausSubtitle: 'Hojii ijoo waajjira tokkoon tokkoon isaa, tajaajila kennamuu fi baay’ina hojjettoota galmaa’anii',
    searchBureaus: 'Maqaa biiroo, koodii yookiin tajaajilaan barbaadi...',
    addBureau: 'Biiroo Haaraa Dabali',
    dutiesLabel: 'Hojiiwwan Ijoo Biiroo',
    servicesLabel: 'Tajaajila Kennamu',
    employeesLabel: 'Baay’ina Hojjettootaa',
    activeCodesLabel: 'Koodiiwwan Hojjetan',
    generateCodesBtn: 'Koodii Hojjettootaa Maddisiisi',
    editBureauBtn: 'Odeeffannoo Sirreessi',
    viewCodesBtn: 'Koodiiwwan Ilaali',
    reportAuthRequiredTitle: 'Eeruu Galchuuf Koodiin Seensaa Hojjetaa Barbaachisa',
    reportAuthRequiredBody:
      'Koodii addaa waajjira keessan irraa isiniif kenname (fkn: SHS-LND-001-...) galchuudhaan maqaanis ta’e iccitiidhaan eeruu malaammaltummaa dhiyeessuu dandeessu.',
    reportFormTitle: 'Unka Eeruu Malaammaltummaa Hojjettootaa',
    identityModeLabel: 'Haala Dhiyeessa Eeruu',
    anonymousMode: 'Iccitiidhaan (Eenyummaan Koo Hin Mul’atu)',
    namedMode: 'Maqaadhaan (Maqaan Koo Ni Galmaa’a)',
    reporterNameLabel: 'Maqaa Guutuu Eeraa',
    reporterRoleLabel: 'Gahee Hojii (Filannoo)',
    suspectNameLabel: 'Maqaa Guutuu Hojjetaa / Hoogganaa Malaammaltummaa Raawwatee',
    corruptionTypeLabel: 'Gosa Malaammaltummaa',
    amountEtbLabel: 'Hanga Maallaqaa (Qarshii Itoophiyaatiin)',
    loopholeLabel: 'Qaawwaa Hojimaataa Fayyadaman',
    solutionLabel: 'Gara Fuulduraatti Furmaanni Akkamii Barbaachisa',
    reportMonthLabel: 'Ji’a Gabaasaa',
    submitReportBtn: 'Eeruu Iccitiidhaan Ergi',
    monthlyVaultTitle: 'Cuunfaa Gabaasa Malaammaltummaa Ji’aa fi Saanduqa Cuftuu 11',
    monthlyVaultSubtitle:
      'Bu’aan eeruu ji’aa waajjiraalee hundaa kan banamu koodiin Waajjira Kantiibaa fi koodiiwwan miseensota Kaabinee 10 (11/11) yeroo galan qofa dha.',
    monthlyAuthRequiredTitle: 'Gabaasa Ji’aa Ilaaluuf Koodii Waajjira Kantiibaa Yookiin Kaabinee Galchaa',
    unlockSingleLabel: 'Mirkaneessa Koodii Tokkoo (Koodii Kantiibaa Yookiin Miseensa Kaabinee)',
    unlockBatchLabel: 'Yeroo Tokkotti Koodiiwwan Hedduu Mirkaneessi (Sarara Haaraa Yookiin Qoodduun Addaan Baasi)',
    verifyCodeBtn: 'Koodii Mirkaneessi',
    verifyBatchBtn: 'Koodiiwwan Waliin Mirkaneessi',
    relockBtn: 'Gabaasicha Irra Deebiin Cufi',
    printReportBtn: 'Gabaasicha Maxxansi',
    exportCsvBtn: 'CSV Buufadhu',
  },
  en: {
    pageTitle: 'Shashemene City Administration — Anti-Corruption Reporting System',
    brandName: 'Shashemene City Administration',
    officeSubtitle: "Mayor's Office · Employee Anti-Corruption Reporting & Monthly Summary Portal",
    navOverview: 'Overview',
    navMayor: "Mayor's Office",
    navBureaus: 'Bureaus & Codes',
    navReport: 'Report Corruption',
    navMonthly: 'Monthly Report',
    navCabinet: '10 Cabinet',
    navForgot: 'Forgotten Passwords',
    forgotPassword: 'Forgot Password',
    signIn: 'Sign In with Code',
    signOut: 'Sign Out',
    heroTitle: 'Employee Anti-Corruption Reporting & Accountability Portal',
    heroBody:
      "Built for the Shashemene City Administration Mayor's Office. Municipal bureaus register their mandates and generate unique employee access codes. Employees report corruption—anonymously or by name—and monthly summaries unlock only with the Mayor's Office and all 10 Cabinet codes.",
    heroCtaReport: 'Submit Report',
    heroCtaBureaus: 'Browse Bureaus',
    heroCtaMonthly: 'View Reports',
    kpiBureaus: 'Registered Bureaus',
    kpiEmployeeCodes: 'Active Employee Codes',
    kpiMonthReports: 'Reports This Month',
    kpiVaultStatus: 'Monthly Vault Status',
    vaultLocked: 'Locked',
    vaultUnlocked: 'Unlocked',
    setupTitle: "First-Run System Initialization (Mayor's Office)",
    setupDesc:
      "Claim the primary Mayor's Office access code to initialize the portal. The system will immediately generate 10 unique access codes for the Cabinet members.",
    mayorCodeLabel: "Mayor's Office Access Code (min 6 characters)",
    mayorCodeConfirmLabel: 'Confirm Access Code',
    setupSubmit: 'Initialize Portal & Generate 10 Cabinet Codes',
    howItWorksTitle: 'How the System Works',
    step1Title: "01. Mayor's Office & 10 Cabinet Keys",
    step1Body:
      "The Mayor's Office and 10 Cabinet members receive dedicated access codes. All 11 codes are required to unseal each monthly aggregated report.",
    step2Title: '02. Municipal Bureaus & Employee Codes',
    step2Body:
      'Every city bureau records its duties, public services, and headcount. The system generates a unique login code for each employee.',
    step3Title: '03. Named or Anonymous Reporting',
    step3Body:
      'Employees sign in with their bureau code to report the suspect name, corruption type, financial amount, system loophole exploited, and proposed fix.',
    loginModalTitle: 'Sign In with Access Code',
    loginModalDesc:
      "Enter a Mayor's Office code, Cabinet Member code (SHS-CAB-...), or Bureau Employee code (SHS-...).",
    accessCodePlaceholder: 'Enter access code...',
    loginSubmit: 'Sign In',
    cancel: 'Cancel',
    save: 'Save',
    loading: 'Loading...',
    bureausTitle: 'Shashemene City Administration Bureaus',
    bureausSubtitle: 'Official duties, public services, and employee access code management per bureau',
    searchBureaus: 'Search bureaus by name, code, or service...',
    addBureau: 'Add New Bureau',
    dutiesLabel: 'Core Duties & Mandate',
    servicesLabel: 'Public Services Provided',
    employeesLabel: 'Employee Headcount',
    activeCodesLabel: 'Active Codes',
    generateCodesBtn: 'Generate Employee Codes',
    editBureauBtn: 'Edit Details',
    viewCodesBtn: 'View Masked Codes',
    reportAuthRequiredTitle: 'Employee Access Code Required to Submit a Report',
    reportAuthRequiredBody:
      'Sign in using the unique employee code issued by your bureau (e.g., SHS-LND-001-...) to submit a named or anonymous corruption report.',
    reportFormTitle: 'Employee Corruption Reporting Form',
    identityModeLabel: 'Disclosure Mode',
    anonymousMode: 'Anonymous (Identity Withheld)',
    namedMode: 'Named (Identity Recorded)',
    reporterNameLabel: 'Your Full Name',
    reporterRoleLabel: 'Job Title / Position (Optional)',
    suspectNameLabel: 'Suspect Employee Full Name',
    corruptionTypeLabel: 'Type of Corruption',
    amountEtbLabel: 'Financial Amount Involved (ETB)',
    loopholeLabel: 'System Loophole / Gap Exploited',
    solutionLabel: 'Recommended Preventive Solution',
    reportMonthLabel: 'Reporting Month',
    submitReportBtn: 'Submit Corruption Report',
    monthlyVaultTitle: 'Monthly Aggregated Report & 11-Key Quorum Vault',
    monthlyVaultSubtitle:
      "The consolidated monthly report across all municipal bureaus unlocks only after the Mayor's Office code and all 10 Cabinet codes (11/11) are verified.",
    monthlyAuthRequiredTitle: "Mayor's Office or Cabinet Code Required",
    unlockSingleLabel: "Single Code Verification (Mayor's Office or Cabinet Member)",
    unlockBatchLabel: 'Batch Verify Multiple Codes (separated by newline or comma)',
    verifyCodeBtn: 'Verify Code',
    verifyBatchBtn: 'Verify Batch Codes',
    relockBtn: 'Re-Lock Report Vault',
    printReportBtn: 'Print Official Report',
    exportCsvBtn: 'Download CSV',
  },
} as const;

export function formatEtb(amount: number, lang: Lang): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount || 0);
  if (lang === 'om') return `Qarshii ${formatted}`;
  if (lang === 'en') return `ETB ${formatted}`;
  return `${formatted} ብር`;
}

export function sanitizeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
