// UI状態のシリアライズ/デシリアライズ純粋関数
// ブラウザ: window.UI_LOGIC にエクスポート
// Node: module.exports にエクスポート

((root, factory) => {
    const serializeUIState = (state) => {
        return JSON.stringify(state);
    };

    const deserializeUIState = (json) => {
        if (!json) return null;
        try {
            const state = JSON.parse(json);
            return {
                windowId: state.windowId ?? null,
                groupId: state.groupId ?? null,
                sortKey: state.sortKey ?? 'sortOrder',
                sortAsc: state.sortAsc ?? true,
                addPositionTop: state.addPositionTop ?? true,
                selectedGroupByWindow: state.selectedGroupByWindow ?? {},
                dupCheckEnabled: state.dupCheckEnabled ?? false,
                dupCheckLength: state.dupCheckLength ?? 6,
                noSynopsisOnly: state.noSynopsisOnly ?? false
            };
        } catch {
            return null;
        }
    };

    // 同じカードの明示的な再トグル操作だけで選択を解除する
    const shouldClearSynopsisSelection = (
        currentItemId,
        nextItemId,
        toggleOnRepeat
    ) => {
        return toggleOnRepeat && currentItemId === nextItemId;
    };

    const getNextCardIndex = (index, key, cardCount, columns) => {
        if (cardCount === 0) return -1;
        if (index === -1) return 0;
        if (key === 'ArrowLeft') return index - 1;
        if (key === 'ArrowRight') return index + 1 < cardCount ? index + 1 : -1;
        if (key === 'ArrowUp') return Math.max(-1, index - columns);

        const nextRowStart = (Math.floor(index / columns) + 1) * columns;
        if (key === 'ArrowDown' && nextRowStart < cardCount) {
            return Math.min(index + columns, cardCount - 1);
        }
        return -1;
    };

    const UI_LOGIC = {
        serializeUIState,
        deserializeUIState,
        shouldClearSynopsisSelection,
        getNextCardIndex
    };

    factory(root, UI_LOGIC);
})(typeof globalThis !== 'undefined' ? globalThis : this, (root, UI_LOGIC) => {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = UI_LOGIC;
    }
    if (typeof window !== 'undefined') {
        window.UI_LOGIC = UI_LOGIC;
    }
});
