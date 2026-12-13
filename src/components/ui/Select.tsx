"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
  readonly disabled?: boolean;
}

export interface SelectProps {
  readonly id?: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly ariaLabel?: string;
  readonly ariaDescribedBy?: string;
  readonly className?: string;
}

function findEnabledIndex(
  options: readonly SelectOption[],
  startIndex: number,
  step: 1 | -1
): number {
  if (options.length === 0) return -1;
  let index = startIndex;
  for (let count = 0; count < options.length; count += 1) {
    if (index < 0) index = options.length - 1;
    if (index >= options.length) index = 0;
    if (!options[index]?.disabled) return index;
    index += step;
  }
  return -1;
}

export function Select({
  id,
  value,
  options,
  onChange,
  placeholder = "Selecciona una opción",
  disabled = false,
  ariaLabel,
  ariaDescribedBy,
  className,
}: SelectProps) {
  const generatedId = useId();
  const triggerId = id ?? `select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = useMemo(
    () => options.findIndex((option) => option.value === value),
    [options, value]
  );

  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleEscape, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, isOpen]);

  function openMenu(initialIndex?: number) {
    if (disabled || options.length === 0) return;
    const targetIndex =
      typeof initialIndex === "number" && initialIndex >= 0
        ? initialIndex
        : selectedIndex >= 0 && !options[selectedIndex]?.disabled
          ? selectedIndex
          : findEnabledIndex(options, 0, 1);
    setHighlightedIndex(targetIndex);
    setIsOpen(true);
  }

  function selectOptionAt(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    if (!isOpen) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        const fallbackIndex =
          event.key === "ArrowUp"
            ? findEnabledIndex(options, options.length - 1, -1)
            : selectedIndex >= 0
              ? selectedIndex
              : findEnabledIndex(options, 0, 1);
        openMenu(fallbackIndex);
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        const next = findEnabledIndex(
          options,
          highlightedIndex < 0 ? 0 : highlightedIndex + 1,
          1
        );
        if (next >= 0) setHighlightedIndex(next);
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        const prev = findEnabledIndex(
          options,
          highlightedIndex < 0 ? options.length - 1 : highlightedIndex - 1,
          -1
        );
        if (prev >= 0) setHighlightedIndex(prev);
        break;
      }
      case "Home": {
        event.preventDefault();
        const first = findEnabledIndex(options, 0, 1);
        if (first >= 0) setHighlightedIndex(first);
        break;
      }
      case "End": {
        event.preventDefault();
        const last = findEnabledIndex(options, options.length - 1, -1);
        if (last >= 0) setHighlightedIndex(last);
        break;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        if (highlightedIndex >= 0) {
          selectOptionAt(highlightedIndex);
        } else {
          setIsOpen(false);
        }
        break;
      }
      case "Tab": {
        setIsOpen(false);
        break;
      }
      default:
        break;
    }
  }

  const activeOptionId =
    isOpen && highlightedIndex >= 0
      ? `${triggerId}-option-${highlightedIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3.5 py-2 text-left text-sm font-medium text-ink shadow-[0_1px_2px_rgba(187,2,38,0.04)]",
          "transition-[border-color,background-color,box-shadow] duration-150 ease-confia",
          "hover:bg-surface-muted/40 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15 focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:bg-canvas-subtle disabled:text-muted",
          isOpen
            ? "border-primary/50 ring-2 ring-primary/15 hover:border-primary/50"
            : "border-line hover:border-line-strong"
        )}
      >
        <span className={cn("min-w-0 truncate", !selectedOption && "text-muted")}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform duration-150 ease-confia",
            isOpen ? "rotate-180 text-primary" : "text-muted"
          )}
          strokeWidth={1.6}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-labelledby={ariaLabel ? undefined : triggerId}
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-line bg-surface/98 p-1.5 shadow-pop backdrop-blur-md"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isHighlighted = index === highlightedIndex;
              const optionId = `${triggerId}-option-${index}`;

              return (
                <li key={option.value} role="none">
                  <button
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    id={optionId}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    onMouseEnter={() => {
                      if (!option.disabled) setHighlightedIndex(index);
                    }}
                    onClick={() => selectOptionAt(index)}
                    className={cn(
                      "flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-100",
                      isSelected
                        ? "bg-primary-soft font-semibold text-primary-hover"
                        : isHighlighted
                          ? "bg-surface-muted text-ink"
                          : "text-ink hover:bg-surface-muted",
                      option.disabled && "cursor-not-allowed opacity-45"
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.description ? (
                        <span className="mt-0.5 block text-xs font-normal text-muted">
                          {option.description}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-primary"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
