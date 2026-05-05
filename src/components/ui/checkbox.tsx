"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onCheckedChange?: (checked: boolean) => void;
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, onCheckedChange, onChange, ...props }, ref) => {
    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
      onChange?.(e);
      onCheckedChange?.(e.target.checked);
    }

    return (
      <label 
        className="relative inline-flex cursor-pointer" 
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          ref={ref}
          className="sr-only peer"
          checked={props.checked}
          onChange={handleChange}
          {...props}
        />
        <div
          className={cn(
            "w-4 h-4 rounded border border-border bg-background peer-checked:bg-accent peer-checked:border-accent transition-colors flex items-center justify-center",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 peer-focus-visible:ring-offset-1",
            className
          )}
          aria-hidden="true"
        >
          <Check className="w-3 h-3 text-[#1A1A1A] opacity-0 peer-checked:opacity-100 transition-opacity" />
        </div>
      </label>
    );
  }
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
