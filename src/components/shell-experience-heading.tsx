import { createContext, useContext, type ReactNode } from "react";

const ShellHeading = createContext(false);

/** Presentation only. The provider stays above the same Stack at every width. */
export function ShellExperienceHeadingProvider({ children }: { children: ReactNode }) {
  return <ShellHeading.Provider value>{children}</ShellHeading.Provider>;
}

/** Standalone renderers retain their heading; the application shell owns it once. */
export function ExperienceHeading({ children }: { children: ReactNode }) {
  return useContext(ShellHeading) ? null : children;
}
