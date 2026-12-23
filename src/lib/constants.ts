/**
 * Shared platform constants for TuitionForHome.
 */

export const PLATFORM_COMMISSION_PERCENT = 50; // One-time of 1st month's fee, payable by tutor
export const CHAT_MAX_MESSAGE_LENGTH = 1000;
export const CHAT_DAILY_NEW_ROOMS_LIMIT = 8;
export const CHAT_LONG_ALERT_THRESHOLD = 15;
export const CHAT_AUTO_DELETE_DAYS = 30;
export const CHAT_EMAIL_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_SUPPORT_PHONE = '+91 92170 31899'; // Fallback only if DB PlatformConfig is empty
