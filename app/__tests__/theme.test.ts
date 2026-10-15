import { phaseTone } from '../src/ui/theme';

describe('phase colours', () => {
  it('reserves the "protected" green for a verified tunnel', () => {
    expect(phaseTone('verified')).toBe('accent');
    expect(phaseTone('connected')).toBe('info');
    expect(phaseTone('reconnecting')).toBe('warning');
  });
});
