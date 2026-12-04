export function formatMoney(amount, currency = '$') {
  const num = Number(amount || 0);
  return `${currency}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr.includes('T') || dateStr.includes(' ') ? dateStr.replace(' ', 'T') : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function paymentMethodLabel(method) {
  switch (method) {
    case 'cash':
      return 'Kaash (Cadaan)';
    case 'credit':
      return 'Deyn (Amaah)';
    case 'partial':
      return 'Qayb Kaash & Deyn';
    default:
      return method || '-';
  }
}

export function debtStatusLabel(status) {
  switch (status) {
    case 'unpaid':
      return 'Aan La Bixin';
    case 'partial':
      return 'Qayb La Bixiyay';
    case 'paid':
      return 'La Bixiyay';
    case 'cancelled':
      return 'La Joojiyay';
    default:
      return status;
  }
}
