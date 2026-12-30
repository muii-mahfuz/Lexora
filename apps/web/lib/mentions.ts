interface Named { id: string; name: string }

const inWord = /[\p{L}\p{M}\p{N}]/u;

/** Cuts a note into plain text and the people named in it with an @. A longer name wins over a shorter one inside it. */
export function splitMentions<T extends Named>(body: string, people: readonly T[]): Array<{ text: string; person?: T }> {
  const longest = [...people].sort((a, b) => b.name.length - a.name.length);
  const parts: Array<{ text: string; person?: T }> = [];
  let from = 0;
  for (let at = body.indexOf('@'); at !== -1; at = body.indexOf('@', at + 1)) {
    if (at > 0 && inWord.test(body[at - 1]!)) continue; // An email address.
    const person = longest.find(({ name }) => body.startsWith(name, at + 1) && !inWord.test(body[at + 1 + name.length] ?? ''));
    if (!person) continue;
    if (at > from) parts.push({ text: body.slice(from, at) });
    from = at + 1 + person.name.length;
    parts.push({ text: body.slice(at, from), person });
  }
  if (from < body.length) parts.push({ text: body.slice(from) });
  return parts;
}

/** Who to tell. Two people with the same name are both told, because the text cannot tell them apart. */
export function mentionedIds(body: string, people: readonly Named[]): string[] {
  const names = new Set(splitMentions(body, people).map((part) => part.person?.name));
  return people.filter((person) => names.has(person.name)).map((person) => person.id);
}

/** The name being typed after an @, right before the cursor, and the people it could be. */
export function findMention<T extends Named>(text: string, cursor: number, people: readonly T[]): { start: number; options: T[] } | null {
  const typed = /(?:^|[\s(])@((?!\s)[^\n@]{0,60})$/u.exec(text.slice(0, cursor))?.[1];
  if (typed === undefined) return null;
  const query = typed.toLowerCase();
  const options = people.filter(({ name }) => name.toLowerCase().includes(query)
    || (query.length > 0 && !query.endsWith(' ') && name.toLowerCase().split(/\s+/u).some((word) => word.startsWith(query))));
  // The name is complete once a space or anything else follows it.
  return options.length > 0 ? { start: cursor - typed.length - 1, options } : null;
}
