export function getFriendlyErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;

  const serverMessage = err.response?.data?.message;
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    // Avoid exposing raw SQL / stack details if a 500 leaks anything unexpected
    if (err.response?.status >= 500 && /sql|syntax|errno|stack/i.test(serverMessage)) {
      return fallback;
    }
    return serverMessage;
  }

  if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
    return 'Unable to reach the server. Please make sure the backend is running and try again.';
  }

  if (err.response?.status === 401) {
    return 'Your session has expired. Please sign in again.';
  }

  return fallback;
}

export function formatReadableDate(dateValue) {
  if (!dateValue) return '—';
  const parsed = new Date(String(dateValue).replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) {
    return String(dateValue).slice(0, 10);
  }
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(name) {
  if (!name) return '?';
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
