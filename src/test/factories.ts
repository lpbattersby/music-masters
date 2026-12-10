export const TEST_ROUND_ID = "a825e838-94ab-4b52-bf4a-abdd267d405b";
export const TEST_GROUP_ID = "3a982625-7b6e-4bf1-93b0-f12656c7ad13";

const userDefaults = {
  userId: "1",
  username: "alice",
  displayName: "Alice",
  passwordHash: "hash",
  avatar: null,
  createdAt: "2025-01-01T00:00:00.000Z",
};

const groupDefaults = {
  groupId: "11111111-1111-4111-8111-111111111111",
  name: "Music",
  description: "Our music",
  submissionWindowDays: 2,
  votingWindowDays: 3,
  createdBy: "1",
  createdAt: "2025-01-01T00:00:00.000Z",
};

export const makeUser = (overrides: Partial<typeof userDefaults> = {}) => ({
  ...userDefaults,
  ...overrides,
});

export const makeGroup = (overrides: Partial<typeof groupDefaults> = {}) => ({
  ...groupDefaults,
  ...overrides,
});

export const makeForm = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) value.forEach((v) => data.append(key, v));
    else data.set(key, value);
  }
  return data;
};
