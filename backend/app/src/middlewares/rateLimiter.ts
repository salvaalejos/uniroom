interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const otpAttemptsStore = new Map<string, { attempts: number; resetAt: number }>();
const loginLockoutStore = new Map<
  string,
  { failedAttempts: number; lockedUntil: number | null }
>();

export function checkLoginLockout(key: string): {
  locked: boolean;
  retryAfterSeconds: number;
} {
  if (process.env.BUN_TEST) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const entry = loginLockoutStore.get(key);
  if (!entry) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  if (entry.lockedUntil) {
    if (now < entry.lockedUntil) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000));
      return { locked: true, retryAfterSeconds };
    }
    // Ya pasaron los 15s de bloqueo, reiniciar contador
    loginLockoutStore.delete(key);
    return { locked: false, retryAfterSeconds: 0 };
  }

  return { locked: false, retryAfterSeconds: 0 };
}

export function registerFailedLoginAttempt(
  key: string,
  maxAttempts: number = 5,
  lockDurationMs: number = 15 * 1000
): { locked: boolean; retryAfterSeconds: number; remainingAttempts: number } {
  if (process.env.BUN_TEST) {
    return { locked: false, retryAfterSeconds: 0, remainingAttempts: maxAttempts };
  }

  const now = Date.now();
  const entry = loginLockoutStore.get(key);

  const currentFailed =
    entry && (!entry.lockedUntil || now < entry.lockedUntil)
      ? entry.failedAttempts + 1
      : 1;

  if (currentFailed >= maxAttempts) {
    const lockedUntil = now + lockDurationMs;
    loginLockoutStore.set(key, { failedAttempts: currentFailed, lockedUntil });
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(lockDurationMs / 1000),
      remainingAttempts: 0,
    };
  }

  loginLockoutStore.set(key, { failedAttempts: currentFailed, lockedUntil: null });
  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: maxAttempts - currentFailed,
  };
}

export function resetLoginAttempts(key: string): void {
  loginLockoutStore.delete(key);
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  if (process.env.BUN_TEST) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function registerOtpAttempt(email: string): { allowed: boolean; remainingAttempts: number } {
  const key = email.trim().toLowerCase();
  const now = Date.now();
  const windowMs = 10 * 60 * 1000; // 10 minutos
  const maxAttempts = 5;

  const entry = otpAttemptsStore.get(key);
  if (!entry || now > entry.resetAt) {
    otpAttemptsStore.set(key, { attempts: 1, resetAt: now + windowMs });
    return { allowed: true, remainingAttempts: maxAttempts - 1 };
  }

  entry.attempts += 1;
  if (entry.attempts > maxAttempts) {
    return { allowed: false, remainingAttempts: 0 };
  }

  return { allowed: true, remainingAttempts: maxAttempts - entry.attempts };
}

export function resetOtpAttempts(email: string): void {
  otpAttemptsStore.delete(email.trim().toLowerCase());
}
