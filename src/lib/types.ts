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

// What the AI (or demo mode) read in a contract. null = not found in the text.
export type TermField = 'auto_renew' | 'notice_days' | 'price_increase_cap_pct' | 'data_training_allowed' | 'liability_cap';
export type Terms = {
  auto_renew: boolean | null;
  notice_days: number | null;
  price_increase_cap_pct: number | null;
  data_training_allowed: boolean | null;
  liability_cap: string | null;
};
export type Extraction = Terms & {
  summary: string;
  confidence: number;
  field_confidence: Record<TermField, number>;
  field_quotes: Record<TermField, string>;
};
export type SavedExtraction = Extraction & {
  id: number;
  contract_id: number;
  approved_by_human: boolean;
  approved_at: string | null;
};
export type SampleContract = { id: number; contract_id: number; title: string; body: string };

export type BillSummary = {
  provider: string;
  service_name: string;
  account: string;
  team: string | null;
  env: string | null;
  line_count: number;
  cost_usd: number;
  unused_commitment_usd: number;
};
export type BillLine = {
  id: number;
  charge_date: string;
  provider: string;
  service_name: string;
  charge_description: string;
  team: string | null;
  env: string | null;
  consumed_quantity: number | null;
  consumed_unit: string | null;
  effective_cost: number;
};
export type Finding = {
  finding_key: string;
  kind: string;
  provider: string;
  title: string;
  team: string | null;
  cost_usd: number;
  saving_usd: number | null; // null = no estimate
  evidence: string;
  next_step: string;
};
export type Decision = 'reduce' | 'keep' | 'investigate';
export type CloudDecision = { finding_key: string; decision: Decision };

export type IntakeRequest = {
  id: number;
  requester_team: string;
  tool_name: string;
  business_reason: string;
  estimated_annual_cost_usd: number;
  status: RequestStatus;
  created_at: string;
};
