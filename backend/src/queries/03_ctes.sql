-- ============================================================================
-- ADBMS Demonstration 03: Common Table Expressions (WITH clauses)
-- ============================================================================

-- 1. Monthly sales summary with estimated gross profit and MoM growth comparison
WITH monthly_cogs AS (
    SELECT
        si.sale_id,
        SUM(si.quantity * si.unit_cost) AS cost_of_goods,
        SUM(si.quantity) AS units_sold
    FROM sale_items si
    GROUP BY si.sale_id
),
monthly_stats AS (
    SELECT
        DATE_TRUNC('month', s.sale_date)::date AS month_start,
        COUNT(s.id) AS invoices,
        COALESCE(SUM(mc.units_sold), 0) AS units_sold,
        SUM(s.total_amount) AS revenue,
        COALESCE(SUM(mc.cost_of_goods), 0) AS total_cogs,
        SUM(s.total_amount - COALESCE(mc.cost_of_goods, 0)) AS gross_profit
    FROM sales s
    LEFT JOIN monthly_cogs mc ON mc.sale_id = s.id
    WHERE s.status = 'completed'
    GROUP BY DATE_TRUNC('month', s.sale_date)
)
SELECT
    TO_CHAR(month_start, 'Mon YYYY') AS month_label,
    invoices,
    units_sold,
    revenue,
    total_cogs,
    gross_profit,
    LAG(revenue) OVER (ORDER BY month_start) AS prev_month_revenue,
    ROUND(
        CASE
            WHEN LAG(revenue) OVER (ORDER BY month_start) > 0
            THEN ((revenue - LAG(revenue) OVER (ORDER BY month_start))
                  / LAG(revenue) OVER (ORDER BY month_start)) * 100
            ELSE NULL
        END, 2
    ) AS mom_growth_pct
FROM monthly_stats
ORDER BY month_start ASC;

-- 2. Top-performing medicines ranked by revenue and margin
WITH medicine_perf AS (
    SELECT
        m.id AS medicine_id,
        m.name AS medicine_name,
        c.name AS category_name,
        SUM(si.quantity) AS units_sold,
        SUM(si.line_total) AS revenue,
        SUM(si.quantity * si.unit_cost) AS cost
    FROM sale_items si
    INNER JOIN sales s ON s.id = si.sale_id AND s.status = 'completed'
    INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
    INNER JOIN medicines m ON m.id = b.medicine_id
    INNER JOIN categories c ON c.id = m.category_id
    GROUP BY m.id, m.name, c.name
)
SELECT
    RANK() OVER (ORDER BY revenue DESC) AS revenue_rank,
    medicine_name,
    category_name,
    units_sold,
    revenue,
    (revenue - cost) AS gross_profit,
    ROUND(((revenue - cost) / NULLIF(revenue, 0)) * 100, 1) AS margin_pct
FROM medicine_perf
ORDER BY revenue_rank ASC
LIMIT 10;

-- 3. Customer purchase summaries with spending tier classification
WITH customer_totals AS (
    SELECT
        c.id AS customer_id,
        c.full_name,
        COUNT(s.id) AS total_orders,
        COALESCE(SUM(s.total_amount), 0) AS total_spent,
        MAX(s.sale_date)::date AS last_order_date
    FROM customers c
    LEFT JOIN sales s ON s.customer_id = c.id AND s.status = 'completed'
    GROUP BY c.id, c.full_name
)
SELECT
    full_name,
    total_orders,
    total_spent,
    last_order_date,
    CASE
        WHEN total_spent >= 150 THEN 'Gold'
        WHEN total_spent >= 60 THEN 'Silver'
        WHEN total_spent > 0 THEN 'Regular'
        ELSE 'No Purchases'
    END AS customer_tier
FROM customer_totals
ORDER BY total_spent DESC;
