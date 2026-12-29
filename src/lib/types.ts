// The shape of the rows we read. These match supabase/migrations.
export const CATEGORIES = ['SaaS', 'Cloud', 'AI/LLM', 'Security', 'Professional Services'] as const;
export const RISK_LEVELS = ['low', 'medium', 'high'] as const;
export const REQUEST_STATUSES = ['new', 'in review', 'approved', 'rejected'] as const;
export const TEAMS = [
  'auth', 'billing', 'data', 'database', 'finance', 'growth',
  'people', 'platform', 'realtime', 'security', 'storage', 'support',
] as const;

export type Category = (typeof CATEGORIES)[number];
export type RiskLevel = (typeof RISK_LEVELS)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type ContractStatus = 'active' | 'renewing' | 'terminated';

export type Contract = {
  id: number;
  contract_type: string;
  annual_value_usd: number;
  auto_renew: boolean;
  notice_days: number;
  price_increase_cap_pct: number | null;
  dpa_signed: boolean;
  data_access: 'none' | 'limited' | 'customer data';
  status: ContractStatus;
  renewal_date: string;
  notice_deadline: string;
  vendors: { name: string; category: Category; owner_team: string; risk_level: RiskLevel };
};

export type Renewal = {
  contract_id: number;
  vendor: string;
  owner_team: string;
  contract_type: string;
  annual_value_usd: number;
  auto_renew: boolean;
  notice_days: number;
  price_increase_cap_pct: number | null;
  status: ContractStatus;
  renewal_date: string;
  notice_deadline: string;
  days_remaining: number;
};

export type SpendRow = {
  category: Category;
  owner_team: string;
  contract_count: number;
  annual_value_usd: number;
};

export type IntakeRequest = {
  id: number;
  requester_team: string;
  tool_name: string;
  business_reason: string;
  estimated_annual_cost_usd: number;
  status: RequestStatus;
  created_at: string;
};
