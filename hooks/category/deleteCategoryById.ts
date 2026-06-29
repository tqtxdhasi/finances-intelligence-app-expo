import { useMutation, useQueryClient } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";
import { CATEGORIES_QUERY_KEY } from "./getAllCategories";

export async function deleteCategoryById(id: string): Promise<void> {
  // Cascade delete will handle subcategories if foreign keys are set
  await executeQuery("DELETE FROM categories WHERE id = ?", [id]);
}

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCategoryById,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
    },
  });
};
