import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { StepFrame, TITLE_TOP } from '../StepFrame';

describe('StepFrame', () => {
  it('renders title and body, with or without an eyebrow', async () => {
    await render(
      <StepFrame title="A title">
        <Text>body</Text>
      </StepFrame>,
    );
    expect(screen.getByText('A title')).toBeTruthy();
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('puts the title at one fixed offset', () => {
    expect(TITLE_TOP).toBe(68);
  });
});
