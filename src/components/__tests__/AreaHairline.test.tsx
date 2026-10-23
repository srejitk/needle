import { fireEvent, render, screen } from '@testing-library/react-native';
import { AreaHairline } from '../AreaHairline';

jest.mock('../PressableFade', () => ({
  PressableFade: jest.requireActual('react-native').Pressable,
}));

jest.mock('react-native-reanimated', () => {
  const { View, Text } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View, Text },
    useAnimatedStyle: () => ({}),
    withTiming: (value: unknown) => value,
  };
});

const areas = [
  { id: 'work', name: 'Work' },
  { id: 'love', name: 'Love' },
] as never;
const states = { work: 'done', love: 'faint' } as never;

describe('AreaHairline', () => {
  it('labels each slot with its area, a hint, and moved today only when done', async () => {
    const onSelect = jest.fn();
    await render(<AreaHairline areas={areas} states={states} onSelect={onSelect} />);
    const work = screen.getByRole('button', { name: 'Work' });
    expect(work.props.accessibilityValue).toEqual({ text: 'moved today' });
    expect(work.props.accessibilityHint).toBe('Opens the check-in');
    const love = screen.getByRole('button', { name: 'Love' });
    expect(love.props.accessibilityValue?.text).toBeUndefined();
    await fireEvent.press(work);
    expect(onSelect).toHaveBeenCalledWith('work');
  });
});
