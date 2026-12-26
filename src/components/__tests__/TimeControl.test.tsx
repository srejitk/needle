import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useCalendars } from 'expo-localization';
import { pickTime } from '../../time/pickTime';
import { TimeControl } from '../TimeControl';

jest.mock('../../time/pickTime', () => ({ pickTime: jest.fn() }));
jest.mock('expo-localization', () => ({ useCalendars: jest.fn(() => [{ uses24hourClock: true }]) }));

// Reanimated's native worklets runtime is not available under jest; a plain Pressable stands in.
jest.mock('../PressableFade', () => ({ PressableFade: jest.requireActual('react-native').Pressable }));

const mockPick = pickTime as jest.Mock;
beforeEach(() => jest.clearAllMocks());

describe('TimeControl', () => {
  it('opens the picker at the current time and reports the choice', async () => {
    mockPick.mockResolvedValueOnce('19:05');
    const onChange = jest.fn();
    await render(<TimeControl value="07:00" name="Health time" onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Health time'));
    expect(mockPick).toHaveBeenCalledWith('07:00', true);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('19:05'));
  });

  it('changes nothing when cancelled', async () => {
    mockPick.mockResolvedValueOnce(null);
    const onChange = jest.fn();
    await render(<TimeControl value="07:00" name="Health time" onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Health time'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the time the way the phone does', async () => {
    (useCalendars as jest.Mock).mockReturnValue([{ uses24hourClock: false }]);
    await render(<TimeControl value="19:30" name="Money time" onChange={jest.fn()} />);
    expect(screen.getByText('7:30 pm')).toBeTruthy();
  });
});
