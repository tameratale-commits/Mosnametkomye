import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'shashemene.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS auth_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    mayor_code_hash TEXT NOT NULL,
    mayor_code_hint TEXT NOT NULL,
    claimed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cabinet_members (
    seat_number INTEGER PRIMARY KEY CHECK (seat_number BETWEEN 1 AND 10),
    title_am TEXT NOT NULL,
    title_om TEXT NOT NULL DEFAULT '',
    title_en TEXT NOT NULL,
    holder_name TEXT NOT NULL DEFAULT '',
    code_hash TEXT NOT NULL DEFAULT '',
    code_prefix TEXT NOT NULL DEFAULT '',
    demo_code TEXT NOT NULL DEFAULT '',
    has_custom_password INTEGER NOT NULL DEFAULT 0,
    password_updated_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bureaus (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name_am TEXT NOT NULL,
    name_om TEXT NOT NULL DEFAULT '',
    name_en TEXT NOT NULL,
    duties_am TEXT NOT NULL,
    duties_om TEXT NOT NULL DEFAULT '',
    duties_en TEXT NOT NULL,
    services_am TEXT NOT NULL,
    services_om TEXT NOT NULL DEFAULT '',
    services_en TEXT NOT NULL,
    employee_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS employee_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bureau_id INTEGER NOT NULL REFERENCES bureaus(id) ON DELETE CASCADE,
    employee_index INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    code_masked TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    has_custom_password INTEGER NOT NULL DEFAULT 0,
    password_updated_at TEXT,
    submissions_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(bureau_id, employee_index)
  );

  CREATE TABLE IF NOT EXISTS corruption_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_id TEXT NOT NULL UNIQUE,
    report_month TEXT NOT NULL,
    bureau_id INTEGER NOT NULL REFERENCES bureaus(id) ON DELETE CASCADE,
    employee_code_id INTEGER REFERENCES employee_codes(id) ON DELETE SET NULL,
    is_anonymous INTEGER NOT NULL DEFAULT 1,
    reporter_name TEXT,
    reporter_role TEXT,
    report_category TEXT NOT NULL DEFAULT 'CORRUPTION',
    suspect_name TEXT NOT NULL,
    suspect_role TEXT NOT NULL DEFAULT '',
    corruption_type TEXT NOT NULL,
    amount_etb REAL NOT NULL DEFAULT 0,
    loophole_gap TEXT NOT NULL,
    proposed_solution TEXT NOT NULL,
    incident_datetime TEXT NOT NULL DEFAULT '',
    review_status TEXT NOT NULL DEFAULT 'new',
    mayor_note TEXT NOT NULL DEFAULT '',
    reviewed_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS monthly_unlocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_month TEXT NOT NULL,
    signer_type TEXT NOT NULL CHECK (signer_type IN ('mayor', 'cabinet')),
    seat_number INTEGER NOT NULL,
    verified_at TEXT NOT NULL,
    UNIQUE(report_month, signer_type, seat_number)
  );

  CREATE TABLE IF NOT EXISTS monthly_vault_state (
    report_month TEXT PRIMARY KEY,
    unlocked_at TEXT,
    last_accessed_at TEXT NOT NULL,
    auto_locked_at TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('mayor', 'cabinet', 'employee')),
    seat_number INTEGER,
    bureau_id INTEGER,
    employee_code_id INTEGER,
    label_am TEXT NOT NULL,
    label_om TEXT NOT NULL DEFAULT '',
    label_en TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    last_activity_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_reset_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_code TEXT NOT NULL UNIQUE,
    bureau_id INTEGER NOT NULL REFERENCES bureaus(id) ON DELETE CASCADE,
    employee_code_id INTEGER REFERENCES employee_codes(id) ON DELETE SET NULL,
    employee_tag TEXT NOT NULL DEFAULT '',
    employee_name TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'issued', 'dismissed')),
    resolved_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_reports_month ON corruption_reports(report_month);
  CREATE INDEX IF NOT EXISTS idx_reports_bureau ON corruption_reports(bureau_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_reset_requests_status ON password_reset_requests(status, created_at);
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('auth_config', 'password_updated_at', 'TEXT');
ensureColumn('cabinet_members', 'title_om', "TEXT NOT NULL DEFAULT ''");
ensureColumn('cabinet_members', 'demo_code', "TEXT NOT NULL DEFAULT ''");
ensureColumn('cabinet_members', 'has_custom_password', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('cabinet_members', 'password_updated_at', 'TEXT');
ensureColumn('bureaus', 'name_om', "TEXT NOT NULL DEFAULT ''");
ensureColumn('bureaus', 'duties_om', "TEXT NOT NULL DEFAULT ''");
ensureColumn('bureaus', 'services_om', "TEXT NOT NULL DEFAULT ''");
ensureColumn('sessions', 'label_om', "TEXT NOT NULL DEFAULT ''");
ensureColumn('sessions', 'last_activity_at', "TEXT NOT NULL DEFAULT ''");
ensureColumn('employee_codes', 'has_custom_password', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('employee_codes', 'password_updated_at', 'TEXT');
ensureColumn('corruption_reports', 'report_category', "TEXT NOT NULL DEFAULT 'CORRUPTION'");
ensureColumn('corruption_reports', 'suspect_role', "TEXT NOT NULL DEFAULT ''");
ensureColumn('corruption_reports', 'incident_datetime', "TEXT NOT NULL DEFAULT ''");
ensureColumn('corruption_reports', 'review_status', "TEXT NOT NULL DEFAULT 'new'");
ensureColumn('corruption_reports', 'mayor_note', "TEXT NOT NULL DEFAULT ''");
ensureColumn('corruption_reports', 'reviewed_at', 'TEXT');
db.exec('CREATE INDEX IF NOT EXISTS idx_reports_category ON corruption_reports(report_category);');

export function hashSecret(raw: string, cost = 4096): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 32, { N: cost, r: 8, p: 1 }).toString('hex');
  return `${cost}:${salt}:${derived}`;
}

export function verifySecret(raw: string, stored: string): boolean {
  if (!stored || !raw) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const cost = Number(parts[0]);
  const salt = parts[1];
  const expectedHex = parts[2];
  if (!Number.isFinite(cost) || !salt || !expectedHex) return false;
  const derived = crypto.scryptSync(raw, salt, 32, { N: cost, r: 8, p: 1 });
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateRandomHex(bytes = 3): string {
  return crypto.randomBytes(bytes).toString('hex').toUpperCase();
}

export function getCurrentMonthString(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const DEFAULT_CABINET_SEATS: Array<{ seat: number; title_am: string; title_om: string; title_en: string }> = [
  {
    seat: 1,
    title_am: 'ካቢኔ 01 — ምክትል ከንቲባና የከተማ ልማት ዘርፍ',
    title_om: 'Kaabinee 01 — Itti Aanaa Kantiibaa fi Damee Misooma Magaalaa',
    title_en: 'Cabinet 01 — Deputy Mayor & Urban Development',
  },
  {
    seat: 2,
    title_am: 'ካቢኔ 02 — የገቢዎችና ፋይናንስ ዘርፍ',
    title_om: 'Kaabinee 02 — Damee Galiiwwanii fi Faayinaansii',
    title_en: 'Cabinet 02 — Revenue & Finance Sector',
  },
  {
    seat: 3,
    title_am: 'ካቢኔ 03 — የመሬት አስተዳደርና ፕላን ዘርፍ',
    title_om: 'Kaabinee 03 — Damee Bulchiinsa Lafaa fi Pilaanii',
    title_en: 'Cabinet 03 — Land Management & Planning Sector',
  },
  {
    seat: 4,
    title_am: 'ካቢኔ 04 — የንግድ፣ ኢንዱስትሪና ኢንቨስትመንት ዘርፍ',
    title_om: 'Kaabinee 04 — Damee Daldalaa, Industirii fi Invastimantii',
    title_en: 'Cabinet 04 — Trade, Industry & Investment Sector',
  },
  {
    seat: 5,
    title_am: 'ካቢኔ 05 — የመሠረተ ልማትና ኮንስትራክሽን ዘርፍ',
    title_om: "Kaabinee 05 — Damee Bu'uuraalee Misoomaa fi Ijaarsaa",
    title_en: 'Cabinet 05 — Infrastructure & Construction Sector',
  },
  {
    seat: 6,
    title_am: 'ካቢኔ 06 — የትምህርትና ስልጠና ዘርፍ',
    title_om: 'Kaabinee 06 — Damee Barnootaa fi Leenjii',
    title_en: 'Cabinet 06 — Education & Training Sector',
  },
  {
    seat: 7,
    title_am: 'ካቢኔ 07 — የጤናና ማኅበራዊ አገልግሎት ዘርፍ',
    title_om: 'Kaabinee 07 — Damee Fayyaa fi Tajaajila Hawaasummaa',
    title_en: 'Cabinet 07 — Health & Social Services Sector',
  },
  {
    seat: 8,
    title_am: 'ካቢኔ 08 — የሰላም፣ ፍትሕና ጸጥታ ዘርፍ',
    title_om: 'Kaabinee 08 — Damee Nagaa, Haqaa fi Tasgabbii',
    title_en: 'Cabinet 08 — Peace, Justice & Security Sector',
  },
  {
    seat: 9,
    title_am: 'ካቢኔ 09 — የሕዝብ አገልግሎትና የሰው ሀብት ዘርፍ',
    title_om: 'Kaabinee 09 — Damee Tajaajila Uummataa fi Qabeenya Namaa',
    title_en: 'Cabinet 09 — Public Service & Human Resources',
  },
  {
    seat: 10,
    title_am: 'ካቢኔ 10 — የሥነ-ምግባርና ፀረ-ሙስና ኮሚቴ ተወካይ',
    title_om: "Kaabinee 10 — Bakka Bu'aa Koree Naamusaa fi Farra Malaammaltummaa",
    title_en: 'Cabinet 10 — Ethics & Anti-Corruption Representative',
  },
];

const DEFAULT_BUREAUS: Array<{
  code: string;
  name_am: string;
  name_om: string;
  name_en: string;
  duties_am: string;
  duties_om: string;
  duties_en: string;
  services_am: string;
  services_om: string;
  services_en: string;
}> = [
  {
    code: 'LND',
    name_am: 'የመሬት ልማትና ማኔጅመንት ቢሮ',
    name_om: 'Biiroo Misoomaa fi Bulchiinsa Lafaa',
    name_en: 'Land Development & Management Bureau',
    duties_am: 'የከተማ መሬት ይዞታ ምዝገባ፣ የሊዝ አስተዳደር፣ የከተማ ፕላን አፈጻጸምና የህገ-ወጥ መሬት ወረራ ቁጥጥር ሥራዎችን ያከናውናል።',
    duties_om: "Galmee qabiyyee lafa magaalaa, bulchiinsa liizii, raawwii pilaanii magaalaa fi to'annoo weerara lafaa seeraan alaa ni gaggeessa.",
    duties_en: 'Manages urban land registration, lease administration, master plan enforcement, and prevention of illegal land occupation.',
    services_am: 'የይዞታ ማረጋገጫ ካርታ መስጠት፣ የስም ዝውውር፣ የሊዝ ውል እድሳት እና የመሬት ግብይት አገልግሎቶች።',
    services_om: 'Kenninsa kaartaa mirkaneessa qabiyyee, jijjiirraa maqaa, haaromsa waliigaltee liizii fi tajaajila bittaa fi gurgurtaa lafaa.',
    services_en: 'Title deed issuance, ownership transfer, lease renewal, and urban land transaction services.',
  },
  {
    code: 'REV',
    name_am: 'የከተማ ገቢዎች ባለስልጣን ቢሮ',
    name_om: 'Biiroo Abbaa Taayitaa Galiiwwan Magaalaa',
    name_en: 'City Revenue Authority Bureau',
    duties_am: 'የከተማ አስተዳደሩን ግብር፣ ቀረጥና አገልግሎት ክፍያዎች የመሰብሰብ፣ የግብር ከፋዮች ኦዲትና የገቢ ቁጥጥር ሥራዎችን ይመራል።',
    duties_om: "Gibira, qaraxaa fi kaffaltii tajaajilaa bulchiinsa magaalaa walitti qabuu, odiitii kaffaltoota gibiraa fi to'annoo galii ni hooggana.",
    duties_en: 'Leads municipal tax collection, duties, fee assessment, taxpayer auditing, and revenue compliance.',
    services_am: 'የግብር ግመታና ክፍያ፣ የግብር ክሊራንስ ሰርተፊኬት፣ የደረሰኝ ፈቃድ እና የንግድ ግብር ምዝገባ።',
    services_om: 'Tilmaamaa fi kaffaltii gibiraa, waraqaa qulqullina gibiraa, hayyama nagahee fi galmee gibira daldalaa.',
    services_en: 'Tax assessment and payment, tax clearance certificates, receipt authorization, and business tax registration.',
  },
  {
    code: 'TRD',
    name_am: 'የንግድና ገበያ ልማት ቢሮ',
    name_om: 'Biiroo Daldalaa fi Misooma Gabaa',
    name_en: 'Trade & Market Development Bureau',
    duties_am: 'የንግድ ሥርዓት ቁጥጥር፣ የሸማቾች ጥበቃ፣ የገበያ ማዕከላት አስተዳደርና የዋጋ ንረት ክትትል ያደርጋል።',
    duties_om: "To'annoo sirna daldalaa, eegumsa fayyadamtootaa, bulchiinsa giddugala gabaa fi hordoffii qaala'insa gatii ni raawwata.",
    duties_en: 'Oversees commercial regulation, consumer protection, public market management, and price monitoring.',
    services_am: 'የንግድ ፈቃድ መስጠትና ማደስ፣ የንግድ ምዝገባ፣ የመለኪያ ሚዛን ማረጋገጫ እና የገበያ ቦታ ድልድል።',
    services_om: 'Kenninsaa fi haaromsa hayyama daldalaa, galmee daldalaa, mirkaneessa madaallii fi qoodinsa iddoo gabaa.',
    services_en: 'Business licensing and renewal, commercial registration, weights verification, and market stall allocation.',
  },
  {
    code: 'CON',
    name_am: 'የኮንስትራክሽንና ከተማ መሠረተ ልማት ቢሮ',
    name_om: "Biiroo Ijaarsaa fi Bu'uuraalee Misooma Magaalaa",
    name_en: 'Construction & Urban Infrastructure Bureau',
    duties_am: 'የመንገድ፣ ፍሳሽ ማስወገጃና የህዝብ ግንባታ ፕሮጀክቶችን ዲዛይን፣ ጨረታ፣ ቁጥጥርና ጥራት ማረጋገጥ ያከናውናል።',
    duties_om: "Dizaayinii, caalbaasii, to'annoo fi mirkaneessa qulqullina pirojektoota daandii, yaa'a bishaanii fi gamoo uummataa ni hordofa.",
    duties_en: 'Supervises design, tendering, inspection, and quality control of municipal roads, drainage, and public buildings.',
    services_am: 'የግንባታ ፈቃድ መስጠት፣ የዲዛይን ማጽደቅ፣ የግንባታ ደረጃ ቁጥጥር እና የመሠረተ ልማት ጥገና።',
    services_om: "Kenninsa hayyama ijaarsaa, raggaasisuu dizaayinii, to'annoo sadarkaa ijaarsaa fi suphaa bu'uuraalee misoomaa.",
    services_en: 'Building permits, architectural plan approval, construction inspection, and infrastructure maintenance.',
  },
  {
    code: 'CIV',
    name_am: 'የወሳኝ ኩነትና ነዋሪዎች አገልግሎት ቢሮ',
    name_om: "Biiroo Galmee Ragaalee Bu'uuraa fi Tajaajila Jiraattotaa",
    name_en: 'Civil Status & Residents Service Bureau',
    duties_am: 'የከተማዋን ነዋሪዎች መረጃ፣ የወሳኝ ኩነቶች ምዝገባና የቀበሌ አገልግሎቶችን በቅንጅት ይመራል።',
    duties_om: 'Odeeffannoo jiraattota magaalaa, galmee taateewwan murteessaa fi tajaajiloota sadarkaa gandaatti kennaman qindoominaan ni hooggana.',
    duties_en: 'Maintains resident registries, vital event records, and coordinates kebele-level civic documentation.',
    services_am: 'የነዋሪነት መታወቂያ፣ የልደት፣ የጋብቻና የሞት የምስክር ወረቀት መስጠት።',
    services_om: "Waraqaa eenyummaa jiraataa, waraqaa ragaa dhalootaa, gaa'elaa fi du'aa kennuu.",
    services_en: 'Resident ID cards, birth, marriage, and death certificate issuance.',
  },
  {
    code: 'FIN',
    name_am: 'የፋይናንስና ኢኮኖሚ ልማት ቢሮ',
    name_om: 'Biiroo Faayinaansii fi Misooma Diinagdee',
    name_en: 'Finance & Economic Development Bureau',
    duties_am: 'የከተማውን በጀት ዝግጅት፣ ክፍፍል፣ የመንግስት ግዥና ንብረት አስተዳደር እንዲሁም የውስጥ ኦዲት ሥራዎችን ያከናውናል።',
    duties_om: 'Qophii baajata magaalaa, qoodinsa, bittaa mootummaa fi bulchiinsa qabeenyaa akkasumas odiitii keessoo ni raawwata.',
    duties_en: 'Handles municipal budget preparation, treasury disbursement, public procurement oversight, and internal audit.',
    services_am: 'የበጀት አፈጻጸም ክትትል፣ የኮንትራክተሮችና አቅራቢዎች ክፍያ ማረጋገጥ፣ የመንግስት ጨረታ አስተዳደር።',
    services_om: 'Hordoffii raawwii baajataa, mirkaneessa kaffaltii kontiraaktarootaa fi dhiyeessitootaa, bulchiinsa caalbaasii mootummaa.',
    services_en: 'Budget disbursement tracking, supplier payment verification, and public procurement tender administration.',
  },
  {
    code: 'HLT',
    name_am: 'የከተማ ጤና ጽሕፈት ቤት',
    name_om: 'Waajjira Fayyaa Magaalaa',
    name_en: 'City Health Office',
    duties_am: 'የጤና ጣቢያዎችን አስተዳደር፣ የመድኃኒት አቅርቦት ቁጥጥር፣ የህብረተሰብ ጤና ጥበቃና የምግብ ደህንነት ቁጥጥር ይሠራል።',
    duties_om: "Bulchiinsa buufataalee fayyaa, to'annoo dhiyeessii qorichaa, eegumsa fayyaa hawaasaa fi to'annoo qulqullina nyaataa ni hojjeta.",
    duties_en: 'Administers municipal health centers, medical supply oversight, public health campaigns, and food safety inspection.',
    services_am: 'የጤና ተቋማት የብቃት ማረጋገጫ፣ የንግድ ቤቶች የጤና ቁጥጥር፣ የማኅበረሰብ ጤና መድህን አገልግሎት።',
    services_om: "Mirkaneessa gahumsa dhaabbilee fayyaa, to'annoo fayyaa manneen daldalaa fi tajaajila inshuraansii fayyaa hawaasaa.",
    services_en: 'Health facility certification, sanitation inspection, and community health insurance enrollment.',
  },
  {
    code: 'EDU',
    name_am: 'የከተማ ትምህርት ጽሕፈት ቤት',
    name_om: 'Waajjira Barnootaa Magaalaa',
    name_en: 'City Education Office',
    duties_am: 'የመንግስትና የግል ትምህርት ቤቶችን አስተዳደር፣ የመምህራን ምደባ፣ የትምህርት ግብዓት አቅርቦትና የትምህርት ጥራት ቁጥጥር ያካሂዳል።',
    duties_om: "Bulchiinsa manneen barnootaa mootummaa fi dhuunfaa, ramaddii barsiisotaa, dhiyeessii meeshaalee barnootaa fi to'annoo qulqullina barnootaa ni gaggeessa.",
    duties_en: 'Oversees public and private schools, teacher deployment, educational materials procurement, and academic standards.',
    services_am: 'የትምህርት ቤት ፈቃድና እድሳት፣ የተማሪዎች ዝውውርና ማስረጃ ማረጋገጥ፣ የመምህራን ቅጥርና ዕድገት አገልግሎት።',
    services_om: 'Hayyamaa fi haaromsa mana barumsaa, jijjiirraa fi mirkaneessa ragaa barattootaa, qaxarrii fi guddina sadarkaa barsiisotaa.',
    services_en: 'School licensing, student credential verification, and teacher recruitment/promotion administration.',
  },
  {
    code: 'TRN',
    name_am: 'የትራንስፖርትና መንገድ ባለስልጣን ቢሮ',
    name_om: 'Biiroo Abbaa Taayitaa Geejjibaa fi Daandii',
    name_en: 'Transport & Road Authority Bureau',
    duties_am: 'የከተማ ትራንስፖርት ሥርዓት፣ የመኪና ማቆሚያ፣ የታሪፍ ቁጥጥርና የመንገድ ደህንነት አስተዳደርን ያከናውናል።',
    duties_om: "Sirna geejjiba magaalaa, iddoo dhaabbii konkolaataa, to'annoo taarifaa fi bulchiinsa nageenya daandii ni raawwata.",
    duties_en: 'Regulates urban public transit, parking concessions, fare compliance, and traffic safety operations.',
    services_am: 'የትራንስፖርት ሥምሪት ፈቃድ፣ የመንጃ ፈቃድና ተሽከርካሪ ምርመራ ድጋፍ፣ የባጃጅና ታክሲ መስመር ምደባ።',
    services_om: "Hayyama bobbaatii geejjibaa, deeggarsa hayyama konkolaachisummaa fi sakatta'iinsa konkolaataa, ramaddii sarara baajaajii fi taaksii.",
    services_en: 'Transit route permits, vehicle/driver licensing support, and taxi/bajaj corridor assignment.',
  },
  {
    code: 'SEC',
    name_am: 'የሰላም፣ ጸጥታና ደንብ ማስከበር ጽሕፈት ቤት',
    name_om: 'Waajjira Nagaa, Tasgabbii fi Kabachiisa Seeraa',
    name_en: 'Peace, Security & Code Enforcement Office',
    duties_am: 'የከተማዋን ሰላም፣ የማኅበረሰብ አቀፍ ፖሊስ አገልግሎት እና የከተማ ደንብ ማስከበር ሥራዎችን ይመራል።',
    duties_om: 'Nagaa magaalaa, tajaajila poolisii hawaasaa fi hojiiwwan kabachiisa seeraa fi danbii magaalaa ni hooggana.',
    duties_en: 'Leads community policing coordination, municipal bylaw enforcement, and civic security operations.',
    services_am: 'የደንብ ጥሰት ቅሬታ ማስተናገጃ፣ የስብሰባና የዝግጅት ፈቃድ ትብብር፣ የሰላም መድረኮች።',
    services_om: "Simannaa komii cabiinsa danbii, tumsaa fi hayyama walga'ii, akkasumas waltajjiiwwan nagaa.",
    services_en: 'Bylaw enforcement appeals, public event security clearance, and community peace mediation.',
  },
];

export function seedDatabaseDefaults(): void {
  const now = new Date().toISOString();

  const cabCount = db.prepare('SELECT COUNT(*) as cnt FROM cabinet_members').get() as { cnt: number };
  if (cabCount.cnt === 0) {
    const insertCab = db.prepare(
      'INSERT INTO cabinet_members (seat_number, title_am, title_om, title_en, holder_name, code_hash, code_prefix, demo_code, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const c of DEFAULT_CABINET_SEATS) {
      const seatStr = String(c.seat).padStart(2, '0');
      const plainCode = `SHS-CAB-${seatStr}-${generateRandomHex(3)}`;
      const masked = `SHS-CAB-${seatStr}-••••••`;
      const hashed = hashSecret(plainCode, 4096);
      insertCab.run(c.seat, c.title_am, c.title_om, c.title_en, '', hashed, masked, plainCode, now);
    }
  } else {
    const updateCabOm = db.prepare("UPDATE cabinet_members SET title_om = ? WHERE seat_number = ? AND title_om = ''");
    for (const c of DEFAULT_CABINET_SEATS) {
      updateCabOm.run(c.title_om, c.seat);
    }
    const missingDemoRows = db
      .prepare("SELECT seat_number FROM cabinet_members WHERE demo_code = ''")
      .all() as Array<{ seat_number: number }>;
    const updateDemo = db.prepare(
      'UPDATE cabinet_members SET code_hash = ?, code_prefix = ?, demo_code = ?, updated_at = ? WHERE seat_number = ?'
    );
    for (const row of missingDemoRows) {
      const seatStr = String(row.seat_number).padStart(2, '0');
      const plainCode = `SHS-CAB-${seatStr}-${generateRandomHex(3)}`;
      const masked = `SHS-CAB-${seatStr}-••••••`;
      const hashed = hashSecret(plainCode, 4096);
      updateDemo.run(hashed, masked, plainCode, now, row.seat_number);
    }
  }

  const bureauCount = db.prepare('SELECT COUNT(*) as cnt FROM bureaus').get() as { cnt: number };
  if (bureauCount.cnt === 0) {
    const insertBureau = db.prepare(
      'INSERT INTO bureaus (code, name_am, name_om, name_en, duties_am, duties_om, duties_en, services_am, services_om, services_en, employee_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const b of DEFAULT_BUREAUS) {
      insertBureau.run(
        b.code,
        b.name_am,
        b.name_om,
        b.name_en,
        b.duties_am,
        b.duties_om,
        b.duties_en,
        b.services_am,
        b.services_om,
        b.services_en,
        0,
        now,
        now
      );
    }
  } else {
    const updateBureauOm = db.prepare(
      "UPDATE bureaus SET name_om = ?, duties_om = ?, services_om = ? WHERE code = ? AND name_om = ''"
    );
    for (const b of DEFAULT_BUREAUS) {
      updateBureauOm.run(b.name_om, b.duties_om, b.services_om, b.code);
    }
  }
}

seedDatabaseDefaults();
