import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import type { WidgetView } from '../../logic/widget';
import { drawWidget } from '../widget';

jest.mock('expo-linking', () => ({ createURL: (path: string) => `needle:/${path}` }));

const view: WidgetView = {
  area: { id: 'health', name: 'Health' },
  effortId: 'e1',
  text: '10 push-ups',
  longText: '10 push-ups',
  marks: [{ id: 'health', mark: 'active' }, { id: 'money', mark: 'done' }],
  theme: 'system',
};
const info = {
  widgetName: 'NowWidget', widgetId: 1, width: 320, height: 180,
  screenInfo: { screenHeightDp: 800, screenWidthDp: 400, density: 3, densityDpi: 480, fontScale: 1 },
};

// Builds the tree the way the library does before it draws, which fails if the React Compiler touched it.
it('draws in both themes, and a tap opens the check-in', () => {
  const drawn = drawWidget(view, info) as { light: any; dark: any };
  const light: any = buildWidgetTree(drawn.light);
  const dark: any = buildWidgetTree(drawn.dark);
  expect(light.props).toMatchObject({
    clickAction: 'OPEN_URI',
    clickActionData: { uri: 'needle://checkin/e1' },
    accessibilityLabel: 'Health. 10 push-ups. Opens the check-in.',
  });
  expect(light.props.backgroundColor).not.toBe(dark.props.backgroundColor);
  expect(JSON.stringify(light)).toContain('10 push-ups');
});

it('follows the theme chosen in Settings, and opens Needle when nothing is waiting', () => {
  const tree: any = buildWidgetTree(drawWidget({ ...view, theme: 'dark', area: null, effortId: null }, info) as any);
  expect(tree.props).toMatchObject({ clickAction: 'OPEN_APP', accessibilityLabel: '10 push-ups. Opens Needle.' });
});
