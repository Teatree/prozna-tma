"use client";

import { useCallback, useEffect, useState } from "react";
import type { RangeFilters } from "@/hooks/useEvents";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/DatePicker";

interface EventFiltersProps {
  rangeFilters: RangeFilters;
  search: string;
  onApplyFilters: (filters: RangeFilters, search: string) => void;
}

export default function EventFilters({
  rangeFilters,
  search,
  onApplyFilters,
}: EventFiltersProps) {
  const [searchInput, setSearchInput] = useState(search);
  const [draftRanges, setDraftRanges] = useState(rangeFilters);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    setDraftRanges(rangeFilters);
  }, [rangeFilters]);

  const handleSearchSubmit = useCallback(() => {
    onApplyFilters(draftRanges, searchInput.trim());
  }, [onApplyFilters, draftRanges, searchInput]);

  const handleReset = useCallback(() => {
    const clearedFilters: RangeFilters = {
      liquidityMin: undefined,
      liquidityMax: undefined,
      volumeMin: undefined,
      volumeMax: undefined,
      startDateMin: undefined,
      startDateMax: undefined,
      endDateMin: undefined,
      endDateMax: undefined,
    };

    setSearchInput("");
    setDraftRanges(clearedFilters);
    onApplyFilters(clearedFilters, "");
  }, [onApplyFilters]);

  const hasAppliedFilters =
    !!search.trim() ||
    Object.values(rangeFilters).some(
      (value) => value !== undefined && value !== null && value !== ""
    );

  const formatLocalDate = (value: Date) => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const handleDateChange = useCallback(
    (key: keyof RangeFilters, date?: Date) => {
      const nextValue = date ? formatLocalDate(date) : undefined;

      setDraftRanges((prev) => ({
        ...prev,
        [key]: nextValue,
      }));
    },
    []
  );

  return (
    <Card className="mb-6">
      <CardContent className="px-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex w-full min-w-[220px] flex-1 flex-col gap-1 sm:w-auto">
              <Label className="text-xs text-muted-foreground">Search</Label>
              <div className="flex w-full items-center gap-2">
                <Input
                  type="text"
                  placeholder="Search events..."
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
                <Button type="button" onClick={handleSearchSubmit}>
                  Search events
                </Button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <DatePicker
              label="Start Date From"
              value={draftRanges.startDateMin}
              onChange={(date: Date | undefined) =>
                handleDateChange("startDateMin", date)
              }
            />
            <DatePicker
              label="Start Date To"
              value={draftRanges.startDateMax}
              onChange={(date: Date | undefined) =>
                handleDateChange("startDateMax", date)
              }
            />
            <DatePicker
              label="End Date From"
              value={draftRanges.endDateMin}
              onChange={(date: Date | undefined) =>
                handleDateChange("endDateMin", date)
              }
            />
            <DatePicker
              label="End Date To"
              value={draftRanges.endDateMax}
              onChange={(date: Date | undefined) =>
                handleDateChange("endDateMax", date)
              }
            />
            <div className="flex items-center gap-2">
              <Button type="button" onClick={handleSearchSubmit}>
                Filter
              </Button>
              <Button
                variant="outline"
                type="button"
                onClick={handleReset}
                disabled={!hasAppliedFilters}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
