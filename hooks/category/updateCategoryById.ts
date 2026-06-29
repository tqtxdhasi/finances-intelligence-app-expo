import { CreateCategoryDTO } from "@/types/data";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";
import { CATEGORIES_QUERY_KEY } from "./getAllCategories";

export async function updateCategoryById(
  id: string,
  data: CreateCategoryDTO,
): Promise<void> {
  await executeQuery(
    `UPDATE categories SET name = ?, parent_id = ?, level = ? WHERE id = ?`,
    [data.name, data.parentId || null, null, id],
  );
}

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateCategoryDTO }) =>
      updateCategoryById(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
    },
  });
};
