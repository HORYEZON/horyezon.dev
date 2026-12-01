/**
 * components/lists/ListDateFilter.tsx — the date range on a public list
 * (/log, /work/<slug>/releases), kept in the address.
 *
 * Picking a day goes to the same page with ?from= / ?to= changed and the
 * page number reset, so the server renders the filtered list and the
 * address can be shared.
 */
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { listHref } from "@/lib/content/paging";
import { cn } from "@/lib/utils";

type ListDateFilterProps = {
  path: string;
  /** The list's current state (product, per, from, to…), as in its address. */
  current: Record<string, string | number | null>;
  className?: string;
};

export function ListDateFilter({ path, current, className }: ListDateFilterProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <DateRangeFilter
      from={typeof current.from === "string" ? current.from : null}
      to={typeof current.to === "string" ? current.to : null}
      onChange={({ from, to }) =>
        startTransition(() =>
          router.push(listHref(path, current, { from, to, page: null }), { scroll: false })
        )
      }
      // 16px on phones: iOS zooms into anything smaller when it's tapped.
      fieldClassName="text-base sm:text-sm"
      className={cn(pending && "opacity-70", className)}
    />
  );
}
