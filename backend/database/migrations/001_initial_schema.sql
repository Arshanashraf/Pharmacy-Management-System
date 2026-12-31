-- ============================================================================
-- Migration 001: Initial Relational Schema for MediFlow
-- PostgreSQL 14+ (tested on PostgreSQL 18)
-- Normalized to 3NF with strict referential integrity and CHECK constraints.
-- ============================================================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    full_name       VARCHAR(120) NOT NULL CHECK (length(trim(full_name)) >= 2),
    email           VARCHAR(160) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20)  NOT NULL DEFAULT 'pharmacist'
                    CHECK (role IN ('admin', 'pharmacist')),
    phone           VARCHAR(40),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. CATEGORIES
CREATE TABLE IF NOT EXISTS categories (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
    description     TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. MANUFACTURERS
CREATE TABLE IF NOT EXISTS manufacturers (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(140) NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
    country         VARCHAR(80),
    website         VARCHAR(200),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 4. MEDICINES
CREATE TABLE IF NOT EXISTS medicines (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(160) NOT NULL CHECK (length(trim(name)) >= 2),
    generic_name    VARCHAR(160) NOT NULL CHECK (length(trim(generic_name)) >= 2),
    category_id     INTEGER      NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    manufacturer_id INTEGER      NOT NULL REFERENCES manufacturers(id) ON DELETE RESTRICT,
    barcode         VARCHAR(64)  UNIQUE,
    reorder_level   INTEGER      NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
    unit            VARCHAR(40)  NOT NULL DEFAULT 'pack',
    requires_prescription BOOLEAN NOT NULL DEFAULT FALSE,
    description     TEXT,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 5. MEDICINE_BATCHES
-- Supports multiple batches per medicine with distinct expiry dates, costs & stock
CREATE TABLE IF NOT EXISTS medicine_batches (
    id                  SERIAL PRIMARY KEY,
    medicine_id         INTEGER        NOT NULL REFERENCES medicines(id) ON DELETE RESTRICT,
    batch_number        VARCHAR(80)    NOT NULL CHECK (length(trim(batch_number)) >= 1),
    purchase_price      NUMERIC(12, 2) NOT NULL CHECK (purchase_price >= 0),
    selling_price       NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
    quantity            INTEGER        NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    manufacturing_date  DATE           NOT NULL,
    expiry_date         DATE           NOT NULL,
    created_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_medicine_batch UNIQUE (medicine_id, batch_number),
    CONSTRAINT chk_batch_dates CHECK (expiry_date > manufacturing_date)
);

-- 6. SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(160) NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
    contact_person  VARCHAR(120) NOT NULL,
    phone           VARCHAR(40)  NOT NULL,
    email           VARCHAR(160),
    address         TEXT,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 7. CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
    id              SERIAL PRIMARY KEY,
    full_name       VARCHAR(140) NOT NULL CHECK (length(trim(full_name)) >= 2),
    phone           VARCHAR(40)  UNIQUE,
    email           VARCHAR(160),
    address         TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 8. PURCHASES
CREATE TABLE IF NOT EXISTS purchases (
    id              SERIAL PRIMARY KEY,
    purchase_number VARCHAR(50)    NOT NULL UNIQUE,
    supplier_id     INTEGER        NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    user_id         INTEGER        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    purchase_date   TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    subtotal        NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    discount        NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    total_amount    NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    status          VARCHAR(20)    NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN ('confirmed', 'pending', 'cancelled')),
    notes           TEXT,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_purchase_discount CHECK (discount <= subtotal)
);

-- 9. PURCHASE_ITEMS
CREATE TABLE IF NOT EXISTS purchase_items (
    id                  SERIAL PRIMARY KEY,
    purchase_id         INTEGER        NOT NULL REFERENCES purchases(id) ON DELETE RESTRICT,
    medicine_batch_id   INTEGER        NOT NULL REFERENCES medicine_batches(id) ON DELETE RESTRICT,
    quantity            INTEGER        NOT NULL CHECK (quantity > 0),
    unit_cost           NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
    line_total          NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

-- 10. SALES
-- customer_id is NULL for walk-in customers
CREATE TABLE IF NOT EXISTS sales (
    id              SERIAL PRIMARY KEY,
    invoice_number  VARCHAR(50)    NOT NULL UNIQUE,
    customer_id     INTEGER        REFERENCES customers(id) ON DELETE RESTRICT,
    user_id         INTEGER        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    sale_date       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    subtotal        NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    discount        NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    total_amount    NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    payment_method  VARCHAR(20)    NOT NULL CHECK (payment_method IN ('cash', 'card', 'other')),
    status          VARCHAR(20)    NOT NULL DEFAULT 'completed'
                    CHECK (status IN ('completed', 'refunded', 'cancelled')),
    notes           TEXT,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sale_discount CHECK (discount <= subtotal)
);

-- 11. SALE_ITEMS
-- unit_cost snapshots batch purchase_price at time of sale for accurate gross profit reporting
CREATE TABLE IF NOT EXISTS sale_items (
    id                  SERIAL PRIMARY KEY,
    sale_id             INTEGER        NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    medicine_batch_id   INTEGER        NOT NULL REFERENCES medicine_batches(id) ON DELETE RESTRICT,
    quantity            INTEGER        NOT NULL CHECK (quantity > 0),
    unit_price          NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    unit_cost           NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    line_total          NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

-- 12. INVENTORY_MOVEMENTS
-- Immutable audit ledger of every stock change across all batches
CREATE TABLE IF NOT EXISTS inventory_movements (
    id                  SERIAL PRIMARY KEY,
    medicine_batch_id   INTEGER     NOT NULL REFERENCES medicine_batches(id) ON DELETE RESTRICT,
    movement_type       VARCHAR(30) NOT NULL CHECK (
                            movement_type IN (
                                'purchase',
                                'sale',
                                'adjustment_in',
                                'adjustment_out',
                                'return',
                                'expired_writeoff'
                            )
                        ),
    quantity            INTEGER     NOT NULL CHECK (quantity > 0),
    previous_quantity   INTEGER     NOT NULL CHECK (previous_quantity >= 0),
    new_quantity        INTEGER     NOT NULL CHECK (new_quantity >= 0),
    reason              TEXT        NOT NULL,
    reference_type      VARCHAR(40),
    reference_id        INTEGER,
    user_id             INTEGER     REFERENCES users(id) ON DELETE RESTRICT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supporting application settings table (single-row config persisted in PostgreSQL)
CREATE TABLE IF NOT EXISTS pharmacy_settings (
    id                  INTEGER PRIMARY KEY CHECK (id = 1),
    pharmacy_name       VARCHAR(160) NOT NULL DEFAULT 'MediFlow Pharmacy',
    tagline             VARCHAR(200) NOT NULL DEFAULT 'Smart Pharmacy Management',
    phone               VARCHAR(40)  DEFAULT '+1 (555) 204-8890',
    email               VARCHAR(160) DEFAULT 'care@mediflow.local',
    address             TEXT         DEFAULT '420 Healthcare Blvd, Suite 100, Austin, TX 78701',
    license_number      VARCHAR(80)  DEFAULT 'RX-TX-2026-00412',
    currency_symbol     VARCHAR(8)   NOT NULL DEFAULT '$',
    tax_rate            NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    expiry_alert_days   INTEGER      NOT NULL DEFAULT 60 CHECK (expiry_alert_days >= 1 AND expiry_alert_days <= 365),
    invoice_footer      TEXT         DEFAULT 'Thank you for choosing MediFlow Pharmacy. Keep medicines out of reach of children.',
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Trigger helper to automatically maintain updated_at timestamps
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN
        SELECT unnest(ARRAY[
            'users', 'categories', 'medicines',
            'medicine_batches', 'suppliers', 'customers', 'pharmacy_settings'
        ])
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I;
             CREATE TRIGGER trg_%I_updated_at
             BEFORE UPDATE ON %I
             FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
            tbl, tbl, tbl, tbl
        );
    END LOOP;
END;
$$;
