-- ============================================================================
-- ADBMS Demonstration 02: SQL JOINs
-- Demonstrates: INNER JOIN, LEFT JOIN, RIGHT JOIN
-- ============================================================================

-- 1. INNER JOIN: Medicines with their categories and manufacturers
SELECT
    m.id AS medicine_id,
    m.name AS medicine_name,
    m.generic_name,
    c.name AS category_name,
    mf.name AS manufacturer_name,
    mf.country AS manufacturer_country
FROM medicines m
INNER JOIN categories c ON c.id = m.category_id
INNER JOIN manufacturers mf ON mf.id = m.manufacturer_id
WHERE m.is_active = TRUE
ORDER BY c.name, m.name;

-- 2. INNER JOIN: Purchases with suppliers and staff who logged them
SELECT
    p.purchase_number,
    p.purchase_date::date AS purchase_date,
    sp.name AS supplier_name,
    sp.contact_person,
    u.full_name AS recorded_by,
    p.total_amount,
    p.status
FROM purchases p
INNER JOIN suppliers sp ON sp.id = p.supplier_id
INNER JOIN users u ON u.id = p.user_id
ORDER BY p.purchase_date DESC;

-- 3. LEFT JOIN: All sales with optional customer details (retains walk-in sales!)
SELECT
    s.invoice_number,
    s.sale_date::date AS sale_date,
    COALESCE(c.full_name, 'Walk-in Customer') AS customer_name,
    COALESCE(c.phone, 'N/A') AS customer_phone,
    s.payment_method,
    s.total_amount
FROM sales s
LEFT JOIN customers c ON c.id = s.customer_id
ORDER BY s.sale_date DESC
LIMIT 20;

-- 4. Multi-table INNER JOIN: Detailed sale line items with medicine & batch info
SELECT
    s.invoice_number,
    s.sale_date::date AS sale_date,
    m.name AS medicine_name,
    b.batch_number,
    si.quantity,
    si.unit_price,
    si.line_total
FROM sales s
INNER JOIN sale_items si ON si.sale_id = s.id
INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
INNER JOIN medicines m ON m.id = b.medicine_id
ORDER BY s.sale_date DESC, s.invoice_number
LIMIT 25;

-- 5. RIGHT JOIN: Show ALL categories even if a category has zero medicines assigned
SELECT
    c.name AS category_name,
    COUNT(m.id) AS medicine_count,
    STRING_AGG(m.name, ', ' ORDER BY m.name) AS sample_medicines
FROM medicines m
RIGHT JOIN categories c ON c.id = m.category_id
GROUP BY c.id, c.name
ORDER BY medicine_count DESC, c.name ASC;
