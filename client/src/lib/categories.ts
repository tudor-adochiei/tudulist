import type { Category } from "../../../shared/types.ts";

/** A soft label with the name or a title in it. */
export const CATEGORY_COLOURS: Record<Category, string> = {
  Work: "bg-work-soft text-work",
  Personal: "bg-personal-soft text-personal",
  Shopping: "bg-shopping-soft text-shopping",
};

/** A dot has no text in it, so it needs the full colour to be seen. */
export const CATEGORY_DOTS: Record<Category, string> = {
  Work: "bg-work",
  Personal: "bg-personal",
  Shopping: "bg-shopping",
};
