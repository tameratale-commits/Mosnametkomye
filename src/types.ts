export type Lang = 'am' | 'om' | 'en';

export type ActiveView = 'overview' | 'mayor' | 'bureaus' | 'report' | 'monthly' | 'cabinet' | 'forgot';

export interface UnlockProgress {
  mayorVerified: boolean;
  mayorVerifiedAt: string | null;
  verifiedCabinetSeats: number[];
  cabinetVerifications: Array<{ signer_type: 'mayor' | 'cabinet'; seat_number: number; verified_at: string }>;
  verifiedCount: number;
  totalRequired: number;
  isUnlocked: boolean;
  autoLockedAfterInactivity?: boolean;
}

export interface CabinetTestCode {
  seatNumber: number;
  titleAm: string;
  titleOm: string;
  titleEn: string;
  holderName: string;
  code: string;
}

export interface SystemStatus {
  initialized: boolean;
  envMayorConfigured: boolean;
  cabinetCodesReady: boolean;
  bureauCount: number;
  totalEmployees: number;
  activeEmployeeCodesCount: number;
  currentMonth: string;
  reportCountCurrentMonth: number;
  totalReportsAllTime: number;
  pendingPasswordResets?: number;
  currentMonthUnlockProgress: UnlockProgress;
  cabinetTestCodes?: CabinetTestCode[];
}

export interface PasswordResetRequest {
  id: number;
  request_code: string;
  bureau_id: number;
  employee_code_id: number | null;
  employee_tag: string;
  employee_name: string;
  note: string;
  status: 'pending' | 'issued' | 'dismissed';
  resolved_at: string | null;
  created_at: string;
  bureau_code: string;
  bureau_name_am: string;
  bureau_name_om: string;
  bureau_name_en: string;
  bureau_employee_count: number;
  bureau_active_codes: number;
}

export interface SessionUser {
  role: 'mayor' | 'cabinet' | 'employee';
  seatNumber: number | null;
  bureauId: number | null;
  employeeCodeId: number | null;
  employeeTag?: string | null;
  labelAm: string;
  labelOm: string;
  labelEn: string;
}

export interface Bureau {
  id: number;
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
  employee_count: number;
  active_codes_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CabinetSeat {
  seat_number: number;
  title_am: string;
  title_om: string;
  title_en: string;
  holder_name: string;
  code_prefix: string;
  updated_at: string;
  has_code: number;
}

export interface GeneratedEmployeeCode {
  employeeIndex: number;
  code: string;
  masked: string;
}

export interface GeneratedCabinetCode {
  seatNumber: number;
  titleAm: string;
  titleOm: string;
  titleEn: string;
  holderName: string;
  code: string;
  masked: string;
}

export type ReportCategory = 'CORRUPTION' | 'ETHICS' | 'INSTITUTIONAL';

export type ReviewStatus = 'new' | 'investigating' | 'action_taken' | 'closed';

export interface CorruptionReportRecord {
  id: number;
  receipt_id: string;
  report_month: string;
  bureau_id: number;
  bureau_code: string;
  bureau_name_am: string;
  bureau_name_om: string;
  bureau_name_en: string;
  is_anonymous: number;
  reporter_name: string | null;
  reporter_role: string | null;
  report_category?: ReportCategory;
  suspect_name: string;
  suspect_role?: string;
  corruption_type: string;
  amount_etb: number;
  loophole_gap: string;
  proposed_solution: string;
  incident_datetime?: string;
  review_status?: ReviewStatus;
  mayor_note?: string;
  reviewed_at?: string | null;
  created_at: string;
}

export interface MonthlyBureauBreakdown {
  bureau_id: number;
  bureau_code: string;
  name_am: string;
  name_om: string;
  name_en: string;
  employee_count: number;
  report_count: number;
  total_amount_etb: number;
  anonymous_count: number;
}

export interface MonthlyTypeBreakdown {
  report_category?: ReportCategory;
  corruption_type: string;
  count: number;
  total_amount_etb: number;
}

export interface MonthlyReportResponse {
  unlocked: boolean;
  month: string;
  unlockProgress: UnlockProgress;
  aggregateMeta?: {
    totalReports: number;
    participatingBureaus: number;
  };
  summary?: {
    totalReports: number;
    totalAmountEtb: number;
    anonymousCount: number;
    namedCount: number;
    corruptionCount?: number;
    ethicsCount?: number;
    institutionalCount?: number;
    newCount?: number;
    investigatingCount?: number;
    actionTakenCount?: number;
    closedCount?: number;
    bureausAffected: number;
  };
  byBureau?: MonthlyBureauBreakdown[];
  byType?: MonthlyTypeBreakdown[];
  reports?: CorruptionReportRecord[];
}

export interface MonthOption {
  month: string;
  reportCount: number;
  unlockProgress: UnlockProgress;
}
