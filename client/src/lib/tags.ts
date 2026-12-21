import { TAG_MAX_LENGTH } from "../../../shared/types.ts";

/** Reads "school, #exam" or "#school #exam" as ["school", "exam"]: the # is only how the list draws a tag. */
export function parseTags(text: string): string[] {
  const tags = text.split(/,|\s#/).map((tag) => tag.trim().replace(/^#+\s*/, ""));
  return [...new Set(tags.filter((tag) => tag !== ""))];
}

export function tagsProblem(tags: string[]): string | null {
  const long = tags.find((tag) => tag.length > TAG_MAX_LENGTH);
  return long ? `The tag "${long}" is longer than ${TAG_MAX_LENGTH} characters.` : null;
}
