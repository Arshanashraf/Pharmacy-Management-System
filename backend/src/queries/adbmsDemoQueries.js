const { query } = require('../config/db');

const DEMO_QUERIES = [
  {
    id: 'agg_overall',
    category: 'Aggregates',
    title: 'Catalog & Pricing Aggregates',
    description: 'Uses COUNT, SUM, AVG, MIN, and MAX across medicines and batches.',
    sql: `SELECT
  COUNT(DISTINCT m.id)::int AS total_medicines,
  COUNT(b.id)::int AS total_batches,
  COALESCE(SUM(b.quantity), 0)::int AS total_units,
  ROUND(AVG(b.selling_price), 2) AS avg_price,
  MIN(b.selling_price) AS min_price,
  MAX(b.selling_price) AS max_price
FROM medicines m
LEFT JOIN medicine_batches b ON b.medicine_id = m.id
WHERE m.is_active = TRUE;`,
  },
  {
    id: 'join_right_categories',
    category: 'JOINs',
    title: 'RIGHT JOIN: All Categories & Medicine Count',
    description: 'Demonstrates RIGHT JOIN retaining every category alongside medicine counts.',
    sql: `SELECT
  c.name AS category_name,
  COUNT(m.id)::int AS medicine_count,
  COALESCE(SUM(b.quantity), 0)::int AS total_units
FROM medicines m
LEFT JOIN medicine_batches b ON b.medicine_id = m.id
RIGHT JOIN categories c ON c.id = m.category_id
GROUP BY c.id, c.name
ORDER BY medicine_count DESC, c.name ASC;`,
  },
  {
    id: 'cte_monthly_growth',
    category: 'CTEs',
    title: 'CTE: Monthly Revenue & MoM Growth',
    description: 'Uses WITH clauses and LAG() window function to compare monthly revenue.',
    sql: `WITH monthly_cogs AS (
  SELECT sale_id, SUM(quantity * unit_cost) AS cost
  FROM sale_items GROUP BY sale_id
),
monthly_stats AS (
  SELECT
    DATE_TRUNC('month', s.sale_date)::date AS month_start,
    COUNT(s.id)::int AS invoices,
    SUM(s.total_amount) AS revenue,
    SUM(s.total_amount - COALESCE(mc.cost, 0)) AS gross_profit
  FROM sales s
  LEFT JOIN monthly_cogs mc ON mc.sale_id = s.id
  WHERE s.status = 'completed'
  GROUP BY DATE_TRUNC('month', s.sale_date)
)
SELECT
  TO_CHAR(month_start, 'Mon YYYY') AS month_label,
  invoices,
  revenue,
  gross_profit,
  LAG(revenue) OVER (ORDER BY month_start) AS prev_month_revenue
FROM monthly_stats
ORDER BY month_start ASC;`,
  },
  {
    id: 'sub_above_avg_price',
    category: 'Subqueries',
    title: 'Subquery: Medicines Priced Above Average',
    description: 'Scalar subquery comparing each batch selling price against the catalog average.',
    sql: `SELECT
  m.name AS medicine_name,
  b.batch_number,
  b.selling_price,
  (SELECT ROUND(AVG(selling_price), 2) FROM medicine_batches) AS overall_avg_price
FROM medicine_batches b
INNER JOIN medicines m ON m.id = b.medicine_id
WHERE b.selling_price > (SELECT AVG(selling_price) FROM medicine_batches)
ORDER BY b.selling_price DESC
LIMIT 12;`,
  },
  {
    id: 'sub_customers_no_orders',
    category: 'Subqueries',
    title: 'Subquery: Customers Who Never Purchased',
    description: 'Uses NOT EXISTS to find registered customers with zero completed sales.',
    sql: `SELECT c.id, c.full_name, c.phone, c.email
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM sales s
  WHERE s.customer_id = c.id AND s.status = 'completed'
)
ORDER BY c.full_name ASC;`,
  },
  {
    id: 'sub_medicines_never_sold',
    category: 'Subqueries',
    title: 'Subquery: Medicines Never Sold',
    description: 'Uses NOT EXISTS across sale_items and medicine_batches to locate unsold stock.',
    sql: `SELECT m.id, m.name AS medicine_name, c.name AS category_name, mis.total_quantity
FROM medicines m
INNER JOIN categories c ON c.id = m.category_id
LEFT JOIN medicine_inventory_summary mis ON mis.medicine_id = m.id
WHERE m.is_active = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM sale_items si
    INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
    WHERE b.medicine_id = m.id
  )
ORDER BY m.name ASC;`,
  },
  {
    id: 'sub_suppliers_above_avg',
    category: 'Subqueries',
    title: 'Subquery: Suppliers Above Average Spend',
    description: 'Derived table subquery inside HAVING clause to highlight top suppliers.',
    sql: `SELECT sp.name AS supplier_name, SUM(p.total_amount) AS total_purchased
FROM suppliers sp
INNER JOIN purchases p ON p.supplier_id = sp.id AND p.status = 'confirmed'
GROUP BY sp.id, sp.name
HAVING SUM(p.total_amount) > (
  SELECT AVG(supplier_total) FROM (
    SELECT SUM(total_amount) AS supplier_total
    FROM purchases WHERE status = 'confirmed'
    GROUP BY supplier_id
  ) sub
)
ORDER BY total_purchased DESC;`,
  },
  {
    id: 'view_low_stock',
    category: 'Views',
    title: 'View: low_stock_medicines',
    description: 'Queries the PostgreSQL view highlighting low and out-of-stock active medicines.',
    sql: `SELECT * FROM low_stock_medicines;`,
  },
  {
    id: 'explain_barcode',
    category: 'Indexing',
    title: 'EXPLAIN ANALYZE: Barcode Index Lookup',
    description: 'Live PostgreSQL execution plan for an indexed barcode lookup.',
    sql: `EXPLAIN ANALYZE SELECT id, name, generic_name, barcode FROM medicines WHERE barcode = '890100100101';`,
  },
];

async function listDemoCatalog() {
  return DEMO_QUERIES;
}

async function runDemoQuery(id) {
  const demo = DEMO_QUERIES.find((d) => d.id === id);
  if (!demo) {
    return null;
  }
  const start = Date.now();
  const result = await query(demo.sql);
  const elapsedMs = Date.now() - start;
  return {
    ...demo,
    columns: result.fields.map((f) => f.name),
    rows: result.rows,
    rowCount: result.rowCount,
    elapsedMs,
  };
}

module.exports = { listDemoCatalog, runDemoQuery };
