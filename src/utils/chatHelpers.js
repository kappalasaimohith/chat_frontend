const AVATAR_TONES = [
  'from-indigo-500 to-violet-600 text-white ring-indigo-400/25',
  'from-sky-500 to-blue-600 text-white ring-sky-400/25',
  'from-emerald-500 to-teal-600 text-white ring-emerald-400/25',
  'from-amber-500 to-orange-600 text-white ring-amber-400/25',
  'from-rose-500 to-pink-600 text-white ring-rose-400/25',
  'from-cyan-500 to-teal-600 text-white ring-cyan-400/25',
  'from-violet-500 to-purple-600 text-white ring-violet-400/25',
  'from-fuchsia-500 to-pink-600 text-white ring-fuchsia-400/25',
];

export function hashString(value = '') {
  let hash = 0;
  const str = String(value);
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getAvatarTone(seed = '') {
  return AVATAR_TONES[hashString(seed) % AVATAR_TONES.length];
}

export function getInitials(label = '?') {
  const cleaned = String(label || '?').trim();
  if (!cleaned) return '?';
  const base = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}

export function getChatDisplayName(chat, currentUserEmail, fallbackEmails = []) {
  if (!chat) return 'Chat';
  if (chat.is_group) {
    return chat.display_name || chat.name || 'Group Chat';
  }
  if (Array.isArray(chat.user_emails) && chat.user_emails.length > 0) {
    const other = chat.user_emails.find((email) => email && email !== currentUserEmail);
    if (other) return other;
  }
  if (chat.other_user_email && chat.other_user_email !== currentUserEmail) {
    return chat.other_user_email;
  }
  if (Array.isArray(fallbackEmails) && fallbackEmails.length > 0) {
    const other = fallbackEmails.find((email) => email && email !== currentUserEmail);
    if (other) return other;
  }
  return 'Direct Message';
}

export function formatMessageTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function isSameDay(a, b) {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export function formatDayLabel(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (isSameDay(date, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function getPasswordStrength(password = '') {
  if (!password) return { score: 0, label: '', color: 'bg-white/10' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}
