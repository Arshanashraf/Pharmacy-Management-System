-- ============================================================================
-- Migration 003: PostgreSQL Views for Analytics & Monitoring
-- ============================================================================

-- 1. medicine_inventory_summary
-- Consolidated stock view per medicine aggregating across all batches,
-- distinguishing active sellable stock from expired stock.
CREATE OR REPLACE VIEW medicine_inventory_summary AS
SELECT
    m.id AS medicine_id,
    m.name AS medicine_name,
    m.generic_name,
    m.barcode,
    m.unit,
    m.reorder_level,
    m.requires_prescription,
    m.is_active,
    c.id AS category_id,
    c.name AS category_name,
    mf.id AS manufacturer_id,
    mf.name AS manufacturer_name,
    COUNT(b.id)::INTEGER AS batch_count,
    COALESCE(SUM(b.quantity), 0)::INTEGER AS total_quantity,
    COALESCE(SUM(CASE WHEN b.expiry_date > CURRENT_DATE THEN b.quantity ELSE 0 END), 0)::INTEGER AS sellable_quantity,
    COALESCE(SUM(CASE WHEN b.expiry_date <= CURRENT_DATE THEN b.quantity ELSE 0 END), 0)::INTEGER AS expired_quantity,
    COALESCE(SUM(b.quantity * b.purchase_price), 0)::NUMERIC(14, 2) AS inventory_cost_value,
    COALESCE(SUM(b.quantity * b.selling_price), 0)::NUMERIC(14, 2) AS inventory_retail_value,
    MIN(CASE WHEN b.quantity > 0 AND b.expiry_date > CURRENT_DATE THEN b.expiry_date END) AS nearest_expiry_date,
    MIN(b.selling_price) AS min_selling_price,
    MAX(b.selling_price) AS max_selling_price,
    ROUND(AVG(b.selling_price), 2) AS avg_selling_price
FROM medicines m
INNER JOIN categories c ON c.id = m.category_id
INNER JOIN manufacturers mf ON mf.id = m.manufacturer_id
LEFT JOIN medicine_batches b ON b.medicine_id = m.id
GROUP BY
    m.id, m.name, m.generic_name, m.barcode, m.unit,
    m.reorder_level, m.requires_prescription, m.is_active,
    c.id, c.name, mf.id, mf.name;

-- 2. low_stock_medicines
-- Active medicines whose sellable (non-expired) stock is at or below reorder_level.
CREATE OR REPLACE VIEW low_stock_medicines AS
SELECT
    mis.medicine_id,
    mis.medicine_name,
    mis.generic_name,
    mis.barcode,
    mis.category_name,
    mis.manufacturer_name,
    mis.reorder_level,
    mis.total_quantity,
    mis.sellable_quantity,
    mis.expired_quantity,
    (mis.reorder_level - mis.sellable_quantity) AS shortage_units,
    mis.nearest_expiry_date,
    CASE
        WHEN mis.sellable_quantity = 0 THEN 'out_of_stock'
        ELSE 'low_stock'
    END AS stock_status
FROM medicine_inventory_summary mis
WHERE mis.is_active = TRUE
  AND mis.sellable_quantity <= mis.reorder_level
ORDER BY mis.sellable_quantity ASC, shortage_units DESC;

-- 3. monthly_sales_summary
-- Monthly aggregation of completed sales, revenue, COGS, discounts, and gross profit.
CREATE OR REPLACE VIEW monthly_sales_summary AS
WITH sale_cogs AS (
    SELECT
        si.sale_id,
        SUM(si.quantity)::INTEGER AS units_sold,
        SUM(si.quantity * si.unit_cost)::NUMERIC(14, 2) AS total_cost
    FROM sale_items si
    GROUP BY si.sale_id
)
SELECT
    TO_CHAR(DATE_TRUNC('month', s.sale_date), 'YYYY-MM') AS month_key,
    DATE_TRUNC('month', s.sale_date)::DATE AS month_start,
    COUNT(s.id)::INTEGER AS transaction_count,
    COALESCE(SUM(sc.units_sold), 0)::INTEGER AS total_units_sold,
    COALESCE(SUM(s.subtotal), 0)::NUMERIC(14, 2) AS gross_subtotal,
    COALESCE(SUM(s.discount), 0)::NUMERIC(14, 2) AS total_discounts,
    COALESCE(SUM(s.total_amount), 0)::NUMERIC(14, 2) AS total_revenue,
    COALESCE(SUM(sc.total_cost), 0)::NUMERIC(14, 2) AS total_cogs,
    COALESCE(SUM(s.total_amount - COALESCE(sc.total_cost, 0)), 0)::NUMERIC(14, 2) AS estimated_gross_profit,
    ROUND(COALESCE(AVG(s.total_amount), 0), 2)::NUMERIC(12, 2) AS avg_order_value
FROM sales s
LEFT JOIN sale_cogs sc ON sc.sale_id = s.id
WHERE s.status = 'completed'
GROUP BY DATE_TRUNC('month', s.sale_date)
ORDER BY month_start ASC;
