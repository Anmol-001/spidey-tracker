import { describe, expect, it } from 'vitest';
import { profileSchema } from './auth.schemas';

const valid = {
  username: 'peter_p',
  email: 'peter@dailybugle.test',
  newPassword: '',
  confirmPassword: '',
  currentPassword: 'Current123!',
};
const accepts = (changes: Partial<typeof valid>) =>
  profileSchema.safeParse({ ...valid, ...changes }).success;

describe('profileSchema', () => {
  it('keeps the password when the new one is empty, and checks it otherwise', () => {
    expect(accepts({})).toBe(true);
    expect(accepts({ newPassword: 'Stronger456!', confirmPassword: 'Stronger456!' })).toBe(true);
    expect(accepts({ newPassword: 'weak', confirmPassword: 'weak' })).toBe(false);
    expect(accepts({ newPassword: 'Stronger456!', confirmPassword: 'Different456!' })).toBe(false);
  });

  it('always asks for the current password', () => {
    expect(accepts({ currentPassword: '' })).toBe(false);
  });
});
