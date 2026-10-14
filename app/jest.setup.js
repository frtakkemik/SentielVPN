/* global jest */
// The real SafeAreaProvider renders nothing until native insets arrive; use the library's mock.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
