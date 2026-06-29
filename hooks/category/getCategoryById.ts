import { Category } from "@/types/data";
import { useQuery } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";
import { CATEGORIES_QUERY_KEY } from "./getAllCategories";

const CATEGORY_QUERY_KEY = (id: string) =>
  [...CATEGORIES_QUERY_KEY, id] as const;

async function getCategoryById(id: string): Promise<Category | null> {
  const rows = await executeQuery("SELECT * FROM categories WHERE id = ?", [
    id,
  ]);
  if (!rows || rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    taxonomy_id: row.taxonomy_id,
    name: row.name,
    parent_id: row.parent_id,
    level: row.level,
    created_at: row.created_at,
  };
}

export const useCategoryById = (id: string | undefined) => {
  return useQuery({
    queryKey: CATEGORY_QUERY_KEY(id || ""),
    queryFn: () => getCategoryById(id!),
    enabled: !!id,
  });
};
