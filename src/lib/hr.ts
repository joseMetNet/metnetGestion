import type { Dictionary } from "@/i18n/dictionaries";
import { isValidDate } from "@/lib/dates";

export const DOCUMENT_TYPES = ["CC", "CE", "PA", "NIT"] as const;
export const EMPLOYMENT_TYPES = ["Employee", "Contractor", "Intern"] as const;
export const BANK_ACCOUNT_TYPES = ["Savings", "Checking"] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type BankAccountType = (typeof BANK_ACCOUNT_TYPES)[number];

export interface EmployeeProfileInput {
  documentType: DocumentType;
  documentNumber: string;
  jobTitle: string;
  employmentType: EmploymentType;
  hireDate: string | null;
  phone: string | null;
  city: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  bankName: string | null;
  bankAccountType: BankAccountType | null;
  bankAccountNumber: string | null;
  notes: string | null;
}

export interface Employee {
  developerId: number;
  fullName: string;
  email: string;
  isActive: boolean;
  roleCode: string | null;
  activeContracts: number;
  profile: (EmployeeProfileInput & { updatedAt: string }) | null;
}

export type EmployeeFieldErrors = Partial<Record<keyof EmployeeProfileInput, string>>;

type Result = { success: true; data: EmployeeProfileInput } | { success: false; errors: EmployeeFieldErrors };

const LIMITS: Partial<Record<keyof EmployeeProfileInput, number>> = {
  phone: 30,
  city: 80,
  emergencyContactName: 100,
  emergencyContactPhone: 30,
  bankName: 80,
  bankAccountNumber: 30,
  notes: 1000,
};

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

export function validateEmployeeProfile(input: unknown, messages: Dictionary["validation"]): Result {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: EmployeeFieldErrors = {};
  const read = (key: keyof EmployeeProfileInput) => (typeof values[key] === "string" ? (values[key] as string).trim() : "");
  const optional = (key: keyof EmployeeProfileInput) => {
    const value = read(key) || null;
    const limit = LIMITS[key];
    if (value && limit && value.length > limit) errors[key] = messages.maxLength(limit);
    return value;
  };

  const documentNumber = read("documentNumber");
  const jobTitle = read("jobTitle");
  const hireDate = read("hireDate") || null;
  const phone = optional("phone");
  const city = optional("city");
  const emergencyContactName = optional("emergencyContactName");
  const emergencyContactPhone = optional("emergencyContactPhone");
  const bankName = optional("bankName");
  const bankAccountNumber = optional("bankAccountNumber");
  const notes = optional("notes");
  const bankAccountType = values.bankAccountType || null;

  if (!isOneOf(DOCUMENT_TYPES, values.documentType)) errors.documentType = messages.documentTypeInvalid;
  if (!documentNumber || documentNumber.length > 30) errors.documentNumber = messages.documentNumberRequired(30);
  if (!jobTitle || jobTitle.length > 100) errors.jobTitle = messages.jobTitleRequired(100);
  if (!isOneOf(EMPLOYMENT_TYPES, values.employmentType)) errors.employmentType = messages.employmentTypeInvalid;
  if (hireDate && !isValidDate(hireDate)) errors.hireDate = messages.dateInvalid;
  if (bankAccountType !== null && !isOneOf(BANK_ACCOUNT_TYPES, bankAccountType)) errors.bankAccountType = messages.bankAccountTypeInvalid;
  const bankParts = [bankName, bankAccountType, bankAccountNumber];
  if (bankParts.some(Boolean) && !bankParts.every(Boolean)) errors.bankName = messages.bankIncomplete;

  if (
    Object.keys(errors).length > 0 ||
    !isOneOf(DOCUMENT_TYPES, values.documentType) ||
    !isOneOf(EMPLOYMENT_TYPES, values.employmentType) ||
    (bankAccountType !== null && !isOneOf(BANK_ACCOUNT_TYPES, bankAccountType))
  ) {
    return { success: false, errors };
  }
  return {
    success: true,
    data: {
      documentType: values.documentType,
      documentNumber,
      jobTitle,
      employmentType: values.employmentType,
      hireDate,
      phone,
      city,
      emergencyContactName,
      emergencyContactPhone,
      bankName,
      bankAccountType,
      bankAccountNumber,
      notes,
    },
  };
}
