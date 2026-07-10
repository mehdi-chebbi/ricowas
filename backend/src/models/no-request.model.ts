import { query, queryOne } from '../config/database.js';
import type { NORequest, NOStatus } from '../types/no-request.js';

export class NORequestModel {
  /** Create a new NO request. */
  static async create(
    submitterUserId: number,
    submitterName: string,
    referenceNo: string,
    dateOfSubmission: string,
    title: string,
    activities: string | null,
    budgetDemanded: number | null,
    documents: string[],
    comments: string | null,
  ): Promise<NORequest> {
    const rows = await query<NORequest>(
      `INSERT INTO no_requests (submitter_user_id, submitter_name, reference_no, date_of_submission,
                                 title, activities, budget_demanded, documents, comments)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [submitterUserId, submitterName, referenceNo, dateOfSubmission, title, activities, budgetDemanded, documents, comments],
    );
    return rows[0];
  }

  /** Find a NO request by ID. */
  static async findById(id: number): Promise<NORequest | null> {
    return queryOne<NORequest>('SELECT * FROM no_requests WHERE id = $1', [id]);
  }

  /** Find a NO request by ID, ensuring it belongs to a specific user. */
  static async findByIdAndUser(id: number, userId: number): Promise<NORequest | null> {
    return queryOne<NORequest>(
      'SELECT * FROM no_requests WHERE id = $1 AND submitter_user_id = $2',
      [id, userId],
    );
  }

  /** List NO requests for a specific submitter (paginated). */
  static async findBySubmitter(
    userId: number,
    page: number,
    limit: number,
    status?: NOStatus,
  ): Promise<{ data: NORequest[]; total: number }> {
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE submitter_user_id = $1';
    const params: unknown[] = [userId];

    if (status) {
      whereClause += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    const data = await query<NORequest>(
      `SELECT * FROM no_requests ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );

    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM no_requests ${whereClause}`,
      params,
    );

    return {
      data,
      total: parseInt(countResult[0].count, 10),
    };
  }

  /** Update a NO request. */
  static async update(
    id: number,
    submitterName?: string,
    referenceNo?: string,
    dateOfSubmission?: string,
    title?: string,
    activities?: string | null,
    budgetDemanded?: number | null,
    comments?: string | null,
  ): Promise<NORequest | null> {
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (submitterName !== undefined) {
      setClauses.push(`submitter_name = $${paramIndex++}`);
      params.push(submitterName);
    }
    if (referenceNo !== undefined) {
      setClauses.push(`reference_no = $${paramIndex++}`);
      params.push(referenceNo);
    }
    if (dateOfSubmission !== undefined) {
      setClauses.push(`date_of_submission = $${paramIndex++}`);
      params.push(dateOfSubmission);
    }
    if (title !== undefined) {
      setClauses.push(`title = $${paramIndex++}`);
      params.push(title);
    }
    if (activities !== undefined) {
      setClauses.push(`activities = $${paramIndex++}`);
      params.push(activities);
    }
    if (budgetDemanded !== undefined) {
      setClauses.push(`budget_demanded = $${paramIndex++}`);
      params.push(budgetDemanded);
    }
    if (comments !== undefined) {
      setClauses.push(`comments = $${paramIndex++}`);
      params.push(comments);
    }

    if (setClauses.length === 0) {
      return NORequestModel.findById(id);
    }

    setClauses.push(`updated_at = NOW()`);
    params.push(id);

    return queryOne<NORequest>(
      `UPDATE no_requests SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params,
    );
  }

  /** Append documents to a NO request. */
  static async addDocuments(id: number, newDocuments: string[]): Promise<void> {
    await query(
      `UPDATE no_requests
       SET documents = array_cat(documents, $1::text[]),
           updated_at = NOW()
       WHERE id = $2`,
      [newDocuments, id],
    );
  }

  /** Remove specific documents from a NO request. */
  static async removeDocuments(id: number, documentsToRemove: string[]): Promise<void> {
    await query(
      `UPDATE no_requests
       SET documents = array(SELECT unnest(documents) EXCEPT SELECT unnest($1::text[])),
           updated_at = NOW()
       WHERE id = $2`,
      [documentsToRemove, id],
    );
  }

  /** Set the entire documents array. */
  static async setDocuments(id: number, documents: string[]): Promise<void> {
    await query(
      `UPDATE no_requests SET documents = $1, updated_at = NOW() WHERE id = $2`,
      [documents, id],
    );
  }

  /** Delete a NO request by ID. */
  static async delete(id: number): Promise<boolean> {
    const result = await query('DELETE FROM no_requests WHERE id = $1 RETURNING id', [id]);
    return result.length > 0;
  }

  /** Check if a reference number already exists. */
  static async referenceExists(referenceNo: string, excludeId?: number): Promise<boolean> {
    let sql = 'SELECT COUNT(*) as count FROM no_requests WHERE reference_no = $1';
    const params: unknown[] = [referenceNo];

    if (excludeId) {
      sql += ' AND id != $2';
      params.push(excludeId);
    }

    const rows = await query<{ count: string }>(sql, params);
    return parseInt(rows[0].count, 10) > 0;
  }

  /** Count NO requests by status for a submitter. */
  static async countByStatusForUser(userId: number): Promise<Array<{ status: string; count: string }>> {
    return query(
      `SELECT status, COUNT(*) as count
       FROM no_requests
       WHERE submitter_user_id = $1
       GROUP BY status
       ORDER BY status`,
      [userId],
    );
  }

  // ─── Viewer / Admin methods (global access) ──────────────────────────────

  /** List all NO requests with filters, sorting, pagination. */
  static async findAll(opts: {
    page: number;
    limit: number;
    status?: NOStatus;
    entityCode?: string;
    country?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    sort?: string;
    sortDir?: 'asc' | 'desc';
  }): Promise<{ data: NORequest[]; total: number }> {
    const { page, limit, sort, sortDir } = opts;
    const offset = (page - 1) * limit;

    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (opts.status) {
      whereClauses.push(`nr.status = $${params.length + 1}`);
      params.push(opts.status);
    }
    if (opts.entityCode) {
      whereClauses.push(`u.entity_code = $${params.length + 1}`);
      params.push(opts.entityCode);
    }
    if (opts.country) {
      whereClauses.push(`u.country = $${params.length + 1}`);
      params.push(opts.country);
    }
    if (opts.dateFrom) {
      whereClauses.push(`nr.date_of_submission >= $${params.length + 1}`);
      params.push(opts.dateFrom);
    }
    if (opts.dateTo) {
      whereClauses.push(`nr.date_of_submission <= $${params.length + 1}`);
      params.push(opts.dateTo);
    }
    if (opts.search) {
      whereClauses.push(`(nr.reference_no ILIKE $${params.length + 1} OR nr.title ILIKE $${params.length + 1} OR nr.submitter_name ILIKE $${params.length + 1})`);
      params.push(`%${opts.search}%`);
    }

    const where = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Allowed sort columns
    const allowedSorts = new Set([
      'created_at', 'date_of_submission', 'reference_no', 'title',
      'status', 'budget_demanded', 'submitter_name', 'country',
    ]);
    const sortCol = allowedSorts.has(sort || '') ? sort! : 'created_at';
    const sortDirSql = sortDir === 'asc' ? 'ASC' : 'DESC';

    const data = await query<NORequest>(
      `SELECT nr.*
       FROM no_requests nr
       LEFT JOIN users u ON u.id = nr.submitter_user_id
       ${where}
       ORDER BY nr.${sortCol} ${sortDirSql}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );

    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count
       FROM no_requests nr
       LEFT JOIN users u ON u.id = nr.submitter_user_id
       ${where}`,
      params,
    );

    return {
      data,
      total: parseInt(countResult[0].count, 10),
    };
  }

  /** Count all NO requests by status (global). */
  static async countByStatusGlobal(): Promise<Array<{ status: string; count: string }>> {
    return query(
      `SELECT status, COUNT(*) as count
       FROM no_requests
       GROUP BY status
       ORDER BY status`,
    );
  }

  /** Get dashboard stats. */
  static async getStats(): Promise<{
    totalBudget: string | null;
    byStatus: Array<{ status: string; count: string }>;
    byEntity: Array<{ entity_code: string; count: string; total_budget: string | null }>;
    byMonth: Array<{ month: string; count: string }>;
  }> {
    const [totalBudgetResult, byStatus, byEntity, byMonth] = await Promise.all([
      query<{ total: string | null }>('SELECT SUM(budget_demanded) as total FROM no_requests'),
      query(`SELECT status, COUNT(*) as count FROM no_requests GROUP BY status ORDER BY status`),
      query(
        `SELECT u.entity_code, COUNT(*) as count, SUM(nr.budget_demanded) as total_budget
         FROM no_requests nr
         LEFT JOIN users u ON u.id = nr.submitter_user_id
         GROUP BY u.entity_code
         ORDER BY count DESC`,
      ),
      query(
        `SELECT TO_CHAR(date_of_submission, 'YYYY-MM') as month, COUNT(*) as count
         FROM no_requests
         GROUP BY month
         ORDER BY month`,
      ),
    ]);

    return {
      totalBudget: totalBudgetResult[0]?.total ?? '0',
      byStatus,
      byEntity,
      byMonth,
    };
  }

  /** Get distinct entity codes and countries for filter dropdowns. */
  static async getFilterOptions(): Promise<{ entityCodes: string[]; countries: string[] }> {
    const [entities, countries] = await Promise.all([
      query<{ entity_code: string }>(
        `SELECT DISTINCT u.entity_code
         FROM no_requests nr
         JOIN users u ON u.id = nr.submitter_user_id
         WHERE u.entity_code IS NOT NULL AND u.entity_code != ''
         ORDER BY u.entity_code`,
      ),
      query<{ country: string }>(
        `SELECT DISTINCT u.country
         FROM no_requests nr
         JOIN users u ON u.id = nr.submitter_user_id
         WHERE u.country IS NOT NULL AND u.country != ''
         ORDER BY u.country`,
      ),
    ]);

    return {
      entityCodes: entities.map((e) => e.entity_code),
      countries: countries.map((c) => c.country),
    };
  }

  /** Update the status of a NO request. */
  static async updateStatus(
    id: number,
    status: NOStatus,
    dateOfApprobation?: string | null,
    comment?: string | null,
  ): Promise<NORequest | null> {
    const setClauses: string[] = ['status = $1', 'updated_at = NOW()'];
    const params: unknown[] = [status];

    if (dateOfApprobation !== undefined) {
      setClauses.push(`date_of_approbation = $${params.length + 1}`);
      params.push(dateOfApprobation);
    }
    if (comment !== undefined) {
      setClauses.push(`comments = $${params.length + 1}`);
      params.push(comment);
    }

    params.push(id);
    return queryOne<NORequest>(
      `UPDATE no_requests SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params,
    );
  }

  /** Export all NOs matching filters (no pagination). */
  static async exportAll(opts: {
    status?: NOStatus;
    entityCode?: string;
    country?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Promise<NORequest[]> {
    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (opts.status) {
      whereClauses.push(`nr.status = $${params.length + 1}`);
      params.push(opts.status);
    }
    if (opts.entityCode) {
      whereClauses.push(`u.entity_code = $${params.length + 1}`);
      params.push(opts.entityCode);
    }
    if (opts.country) {
      whereClauses.push(`u.country = $${params.length + 1}`);
      params.push(opts.country);
    }
    if (opts.dateFrom) {
      whereClauses.push(`nr.date_of_submission >= $${params.length + 1}`);
      params.push(opts.dateFrom);
    }
    if (opts.dateTo) {
      whereClauses.push(`nr.date_of_submission <= $${params.length + 1}`);
      params.push(opts.dateTo);
    }
    if (opts.search) {
      whereClauses.push(`(nr.reference_no ILIKE $${params.length + 1} OR nr.title ILIKE $${params.length + 1} OR nr.submitter_name ILIKE $${params.length + 1})`);
      params.push(`%${opts.search}%`);
    }

    const where = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    return query<NORequest>(
      `SELECT nr.*
       FROM no_requests nr
       LEFT JOIN users u ON u.id = nr.submitter_user_id
       ${where}
       ORDER BY nr.created_at DESC`,
      params,
    );
  }
}