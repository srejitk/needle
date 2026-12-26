import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { drawWidget, readWidgetView } from './widget';

// Android asks for a drawing when the widget is placed or resized, and about once an hour. Needle
// may not be open then. If reading fails, the widget keeps what it showed.
registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, renderWidget }) => {
  if (widgetAction === 'WIDGET_DELETED') return;
  renderWidget(drawWidget(await readWidgetView(), widgetInfo));
});
