"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { api } from "@/utils/trpc/api";
import { QueryError } from "./query-error";

export function CategoryPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const categories = api.categories.getCategories.useQuery();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Category</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm"
        disabled={categories.isPending}
      >
        <option value="">All categories</option>
        {categories.data?.map((category) => (
          <option key={category.id} value={category.slug}>
            {category.name}
          </option>
        ))}
      </select>
      {categories.isError && (
        <QueryError
          message="Couldn't load categories."
          retry={() => void categories.refetch()}
        />
      )}
    </div>
  );
}
