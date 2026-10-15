/* global jest */
// The real SafeAreaProvider renders nothing until native insets arrive; use the library's mock.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// react-native-svg needs its native view managers; render plain host components in tests.
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mock = name => {
    const C = ({ children }) => React.createElement(name, null, children);
    C.displayName = name;
    return C;
  };
  const Svg = mock('Svg');
  return { __esModule: true, default: Svg, Svg, Circle: mock('Circle'), Path: mock('Path'), Rect: mock('Rect') };
});
