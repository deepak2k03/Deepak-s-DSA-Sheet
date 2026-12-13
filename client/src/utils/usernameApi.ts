import { apiUrl } from '../config';
import { validateUsernameHandle } from './username';

export interface UsernameAvailabilityResult {
  available: boolean;
  valid: boolean;
  msg: string;
}

export const checkUsernameAvailability = async (
  raw: string,
  token?: string | null,
  signal?: AbortSignal
): Promise<UsernameAvailabilityResult> => {
  const local = validateUsernameHandle(raw);
  if (!local.valid) {
    return { available: false, valid: false, msg: local.msg || 'Invalid username.' };
  }

  const headers: Record<string, string> = {};
  if (token) {
    headers['x-auth-token'] = token;
  }

  const res = await fetch(
    apiUrl(`/api/auth/username-available?username=${encodeURIComponent(local.username)}`),
    { headers, signal }
  );
  const data = await res.json().catch(() => ({}));
  return {
    available: Boolean(data.available),
    valid: data.valid !== false,
    msg: data.msg || (data.available ? 'Username is available.' : 'Username is already taken.'),
  };
};
