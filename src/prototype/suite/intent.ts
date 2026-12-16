/**
 * "New" from the top bar opens a page and asks it to start its create form straight away.
 * The page takes the request once, when it has loaded and knows whether this person may create there.
 */
let pending: string | null = null;
export const requestCreate = (target: string) => { pending = target; };
export const takeCreate = (target: string) => { if (pending !== target) return false; pending = null; return true; };
