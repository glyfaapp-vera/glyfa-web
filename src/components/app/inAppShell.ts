import { createContext, useContext } from 'react';

/** true for pages inside the app shell (header and sidebar), which use the Sprint 2 page sizes */
export const InAppShellContext = createContext(false);

export const useInAppShell = () => useContext(InAppShellContext);
