"use client";

import * as React from "react";
import { useMemo } from "react";
import { ChevronDownIcon } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  label: string;
  value?: string;
  onChange: (date?: Date) => void;
};

export function DatePicker({ label, value, onChange }: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const selectedDate = useMemo(
    () => (value ? new Date(value) : undefined),
    [value],
  );
  const [month, setMonth] = React.useState<Date | undefined>(selectedDate);

  React.useEffect(() => {
    setMonth(selectedDate);
  }, [selectedDate]);

  return (
    <div className="flex min-w-[200px] flex-col gap-1">
      <Label htmlFor={label} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={label}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "w-full justify-between font-normal",
          )}
        >
          {selectedDate ? selectedDate.toLocaleDateString() : "Select date"}
          <ChevronDownIcon />
        </PopoverTrigger>
        <PopoverContent className="w-auto overflow-hidden p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            captionLayout="dropdown"
            month={month}
            onMonthChange={setMonth}
            onSelect={(nextDate) => {
              onChange(nextDate);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
