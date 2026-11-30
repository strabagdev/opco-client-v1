import { APP_SHELL_DESKTOP_GUTTER, APP_SHELL_HORIZONTAL_GUTTER, APP_SHELL_WIDE_BREAKPOINT, getDesktopSidebarWidth } from "../../../lib/app-shell-layout";

/** Geometry only. A sidebar must not turn a tablet into two narrow columns. */
export function attendanceWorkspaceLayout(viewportWidth: number) {
  const gutter = viewportWidth >= APP_SHELL_WIDE_BREAKPOINT ? APP_SHELL_DESKTOP_GUTTER : APP_SHELL_HORIZONTAL_GUTTER;
  const available = Math.max(0, viewportWidth - getDesktopSidebarWidth(viewportWidth) - gutter * 2);
  return { parallel: available >= 936, compactRecords: viewportWidth < 700 };
}
