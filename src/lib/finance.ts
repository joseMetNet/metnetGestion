import type { Dictionary } from "@/i18n/dictionaries";
import { isValidDate } from "@/lib/dates";
import { detectImageType } from "@/lib/images";

export const CURRENCIES = ["COP", "USD"] as const;
export const PARTY_TYPES = ["Developer", "Company"] as const;
export const PAYMENT_TERMS = ["OneTime", "Monthly", "Milestone"] as const;
export const CONTRACT_STATUSES = ["Draft", "Active", "Finished", "Cancelled"] as const;
export const STATEMENT_STATUSES = ["Pending", "Paid", "Cancelled"] as const;
export const BILLABLE_CONTRACT_STATUSES: ContractStatus[] = ["Active", "Finished"];
export const DOCUMENT_CONTENT_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const MAX_AMOUNT = 9_999_999_999_999;

export type Currency = (typeof CURRENCIES)[number];
export type PartyType = (typeof PARTY_TYPES)[number];
export type PaymentTerms = (typeof PAYMENT_TERMS)[number];
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];
export type StatementStatus = (typeof STATEMENT_STATUSES)[number];
export type DocumentContentType = (typeof DOCUMENT_CONTENT_TYPES)[number];

export interface AttachedDocument {
  name: string;
  type: string;
}

export interface Company {
  companyId: number;
  name: string;
  taxId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  phone: string | null;
  isActive: boolean;
  contractCount: number;
}

export interface CompanyInput {
  name: string;
  taxId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  phone: string | null;
  isActive: boolean;
}

export interface Contract {
  contractId: number;
  contractNumber: string;
  partyType: PartyType;
  developerId: number | null;
  companyId: number | null;
  partyName: string;
  projectId: number | null;
  projectName: string | null;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  amount: number;
  currency: Currency;
  paymentTerms: PaymentTerms;
  status: ContractStatus;
  document: AttachedDocument | null;
  billedAmount: number;
  paidAmount: number;
  statementCount: number;
}

export interface ContractInput {
  partyType: PartyType;
  developerId: number | null;
  companyId: number | null;
  projectId: number | null;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  amount: number;
  currency: Currency;
  paymentTerms: PaymentTerms;
  status: ContractStatus;
}

export interface BillingStatement {
  statementId: number;
  statementNumber: string;
  contractId: number;
  contractNumber: string;
  contractTitle: string;
  partyType: PartyType;
  partyName: string;
  currency: Currency;
  issueDate: string;
  dueDate: string;
  periodStart: string | null;
  periodEnd: string | null;
  concept: string;
  amount: number;
  status: StatementStatus;
  paidAt: string | null;
  paymentReference: string | null;
  document: AttachedDocument | null;
  isOverdue: boolean;
}

export interface StatementInput {
  contractId: number;
  issueDate: string;
  dueDate: string;
  periodStart: string | null;
  periodEnd: string | null;
  concept: string;
  amount: number;
}

export interface StatementStatusInput {
  status: StatementStatus;
  paidAt: string | null;
  paymentReference: string | null;
}

export interface PartyOption {
  id: number;
  name: string;
  isActive: boolean;
}

type Messages = Dictionary["validation"];
type Values = Record<string, unknown>;
type Result<T, K extends string> = { success: true; data: T } | { success: false; errors: Partial<Record<K, string>> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asObject(input: unknown): Values {
  return typeof input === "object" && input !== null ? (input as Values) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value: unknown): string | null {
  return text(value) || null;
}

function optionalId(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : Number.NaN;
}

function optionalDate(value: unknown): string | null {
  const date = text(value);
  return date || null;
}

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

export function isStatementStatus(value: unknown): value is StatementStatus {
  return isOneOf(STATEMENT_STATUSES, value);
}

function parseAmount(value: unknown): number {
  const amount = typeof value === "number" ? value : Number(text(value));
  return Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT && Math.abs(Math.round(amount * 100) - amount * 100) < 1e-6
    ? amount
    : Number.NaN;
}

export function validateCompany(input: unknown, messages: Messages): Result<CompanyInput, keyof CompanyInput> {
  const values = asObject(input);
  const errors: Partial<Record<keyof CompanyInput, string>> = {};
  const name = text(values.name);
  const taxId = optionalText(values.taxId);
  const contactName = optionalText(values.contactName);
  const contactEmail = optionalText(values.contactEmail)?.toLowerCase() ?? null;
  const phone = optionalText(values.phone);

  if (!name || name.length > 150) errors.name = messages.companyNameRequired(150);
  if (taxId && taxId.length > 30) errors.taxId = messages.maxLength(30);
  if (contactName && contactName.length > 100) errors.contactName = messages.maxLength(100);
  if (contactEmail && (!EMAIL_PATTERN.test(contactEmail) || contactEmail.length > 100)) errors.contactEmail = messages.emailInvalid;
  if (phone && phone.length > 30) errors.phone = messages.maxLength(30);

  if (Object.keys(errors).length > 0) return { success: false, errors };
  return { success: true, data: { name, taxId, contactName, contactEmail, phone, isActive: values.isActive !== false } };
}

export function validateContract(input: unknown, messages: Messages): Result<ContractInput, keyof ContractInput> {
  const values = asObject(input);
  const errors: Partial<Record<keyof ContractInput, string>> = {};
  const title = text(values.title);
  const description = optionalText(values.description);
  const startDate = text(values.startDate);
  const endDate = optionalDate(values.endDate);
  const amount = parseAmount(values.amount);
  const developerId = optionalId(values.developerId);
  const companyId = optionalId(values.companyId);
  const projectId = optionalId(values.projectId);

  if (!isOneOf(PARTY_TYPES, values.partyType)) errors.partyType = messages.partyTypeInvalid;
  else if (values.partyType === "Developer" && !developerId) errors.developerId = messages.developerRequired;
  else if (values.partyType === "Company" && !companyId) errors.companyId = messages.companyRequired;
  if (Number.isNaN(projectId)) errors.projectId = messages.projectInvalid;
  if (title.length < 3 || title.length > 150) errors.title = messages.incidentTitleLength(3, 150);
  if (description && description.length > 1000) errors.description = messages.descriptionLength(1000);
  if (!isValidDate(startDate)) errors.startDate = messages.startDateRequired;
  if (endDate && !isValidDate(endDate)) errors.endDate = messages.dateInvalid;
  else if (endDate && isValidDate(startDate) && endDate < startDate) errors.endDate = messages.endDateBeforeStart;
  if (Number.isNaN(amount)) errors.amount = messages.amountInvalid;
  if (!isOneOf(CURRENCIES, values.currency)) errors.currency = messages.currencyInvalid;
  if (!isOneOf(PAYMENT_TERMS, values.paymentTerms)) errors.paymentTerms = messages.paymentTermsInvalid;
  if (!isOneOf(CONTRACT_STATUSES, values.status)) errors.status = messages.contractStatusInvalid;

  if (
    Object.keys(errors).length > 0 ||
    !isOneOf(PARTY_TYPES, values.partyType) ||
    !isOneOf(CURRENCIES, values.currency) ||
    !isOneOf(PAYMENT_TERMS, values.paymentTerms) ||
    !isOneOf(CONTRACT_STATUSES, values.status)
  ) {
    return { success: false, errors };
  }
  const isDeveloper = values.partyType === "Developer";
  return {
    success: true,
    data: {
      partyType: values.partyType,
      developerId: isDeveloper ? developerId : null,
      companyId: isDeveloper ? null : companyId,
      projectId,
      title,
      description,
      startDate,
      endDate,
      amount,
      currency: values.currency,
      paymentTerms: values.paymentTerms,
      status: values.status,
    },
  };
}

export type StatementDetails = Omit<StatementInput, "contractId">;

export function validateStatementDetails(input: unknown, messages: Messages): Result<StatementDetails, keyof StatementInput> {
  const values = asObject(input);
  const errors: Partial<Record<keyof StatementInput, string>> = {};
  const issueDate = text(values.issueDate);
  const dueDate = text(values.dueDate);
  const periodStart = optionalDate(values.periodStart);
  const periodEnd = optionalDate(values.periodEnd);
  const concept = text(values.concept);
  const amount = parseAmount(values.amount);

  if (!isValidDate(issueDate)) errors.issueDate = messages.dateInvalid;
  if (!isValidDate(dueDate)) errors.dueDate = messages.dateInvalid;
  else if (isValidDate(issueDate) && dueDate < issueDate) errors.dueDate = messages.dueBeforeIssue;
  if (periodStart && !isValidDate(periodStart)) errors.periodStart = messages.dateInvalid;
  if (periodEnd && !isValidDate(periodEnd)) errors.periodEnd = messages.dateInvalid;
  else if (periodStart && periodEnd && periodEnd < periodStart) errors.periodEnd = messages.endDateBeforeStart;
  if (!concept || concept.length > 500) errors.concept = messages.conceptRequired(500);
  if (Number.isNaN(amount)) errors.amount = messages.amountInvalid;

  if (Object.keys(errors).length > 0) return { success: false, errors };
  return { success: true, data: { issueDate, dueDate, periodStart, periodEnd, concept, amount } };
}

export function validateStatement(input: unknown, messages: Messages): Result<StatementInput, keyof StatementInput> {
  const contractId = optionalId(asObject(input).contractId);
  const details = validateStatementDetails(input, messages);
  if (!contractId) {
    return { success: false, errors: { ...(details.success ? {} : details.errors), contractId: messages.contractRequired } };
  }
  if (!details.success) return details;
  return { success: true, data: { ...details.data, contractId } };
}

export function validateStatementStatus(
  input: unknown,
  messages: Messages,
): Result<StatementStatusInput, keyof StatementStatusInput> {
  const values = asObject(input);
  const errors: Partial<Record<keyof StatementStatusInput, string>> = {};
  const paidAt = optionalDate(values.paidAt);
  const paymentReference = optionalText(values.paymentReference);

  if (!isStatementStatus(values.status)) errors.status = messages.statementStatusInvalid;
  if (values.status === "Paid" && (!paidAt || !isValidDate(paidAt))) errors.paidAt = messages.paidAtRequired;
  if (paymentReference && paymentReference.length > 100) errors.paymentReference = messages.maxLength(100);

  if (Object.keys(errors).length > 0 || !isStatementStatus(values.status)) return { success: false, errors };
  const isPaid = values.status === "Paid";
  return {
    success: true,
    data: { status: values.status, paidAt: isPaid ? paidAt : null, paymentReference: isPaid ? paymentReference : null },
  };
}

export function formatMoney(amount: number, currency: Currency, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2,
  }).format(amount);
}

export function detectDocumentType(bytes: Uint8Array): DocumentContentType | null {
  if ([0x25, 0x50, 0x44, 0x46, 0x2d].every((byte, index) => bytes[index] === byte)) return "application/pdf";
  const imageType = detectImageType(bytes);
  return DOCUMENT_CONTENT_TYPES.find((type) => type === imageType) ?? null;
}
