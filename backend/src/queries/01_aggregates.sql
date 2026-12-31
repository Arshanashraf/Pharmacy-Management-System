-- ============================================================================
-- ADBMS Demonstration 01: Aggregate Functions
-- Demonstrates: COUNT(), SUM(), AVG(), MIN(), MAX()
-- ============================================================================

-- 1. Overall catalog & pricing aggregates
SELECT
    COUNT(DISTINCT m.id) AS total_medicines,
    COUNT(b.id) AS total_batches,
    COALESCE(SUM(b.quantity), 0) AS total_units_in_stock,
    ROUND(AVG(b.selling_price), 2) AS avg_selling_price,
    MIN(b.selling_price) AS min_selling_price,
    MAX(b.selling_price) AS max_selling_price
FROM medicines m
LEFT JOIN medicine_batches b ON b.medicine_id = m.id
WHERE m.is_active = TRUE;

-- 2. Total sales revenue & order statistics
SELECT
    COUNT(*) AS completed_sales_count,
    SUM(subtotal) AS gross_subtotal,
    SUM(discount) AS total_discounts_given,
    SUM(total_amount) AS net_sales_revenue,
    ROUND(AVG(total_amount), 2) AS average_invoice_value,
    MIN(total_amount) AS smallest_sale,
    MAX(total_amount) AS largest_sale
FROM sales
WHERE status = 'completed';

-- 3. Highest-selling medicine by units and revenue
SELECT
    m.name AS medicine_name,
    SUM(si.quantity) AS total_units_sold,
    SUM(si.line_total) AS total_revenue
FROM sale_items si
INNER JOIN sales s ON s.id = si.sale_id AND s.status = 'completed'
INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
INNER JOIN medicines m ON m.id = b.medicine_id
GROUP BY m.id, m.name
ORDER BY total_revenue DESC
LIMIT 5;

-- 4. Total purchases grouped by supplier
SELECT
    sp.name AS supplier_name,
    COUNT(p.id) AS purchase_order_count,
    COALESCE(SUM(p.total_amount), 0) AS total_purchase_amount,
    ROUND(COALESCE(AVG(p.total_amount), 0), 2) AS avg_purchase_amount,
    MIN(p.total_amount) AS smallest_order,
    MAX(p.total_amount) AS largest_order
FROM suppliers sp
LEFT JOIN purchases p ON p.supplier_id = sp.id AND p.status = 'confirmed'
GROUP BY sp.id, sp.name
ORDER BY total_purchase_amount DESC;
