// Components read the theme from the settings store, which reaches the database. No test opens it.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
