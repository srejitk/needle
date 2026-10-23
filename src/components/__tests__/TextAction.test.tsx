import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { TextAction } from '../TextAction';

// Reanimated's native worklets runtime is not available under jest; a plain Pressable stands in.
jest.mock('../PressableFade', () => ({ PressableFade: jest.requireActual('react-native').Pressable }));

describe('TextAction', () => {
  it('renders the label as a button and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<TextAction label="Undo" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('dims a disabled quiet action without changing its layout', async () => {
    const opacityOf = (): unknown => {
      const text = screen.getByText('Add a photo');
      let node = text.parent;
      while (node && StyleSheet.flatten(node.props.style)?.opacity === undefined) node = node.parent;
      return StyleSheet.flatten(node?.props.style)?.opacity;
    };
    const { rerender } = await render(<TextAction label="Add a photo" tone="quiet" onPress={jest.fn()} />);
    expect(opacityOf()).toBe(1);
    await rerender(<TextAction label="Add a photo" tone="quiet" onPress={jest.fn()} disabled />);
    expect(opacityOf()).toBe(0.7);
  });

  it('does not call onPress when disabled, and says so', async () => {
    const onPress = jest.fn();
    await render(<TextAction label="Undo" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Undo' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toEqual({ disabled: true });
  });
});
