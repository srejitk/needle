'use no memo';
// The widget library calls these as plain functions, so no hooks, and no React Compiler either.
import type { ReactElement } from 'react';
import { FlexWidget, SvgWidget, TextWidget, type HexColor } from 'react-native-android-widget';
import { glyphSvg } from '../components/glyphShapes';
import type { EffortMark } from '../logic/now';
import { WIDGET_PADDING, fitWidget, type WidgetView } from '../logic/widget';
import { fontFamilies, palettes, type Scheme } from '../theme/tokens';

const VARIANTS = { done: 'filled', active: 'active', idle: 'outline', unset: 'faint' } as const satisfies Record<
  EffortMark,
  string
>;

interface Props {
  view: WidgetView;
  scheme: Scheme;
  width: number;
  height: number;
  fontScale: number;
  /** Where a tap on an effort goes. */
  link: string | null;
}

export function NowWidget({ view, scheme, width, height, fontScale, link }: Props): ReactElement {
  const colors = palettes[scheme];
  const fit = fitWidget(view, { width, height, fontScale });
  const tap = link ? { clickAction: 'OPEN_URI', clickActionData: { uri: link } } : { clickAction: 'OPEN_APP' };
  const spoken = [view.area?.name, fit.text, link ? 'Opens the check-in' : 'Opens Needle']
    .filter(Boolean)
    .map(part => String(part).replace(/[.!?…]*$/, '.'))
    .join(' ');
  return (
    <FlexWidget
      {...tap}
      accessibilityLabel={spoken}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        padding: WIDGET_PADDING,
        borderRadius: 24,
        backgroundColor: colors.linen as HexColor,
        justifyContent: fit.showMarks ? 'space-between' : 'center',
      }}
    >
      <FlexWidget style={{ width: 'match_parent' }}>
        {view.area && fit.showArea ? (
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <SvgWidget
              svg={glyphSvg(view.area.id, colors[view.area.id], 'filled')}
              style={{ width: 12, height: 12, marginRight: 8 }}
            />
            <TextWidget
              text={view.area.name}
              maxLines={1}
              style={{ fontFamily: fontFamilies.ui, fontSize: 14, letterSpacing: 0.28, color: colors.quiet as HexColor }}
            />
          </FlexWidget>
        ) : null}
        <TextWidget
          text={fit.text}
          maxLines={fit.maxLines}
          truncate="END"
          style={{
            fontFamily: fontFamilies.display,
            fontWeight: '300',
            fontSize: fit.fontSize,
            lineHeight: fit.lineHeight,
            color: colors.stone as HexColor,
          }}
        />
      </FlexWidget>
      {fit.showMarks ? (
        <FlexWidget style={{ flexDirection: 'row', flexGap: 14 }}>
          {view.marks.map(({ id, mark }) => (
            <SvgWidget key={id} svg={glyphSvg(id, colors[id], VARIANTS[mark])} style={{ width: 18, height: 18 }} />
          ))}
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
