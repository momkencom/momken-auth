import type { PasswordPolicy } from '@/lib/api';
import type { Translations } from '@/lib/i18n';

export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  passwordMinLength: 12,
  passwordRequireUppercase: false,
  passwordRequireLowercase: false,
  passwordRequireNumber: false,
  passwordRequireSymbol: false,
  passwordMinUniqueChars: 0,
  passwordMaxConsecutiveChars: 0,
  passwordDisallowUserInfo: false,
  passwordDisallowCommon: false,
  passwordMaxAgeDays: 0,
  passwordMinAgeHours: 0,
  passwordHistoryCount: 0,
};

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '0123456789',
  '987654321',
  '9876543210',
  '11111111',
  '00000000',
  'password',
  'password1',
  'password12',
  'password123',
  'password1234',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'qwerty',
  'qwerty123',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  'letmein',
  'welcome',
  'welcome1',
  'welcome123',
  'admin',
  'admin123',
  'admin1234',
  'administrator',
  'root',
  'changeme',
  'changeme123',
  'trustno1',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'dragon',
  'monkey',
  'master',
  'shadow',
  'superman',
  'batman',
  'michael',
  'charlie',
  'thomas',
  'ashley',
  'bailey',
  'cookie',
  'pepper',
  'secret',
  'default',
  'momken',
  'momkenauth',
  'test1234',
  'testing123',
  'abcd1234',
  'abc12345',
  'qazwsxedc',
  '1qaz2wsx',
  '1q2w3e4r',
  '1q2w3e4r5t',
  'zaq12wsx',
]);

const COMMON_WEAK_STEMS = new Set([
  'password',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'qwerty',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  'letmein',
  'welcome',
  'admin',
  'administrator',
  'changeme',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'dragon',
  'monkey',
  'master',
  'shadow',
  'superman',
  'momken',
  'momkenauth',
]);

export interface ClientPasswordContext {
  email?: string | null;
  displayName?: string | null;
}

export interface PasswordValidationChecks {
  minLengthMet: boolean;
  uppercaseMet: boolean;
  lowercaseMet: boolean;
  numberMet: boolean;
  symbolMet: boolean;
  minUniqueMet: boolean;
  maxConsecutiveMet: boolean;
  userInfoMet: boolean;
  commonMet: boolean;
  valid: boolean;
}

function getMaxConsecutiveRun(password: string): number {
  let maxRun = 0;
  let currentRun = 0;
  let previousChar: string | null = null;
  for (const ch of password) {
    if (ch === previousChar) {
      currentRun += 1;
    } else {
      previousChar = ch;
      currentRun = 1;
    }
    if (currentRun > maxRun) maxRun = currentRun;
  }
  return maxRun;
}

function extractUserTokens(context?: ClientPasswordContext): string[] {
  if (!context) return [];
  const tokens = new Set<string>();
  const addToken = (raw: string | null | undefined) => {
    const clean = raw?.trim().toLowerCase();
    if (clean && clean.length >= 3) {
      tokens.add(clean);
    }
  };
  if (context.email) {
    const normalizedEmail = context.email.trim().toLowerCase();
    addToken(normalizedEmail);
    const [localPart] = normalizedEmail.split('@');
    addToken(localPart);
    if (localPart) {
      for (const segment of localPart.split(/[._+-]+/)) {
        addToken(segment);
      }
    }
  }
  if (context.displayName) {
    const normalizedName = context.displayName.trim().toLowerCase();
    addToken(normalizedName.replace(/\s+/g, ''));
    for (const segment of normalizedName.split(/[\s._-]+/)) {
      addToken(segment);
    }
  }
  return Array.from(tokens);
}

function isCommonWeakClientPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (!normalized) return false;
  if (COMMON_WEAK_PASSWORDS.has(normalized)) return true;
  const stemMatch = normalized.match(
    /^(.+?)[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]*$/,
  );
  const stem = stemMatch?.[1];
  return Boolean(stem && COMMON_WEAK_STEMS.has(stem));
}

export function validateClientPassword(
  password: string,
  policy: PasswordPolicy,
  context?: ClientPasswordContext,
): PasswordValidationChecks {
  const minLengthMet =
    password.length >= policy.passwordMinLength && password.length <= 128;
  const uppercaseMet = !policy.passwordRequireUppercase || /[A-Z]/.test(password);
  const lowercaseMet = !policy.passwordRequireLowercase || /[a-z]/.test(password);
  const numberMet = !policy.passwordRequireNumber || /\d/.test(password);
  const symbolMet =
    !policy.passwordRequireSymbol || /[^A-Za-z0-9]/.test(password);

  const uniqueCount = new Set(Array.from(password)).size;
  const minUniqueMet =
    policy.passwordMinUniqueChars <= 0 ||
    uniqueCount >= policy.passwordMinUniqueChars;

  const maxRun = getMaxConsecutiveRun(password);
  const maxConsecutiveMet =
    policy.passwordMaxConsecutiveChars <= 0 ||
    maxRun <= policy.passwordMaxConsecutiveChars;

  const lowered = password.toLowerCase();
  const tokens = policy.passwordDisallowUserInfo
    ? extractUserTokens(context)
    : [];
  const userInfoMet =
    !policy.passwordDisallowUserInfo ||
    !tokens.some((token) => lowered.includes(token));

  const commonMet =
    !policy.passwordDisallowCommon || !isCommonWeakClientPassword(password);

  return {
    minLengthMet,
    uppercaseMet,
    lowercaseMet,
    numberMet,
    symbolMet,
    minUniqueMet,
    maxConsecutiveMet,
    userInfoMet,
    commonMet,
    valid:
      minLengthMet &&
      uppercaseMet &&
      lowercaseMet &&
      numberMet &&
      symbolMet &&
      minUniqueMet &&
      maxConsecutiveMet &&
      userInfoMet &&
      commonMet,
  };
}

export function listRequiredPasswordExtras(
  policy: PasswordPolicy,
  copy: Translations['security']['policyCard'],
): string[] {
  const extras: string[] = [];
  if (policy.passwordRequireUppercase) extras.push(copy.passwordRuleUppercaseShort);
  if (policy.passwordRequireLowercase) extras.push(copy.passwordRuleLowercaseShort);
  if (policy.passwordRequireNumber) extras.push(copy.passwordRuleNumberShort);
  if (policy.passwordRequireSymbol) extras.push(copy.passwordRuleSymbolShort);
  if (policy.passwordMinUniqueChars > 0) {
    extras.push(copy.passwordRuleUniqueShort(policy.passwordMinUniqueChars));
  }
  if (policy.passwordMaxConsecutiveChars > 0) {
    extras.push(
      copy.passwordRuleMaxConsecutiveShort(policy.passwordMaxConsecutiveChars),
    );
  }
  if (policy.passwordDisallowUserInfo) {
    extras.push(copy.passwordRuleNoUserInfoShort);
  }
  if (policy.passwordDisallowCommon) {
    extras.push(copy.passwordRuleNoCommonShort);
  }
  if (policy.passwordHistoryCount > 0) {
    extras.push(copy.passwordRuleHistoryShort(policy.passwordHistoryCount));
  }
  return extras;
}

export function describePasswordPolicy(
  policy: PasswordPolicy,
  copy: Translations['security']['policyCard'],
): string {
  return copy.passwordHintSummary(
    policy.passwordMinLength,
    listRequiredPasswordExtras(policy, copy),
  );
}

export function getPasswordPolicyErrorMessage(
  password: string,
  policy: PasswordPolicy,
  copy: Translations['security']['policyCard'],
  context?: ClientPasswordContext,
): string | null {
  const checks = validateClientPassword(password, policy, context);
  if (checks.valid) return null;

  if (!checks.minUniqueMet) {
    return copy.passwordUniqueError(policy.passwordMinUniqueChars);
  }
  if (!checks.maxConsecutiveMet) {
    return copy.passwordMaxConsecutiveError(policy.passwordMaxConsecutiveChars);
  }
  if (!checks.userInfoMet) {
    return copy.passwordUserInfoError;
  }
  if (!checks.commonMet) {
    return copy.passwordCommonError;
  }

  const missing: string[] = [];
  if (!checks.uppercaseMet) missing.push(copy.passwordRuleUppercaseShort);
  if (!checks.lowercaseMet) missing.push(copy.passwordRuleLowercaseShort);
  if (!checks.numberMet) missing.push(copy.passwordRuleNumberShort);
  if (!checks.symbolMet) missing.push(copy.passwordRuleSymbolShort);
  return copy.passwordPolicyError(policy.passwordMinLength, missing);
}
