import "server-only";
import { getDictionary } from "@/i18n/server";
import {
  BILLABLE_CONTRACT_STATUSES,
  type BillingStatement,
  type Company,
  type CompanyInput,
  type Contract,
  type ContractInput,
  type DocumentContentType,
  type PartyOption,
  type StatementDetails,
  type StatementInput,
  type StatementStatusInput,
} from "@/lib/finance";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { getToday } from "./env";

export type DocumentOwner = "contract" | "statement";

export interface StoredDocument {
  name: string;
  type: string;
  data: Buffer;
}

const DOCUMENT_TABLES: Record<DocumentOwner, { table: string; key: string }> = {
  contract: { table: "dbo.Contracts", key: "ContractId" },
  statement: { table: "dbo.BillingStatements", key: "StatementId" },
};

const PARTY_NAME = `
  CASE WHEN c.PartyType = 'Developer' THEN CONCAT(d.FirstName, N' ', d.LastName) ELSE co.Name END
`;

const PARTY_JOINS = `
  LEFT JOIN dbo.Developers AS d ON d.DeveloperId = c.DeveloperId
  LEFT JOIN dbo.Companies AS co ON co.CompanyId = c.CompanyId
`;

type WithDocument<T> = Omit<T, "document"> & { documentName: string | null; documentType: string | null };

function withDocument<T>({ documentName, documentType, ...row }: WithDocument<T>): T {
  return { ...row, document: documentName && documentType ? { name: documentName, type: documentType } : null } as T;
}

function isDuplicateKey(error: unknown): boolean {
  const number = (error as { number?: number })?.number;
  return number === 2601 || number === 2627;
}

async function fail(status: number, pick: (t: Awaited<ReturnType<typeof getDictionary>>) => string, field?: string): Promise<never> {
  const message = pick(await getDictionary());
  throw new ApiError(status, message, field ? { [field]: message } : undefined);
}

export async function getCompanies(): Promise<Company[]> {
  const pool = await getPool();
  const result = await pool.request().query<Company>(`
    SELECT co.CompanyId AS companyId, co.Name AS name, co.TaxId AS taxId, co.ContactName AS contactName,
           co.ContactEmail AS contactEmail, co.Phone AS phone, co.IsActive AS isActive,
           (SELECT COUNT(*) FROM dbo.Contracts AS c WHERE c.CompanyId = co.CompanyId AND c.DeletedAt IS NULL) AS contractCount
    FROM dbo.Companies AS co
    WHERE co.DeletedAt IS NULL
    ORDER BY co.Name
  `);
  return result.recordset;
}

async function saveCompany(input: CompanyInput, companyId?: number): Promise<{ companyId: number }> {
  const pool = await getPool();
  const request = pool
    .request()
    .input("name", sql.NVarChar(150), input.name)
    .input("taxId", sql.NVarChar(30), input.taxId)
    .input("contactName", sql.NVarChar(100), input.contactName)
    .input("contactEmail", sql.NVarChar(254), input.contactEmail)
    .input("phone", sql.NVarChar(30), input.phone)
    .input("isActive", sql.Bit, input.isActive);
  try {
    if (companyId === undefined) {
      const result = await request.query<{ companyId: number }>(`
        INSERT INTO dbo.Companies (Name, TaxId, ContactName, ContactEmail, Phone, IsActive)
        OUTPUT INSERTED.CompanyId AS companyId
        VALUES (@name, @taxId, @contactName, @contactEmail, @phone, @isActive)
      `);
      return result.recordset[0];
    }
    const result = await request.input("companyId", sql.Int, companyId).query(`
      UPDATE dbo.Companies
      SET Name = @name, TaxId = @taxId, ContactName = @contactName, ContactEmail = @contactEmail,
          Phone = @phone, IsActive = @isActive
      WHERE CompanyId = @companyId AND DeletedAt IS NULL
    `);
    if (result.rowsAffected[0] === 0) await fail(404, (t) => t.api.companyNotFound);
    return { companyId };
  } catch (error) {
    if (isDuplicateKey(error)) {
      const field = String((error as Error).message).includes("UX_Companies_TaxId") ? "taxId" : "name";
      return fail(409, (t) => t.api.companyDuplicate, field);
    }
    throw error;
  }
}

export function createCompany(input: CompanyInput) {
  return saveCompany(input);
}

export function updateCompany(companyId: number, input: CompanyInput) {
  return saveCompany(input, companyId);
}

export async function getPartyOptions(): Promise<{ developers: PartyOption[]; companies: PartyOption[] }> {
  const pool = await getPool();
  const [developers, companies] = await Promise.all([
    pool
      .request()
      .query<PartyOption>(
        `SELECT d.DeveloperId AS id, CONCAT(d.FirstName, N' ', d.LastName) AS name,
           CAST(CASE WHEN d.DeletedAt IS NULL THEN d.IsActive ELSE 0 END AS BIT) AS isActive
         FROM dbo.Developers AS d
         WHERE d.DeletedAt IS NULL
            OR EXISTS (SELECT 1 FROM dbo.Contracts AS c WHERE c.DeveloperId = d.DeveloperId AND c.DeletedAt IS NULL)
         ORDER BY d.FirstName, d.LastName`,
      ),
    pool
      .request()
      .query<PartyOption>("SELECT CompanyId AS id, Name AS name, IsActive AS isActive FROM dbo.Companies WHERE DeletedAt IS NULL ORDER BY Name"),
  ]);
  return { developers: developers.recordset, companies: companies.recordset };
}

async function queryContracts(contractId?: number): Promise<Contract[]> {
  const pool = await getPool();
  const request = pool.request();
  if (contractId) request.input("contractId", sql.Int, contractId);
  const result = await request.query<WithDocument<Contract>>(`
    SELECT c.ContractId AS contractId, c.ContractNumber AS contractNumber, c.PartyType AS partyType,
           c.DeveloperId AS developerId, c.CompanyId AS companyId, ${PARTY_NAME} AS partyName,
           c.ProjectId AS projectId, p.Name AS projectName, c.Title AS title, c.Description AS description,
           CONVERT(CHAR(10), c.StartDate, 23) AS startDate, CONVERT(CHAR(10), c.EndDate, 23) AS endDate,
           CAST(c.Amount AS FLOAT) AS amount, c.Currency AS currency, c.PaymentTerms AS paymentTerms, c.Status AS status,
           c.DocumentName AS documentName, c.DocumentType AS documentType,
           CAST(COALESCE((SELECT SUM(s.Amount) FROM dbo.BillingStatements AS s
                          WHERE s.ContractId = c.ContractId AND s.Status <> 'Cancelled' AND s.DeletedAt IS NULL), 0) AS FLOAT) AS billedAmount,
           CAST(COALESCE((SELECT SUM(s.Amount) FROM dbo.BillingStatements AS s
                          WHERE s.ContractId = c.ContractId AND s.Status = 'Paid' AND s.DeletedAt IS NULL), 0) AS FLOAT) AS paidAmount,
           (SELECT COUNT(*) FROM dbo.BillingStatements AS s WHERE s.ContractId = c.ContractId AND s.DeletedAt IS NULL) AS statementCount
    FROM dbo.Contracts AS c
    ${PARTY_JOINS}
    LEFT JOIN dbo.Projects AS p ON p.ProjectId = c.ProjectId
    WHERE c.DeletedAt IS NULL ${contractId ? "AND c.ContractId = @contractId" : ""}
    ORDER BY CASE c.Status WHEN 'Active' THEN 0 WHEN 'Draft' THEN 1 WHEN 'Finished' THEN 2 ELSE 3 END, c.ContractId DESC
  `);
  return result.recordset.map((row) => withDocument<Contract>(row));
}

export function getContracts(): Promise<Contract[]> {
  return queryContracts();
}

export async function getContract(contractId: number): Promise<Contract | null> {
  return (await queryContracts(contractId))[0] ?? null;
}

async function requireContract(contractId: number): Promise<Contract> {
  return (await getContract(contractId)) ?? fail(404, (t) => t.api.contractNotFound);
}

async function assertContractReferences(input: ContractInput, current: Contract | null): Promise<void> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("developerId", sql.Int, input.developerId)
    .input("companyId", sql.Int, input.companyId)
    .input("projectId", sql.Int, input.projectId)
    .query<{ developerActive: boolean | null; companyActive: boolean | null; projectExists: number }>(`
      SELECT (SELECT CAST(CASE WHEN DeletedAt IS NULL THEN IsActive ELSE 0 END AS BIT)
                FROM dbo.Developers WHERE DeveloperId = @developerId) AS developerActive,
             (SELECT CAST(CASE WHEN DeletedAt IS NULL THEN IsActive ELSE 0 END AS BIT)
                FROM dbo.Companies WHERE CompanyId = @companyId) AS companyActive,
             (SELECT COUNT(*) FROM dbo.Projects WHERE ProjectId = @projectId AND DeletedAt IS NULL) AS projectExists
    `);
  const { developerActive, companyActive, projectExists } = result.recordset[0];
  const keepsParty =
    current && current.partyType === input.partyType && current.developerId === input.developerId && current.companyId === input.companyId;

  if (input.partyType === "Developer" && (developerActive === null || (!developerActive && !keepsParty))) {
    await fail(400, (t) => t.validation.developerRequired, "developerId");
  }
  if (input.partyType === "Company" && (companyActive === null || (!companyActive && !keepsParty))) {
    await fail(400, (t) => t.validation.companyRequired, "companyId");
  }
  if (input.projectId && !projectExists && input.projectId !== current?.projectId) await fail(400, (t) => t.validation.projectInvalid, "projectId");
  if (current && current.statementCount > 0) {
    if (!keepsParty) await fail(409, (t) => t.api.contractPartyLocked, "partyType");
    if (current.currency !== input.currency) await fail(409, (t) => t.api.contractCurrencyLocked, "currency");
    if (isCapped(input) && current.billedAmount > input.amount) {
      await fail(409, (t) => t.api.amountBelowBilled(current.billedAmount), "amount");
    }
  }
}

function isCapped(contract: Pick<Contract, "paymentTerms">): boolean {
  return contract.paymentTerms !== "Monthly";
}

function contractRequest(request: sql.Request, input: ContractInput): sql.Request {
  return request
    .input("partyType", sql.VarChar(10), input.partyType)
    .input("developerId", sql.Int, input.developerId)
    .input("companyId", sql.Int, input.companyId)
    .input("projectId", sql.Int, input.projectId)
    .input("title", sql.NVarChar(150), input.title)
    .input("description", sql.NVarChar(1000), input.description)
    .input("startDate", sql.Date, input.startDate)
    .input("endDate", sql.Date, input.endDate)
    .input("amount", sql.Decimal(18, 2), input.amount)
    .input("currency", sql.Char(3), input.currency)
    .input("paymentTerms", sql.VarChar(10), input.paymentTerms)
    .input("status", sql.VarChar(10), input.status);
}

export async function createContract(input: ContractInput, userId: number): Promise<{ contractId: number }> {
  await assertContractReferences(input, null);
  const pool = await getPool();
  const result = await contractRequest(pool.request(), input)
    .input("userId", sql.Int, userId)
    .query<{ contractId: number }>(`
      INSERT INTO dbo.Contracts (PartyType, DeveloperId, CompanyId, ProjectId, Title, Description, StartDate, EndDate,
                                 Amount, Currency, PaymentTerms, Status, CreatedBy)
      OUTPUT INSERTED.ContractId AS contractId
      VALUES (@partyType, @developerId, @companyId, @projectId, @title, @description, @startDate, @endDate,
              @amount, @currency, @paymentTerms, @status, @userId)
    `);
  return result.recordset[0];
}

export async function updateContract(contractId: number, input: ContractInput): Promise<void> {
  const current = await requireContract(contractId);
  await assertContractReferences(input, current);
  const pool = await getPool();
  await contractRequest(pool.request(), input).input("contractId", sql.Int, contractId).query(`
    UPDATE dbo.Contracts
    SET PartyType = @partyType, DeveloperId = @developerId, CompanyId = @companyId, ProjectId = @projectId,
        Title = @title, Description = @description, StartDate = @startDate, EndDate = @endDate, Amount = @amount,
        Currency = @currency, PaymentTerms = @paymentTerms, Status = @status, UpdatedAt = SYSUTCDATETIME()
    WHERE ContractId = @contractId AND DeletedAt IS NULL
  `);
}

async function queryStatements(filter: { statementId?: number; contractId?: number } = {}): Promise<BillingStatement[]> {
  const pool = await getPool();
  const request = pool.request().input("today", sql.Date, getToday());
  const conditions: string[] = ["s.DeletedAt IS NULL", "c.DeletedAt IS NULL"];
  if (filter.statementId) {
    request.input("statementId", sql.Int, filter.statementId);
    conditions.push("s.StatementId = @statementId");
  }
  if (filter.contractId) {
    request.input("contractId", sql.Int, filter.contractId);
    conditions.push("s.ContractId = @contractId");
  }
  const result = await request.query<WithDocument<BillingStatement>>(`
    SELECT s.StatementId AS statementId, s.StatementNumber AS statementNumber, s.ContractId AS contractId,
           c.ContractNumber AS contractNumber, c.Title AS contractTitle, c.PartyType AS partyType,
           ${PARTY_NAME} AS partyName, c.Currency AS currency,
           CONVERT(CHAR(10), s.IssueDate, 23) AS issueDate, CONVERT(CHAR(10), s.DueDate, 23) AS dueDate,
           CONVERT(CHAR(10), s.PeriodStart, 23) AS periodStart, CONVERT(CHAR(10), s.PeriodEnd, 23) AS periodEnd,
           s.Concept AS concept, CAST(s.Amount AS FLOAT) AS amount, s.Status AS status,
           CONVERT(CHAR(10), s.PaidAt, 23) AS paidAt, s.PaymentReference AS paymentReference,
           s.DocumentName AS documentName, s.DocumentType AS documentType,
           CAST(CASE WHEN s.Status = 'Pending' AND s.DueDate < @today THEN 1 ELSE 0 END AS BIT) AS isOverdue
    FROM dbo.BillingStatements AS s
    INNER JOIN dbo.Contracts AS c ON c.ContractId = s.ContractId
    ${PARTY_JOINS}
    WHERE ${conditions.join(" AND ")}
    ORDER BY CASE s.Status WHEN 'Pending' THEN 0 WHEN 'Paid' THEN 1 ELSE 2 END, s.DueDate, s.StatementId DESC
  `);
  return result.recordset.map((row) => withDocument<BillingStatement>(row));
}

export function getStatements(contractId?: number): Promise<BillingStatement[]> {
  return queryStatements({ contractId });
}

async function requireStatement(statementId: number): Promise<BillingStatement> {
  return (await queryStatements({ statementId }))[0] ?? fail(404, (t) => t.api.statementNotFound);
}

async function assertBillable(contract: Contract, amount: number, previousAmount = 0): Promise<void> {
  if (!BILLABLE_CONTRACT_STATUSES.includes(contract.status)) {
    await fail(409, (t) => t.api.contractNotBillable, "contractId");
  }
  const remaining = contract.amount - (contract.billedAmount - previousAmount);
  if (isCapped(contract) && amount > remaining + 0.001) {
    await fail(409, (t) => t.api.exceedsContract(Math.max(remaining, 0)), "amount");
  }
}

function statementRequest(request: sql.Request, input: StatementInput): sql.Request {
  return request
    .input("contractId", sql.Int, input.contractId)
    .input("issueDate", sql.Date, input.issueDate)
    .input("dueDate", sql.Date, input.dueDate)
    .input("periodStart", sql.Date, input.periodStart)
    .input("periodEnd", sql.Date, input.periodEnd)
    .input("concept", sql.NVarChar(500), input.concept)
    .input("amount", sql.Decimal(18, 2), input.amount);
}

export async function createStatement(input: StatementInput, userId: number): Promise<{ statementId: number }> {
  const contract = await getContract(input.contractId);
  if (!contract) await fail(400, (t) => t.validation.contractRequired, "contractId");
  await assertBillable(contract as Contract, input.amount);

  const pool = await getPool();
  const result = await statementRequest(pool.request(), input)
    .input("userId", sql.Int, userId)
    .query<{ statementId: number }>(`
      INSERT INTO dbo.BillingStatements (ContractId, IssueDate, DueDate, PeriodStart, PeriodEnd, Concept, Amount, CreatedBy)
      OUTPUT INSERTED.StatementId AS statementId
      VALUES (@contractId, @issueDate, @dueDate, @periodStart, @periodEnd, @concept, @amount, @userId)
    `);
  return result.recordset[0];
}

export async function updateStatement(statementId: number, input: StatementDetails): Promise<void> {
  const current = await requireStatement(statementId);
  if (current.status !== "Pending") await fail(409, (t) => t.api.statementLocked);
  const contract = await requireContract(current.contractId);
  await assertBillable(contract, input.amount, current.amount);

  const pool = await getPool();
  await statementRequest(pool.request(), { ...input, contractId: current.contractId })
    .input("statementId", sql.Int, statementId)
    .query(`
      UPDATE dbo.BillingStatements
      SET IssueDate = @issueDate, DueDate = @dueDate, PeriodStart = @periodStart, PeriodEnd = @periodEnd,
          Concept = @concept, Amount = @amount, UpdatedAt = SYSUTCDATETIME()
      WHERE StatementId = @statementId
    `);
}

export async function setStatementStatus(statementId: number, input: StatementStatusInput): Promise<void> {
  const current = await requireStatement(statementId);
  if (input.status === "Paid" && input.paidAt && input.paidAt < current.issueDate) {
    await fail(400, (t) => t.validation.paidBeforeIssue, "paidAt");
  }
  if (input.status === "Paid" && input.paidAt && input.paidAt > getToday()) {
    await fail(400, (t) => t.validation.paidInFuture, "paidAt");
  }
  if (current.status === "Cancelled" && input.status !== "Cancelled") {
    const contract = await requireContract(current.contractId);
    await assertBillable(contract, current.amount);
  }

  const pool = await getPool();
  await pool
    .request()
    .input("statementId", sql.Int, statementId)
    .input("status", sql.VarChar(10), input.status)
    .input("paidAt", sql.Date, input.paidAt)
    .input("paymentReference", sql.NVarChar(100), input.paymentReference)
    .query(`
      UPDATE dbo.BillingStatements
      SET Status = @status, PaidAt = @paidAt, PaymentReference = @paymentReference, UpdatedAt = SYSUTCDATETIME()
      WHERE StatementId = @statementId
    `);
}

export async function getDocument(owner: DocumentOwner, id: number): Promise<StoredDocument | null> {
  const { table, key } = DOCUMENT_TABLES[owner];
  const pool = await getPool();
  const result = await pool
    .request()
    .input("id", sql.Int, id)
    .query<{ name: string | null; type: string | null; data: Buffer | null }>(
      `SELECT DocumentName AS name, DocumentType AS type, DocumentData AS data FROM ${table} WHERE ${key} = @id AND DeletedAt IS NULL`,
    );
  const row = result.recordset[0];
  return row?.name && row.type && row.data ? { name: row.name, type: row.type, data: row.data } : null;
}

export async function saveDocument(
  owner: DocumentOwner,
  id: number,
  document: { name: string; type: DocumentContentType; data: Buffer } | null,
): Promise<void> {
  const { table, key } = DOCUMENT_TABLES[owner];
  const pool = await getPool();
  const result = await pool
    .request()
    .input("id", sql.Int, id)
    .input("name", sql.NVarChar(255), document?.name.slice(0, 255) ?? null)
    .input("type", sql.VarChar(30), document?.type ?? null)
    .input("data", sql.VarBinary(sql.MAX), document?.data ?? null)
    .query(`
      UPDATE ${table}
      SET DocumentName = @name, DocumentType = @type, DocumentData = @data, UpdatedAt = SYSUTCDATETIME()
      WHERE ${key} = @id AND DeletedAt IS NULL
    `);
  if (result.rowsAffected[0] === 0) {
    await fail(404, (t) => (owner === "contract" ? t.api.contractNotFound : t.api.statementNotFound));
  }
}

export async function deleteCompany(companyId: number, userId: number): Promise<void> {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const found = await new sql.Request(transaction)
      .input("companyId", sql.Int, companyId)
      .query<{ contracts: number }>(`
        SELECT (SELECT COUNT(*) FROM dbo.Contracts WITH (UPDLOCK, HOLDLOCK)
                WHERE CompanyId = @companyId AND DeletedAt IS NULL) AS contracts
        FROM dbo.Companies WITH (UPDLOCK)
        WHERE CompanyId = @companyId AND DeletedAt IS NULL
      `);
    const company = found.recordset[0];
    if (!company) return await fail(404, (t) => t.api.companyNotFound);
    if (company.contracts > 0) await fail(409, (t) => t.deletion.companyHasContracts(company.contracts));
    await new sql.Request(transaction)
      .input("companyId", sql.Int, companyId)
      .input("userId", sql.Int, userId)
      .query("UPDATE dbo.Companies SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId WHERE CompanyId = @companyId");
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function deleteContract(contractId: number, userId: number): Promise<void> {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await new sql.Request(transaction)
      .input("contractId", sql.Int, contractId)
      .input("userId", sql.Int, userId)
      .query(`
        UPDATE dbo.Contracts
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
        WHERE ContractId = @contractId AND DeletedAt IS NULL;

        DECLARE @deleted INT = @@ROWCOUNT;

        UPDATE dbo.BillingStatements
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
        WHERE ContractId = @contractId AND DeletedAt IS NULL AND @deleted > 0;
      `);
    if (result.rowsAffected[0] === 0) await fail(404, (t) => t.api.contractNotFound);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function deleteStatement(statementId: number, userId: number): Promise<void> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("statementId", sql.Int, statementId)
    .input("userId", sql.Int, userId)
    .query(`
      UPDATE s
      SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
      FROM dbo.BillingStatements AS s
      INNER JOIN dbo.Contracts AS c ON c.ContractId = s.ContractId AND c.DeletedAt IS NULL
      WHERE s.StatementId = @statementId AND s.DeletedAt IS NULL
    `);
  if (result.rowsAffected[0] === 0) await fail(404, (t) => t.api.statementNotFound);
}
