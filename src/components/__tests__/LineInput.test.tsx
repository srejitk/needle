import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { LineInput } from '../LineInput';

describe('LineInput', () => {
  it('shows the placeholder layer when empty and hides it once there is a value', async () => {
    const { rerender } = await render(<LineInput value="" onChangeText={jest.fn()} placeholder="Say it plainly" />);
    expect(screen.getByText('Say it plainly', { includeHiddenElements: true })).toBeTruthy();
    await rerender(<LineInput value="x" onChangeText={jest.fn()} placeholder="Say it plainly" />);
    expect(screen.queryByText('Say it plainly', { includeHiddenElements: true })).toBeNull();
  });

  it.each(['headline', 'field', 'floor', 'note'] as const)(
    'keeps the %s input style the same empty and typed',
    async size => {
      const { rerender } = await render(<LineInput value="" onChangeText={jest.fn()} placeholder="hint" size={size} />);
      const empty = StyleSheet.flatten(screen.getByLabelText('hint').props.style);
      await rerender(<LineInput value="hello" onChangeText={jest.fn()} placeholder="hint" size={size} />);
      const typed = StyleSheet.flatten(screen.getByLabelText('hint').props.style);
      expect(typed).toEqual(empty);
    },
  );

  it('does not use the native placeholder, and keeps the hint for screen readers', async () => {
    await render(<LineInput value="" onChangeText={jest.fn()} placeholder="hint" label="Name" />);
    const input = screen.getByLabelText('Name');
    expect(input.props.placeholder).toBeUndefined();
    expect(input.props.accessibilityHint).toBe('hint');
  });
});
