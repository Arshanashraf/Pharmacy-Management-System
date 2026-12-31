const { query } = require('../config/db');

function buildDateFilter(col, startDate, endDate, values) {
  const conds = [];
  if (startDate) {
    values.push(startDate);
    conds.push(`${col}::date >= $${values.length}::date`);
  }
  if (endDate) {
    values.push(endDate);
    conds.push(`${col}::date <= $${values.length}::date`);
  }
  return conds;
}

async function getSalesReport({ start_date, end_date, group_by = 'daily' } = {}) {
  const truncUnit = ['daily', 'weekly', 'monthly'].includes(group_by)
    ? (group_by === 'daily' ? 'day' : group_by === 'weekly' ? 'week' : 'month')
    : 'day';

  const values = [];
  const dateConds = buildDateFilter('s.sale_date', start_date, end_date, values);
  const where = [`s.status = 'completed'`, ...dateConds].join(' AND ');

  const [totalsRes, seriesRes, byCategoryRes, byCustomerRes, topMedsRes, purchaseCostRes] = await Promise.all([
    query(
      `WITH sale_cogs AS (
         SELECT si.sale_id, SUM(si.quantity * si.unit_cost)::numeric(14,2) AS cogs, SUM(si.quantity)::int AS units
         FROM sale_items si
         GROUP BY si.sale_id
       )
       SELECT
         COUNT(s.id)::int AS transactions,
         COALESCE(SUM(sc.units), 0)::int AS units_sold,
         COALESCE(SUM(s.subtotal), 0)::numeric(14,2) AS gross_subtotal,
         COALESCE(SUM(s.discount), 0)::numeric(14,2) AS total_discounts,
         COALESCE(SUM(s.total_amount), 0)::numeric(14,2) AS total_revenue,
         COALESCE(SUM(sc.cogs), 0)::numeric(14,2) AS total_cogs,
         COALESCE(SUM(s.total_amount - COALESCE(sc.cogs, 0)), 0)::numeric(14,2) AS estimated_gross_profit,
         ROUND(COALESCE(AVG(s.total_amount), 0), 2)::numeric(12,2) AS avg_order_value
       FROM sales s
       LEFT JOIN sale_cogs sc ON sc.sale_id = s.id
       WHERE ${where}`,
      values
    ),
    query(
      `WITH sale_cogs AS (
         SELECT si.sale_id, SUM(si.quantity * si.unit_cost)::numeric(14,2) AS cogs, SUM(si.quantity)::int AS units
         FROM sale_items si
         GROUP BY si.sale_id
       )
       SELECT
         DATE_TRUNC('${truncUnit}', s.sale_date)::date AS period_date,
         TO_CHAR(DATE_TRUNC('${truncUnit}', s.sale_date), '${truncUnit === 'month' ? 'Mon YYYY' : 'YYYY-MM-DD'}') AS label,
         COUNT(s.id)::int AS transactions,
         COALESCE(SUM(sc.units), 0)::int AS units_sold,
         COALESCE(SUM(s.total_amount), 0)::numeric(14,2) AS revenue,
         COALESCE(SUM(sc.cogs), 0)::numeric(14,2) AS cogs,
         COALESCE(SUM(s.total_amount - COALESCE(sc.cogs, 0)), 0)::numeric(14,2) AS gross_profit
       FROM sales s
       LEFT JOIN sale_cogs sc ON sc.sale_id = s.id
       WHERE ${where}
       GROUP BY DATE_TRUNC('${truncUnit}', s.sale_date)
       ORDER BY period_date ASC`,
      values
    ),
    query(
      `SELECT c.name AS category_name,
              SUM(si.quantity)::int AS units_sold,
              SUM(si.line_total)::numeric(14,2) AS revenue,
              SUM(si.line_total - (si.quantity * si.unit_cost))::numeric(14,2) AS gross_profit
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
       INNER JOIN medicines m ON m.id = b.medicine_id
       INNER JOIN categories c ON c.id = m.category_id
       WHERE ${where}
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`,
      values
    ),
    query(
      `SELECT COALESCE(c.full_name, 'Walk-in Customers') AS customer_name,
              COUNT(DISTINCT s.id)::int AS order_count,
              COALESCE(SUM(s.total_amount), 0)::numeric(14,2) AS total_spent,
              ROUND(COALESCE(AVG(s.total_amount), 0), 2)::numeric(12,2) AS avg_order,
              MAX(s.sale_date) AS last_order_date
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       WHERE ${where}
       GROUP BY c.id, c.full_name
       ORDER BY total_spent DESC
       LIMIT 20`,
      values
    ),
    query(
      `SELECT m.name AS medicine_name, m.generic_name, c.name AS category_name,
              SUM(si.quantity)::int AS units_sold,
              SUM(si.line_total)::numeric(14,2) AS revenue,
              SUM(si.line_total - (si.quantity * si.unit_cost))::numeric(14,2) AS gross_profit
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
       INNER JOIN medicines m ON m.id = b.medicine_id
       INNER JOIN categories c ON c.id = m.category_id
       WHERE ${where}
       GROUP BY m.id, m.name, m.generic_name, c.name
       ORDER BY units_sold DESC
       LIMIT 15`,
      values
    ),
    query(
      `SELECT COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_purchases
       FROM purchases p
       WHERE p.status = 'confirmed'
       ${start_date ? 'AND p.purchase_date::date >= $1::date' : ''}
       ${end_date ? `AND p.purchase_date::date <= $${start_date ? 2 : 1}::date` : ''}`,
      [start_date, end_date].filter(Boolean)
    ),
  ]);

  return {
    summary: {
      ...totalsRes.rows[0],
      total_purchase_spend: purchaseCostRes.rows[0].total_purchases,
    },
    time_series: seriesRes.rows,
    by_category: byCategoryRes.rows,
    by_customer: byCustomerRes.rows,
    top_medicines: topMedsRes.rows,
  };
}

async function getPurchasesReport({ start_date, end_date } = {}) {
  const values = [];
  const conds = buildDateFilter('p.purchase_date', start_date, end_date, values);
  const where = [`p.status = 'confirmed'`, ...conds].join(' AND ');

  const [summaryRes, bySupplierRes, listRes] = await Promise.all([
    query(
      `SELECT COUNT(DISTINCT p.id)::int AS purchase_orders,
              COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_purchases,
              COALESCE(SUM(p.discount), 0)::numeric(14,2) AS total_discounts,
              ROUND(COALESCE(AVG(p.total_amount), 0), 2)::numeric(12,2) AS avg_order_cost
       FROM purchases p
       WHERE ${where}`,
      values
    ),
    query(
      `SELECT s.id AS supplier_id, s.name AS supplier_name, s.is_active,
              COUNT(p.id)::int AS order_count,
              COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_spend,
              ROUND(COALESCE(AVG(p.total_amount), 0), 2)::numeric(12,2) AS avg_order_cost,
              MAX(p.purchase_date) AS last_purchase_date
       FROM suppliers s
       LEFT JOIN purchases p ON p.supplier_id = s.id AND ${where}
       GROUP BY s.id, s.name, s.is_active
       ORDER BY total_spend DESC`,
      values
    ),
    query(
      `SELECT p.purchase_number, p.purchase_date, s.name AS supplier_name,
              p.subtotal, p.discount, p.total_amount, u.full_name AS created_by
       FROM purchases p
       INNER JOIN suppliers s ON s.id = p.supplier_id
       INNER JOIN users u ON u.id = p.user_id
       WHERE ${where}
       ORDER BY p.purchase_date DESC
       LIMIT 100`,
      values
    ),
  ]);

  return {
    summary: summaryRes.rows[0],
    by_supplier: bySupplierRes.rows,
    purchases: listRes.rows,
  };
}

async function getInventoryReport() {
  const [summaryRes, lowStockRes, expiringRes, valuationByCategoryRes] = await Promise.all([
    query(`
      SELECT
        COUNT(DISTINCT medicine_id)::int AS total_medicines,
        COALESCE(SUM(total_quantity), 0)::int AS total_units,
        COALESCE(SUM(sellable_quantity), 0)::int AS sellable_units,
        COALESCE(SUM(expired_quantity), 0)::int AS expired_units,
        COALESCE(SUM(inventory_cost_value), 0)::numeric(14,2) AS total_cost_value,
        COALESCE(SUM(inventory_retail_value), 0)::numeric(14,2) AS total_retail_value
      FROM medicine_inventory_summary
      WHERE is_active = TRUE
    `),
    query('SELECT * FROM low_stock_medicines'),
    query(`
      SELECT b.batch_number, m.name AS medicine_name, c.name AS category_name,
             b.quantity, b.purchase_price, b.expiry_date,
             (b.expiry_date - CURRENT_DATE)::int AS days_to_expiry,
             (b.quantity * b.purchase_price)::numeric(14,2) AS at_risk_value,
             CASE WHEN b.expiry_date <= CURRENT_DATE THEN 'expired' ELSE 'near_expiry' END AS expiry_status
      FROM medicine_batches b
      INNER JOIN medicines m ON m.id = b.medicine_id
      INNER JOIN categories c ON c.id = m.category_id
      WHERE m.is_active = TRUE AND b.quantity > 0
        AND b.expiry_date <= CURRENT_DATE + INTERVAL '90 days'
      ORDER BY b.expiry_date ASC
    `),
    query(`
      SELECT category_name,
             COUNT(*)::int AS medicine_count,
             COALESCE(SUM(sellable_quantity), 0)::int AS sellable_units,
             COALESCE(SUM(inventory_cost_value), 0)::numeric(14,2) AS cost_value,
             COALESCE(SUM(inventory_retail_value), 0)::numeric(14,2) AS retail_value
      FROM medicine_inventory_summary
      WHERE is_active = TRUE
      GROUP BY category_name
      ORDER BY retail_value DESC
    `),
  ]);

  return {
    summary: summaryRes.rows[0],
    low_stock: lowStockRes.rows,
    expiring_batches: expiringRes.rows,
    by_category: valuationByCategoryRes.rows,
  };
}

module.exports = {
  getSalesReport,
  getPurchasesReport,
  getInventoryReport,
};
