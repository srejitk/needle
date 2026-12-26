'use no memo';
import { createURL } from 'expo-linking';
import { requestWidgetUpdate, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';
import { openThread } from '../db/migrations';
import { getAreas } from '../db/queries/areas';
import { countCheckinsOn, getCheckinsForDate, hasCheckinsBefore } from '../db/queries/checkins';
import { getActiveEfforts } from '../db/queries/efforts';
import { getSettings } from '../db/queries/settings';
import { previousDay, todayString } from '../logic/dates';
import { widgetView, type WidgetView } from '../logic/widget';
import type { Scheme } from '../theme/tokens';
import { NowWidget } from './NowWidget';

/** The name in app.json. Changing it takes the widget off people's home screens. */
export const WIDGET_NAME = 'NowWidget';

/** Read from the database, not the stores: in the background there is no app to have filled them. */
export async function readWidgetView(now: Date = new Date()): Promise<WidgetView> {
  const db = await openThread();
  const today = todayString(now);
  const [areas, efforts, settings, todaysCheckins, yesterdayMoved, hasAnyCheckinBeforeToday] = await Promise.all([
    getAreas(db),
    getActiveEfforts(db),
    getSettings(db),
    getCheckinsForDate(db, today),
    countCheckinsOn(db, previousDay(today)),
    hasCheckinsBefore(db, today),
  ]);
  return widgetView({
    areas,
    efforts,
    todaysCheckins,
    nowMinutes: now.getHours() * 60 + now.getMinutes(),
    hasAnyCheckinBeforeToday,
    yesterdayMoved,
    letBeDate: settings.letBeDate,
    today,
    onboarded: settings.onboarded,
    theme: settings.theme,
  });
}

export function drawWidget(view: WidgetView, info: WidgetInfo): WidgetRepresentation {
  const draw = (scheme: Scheme) => (
    <NowWidget
      view={view}
      scheme={scheme}
      width={info.width}
      height={info.height}
      fontScale={info.screenInfo.fontScale}
      link={view.effortId ? createURL(`/checkin/${view.effortId}`) : null}
    />
  );
  return view.theme === 'system' ? { light: draw('light'), dark: draw('dark') } : draw(view.theme);
}

/** Redraws every placed widget. Does nothing when there is none. */
export async function refreshWidget(): Promise<void> {
  const view = await readWidgetView();
  await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: info => drawWidget(view, info) });
}
