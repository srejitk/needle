import type { Area, AreaId, ThemeChoice } from '../db/types';
import { areaMarks, nowState, sortEffortsByArea, type EffortMark, type NowInput } from './now';

/** What the home screen widget says. */
export interface WidgetView {
  /** The area of the effort on show; null when there is none. */
  area: { id: AreaId; name: string } | null;
  /** Its check-in opens when the widget is tapped; null opens Needle. */
  effortId: string | null;
  /** The shortest true wording. */
  text: string;
  /** The wording Now uses, for when there is room. */
  longText: string;
  /** Each area in order, as on Now's hairline. Empty before the first run is done. */
  marks: { id: AreaId; mark: EffortMark }[];
  theme: ThemeChoice;
}

interface WidgetInput extends NowInput {
  areas: Area[];
  onboarded: boolean;
  theme: ThemeChoice;
}

/** The same decision as Now, worded for a small space. */
export function widgetView({ areas, onboarded, theme, ...input }: WidgetInput): WidgetView {
  const say = (text: string, longText = text) => ({ area: null, effortId: null, text, longText });
  if (!onboarded) return { ...say('Needle is ready when you are.'), marks: [], theme };

  const efforts = sortEffortsByArea(input.efforts, areas.map(a => a.id));
  const state = nowState({ ...input, efforts });
  const effort = 'effort' in state ? state.effort : null;
  const byArea = areaMarks(efforts, input.todaysCheckins, effort?.id ?? null);
  const marks = areas.map(a => ({ id: a.id, mark: byArea[a.id] }));
  switch (state.kind) {
    case 'noEfforts':
      return { ...say('Nothing to move yet.'), marks, theme };
    case 'allMoved':
      return { ...say(state.headline, `${state.headline} ${state.subline}`), marks, theme };
    case 'letBe':
      return { ...say(state.headline), marks, theme };
    case 'late':
    case 'now': {
      const area = areas.find(a => a.id === state.effort.areaId);
      return {
        area: area ? { id: area.id, name: area.name } : null,
        effortId: state.effort.id,
        text: state.effort.smallestText,
        longText: state.sentence,
        marks,
        theme,
      };
    }
  }
}

export const WIDGET_PADDING = 18;
const LABEL_HEIGHT = 20;
const LABEL_GAP = 8;
const MARKS_HEIGHT = 18;
const MARKS_GAP = 14;
/** The widths of Fraunces Light, averaged over ordinary sentences, with room for lines that break early. */
const CHAR_WIDTH = 0.54;

interface Space {
  /** In dp. */
  width: number;
  height: number;
  /** The phone's text size setting. */
  fontScale: number;
}

export interface WidgetFit {
  text: string;
  fontSize: number;
  lineHeight: number;
  maxLines: number;
  /** Whether the area's name is on show. A screen reader hears it either way. */
  showArea: boolean;
  showMarks: boolean;
}

/** How many lines a text takes when it breaks between words. */
function linesOf(text: string, perLine: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    if (used > 0 && used + 1 + word.length > perLine) {
      lines++;
      used = 0;
    }
    used += (used > 0 ? 1 : 0) + word.length;
    // A word longer than the line breaks inside.
    while (used > perLine) {
      lines++;
      used -= perLine;
    }
  }
  return lines;
}

/**
 * Chooses the wording and size for the space: Now's sentence if it fits, else the short one. The
 * marks give way first, then the area's name, and only the smallest type may cut a sentence off.
 */
export function fitWidget(view: Pick<WidgetView, 'text' | 'longText' | 'area' | 'marks'>, space: Space): WidgetFit {
  const width = Math.max(1, space.width - WIDGET_PADDING * 2);
  const height = space.height - WIDGET_PADDING * 2;
  const label = LABEL_HEIGHT * space.fontScale + LABEL_GAP;
  const marks = MARKS_HEIGHT + MARKS_GAP;

  const fit = (text: string, fontSize: number, showArea: boolean, showMarks: boolean): WidgetFit & { fits: boolean } => {
    const lineHeight = Math.round(fontSize * 1.32);
    const room = height - (showArea ? label : 0) - (showMarks ? marks : 0);
    const lines = Math.floor(room / (lineHeight * space.fontScale));
    const perLine = Math.max(1, Math.floor(width / (fontSize * space.fontScale * CHAR_WIDTH)));
    const fits = linesOf(text, perLine) <= lines;
    return { text, fontSize, lineHeight, maxLines: Math.max(1, lines), showArea, showMarks, fits };
  };

  // With large text on, a smaller size still draws larger than the smallest does for everyone else.
  const smallest = Math.max(12, Math.round(16 / space.fontScale));
  const hasArea = view.area !== null;
  const hasMarks = view.marks.length > 0;
  const layouts: [showArea: boolean, showMarks: boolean][] = [];
  if (hasMarks) layouts.push([hasArea, true]);
  if (hasArea) layouts.push([true, false]);
  layouts.push([false, false]);
  for (const [showArea, showMarks] of layouts) {
    for (const [text, size] of [
      [view.longText, 22],
      [view.longText, 19],
      [view.text, 22],
      [view.text, 19],
      [view.text, smallest],
    ] as const) {
      const { fits, ...found } = fit(text, size, showArea, showMarks);
      if (fits) return found;
    }
  }
  const { fits: _, ...last } = fit(view.text, smallest, false, false);
  return last;
}
