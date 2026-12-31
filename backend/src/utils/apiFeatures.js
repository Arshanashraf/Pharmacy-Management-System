function parsePagination(queryParams = {}, defaultLimit = 12, maxLimit = 100) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, parseInt(queryParams.limit, 10) || defaultLimit)
  );
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function buildPaginationMeta(total, page, limit) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

/**
 * Generates a readable unique document number inside a transaction or service.
 * Example: INV-2026-0042 or PO-2026-0018
 */
async function generateDocumentNumber(client, table, column, prefix) {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(
       CASE
         WHEN split_part(${column}, '-', 3) ~ '^[0-9]+$'
         THEN split_part(${column}, '-', 3)::INTEGER
         ELSE 0
       END
     ), 0)::INTEGER AS max_seq
     FROM ${table}
     WHERE ${column} LIKE $1`,
    [`${fullPrefix}%`]
  );
  const nextSeq = rows[0].max_seq + 1;
  return `${fullPrefix}${String(nextSeq).padStart(4, '0')}`;
}

function safeMoney(value) {
  return Number(Number(value || 0).toFixed(2));
}

module.exports = {
  parsePagination,
  buildPaginationMeta,
  generateDocumentNumber,
  safeMoney,
};
