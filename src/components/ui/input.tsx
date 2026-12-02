import * as React from "react";
import { cn } from "@/lib/utils";
import { PasswordInput } from "./password-input";

export const inputClass =
  "flex h-11 w-full rounded-xl border border-input bg-card px-3.5 py-1 text-sm transition-[border-color,box-shadow] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground/80 hover:border-foreground/25 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50";

// Password fields get a show/hide button.
const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...props }, ref) =>
  type === "password" ? (
    <PasswordInput inputClassName={cn(inputClass, className)} ref={ref} {...props} />
  ) : (
    <input type={type} className={cn(inputClass, className)} ref={ref} {...props} />
  ),
);
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea className={cn(inputClass, "min-h-[96px] h-auto py-2.5", className)} ref={ref} {...props} />
));
Textarea.displayName = "Textarea";

const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <select className={cn(inputClass, "cursor-pointer pr-8", className)} ref={ref} {...props}>{children}</select>
));
NativeSelect.displayName = "NativeSelect";

const Checkbox = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">>(({ className, ...props }, ref) => (
  <input type="checkbox" ref={ref} className={cn("h-4 w-4 rounded border-input accent-[hsl(var(--primary))]", className)} {...props} />
));
Checkbox.displayName = "Checkbox";

export { Input, Textarea, NativeSelect, Checkbox };
