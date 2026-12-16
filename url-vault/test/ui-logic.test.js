const { test } = require('node:test');
const assert = require('node:assert');
const {
    serializeUIState,
    deserializeUIState,
    shouldClearSynopsisSelection,
    getNextCardIndex,
    pickRandomItem,
    isLandscapeImage
} = require('../js/ui-logic.js');

test('serializeUIState: 状態オブジェクトをJSON文字列化', () => {
    const state = {
        windowId: 1,
        groupId: 2,
        sortKey: 'title',
        sortAsc: false,
        addPositionTop: false,
        selectedGroupByWindow: { 1: 10 }
    };
    const json = serializeUIState(state);
    const parsed = JSON.parse(json);
    assert.strictEqual(parsed.windowId, 1);
    assert.strictEqual(parsed.groupId, 2);
    assert.strictEqual(parsed.sortKey, 'title');
    assert.strictEqual(parsed.sortAsc, false);
    assert.strictEqual(parsed.addPositionTop, false);
    assert.deepStrictEqual(parsed.selectedGroupByWindow, { 1: 10 });
});

test('serializeUIState: null値も保持', () => {
    const state = {
        windowId: null,
        groupId: null,
        sortKey: 'sortOrder',
        sortAsc: true,
        addPositionTop: true,
        selectedGroupByWindow: {}
    };
    const json = serializeUIState(state);
    const parsed = JSON.parse(json);
    assert.strictEqual(parsed.windowId, null);
    assert.strictEqual(parsed.groupId, null);
});

test('deserializeUIState: 全フィールド存在ならそのまま復元', () => {
    const json = JSON.stringify({
        windowId: 1,
        groupId: 2,
        sortKey: 'title',
        sortAsc: false,
        addPositionTop: false,
        selectedGroupByWindow: { 1: 10 }
    });
    const state = deserializeUIState(json);
    assert.strictEqual(state.windowId, 1);
    assert.strictEqual(state.groupId, 2);
    assert.strictEqual(state.sortKey, 'title');
    assert.strictEqual(state.sortAsc, false);
    assert.strictEqual(state.addPositionTop, false);
    assert.deepStrictEqual(state.selectedGroupByWindow, { 1: 10 });
});

test('deserializeUIState: フィールド欠落時はデフォルト', () => {
    const json = '{}';
    const state = deserializeUIState(json);
    assert.strictEqual(state.windowId, null);
    assert.strictEqual(state.groupId, null);
    assert.strictEqual(state.sortKey, 'sortOrder');
    assert.strictEqual(state.sortAsc, true);
    assert.strictEqual(state.addPositionTop, true);
    assert.deepStrictEqual(state.selectedGroupByWindow, {});
    assert.strictEqual(state.dupCheckEnabled, false);
    assert.strictEqual(state.dupCheckLength, 6);
    assert.strictEqual(state.noSynopsisOnly, false);
});

test('deserializeUIState: 重複チェック設定があれば復元', () => {
    const json = JSON.stringify({ dupCheckEnabled: true, dupCheckLength: 4 });
    const state = deserializeUIState(json);
    assert.strictEqual(state.dupCheckEnabled, true);
    assert.strictEqual(state.dupCheckLength, 4);
});

test('deserializeUIState: 無効JSONならnull', () => {
    const state = deserializeUIState('not json');
    assert.strictEqual(state, null);
});

test('deserializeUIState: 空文字ならnull', () => {
    const state = deserializeUIState('');
    assert.strictEqual(state, null);
});

test('shouldClearSynopsisSelection: 左クリックでは同じカードの選択を維持', () => {
    assert.strictEqual(shouldClearSynopsisSelection(1, 1, false), false);
    assert.strictEqual(shouldClearSynopsisSelection(1, 2, false), false);
});

test('shouldClearSynopsisSelection: 右クリックでは同じカードのみ選択解除', () => {
    assert.strictEqual(shouldClearSynopsisSelection(null, 1, true), false);
    assert.strictEqual(shouldClearSynopsisSelection(1, 2, true), false);
    assert.strictEqual(shouldClearSynopsisSelection(1, 1, true), true);
});

test('getNextCardIndex: 未選択なら先頭を選び、カードがなければ移動しない', () => {
    assert.strictEqual(getNextCardIndex(-1, 'ArrowLeft', 5, 3), 0);
    assert.strictEqual(getNextCardIndex(-1, 'ArrowDown', 0, 0), -1);
});

test('getNextCardIndex: 左右は行をまたいで前後に移動し、一覧の端で止まる', () => {
    assert.strictEqual(getNextCardIndex(2, 'ArrowRight', 5, 3), 3);
    assert.strictEqual(getNextCardIndex(3, 'ArrowLeft', 5, 3), 2);
    assert.strictEqual(getNextCardIndex(0, 'ArrowLeft', 5, 3), -1);
    assert.strictEqual(getNextCardIndex(4, 'ArrowRight', 5, 3), -1);
});

test('getNextCardIndex: 上下は現在の列数に合わせて同じ列に移動する', () => {
    assert.strictEqual(getNextCardIndex(1, 'ArrowDown', 6, 3), 4);
    assert.strictEqual(getNextCardIndex(1, 'ArrowDown', 6, 2), 3);
    assert.strictEqual(getNextCardIndex(4, 'ArrowUp', 6, 3), 1);
    assert.strictEqual(getNextCardIndex(4, 'ArrowUp', 6, 2), 2);
});

test('getNextCardIndex: 最終行に同じ列がなければ行末に移動する', () => {
    assert.strictEqual(getNextCardIndex(2, 'ArrowDown', 5, 3), 4);
});

test('getNextCardIndex: 上下に行がなければ移動しない', () => {
    assert.strictEqual(getNextCardIndex(1, 'ArrowUp', 5, 3), -1);
    assert.strictEqual(getNextCardIndex(3, 'ArrowDown', 5, 3), -1);
    assert.strictEqual(getNextCardIndex(0, 'ArrowDown', 3, 3), -1);
});

test('pickRandomItem: 表示中の5件を一巡するまで同じカードを選ばない', () => {
    const items = [3, 5, 8, 13, 21].map((id) => ({ id }));
    const openedIds = new Set();
    for (let index = 0; index < items.length; index++) {
        const { item, startsNewRound } = pickRandomItem(items, openedIds, 0.5);
        assert.strictEqual(startsNewRound, false);
        assert.strictEqual(openedIds.has(item.id), false);
        openedIds.add(item.id);
    }
    assert.deepStrictEqual(openedIds, new Set(items.map(({ id }) => id)));
    assert.deepStrictEqual(pickRandomItem(items, openedIds, 0.5), {
        item: items[2],
        startsNewRound: true
    });
});

test('pickRandomItem: 履歴をリセットすると同じカードも候補に戻る', () => {
    const items = [{ id: 2 }, { id: 5 }];
    const openedIds = new Set([2]);
    assert.strictEqual(pickRandomItem(items, openedIds, 0).item, items[1]);
    openedIds.clear();
    assert.strictEqual(pickRandomItem(items, openedIds, 0).item, items[0]);
});

test('isLandscapeImage: 幅が高さを上回る画像を横長と判定する', () => {
    assert.strictEqual(isLandscapeImage(600, 200), true);
    assert.strictEqual(isLandscapeImage(201, 200), true);
    assert.strictEqual(isLandscapeImage(200, 200), false);
    assert.strictEqual(isLandscapeImage(200, 201), false);
});

test('isLandscapeImage: 寸法が取得できない画像は横長と判定しない', () => {
    assert.strictEqual(isLandscapeImage(0, 0), false);
    assert.strictEqual(isLandscapeImage(600, 0), false);
});
