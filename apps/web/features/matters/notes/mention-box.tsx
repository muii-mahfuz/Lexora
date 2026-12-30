'use client';

import { AtSign } from 'lucide-react';
import { useId, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react';

import { Button } from '../../../components/ui/button';
import { Textarea } from '../../../components/ui/field';
import type { Person } from '../../../lib/api/tasks-api';
import { cn } from '../../../lib/cn';
import { initials } from '../../../lib/format';
import { findMention } from '../../../lib/mentions';

const SHOWN = 6;

/** A text box that offers names after an @. Arrow keys choose, Enter or Tab takes the name, Escape closes the list. */
export function MentionBox({ value, onValue, people, ...props }: { value: string; onValue: (value: string) => void; people: Person[] } & Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'ref'>) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const found = cursor === null ? null : findMention(value, cursor, people);
  const options = found?.options.slice(0, SHOWN) ?? [];
  const open = options.length > 0;
  const chosen = Math.min(active, options.length - 1);

  function look(next: number | null) {
    setCursor(next);
    setActive(0);
  }
  function write(text: string, at: number) {
    onValue(text);
    // The cursor moves once the new text is in the box.
    requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(at, at); });
  }
  function take(person: Person) {
    if (!found || cursor === null) return;
    const name = `@${person.name} `;
    write(value.slice(0, found.start) + name + value.slice(cursor).replace(/^ /u, ''), found.start + name.length);
    look(null);
  }
  function start() {
    const at = box.current?.selectionStart ?? value.length;
    const sign = at > 0 && !/\s/u.test(value[at - 1]!) ? ' @' : '@';
    write(value.slice(0, at) + sign + value.slice(at), at + sign.length);
    look(at + sign.length);
  }
  function onKeyDown(event: KeyboardEvent) {
    if (!open || event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown') setActive((chosen + 1) % options.length);
    else if (event.key === 'ArrowUp') setActive((chosen + options.length - 1) % options.length);
    else if (event.key === 'Enter' || event.key === 'Tab') take(options[chosen]!);
    else if (event.key === 'Escape') look(null);
    else return;
    event.preventDefault();
  }

  return (
    <div className="grid justify-items-start gap-1.5">
      <div className="relative w-full">
        <Textarea {...props} ref={box} value={value} data-keeps-escape={open || undefined}
          aria-autocomplete="list" aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open ? `${id}-${chosen}` : undefined}
          onChange={(event) => { onValue(event.target.value); look(event.target.selectionStart); }}
          onClick={(event) => look(event.currentTarget.selectionStart)}
          onKeyDown={onKeyDown} onKeyUp={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') look(event.currentTarget.selectionStart); }}
          onBlur={() => look(null)} />
        {open && (
          <ul id={`${id}-list`} role="listbox" aria-label="People you can mention" className="absolute inset-x-0 top-full z-20 mt-1 max-w-96 overflow-hidden rounded-lg border bg-raised p-1 shadow-lift">
            {options.map((person, index) => (
              // A press must not take the focus out of the text.
              <li key={person.id} id={`${id}-${index}`} role="option" aria-selected={index === chosen} onPointerDown={(event) => event.preventDefault()} onClick={() => take(person)}
                className={cn('flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2.5 text-sm hover:bg-tint max-md:min-h-11', index === chosen && 'bg-tint')}>
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-sunken text-xs font-[600] text-primary">{initials(person.name)}</span>{person.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      <span role="status" className="sr-only">{open ? `${options.length === 1 ? '1 person' : `${options.length} people`}. ${options[chosen]!.name}. Press Enter to mention.` : ''}</span>
      {people.length > 0 && <Button size="sm" variant="ghost" className="-ml-2" onPointerDown={(event) => event.preventDefault()} onClick={start}><AtSign /> Mention someone</Button>}
    </div>
  );
}
