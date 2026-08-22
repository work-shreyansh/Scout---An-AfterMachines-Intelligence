import type { TermType, Vertical } from "./constants";

export interface MonitoringTermSeed {
  vertical: Vertical;
  termType: TermType;
  term: string;
  weight: number;
}

const financeJobTitles = [
  "Accounts Payable Clerk",
  "Accounts Receivable Specialist",
  "Reconciliation Analyst",
  "Bookkeeper",
  "Billing Coordinator",
  "Invoice Processing Specialist",
  "Portfolio Administrator",
  "Client Reporting Associate",
  "Operations Associate (Wealth Management)",
  "Trade Reconciliation Analyst",
  "Financial Data Entry Clerk",
  "Junior Accountant"
];

const financePainTerms = [
  "accounts payable clerk",
  "accounts receivable specialist",
  "data entry accounting firm",
  "reconciliation analyst",
  "bookkeeper manual entry",
  "billing coordinator",
  "invoice processing specialist",
  "portfolio administrator",
  "client reporting associate",
  "operations associate wealth management",
  "trade reconciliation analyst",
  "financial data entry clerk",
  "junior accountant",
  "manually reconcile bank statements",
  "QuickBooks manual entry",
  "Xero manual entry",
  "cross-border statements consolidation"
];

const edtechJobTitles = [
  "Admissions Coordinator",
  "Enrollment Specialist",
  "Registrar Assistant",
  "Transcript Evaluator",
  "Financial Aid Processor",
  "Compliance Reporting Coordinator",
  "Student Records Specialist",
  "LMS Administrator",
  "Operations Coordinator",
  "Onboarding Specialist"
];

const edtechPainTerms = [
  "admissions coordinator",
  "enrollment specialist",
  "registrar assistant",
  "transcript evaluator",
  "financial aid processor",
  "compliance reporting coordinator education",
  "student records specialist",
  "LMS administrator",
  "operations coordinator edtech",
  "onboarding specialist education",
  "manually enter applications",
  "transcript evaluation backlog",
  "financial aid verification manual"
];

const medtechJobTitles = [
  "Order Entry Specialist",
  "Customer Service Representative (Medical Device)",
  "Distributor Coordinator",
  "RFQ Coordinator",
  "Quoting Specialist",
  "Regulatory Documentation Coordinator",
  "Supply Chain Coordinator",
  "Purchase Order Specialist"
];

const medtechPainTerms = [
  "order entry specialist medical device",
  "customer service representative medical device",
  "distributor coordinator medical device",
  "RFQ coordinator medical device",
  "quoting specialist medical device",
  "regulatory documentation coordinator medical device",
  "supply chain coordinator medical device",
  "purchase order specialist medical device",
  "manual PO entry medical device",
  "RFQ turnaround time medical device",
  "medical device ERP still manual"
];

function terms(vertical: Vertical, termType: TermType, values: string[], weight: number): MonitoringTermSeed[] {
  return values.map((term) => ({ vertical, termType, term, weight }));
}

export const MONITORING_TERM_SEEDS: MonitoringTermSeed[] = [
  ...terms("finance", "job_title", financeJobTitles, 8),
  ...terms("finance", "pain_keyword", financePainTerms, 9),
  ...terms("edtech", "job_title", edtechJobTitles, 8),
  ...terms("edtech", "pain_keyword", edtechPainTerms, 9),
  ...terms("medtech", "job_title", medtechJobTitles, 8),
  ...terms("medtech", "pain_keyword", medtechPainTerms, 9)
];
