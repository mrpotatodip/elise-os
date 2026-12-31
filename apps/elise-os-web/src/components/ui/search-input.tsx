import { X } from "lucide-react";

import { cn } from "#/lib/cn";

import { Input, type InputProps } from "./input.tsx";

export type SearchInputProps = Omit<InputProps, "value" | "onChange" | "type" | "className"> & {
  readonly className?: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
};

// -----
// A search box whose clear button a finger can press.
// -----
export function SearchInput({ value, onValueChange, className, ...props }: SearchInputProps) {
  return (
    <span className={cn("relative block", className)}>
      <Input
        type="search"
        className={cn("[&::-webkit-search-cancel-button]:appearance-none", value !== "" && "pr-12")}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        {...props}
      />
      {value === "" ? null : (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => onValueChange("")}
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </span>
  );
}
