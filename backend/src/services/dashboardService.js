const { query } = require('../config/db');

async function getDashboardSummary() {
  const [
    medsStats,
    todaySales,
    lowStockCount,
    expiringCount,
    recentSales,
    recentPurchases,
    lowStockAlerts,
    expiringAlerts,
    categoryDistribution,
  ] = await Promise.all([
    query(`
      SELECT
        COUNT(DISTINCT m.id)::int AS total_medicines,
        COALESCE(SUM(b.quantity * b.purchase_price), 0)::numeric(14,2) AS inventory_cost_value,
        COALESCE(SUM(b.quantity * b.selling_price), 0)::numeric(14,2) AS inventory_retail_value,
        COALESCE(SUM(b.quantity), 0)::int AS total_units
      FROM medicines m
      LEFT JOIN medicine_batches b ON b.medicine_id = m.id
      WHERE m.is_active = TRUE
    `),
    query(`
      SELECT
        COUNT(*)::int AS sales_count,
        COALESCE(SUM(total_amount), 0)::numeric(14,2) AS revenue
      FROM sales
      WHERE status = 'completed' AND sale_date::date = CURRENT_DATE
    `),
    query('SELECT COUNT(*)::int AS cnt FROM low_stock_medicines'),
    query(`
      SELECT
        COUNT(*) FILTER (WHERE expiry_date > CURRENT_DATE AND expiry_date <= CURRENT_DATE + INTERVAL '60 days')::int AS near_expiry,
        COUNT(*) FILTER (WHERE expiry_date <= CURRENT_DATE)::int AS expired
      FROM medicine_batches b
      INNER JOIN medicines m ON m.id = b.medicine_id
      WHERE m.is_active = TRUE AND b.quantity > 0
    `),
    query(`
      SELECT s.id, s.invoice_number, s.sale_date, s.total_amount, s.payment_method,
             COALESCE(c.full_name, 'Walk-in Customer') AS customer_name,
             COUNT(si.id)::int AS item_count
      FROM sales s
      LEFT JOIN customers c ON c.id = s.customer_id
      LEFT JOIN sale_items si ON si.sale_id = s.id
      WHERE s.status = 'completed'
      GROUP BY s.id, c.full_name
      ORDER BY s.sale_date DESC
      LIMIT 6
    `),
    query(`
      SELECT p.id, p.purchase_number, p.purchase_date, p.total_amount, p.status,
             s.name AS supplier_name,
             COUNT(pi.id)::int AS item_count
      FROM purchases p
      INNER JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
      GROUP BY p.id, s.name
      ORDER BY p.purchase_date DESC
      LIMIT 5
    `),
    query(`SELECT * FROM low_stock_medicines LIMIT 6`),
    query(`
      SELECT b.id AS batch_id, b.batch_number, b.quantity, b.expiry_date,
             (b.expiry_date - CURRENT_DATE)::int AS days_to_expiry,
             m.id AS medicine_id, m.name AS medicine_name,
             CASE WHEN b.expiry_date <= CURRENT_DATE THEN 'expired' ELSE 'near_expiry' END AS expiry_status
      FROM medicine_batches b
      INNER JOIN medicines m ON m.id = b.medicine_id
      WHERE m.is_active = TRUE AND b.quantity > 0
        AND b.expiry_date <= CURRENT_DATE + INTERVAL '60 days'
      ORDER BY b.expiry_date ASC
      LIMIT 6
    `),
    query(`
      SELECT c.name AS category,
             COALESCE(SUM(b.quantity), 0)::int AS units,
             COALESCE(SUM(b.quantity * b.selling_price), 0)::numeric(14,2) AS value
      FROM categories c
      LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = TRUE
      LEFT JOIN medicine_batches b ON b.medicine_id = m.id
      GROUP BY c.id, c.name
      HAVING COALESCE(SUM(b.quantity), 0) > 0
      ORDER BY value DESC
    `),
  ]);

  const monthRevRes = await query(`
    SELECT COALESCE(total_revenue, 0)::numeric(14,2) AS current_month_revenue,
           COALESCE(estimated_gross_profit, 0)::numeric(14,2) AS current_month_profit
    FROM monthly_sales_summary
    WHERE month_key = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
  `);

  return {
    kpis: {
      total_medicines: medsStats.rows[0].total_medicines,
      total_units: medsStats.rows[0].total_units,
      inventory_cost_value: medsStats.rows[0].inventory_cost_value,
      inventory_retail_value: medsStats.rows[0].inventory_retail_value,
      today_sales_revenue: todaySales.rows[0].revenue,
      today_sales_count: todaySales.rows[0].sales_count,
      low_stock_count: lowStockCount.rows[0].cnt,
      expiring_count: expiringCount.rows[0].near_expiry + expiringCount.rows[0].expired,
      near_expiry_count: expiringCount.rows[0].near_expiry,
      expired_count: expiringCount.rows[0].expired,
      current_month_revenue: monthRevRes.rows[0]?.current_month_revenue || 0,
      current_month_profit: monthRevRes.rows[0]?.current_month_profit || 0,
    },
    recent_sales: recentSales.rows,
    recent_purchases: recentPurchases.rows,
    low_stock_alerts: lowStockAlerts.rows,
    expiring_alerts: expiringAlerts.rows,
    category_distribution: categoryDistribution.rows,
  };
}

async function getSalesChart() {
  const { rows } = await query(`
    WITH months AS (
      SELECT generate_series(
        DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
        DATE_TRUNC('month', CURRENT_DATE),
        INTERVAL '1 month'
      )::date AS month_start
    ),
    monthly_purchases AS (
      SELECT
        DATE_TRUNC('month', purchase_date)::date AS month_start,
        SUM(total_amount)::numeric(14,2) AS purchases_total,
        COUNT(*)::int AS purchase_count
      FROM purchases
      WHERE status = 'confirmed'
      GROUP BY DATE_TRUNC('month', purchase_date)
    )
    SELECT
      TO_CHAR(mo.month_start, 'Mon YYYY') AS label,
      TO_CHAR(mo.month_start, 'YYYY-MM') AS month_key,
      COALESCE(ms.total_revenue, 0)::numeric(14,2) AS sales,
      COALESCE(ms.estimated_gross_profit, 0)::numeric(14,2) AS profit,
      COALESCE(ms.transaction_count, 0)::int AS sales_count,
      COALESCE(mp.purchases_total, 0)::numeric(14,2) AS purchases,
      COALESCE(mp.purchase_count, 0)::int AS purchase_count
    FROM months mo
    LEFT JOIN monthly_sales_summary ms ON ms.month_start = mo.month_start
    LEFT JOIN monthly_purchases mp ON mp.month_start = mo.month_start
    ORDER BY mo.month_start ASC
  `);
  return rows;
}

async function getTopMedicines(limitParam = 8) {
  const limit = Math.min(20, Math.max(1, parseInt(limitParam, 10) || 8));
  const { rows } = await query(
    `SELECT m.id AS medicine_id,
            m.name AS medicine_name,
            c.name AS category_name,
            SUM(si.quantity)::int AS units_sold,
            SUM(si.line_total)::numeric(14,2) AS revenue,
            SUM(si.line_total - (si.quantity * si.unit_cost))::numeric(14,2) AS gross_profit
     FROM sale_items si
     INNER JOIN sales s ON s.id = si.sale_id AND s.status = 'completed'
     INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
     INNER JOIN medicines m ON m.id = b.medicine_id
     INNER JOIN categories c ON c.id = m.category_id
     GROUP BY m.id, m.name, c.name
     ORDER BY revenue DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

module.exports = {
  getDashboardSummary,
  getSalesChart,
  getTopMedicines,
};
