"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

const EMPTY_OPTION = "__logixa_empty_option__";
type OptionProps = { value?: string; disabled?: boolean; children?: React.ReactNode };

/** A themed select that keeps the familiar <option> API while rendering a styled menu. */
export const ThemedSelect = React.forwardRef<HTMLButtonElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, value, defaultValue, onChange, onBlur, name, disabled, required, id, form, "aria-label": ariaLabel, title }, ref) => {
    const options = React.Children.toArray(children).flatMap((child) => {
      if (!React.isValidElement<OptionProps>(child) || child.type !== "option") return [];
      const label = child.props.children;
      const optionValue = child.props.value ?? (typeof label === "string" ? label : "");
      return [{ value: optionValue, label, disabled: child.props.disabled }];
    });
    const [internalValue, setInternalValue] = React.useState(String(defaultValue ?? options[0]?.value ?? ""));
    const selectedValue = value === undefined ? internalValue : String(value ?? "");
    const selected = (v: string) => v === "" ? EMPTY_OPTION : v;
    const emit = (nextValue: string) => {
      const next = nextValue === EMPTY_OPTION ? "" : nextValue;
      if (value === undefined) setInternalValue(next);
      const target = { name: name ?? "", value: next };
      onChange?.({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
    };
    const blur = () => {
      const target = { name: name ?? "", value: selectedValue };
      onBlur?.({ target, currentTarget: target } as unknown as React.FocusEvent<HTMLSelectElement>);
    };

    return (
      <SelectPrimitive.Root value={selected(selectedValue)} onValueChange={emit} onOpenChange={(open) => { if (!open) blur(); }} disabled={disabled} required={required}>
        {name && <input type="hidden" name={name} value={selectedValue} form={form} disabled={disabled} />}
        <SelectPrimitive.Trigger
          ref={ref}
          id={id}
          value={selectedValue}
          aria-label={ariaLabel}
          title={title}
          aria-required={required}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 py-1 text-left text-sm text-foreground shadow-sm outline-none transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <span className="min-w-0 truncate"><SelectPrimitive.Value /></span>
          <SelectPrimitive.Icon asChild><ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" /></SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="z-[100] max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl shadow-black/15"
          >
            <SelectPrimitive.ScrollUpButton className="flex h-7 cursor-default items-center justify-center text-muted-foreground"><ChevronUp className="h-4 w-4" /></SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="max-h-[min(19rem,var(--radix-select-content-available-height))] overflow-y-auto">
              {options.map((option, index) => (
                <SelectPrimitive.Item
                  key={`${option.value}-${index}`}
                  value={selected(option.value)}
                  disabled={option.disabled}
                  className="relative flex min-h-9 cursor-pointer select-none items-center rounded-lg py-2 pl-3 pr-9 text-sm outline-none transition-colors focus:bg-primary/10 focus:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[state=checked]:bg-primary/10 data-[state=checked]:font-medium data-[state=checked]:text-primary"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center"><Check className="h-4 w-4" /></SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex h-7 cursor-default items-center justify-center text-muted-foreground"><ChevronDown className="h-4 w-4" /></SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    );
  },
);
ThemedSelect.displayName = "ThemedSelect";
