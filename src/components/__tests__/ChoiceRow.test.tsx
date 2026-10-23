import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChoiceRow } from '../ChoiceRow';

// Reanimated's native worklets runtime is not available under jest; a plain Pressable stands in.
jest.mock('../PressableFade', () => ({ PressableFade: jest.requireActual('react-native').Pressable }));

describe('ChoiceRow', () => {
  it('is a radio carrying its selected state', async () => {
    await render(
      <ChoiceRow selected onPress={() => {}} label="Good">
        Write a page
      </ChoiceRow>,
    );
    const row = screen.getByRole('radio');
    expect(row.props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText('Write a page')).toBeTruthy();
    expect(screen.getByText('Good')).toBeTruthy();
  });

  it('reports unselected and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<ChoiceRow selected={false} onPress={onPress}>Yes</ChoiceRow>);
    const row = screen.getByRole('radio');
    expect(row.props.accessibilityState).toEqual({ selected: false });
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
