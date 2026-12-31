export function formatCurrency(value, symbol = '$') {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `${symbol}0.00`;
  const abs = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`;
}

export function formatNumber(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('en-US');
}

export function formatDate(value) {
  if (!value) return '—';
  const str = String(value);
  const d = str.length === 10 ? new Date(`${str}T12:00:00`) : new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toInputDate(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function exportToCsv(filename, headers, rows) {
  const escape = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.map((h) => escape(h.label)).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h.key])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getBatchStatusMeta(status) {
  switch (status) {
    case 'expired':
      return { label: 'Expired', variant: 'danger' };
    case 'out_of_stock':
      return { label: 'Out of Stock', variant: 'danger' };
    case 'near_expiry':
      return { label: 'Near Expiry', variant: 'warning' };
    case 'low_stock':
      return { label: 'Low Stock', variant: 'warning' };
    case 'in_stock':
    case 'active':
      return { label: 'Healthy', variant: 'success' };
    default:
      return { label: status || 'Unknown', variant: 'neutral' };
  }
}

export function getMovementTypeMeta(type) {
  switch (type) {
    case 'purchase':
      return { label: 'Purchase In', variant: 'success', sign: '+' };
    case 'sale':
      return { label: 'Sale Out', variant: 'info', sign: '-' };
    case 'adjustment_in':
      return { label: 'Adjust In', variant: 'success', sign: '+' };
    case 'adjustment_out':
      return { label: 'Adjust Out', variant: 'warning', sign: '-' };
    case 'return':
      return { label: 'Return In', variant: 'teal', sign: '+' };
    case 'expired_writeoff':
      return { label: 'Expired Write-off', variant: 'danger', sign: '-' };
    default:
      return { label: type, variant: 'neutral', sign: '' };
  }
}
