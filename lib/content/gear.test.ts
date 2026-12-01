import { describe, expect, it } from "vitest";
import { builtInGear } from "@/content/gear";
import { toFormValues } from "@/lib/admin/form-values";
import { getResource } from "@/lib/admin/resources";
import { inputSchema } from "@/lib/admin/schema";
import { GEAR_CATEGORIES, groupGear } from "./labels";

const gear = getResource("gear")!;
const valid = (row: Record<string, unknown>) => inputSchema(gear).safeParse(toFormValues(gear, row));

describe("Gear & workspace", () => {
  it("ships built-in items the admin form accepts, the unknown ones as drafts", () => {
    for (const item of builtInGear) expect(valid(item).success).toBe(true);
    expect(builtInGear.filter((item) => item.published).map((item) => item.name)).toEqual(["MacBook Pro (M5)"]);
  });

  it("takes only a real link for the shop, and a known heading", () => {
    const [macbook] = builtInGear;
    expect(valid({ ...macbook, shopUrl: "https://shop.example/macbook", shopName: "A shop" }).success).toBe(true);
    expect(valid({ ...macbook, shopUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(valid({ ...macbook, category: "Snacks" }).success).toBe(false);
  });

  it("lists headings in their set order, unknown ones last, each group in its own order", () => {
    const items = [
      { id: "a", category: "Input" },
      { id: "b", category: "Computer" },
      { id: "c", category: "Something new" },
      { id: "d", category: "Input" },
    ];
    expect(groupGear(items).map((group) => [group.category, group.items.map((item) => item.id)])).toEqual([
      ["Computer", ["b"]],
      ["Input", ["a", "d"]],
      ["Something new", ["c"]],
    ]);
    expect(GEAR_CATEGORIES[0]).toBe("Computer");
  });
});
