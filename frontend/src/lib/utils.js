import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

/** Date or ISO string -> value for <input type="datetime-local"> in the user's timezone. */
export function toLocalInput(value) {
  const d = new Date(value);
  return isNaN(d) ? '' : new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
