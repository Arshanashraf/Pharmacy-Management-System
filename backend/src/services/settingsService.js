const { query } = require('../config/db');

async function getSettings() {
  const { rows } = await query('SELECT * FROM pharmacy_settings WHERE id = 1');
  if (rows.length === 0) {
    const inserted = await query(
      `INSERT INTO pharmacy_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING RETURNING *`
    );
    return inserted.rows[0] || (await query('SELECT * FROM pharmacy_settings WHERE id = 1')).rows[0];
  }
  return rows[0];
}

async function updateSettings(payload) {
  const current = await getSettings();
  const { rows } = await query(
    `UPDATE pharmacy_settings
     SET pharmacy_name = $1,
         tagline = $2,
         phone = $3,
         email = $4,
         address = $5,
         license_number = $6,
         currency_symbol = $7,
         tax_rate = $8,
         expiry_alert_days = $9,
         invoice_footer = $10
     WHERE id = 1
     RETURNING *`,
    [
      payload.pharmacy_name?.trim() || current.pharmacy_name,
      payload.tagline?.trim() || current.tagline,
      payload.phone ?? current.phone,
      payload.email ?? current.email,
      payload.address ?? current.address,
      payload.license_number ?? current.license_number,
      payload.currency_symbol?.trim() || current.currency_symbol,
      payload.tax_rate !== undefined ? Number(payload.tax_rate) : current.tax_rate,
      payload.expiry_alert_days !== undefined ? Number(payload.expiry_alert_days) : current.expiry_alert_days,
      payload.invoice_footer ?? current.invoice_footer,
    ]
  );
  return rows[0];
}

module.exports = { getSettings, updateSettings };
