/**
 * Build the product-list query param for one or more product categories.
 *
 * An empty list produces no param, so the product list comes back unfiltered.
 * The backend enforces a node's own restrictions on submit — this only keeps the
 * picker short.
 *
 * @param {Array<number>} categoryIds category ids to narrow the list to
 * @returns {Object} `{ category_id: "1,2" }`, or `{}` when nothing is selected
 */
export const categoryQueryParam = (categoryIds) => (
    categoryIds?.length > 0 ? { category_id: categoryIds.join(",") } : {}
);

/**
 * Keep only the business nodes that can stock `categoryId`.
 *
 * A node with no `stockableCategories` is unrestricted, so it is always kept.
 * With no category selected the list is returned untouched.
 *
 * @param {Array<Object>} nodes rows from a node-list endpoint
 * @param {number|string} categoryId the selected category, or a falsy value for "any"
 * @param {Function} pick reads the `stockableCategories` array out of one row —
 *        the shape differs per endpoint (`node.stockableCategories` vs
 *        `node.businessNode.stockableCategories`)
 * @returns {Array<Object>}
 */
export const filterNodesByCategory = (nodes, categoryId, pick = (node) => node?.stockableCategories) => {
    if (!categoryId || !Array.isArray(nodes)) return nodes;

    return nodes.filter(node => {
        const categories = pick(node) ?? [];
        return categories.length === 0 || categories.some(cat => cat.id === Number(categoryId));
    });
};
