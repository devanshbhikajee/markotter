import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons';
import s from './App.module.css';

type Option = { value: string; label: string; detail?: string };
export function Picker({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(0);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, height: 220 });
  const current = options.find((option) => option.value === value) ?? options[0];
  const reveal = () => {
    const rect = trigger.current!.getBoundingClientRect();
    const height = Math.min(240, options.length * 48 + 12);
    const below = innerHeight - rect.bottom - 10;
    const above = rect.top - 10;
    const useBelow = below >= height || below >= above;
    const available = Math.max(60, Math.min(height, useBelow ? below : above));
    setPosition({
      left: rect.left,
      top: useBelow ? rect.bottom + 6 : Math.max(6, rect.top - available - 6),
      width: rect.width,
      height: available,
    });
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    setOpen(true);
  };
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !list.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const close = (event: Event) => {
      if (!list.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [open]);
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector(`[id="${CSS.escape(listId)}-${active}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);
  return (
    <>
      <button
        ref={trigger}
        id={id}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={s.pickerTrigger}
        onClick={() => (open ? setOpen(false) : reveal())}
        onBlur={(event) => {
          if (!list.current?.contains(event.relatedTarget as Node)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            if (!open) reveal();
            else
              setActive(
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? options.length - 1
                    : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) %
                      options.length,
              );
          } else if (['Enter', ' '].includes(event.key) && open) {
            event.preventDefault();
            choose(options[active]!.value);
          } else if (event.key === 'Tab') setOpen(false);
          else if (event.key.length === 1 && event.key !== ' ') {
            const index = options.findIndex((option) =>
              option.label.toLowerCase().startsWith(event.key.toLowerCase()),
            );
            if (index >= 0) {
              if (!open) reveal();
              setActive(index);
            }
          }
        }}
      >
        <span>{current?.label}</span>
        <Icon name="chevron" size={15} />
      </button>
      {open &&
        createPortal(
          <div
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            className={s.pickerMenu}
            style={{
              left: position.left,
              top: position.top,
              width: position.width,
              maxHeight: position.height,
            }}
          >
            {options.map((option, index) => (
              <div
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={option.value === value}
                data-active={index === active}
                className={s.pickerOption}
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(option.value)}
              >
                <span>
                  <strong>{option.label}</strong>
                  {option.detail && <small>{option.detail}</small>}
                </span>
                {option.value === value && <Icon name="check" size={15} />}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
