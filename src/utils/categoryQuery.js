/**
 * Build the product-list query param for a node's stockable product categories.
 *
 * A business node with no categories is unrestricted, so an empty list produces no
 * param and the product list comes back unfiltered. The backend enforces the same
 * rule on submit — this only keeps the picker short.
 *
 * @param {Array<number>} categoryIds ids from a node's `stockableCategories`
 * @returns {Object} `{ category_id: "1,2" }`, or `{}` when unrestricted
 */
export const categoryQueryParam = (categoryIds) => (
    categoryIds?.length > 0 ? { category_id: categoryIds.join(",") } : {}
);

/**
 * Human readable list of a node's stockable categories, for read-only display.
 *
 * @param {Array<{id: number, name: string}>} categories a node's `stockableCategories`
 * @param {string} emptyLabel shown when the node is unrestricted
 * @returns {string}
 */
export const categoryNameList = (categories, emptyLabel = "All categories") => (
    categories?.length > 0 ? categories.map(cat => cat.name).join(", ") : emptyLabel
);
