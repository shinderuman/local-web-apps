const KINDLE_URL_PATTERN = /^https?:\/\/read\.amazon\.co\.jp\//;

((root, factory) => {
    const isKindleUrl = (url) => KINDLE_URL_PATTERN.test(url);

    const hasSynopsis = (item) =>
        Array.isArray(item.synopsis) && item.synopsis.length > 0;

    const isTrashSelected = (windowId, trashWindowId) =>
        windowId === trashWindowId;

    const filterItemsByWindowId = (items, windowId) =>
        items.filter((item) => item.windowId === windowId);

    const filterVisibleItems = (
        allItems,
        windowId,
        groupId,
        searchQuery,
        trashWindowId
    ) => {
        let items = allItems;
        if (windowId === trashWindowId) {
            items = filterItemsByWindowId(items, trashWindowId);
        } else {
            items = items.filter((item) => item.windowId !== trashWindowId);
            if (windowId !== null) {
                items = filterItemsByWindowId(items, windowId);
            }
        }
        if (groupId !== null) {
            items = items.filter((item) => item.groupId === groupId);
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            items = items.filter((item) =>
                item.title.toLowerCase().includes(q)
            );
        }
        return items;
    };

    const updateGroupMemory = (map, windowId, groupId) => {
        return { ...map, [windowId]: groupId };
    };

    const getRememberedGroup = (map, windowId) => {
        return map[windowId] ?? null;
    };

    const validateRememberedGroup = (groupId, groups) => {
        if (groupId === null) {
            return null;
        }
        return groups.some((g) => g.id === groupId) ? groupId : null;
    };

    const sortFilterEntries = (entries) =>
        [...entries].sort(
            (a, b) =>
                (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity) ||
                a.id - b.id
        );

    const reorderFilterEntries = (entries, orderedIds) => {
        const positions = new Map(orderedIds.map((id, index) => [id, index]));
        return sortFilterEntries(entries)
            .sort(
                (a, b) =>
                    (positions.get(a.id) ?? Infinity) -
                    (positions.get(b.id) ?? Infinity)
            )
            .map((entry, sortOrder) => ({ ...entry, sortOrder }));
    };

    const duplicateKey = (item, n, parseBaseTitle) => {
        const base = parseBaseTitle(item.title);
        return base.slice(0, n);
    };

    const filterDuplicates = (items, n, parseBaseTitle) => {
        const counts = {};
        items.forEach((item) => {
            const key = duplicateKey(item, n, parseBaseTitle);
            counts[key] = (counts[key] || 0) + 1;
        });
        return items.filter(
            (item) => counts[duplicateKey(item, n, parseBaseTitle)] >= 2
        );
    };

    const isNoSynopsisItem = (item) =>
        isKindleUrl(item.url) && !hasSynopsis(item);

    const FILTER_LOGIC = {
        isKindleUrl,
        hasSynopsis,
        isTrashSelected,
        filterItemsByWindowId,
        filterVisibleItems,
        updateGroupMemory,
        getRememberedGroup,
        validateRememberedGroup,
        sortFilterEntries,
        reorderFilterEntries,
        duplicateKey,
        filterDuplicates,
        isNoSynopsisItem,
        KINDLE_URL_PATTERN
    };

    factory(root, FILTER_LOGIC);
})(
    typeof globalThis !== 'undefined' ? globalThis : this,
    (root, FILTER_LOGIC) => {
        if (typeof module !== 'undefined' && module.exports) {
            module.exports = FILTER_LOGIC;
        }
        if (typeof window !== 'undefined') {
            window.FILTER_LOGIC = FILTER_LOGIC;
        }
    }
);
