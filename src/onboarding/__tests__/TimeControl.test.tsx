import { fireEvent, render, screen } from '@testing-library/react-native';
import { TimeControl } from '../TimeControl';

// Reanimated's native worklets runtime is not available under jest; a plain Pressable stands in.
jest.mock('../../components/PressableFade', () => ({ PressableFade: jest.requireActual('react-native').Pressable }));

function setup(value = '09:45') {
  const onEarlier = jest.fn();
  const onLater = jest.fn();
  return { onEarlier, onLater, ui: <TimeControl value={value} name="Work starts" onEarlier={onEarlier} onLater={onLater} /> };
}

describe('TimeControl', () => {
  it('exposes the time as an adjustable with its value', async () => {
    await render(setup().ui);
    const time = screen.getByRole('adjustable', { name: 'Work starts' });
    expect(time.props.accessibilityValue).toEqual({ text: '09:45' });
  });

  it('maps increment/decrement actions to later/earlier', async () => {
    const { ui, onEarlier, onLater } = setup();
    await render(ui);
    const time = screen.getByRole('adjustable', { name: 'Work starts' });
    await fireEvent(time, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onLater).toHaveBeenCalledTimes(1);
    await fireEvent(time, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onEarlier).toHaveBeenCalledTimes(1);
  });

  it('has labelled earlier and later buttons', async () => {
    const { ui, onEarlier, onLater } = setup();
    await render(ui);
    await fireEvent.press(screen.getByRole('button', { name: 'Work starts earlier' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Work starts later' }));
    expect(onEarlier).toHaveBeenCalledTimes(1);
    expect(onLater).toHaveBeenCalledTimes(1);
  });
});
