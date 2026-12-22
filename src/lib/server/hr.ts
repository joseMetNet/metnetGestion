import "server-only";
import { getDictionary } from "@/i18n/server";
import type { Employee, EmployeeProfileInput } from "@/lib/hr";
import { ApiError } from "./api";
import { getPool, sql } from "./db";

type EmployeeRow = Omit<Employee, "profile"> &
  Partial<Record<keyof EmployeeProfileInput, string | null>> & { hasProfile: boolean; updatedAt: Date | null };

const PROFILE_KEYS: (keyof EmployeeProfileInput)[] = [
  "documentType",
  "documentNumber",
  "jobTitle",
  "employmentType",
  "hireDate",
  "phone",
  "city",
  "emergencyContactName",
  "emergencyContactPhone",
  "bankName",
  "bankAccountType",
  "bankAccountNumber",
  "notes",
];

export async function getEmployees(): Promise<Employee[]> {
  const pool = await getPool();
  const result = await pool.request().query<EmployeeRow>(`
    SELECT d.DeveloperId AS developerId, CONCAT(d.FirstName, N' ', d.LastName) AS fullName, d.Email AS email,
           d.IsActive AS isActive, u.RoleCode AS roleCode,
           (SELECT COUNT(*) FROM dbo.Contracts AS c
             WHERE c.DeveloperId = d.DeveloperId AND c.Status = 'Active' AND c.DeletedAt IS NULL) AS activeContracts,
           CAST(CASE WHEN e.DeveloperId IS NULL THEN 0 ELSE 1 END AS BIT) AS hasProfile,
           e.DocumentType AS documentType, e.DocumentNumber AS documentNumber, e.JobTitle AS jobTitle,
           e.EmploymentType AS employmentType, CONVERT(CHAR(10), e.HireDate, 23) AS hireDate, e.Phone AS phone,
           e.City AS city, e.EmergencyContactName AS emergencyContactName, e.EmergencyContactPhone AS emergencyContactPhone,
           e.BankName AS bankName, e.BankAccountType AS bankAccountType, e.BankAccountNumber AS bankAccountNumber,
           e.Notes AS notes, e.UpdatedAt AS updatedAt
    FROM dbo.Developers AS d
    LEFT JOIN dbo.Users AS u ON u.UserId = d.UserId
    LEFT JOIN dbo.EmployeeProfiles AS e ON e.DeveloperId = d.DeveloperId AND e.DeletedAt IS NULL
    WHERE d.DeletedAt IS NULL
    ORDER BY d.IsActive DESC, d.FirstName, d.LastName
  `);

  return result.recordset.map((row) => {
    const profile = Object.fromEntries(PROFILE_KEYS.map((key) => [key, row[key] ?? null])) as unknown as EmployeeProfileInput;
    return {
      developerId: row.developerId,
      fullName: row.fullName,
      email: row.email,
      isActive: row.isActive,
      roleCode: row.roleCode,
      activeContracts: row.activeContracts,
      profile: row.hasProfile ? { ...profile, updatedAt: row.updatedAt?.toISOString() ?? "" } : null,
    };
  });
}

export async function saveEmployeeProfile(developerId: number, input: EmployeeProfileInput, userId: number): Promise<void> {
  const t = await getDictionary();
  const pool = await getPool();
  const exists = await pool
    .request()
    .input("developerId", sql.Int, developerId)
    .query("SELECT 1 AS found FROM dbo.Developers WHERE DeveloperId = @developerId AND DeletedAt IS NULL");
  if (exists.recordset.length === 0) throw new ApiError(404, t.api.developerNotFound(developerId));

  try {
    await pool
      .request()
      .input("developerId", sql.Int, developerId)
      .input("documentType", sql.VarChar(5), input.documentType)
      .input("documentNumber", sql.NVarChar(30), input.documentNumber)
      .input("jobTitle", sql.NVarChar(100), input.jobTitle)
      .input("employmentType", sql.VarChar(12), input.employmentType)
      .input("hireDate", sql.Date, input.hireDate)
      .input("phone", sql.NVarChar(30), input.phone)
      .input("city", sql.NVarChar(80), input.city)
      .input("emergencyContactName", sql.NVarChar(100), input.emergencyContactName)
      .input("emergencyContactPhone", sql.NVarChar(30), input.emergencyContactPhone)
      .input("bankName", sql.NVarChar(80), input.bankName)
      .input("bankAccountType", sql.VarChar(10), input.bankAccountType)
      .input("bankAccountNumber", sql.NVarChar(30), input.bankAccountNumber)
      .input("notes", sql.NVarChar(1000), input.notes)
      .input("userId", sql.Int, userId)
      .query(`
        MERGE dbo.EmployeeProfiles WITH (HOLDLOCK) AS target
        USING (SELECT @developerId AS DeveloperId) AS source ON target.DeveloperId = source.DeveloperId
        WHEN MATCHED THEN UPDATE SET
          DocumentType = @documentType, DocumentNumber = @documentNumber, JobTitle = @jobTitle,
          EmploymentType = @employmentType, HireDate = @hireDate, Phone = @phone, City = @city,
          EmergencyContactName = @emergencyContactName, EmergencyContactPhone = @emergencyContactPhone,
          BankName = @bankName, BankAccountType = @bankAccountType, BankAccountNumber = @bankAccountNumber,
          Notes = @notes, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @userId
        WHEN NOT MATCHED THEN INSERT
          (DeveloperId, DocumentType, DocumentNumber, JobTitle, EmploymentType, HireDate, Phone, City,
           EmergencyContactName, EmergencyContactPhone, BankName, BankAccountType, BankAccountNumber, Notes, UpdatedBy)
        VALUES
          (@developerId, @documentType, @documentNumber, @jobTitle, @employmentType, @hireDate, @phone, @city,
           @emergencyContactName, @emergencyContactPhone, @bankName, @bankAccountType, @bankAccountNumber, @notes, @userId);
      `);
  } catch (error) {
    const number = (error as { number?: number })?.number;
    if (number === 2601 || number === 2627) {
      throw new ApiError(409, t.api.documentInUse, { documentNumber: t.api.documentInUse });
    }
    throw error;
  }
}
