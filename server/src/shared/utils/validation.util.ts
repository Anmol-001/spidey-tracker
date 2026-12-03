/**
 * Zod schema params that give a missing field its own message while other type errors
 * keep Zod's default message (Zod 3's `required_error`), e.g. `z.string(requiredError('Title is required'))`.
 */
export const requiredError = (message: string) => ({
  error: (issue: { input?: unknown }) => (issue.input === undefined ? message : undefined),
});
