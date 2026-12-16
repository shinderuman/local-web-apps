const DB = {
    NAME: 'HighDensityTabManagerDB_v2',
    VERSION: 1
};

const SORT_OPTIONS = [
    { key: 'sortOrder', label: '手動順' },
    { key: 'title', label: 'タイトル順' },
    { key: 'volume', label: '巻数順' },
    { key: 'createdAt', label: '登録順' }
];

const IMAGE = {
    MAX_W: 440,
    MAX_H: 620,
    JPEG_QUALITY: 0.7
};

const TIMING = {
    TOAST_DURATION: 3000,
    TOAST_HIDE_ANIM: 200,
    SYNOPSIS: {
        FETCH_INTERVAL: 1200,
        RETRY_INTERVAL: 1200
    }
};

const SYNOPSIS_ERROR_MESSAGES = {
    http: 'API通信エラーが発生しました（HTTPエラー）',
    api: 'APIエラーが発生しました',
    network: 'ネットワークエラーが発生しました'
};

const TOAST_TITLE_MAX_LEN = 20;

const TRASH = {
    WINDOW_ID: 99999,
    GROUP_ID: 99999,
    WINDOW_NAME: '🗑 ゴミ箱',
    GROUP_NAME: 'ゴミ箱'
};

let db = null;
let sortableInstance = null;
let itemGroupSelectRequestId = 0;

const filterState = {
    selectedWindowId: null,
    selectedGroupId: null,
    sortKey: 'sortOrder',
    sortAsc: true,
    searchQuery: '',
    renderId: 0,
    selectedGroupByWindow: {},
    dupCheckEnabled: false,
    dupCheckLength: 6,
    noSynopsisOnly: false,
    visibleItems: []
};

const editState = {
    imageDataBase64: '',
    addPositionTop: true,
    editingItemId: null,
    isEditMode: false
};

const uiState = {
    synopsisPanelItemId: null,
    randomOpenedItemIds: new Set(),
    toastTimer: null,
    toastVisible: false,
    blurEnabled: false,
    rightPaneHidden: false,
    rightPaneMode: 'synopsis'
};

const synopsisState = {
    errorResponsesByItem: {}
};

const asinState = {
    windowId: null,
    uncheckedGroupIds: new Set()
};

const { parseVolume, parseBaseTitle } = window.TITLE_PARSER;
const {
    calcNextSortOrder,
    shiftSortOrders,
    buildNewItem,
    sortItems,
    isValidItemInput,
    stripSynopsisForExport,
    formatCreatedAtJst
} = window.ITEM_LOGIC;
const {
    isKindleUrl,
    hasSynopsis,
    filterItemsByWindowId,
    filterVisibleItems,
    updateGroupMemory,
    getRememberedGroup,
    validateRememberedGroup,
    sortFilterEntries,
    reorderFilterEntries,
    filterDuplicates,
    isNoSynopsisItem
} = window.FILTER_LOGIC;
const {
    buildRakutenUrl,
    buildVolumeMap,
    selectTargetVolumes,
    tokenizeQuery,
    shortenQuery,
    formatSynopsisResponses
} = window.SYNOPSIS_LOGIC;
const {
    serializeUIState,
    deserializeUIState,
    shouldClearSynopsisSelection,
    getNextCardIndex,
    pickRandomItem,
    isLandscapeImage
} = window.UI_LOGIC;
const { selectAsinItems, extractAsins } = window.ASIN_LOGIC;

const initApp = () => {
    loadUIState();
    loadToggleStates();
    ensureTrashExists();
    updateSelectBoxes();
    renderSortButtons();
    renderFilters();
    renderList({ resetScroll: true });
    initDragAndDrop();
};

const refreshDataView = () => {
    updateSelectBoxes();
    renderFilters();
    renderList({ resetScroll: true });
};

const splitPasteLines = (pastedText) =>
    pastedText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

const sampleColor = (data, width, x, y) => {
    const i = (y * width + x) * 4;
    return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
};

const updateAddPositionBtn = () => {
    const btn = document.getElementById('toggleAddPositionBtn');
    btn.textContent = editState.addPositionTop ? '⬆' : '⬇';
    btn.style.backgroundColor = editState.addPositionTop ? '' : '#2a2a2a';
    btn.style.color = editState.addPositionTop ? '' : '#ccc';
    btn.style.borderColor = editState.addPositionTop ? '' : '#444';
};

const updateRightPaneVisibility = () => {
    const visible = !uiState.rightPaneHidden;
    document
        .getElementById('synopsisPanel')
        .classList.toggle(
            'hidden',
            !(visible && uiState.rightPaneMode === 'synopsis')
        );
    document
        .getElementById('asinPanel')
        .classList.toggle(
            'hidden',
            !(visible && uiState.rightPaneMode === 'asin')
        );
};

const switchRightPaneMode = (mode) => {
    if (uiState.rightPaneMode === mode) return;
    uiState.rightPaneMode = mode;
    sessionStorage.setItem('rightPaneMode', mode);
    updateRightPaneVisibility();
    updateAsinModeBtn();
};

const updateAsinModeBtn = () => {
    const btn = document.getElementById('toggleAsinModeBtn');
    const active = uiState.rightPaneMode === 'asin';
    btn.style.backgroundColor = active ? '#007acc' : '';
    btn.style.color = active ? '#fff' : '';
};

const loadToggleStates = () => {
    const leftPanel = document.getElementById('leftPanel');
    const navContainer = document.getElementById('navContainer');
    if (sessionStorage.getItem('leftPanelHidden') === 'true')
        leftPanel.classList.add('hidden');
    if (sessionStorage.getItem('navContainerHidden') === 'true')
        navContainer.classList.add('hidden');
    uiState.rightPaneHidden =
        sessionStorage.getItem('synopsisPanelHidden') === 'true';
    uiState.rightPaneMode =
        sessionStorage.getItem('rightPaneMode') === 'asin'
            ? 'asin'
            : 'synopsis';
    updateRightPaneVisibility();
    updateAsinModeBtn();

    updateAddPositionBtn();
    updateDupCheckBtn();
    updateNoSynopsisBtn();
    document.getElementById('dupCheckLengthInput').value =
        filterState.dupCheckLength;
};

const updateDupCheckBtn = () => {
    const btn = document.getElementById('toggleDupCheckBtn');
    btn.classList.toggle('active', filterState.dupCheckEnabled);
    const wrap = document.getElementById('dupCheckLengthWrap');
    wrap.classList.toggle('hidden', !filterState.dupCheckEnabled);
};

const updateNoSynopsisBtn = () => {
    document
        .getElementById('toggleNoSynopsisBtn')
        .classList.toggle('active', filterState.noSynopsisOnly);
};

const updateSearchClearBtn = () => {
    document.getElementById('searchClearBtn').hidden =
        document.getElementById('searchInput').value === '';
};

const toggleDupCheck = () => {
    filterState.dupCheckEnabled = !filterState.dupCheckEnabled;
    updateDupCheckBtn();
    saveUIState();
    renderList({ resetScroll: true });
};

const toggleNoSynopsisOnly = () => {
    filterState.noSynopsisOnly = !filterState.noSynopsisOnly;
    updateNoSynopsisBtn();
    saveUIState();
    renderList({ resetScroll: true });
};

const changeDupCheckLength = (value) => {
    const n = parseInt(value, 10);
    filterState.dupCheckLength = isNaN(n) || n < 1 ? 1 : n;
    saveUIState();
    renderList({ resetScroll: true });
};

const saveUIState = () => {
    sessionStorage.setItem(
        'uiState',
        serializeUIState({
            windowId: filterState.selectedWindowId,
            groupId: filterState.selectedGroupId,
            sortKey: filterState.sortKey,
            sortAsc: filterState.sortAsc,
            addPositionTop: editState.addPositionTop,
            selectedGroupByWindow: filterState.selectedGroupByWindow,
            dupCheckEnabled: filterState.dupCheckEnabled,
            dupCheckLength: filterState.dupCheckLength,
            noSynopsisOnly: filterState.noSynopsisOnly
        })
    );
};

const loadUIState = () => {
    const state = deserializeUIState(sessionStorage.getItem('uiState'));
    if (!state) return;
    filterState.selectedWindowId = state.windowId;
    filterState.selectedGroupId = state.groupId;
    filterState.sortKey = state.sortKey;
    filterState.sortAsc = state.sortAsc;
    editState.addPositionTop = state.addPositionTop;
    filterState.selectedGroupByWindow = state.selectedGroupByWindow;
    filterState.dupCheckEnabled = state.dupCheckEnabled;
    filterState.dupCheckLength = state.dupCheckLength;
    filterState.noSynopsisOnly = state.noSynopsisOnly;
};

const ensureTrashExists = () => {
    const tx = db.transaction(['windows', 'groups'], 'readwrite');
    const winStore = tx.objectStore('windows');
    const groupStore = tx.objectStore('groups');
    winStore.get(TRASH.WINDOW_ID).onsuccess = (e) => {
        if (!e.target.result)
            winStore.put({ id: TRASH.WINDOW_ID, name: TRASH.WINDOW_NAME });
    };
    groupStore.get(TRASH.GROUP_ID).onsuccess = (e) => {
        if (!e.target.result)
            groupStore.put({
                id: TRASH.GROUP_ID,
                windowId: TRASH.WINDOW_ID,
                name: TRASH.GROUP_NAME
            });
    };
};

const updateSelectBoxes = () => {
    const tx = db.transaction(['windows', 'groups'], 'readonly');
    tx.objectStore('windows').getAll().onsuccess = (e) => {
        const windows = sortFilterEntries(e.target.result);
        const targetWin = document.getElementById('targetWindowSelect');
        const itemWin = document.getElementById('itemWindowSelect');

        const prevTargetVal = targetWin.value;
        const prevItemVal = itemWin.value;

        targetWin.innerHTML = '';
        itemWin.innerHTML = '';
        windows.forEach((w) => {
            if (w.id === TRASH.WINDOW_ID) return;
            targetWin.add(new Option(w.name, w.id));
            itemWin.add(new Option(w.name, w.id));
        });

        if (prevTargetVal) targetWin.value = prevTargetVal;
        if (prevItemVal) itemWin.value = prevItemVal;

        updateGroupSelectBox();
    };
};

const updateGroupSelectBox = (preferredGroupId = null) => {
    const requestId = ++itemGroupSelectRequestId;
    const winId = parseInt(document.getElementById('itemWindowSelect').value);
    const itemGroupSelect = document.getElementById('itemGroupSelect');

    const groupId = preferredGroupId ?? itemGroupSelect.value;
    itemGroupSelect.innerHTML = '';
    if (isNaN(winId)) return;

    const tx = db.transaction(['groups'], 'readonly');
    tx.objectStore('groups').getAll().onsuccess = (e) => {
        if (requestId !== itemGroupSelectRequestId) return;
        const groups = sortFilterEntries(
            e.target.result.filter((g) => g.windowId === winId)
        );
        itemGroupSelect.replaceChildren(
            ...groups.map((g) => new Option(g.name, g.id))
        );

        if (groupId !== '') itemGroupSelect.value = groupId;
    };
};

const syncItemSelects = () => {
    const itemWin = document.getElementById('itemWindowSelect');
    const targetWin = document.getElementById('targetWindowSelect');
    if (filterState.selectedWindowId === null) return;

    targetWin.value = filterState.selectedWindowId;
    itemWin.value = filterState.selectedWindowId;
    updateGroupSelectBox(filterState.selectedGroupId);
};

const executeAddWindow = () => {
    const input = document.getElementById('newWindowInput');
    const value = input.value.trim();
    if (!value) return;

    db
        .transaction(['windows'], 'readwrite')
        .objectStore('windows')
        .add({ name: value }).onsuccess = () => {
        input.value = '';
        refreshDataView();
    };
};

const executeAddGroup = () => {
    const input = document.getElementById('newGroupInput');
    const winSelect = document.getElementById('targetWindowSelect');
    const value = input.value.trim();
    if (!value || !winSelect.value) return;

    db
        .transaction(['groups'], 'readwrite')
        .objectStore('groups')
        .add({
            name: value,
            windowId: parseInt(winSelect.value)
        }).onsuccess = () => {
        input.value = '';
        refreshDataView();
    };
};

const clearItemForm = () => {
    document.getElementById('title').value = '';
    document.getElementById('url').value = '';
    editState.imageDataBase64 = '';
    preview.style.display = 'none';
    pasteArea.classList.remove('has-image');
};

const saveItemEdit = (winSelect, groupSelect, titleInput, urlInput) => {
    const tx = db.transaction(['items'], 'readwrite');
    const store = tx.objectStore('items');
    store.get(editState.editingItemId).onsuccess = (e) => {
        const data = e.target.result;
        if (!data) {
            endItemEdit();
            return;
        }
        const newWindowId = parseInt(winSelect.value);
        const newGroupId = parseInt(groupSelect.value);
        const moved =
            data.windowId !== newWindowId || data.groupId !== newGroupId;
        if (moved) {
            assignSortOrderAtInsertPosition(store, newGroupId, (sortOrder) => {
                data.sortOrder = sortOrder;
                applyItemEditFields(
                    data,
                    newWindowId,
                    newGroupId,
                    titleInput,
                    urlInput
                );
                store.put(data);
            });
            return;
        }
        applyItemEditFields(
            data,
            newWindowId,
            newGroupId,
            titleInput,
            urlInput
        );
        store.put(data);
    };
    tx.oncomplete = () => {
        const savedId = editState.editingItemId;
        const savedTitle = titleInput.value;
        const savedUrl = urlInput.value;
        endItemEdit();
        renderList();
        fetchSynopsisIfMissing(savedId, savedTitle, savedUrl);
    };
};

const fetchSynopsisIfMissing = (itemId, title, url) => {
    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').get(itemId).onsuccess = (ev) => {
        const d = ev.target.result;
        if (d && !hasSynopsis(d)) {
            updateSynopsis(itemId, title, url);
        }
    };
};

const assignSortOrderAtInsertPosition = (store, groupId, callback) => {
    store.getAll().onsuccess = (e) => {
        const groupItems = e.target.result.filter(
            (item) => item.groupId === groupId
        );
        if (editState.addPositionTop) {
            shiftSortOrders(groupItems).forEach((item) => store.put(item));
        }
        callback(calcNextSortOrder(groupItems, editState.addPositionTop));
    };
};

const applyItemEditFields = (
    data,
    newWindowId,
    newGroupId,
    titleInput,
    urlInput
) => {
    data.windowId = newWindowId;
    data.groupId = newGroupId;
    data.title = titleInput.value;
    data.url = urlInput.value;
    if (editState.imageDataBase64) {
        data.image = editState.imageDataBase64;
    }
};

const saveItemNew = (winSelect, groupSelect, titleInput, urlInput) => {
    const tx = db.transaction(['items'], 'readwrite');
    const store = tx.objectStore('items');
    const newGroupId = parseInt(groupSelect.value);
    assignSortOrderAtInsertPosition(store, newGroupId, (sortOrder) => {
        const data = buildNewItem(
            {
                windowId: parseInt(winSelect.value),
                groupId: newGroupId,
                title: titleInput.value,
                url: urlInput.value,
                image: editState.imageDataBase64,
                sortOrder: sortOrder
            },
            new Date().getTime()
        );

        store.add(data).onsuccess = (ev) => {
            const newId = ev.target.result;
            clearItemForm();
            titleInput.focus();
            renderList({ resetScroll: true });
            updateSynopsis(newId, data.title, data.url);
        };
    });
};

const saveItem = () => {
    const winSelect = document.getElementById('itemWindowSelect');
    const groupSelect = document.getElementById('itemGroupSelect');
    const titleInput = document.getElementById('title');
    const urlInput = document.getElementById('url');
    if (
        !isValidItemInput(
            winSelect.value,
            groupSelect.value,
            titleInput.value,
            urlInput.value
        )
    )
        return;

    if (editState.editingItemId !== null) {
        saveItemEdit(winSelect, groupSelect, titleInput, urlInput);
        return;
    }
    saveItemNew(winSelect, groupSelect, titleInput, urlInput);
};

const setEditMode = (enabled) => {
    editState.isEditMode = enabled;
    if (!enabled) endItemEdit();
    const btn = document.getElementById('toggleEditModeBtn');
    btn.style.backgroundColor = enabled ? '#6a4c93' : '';
    btn.style.color = enabled ? '#fff' : '';
};

const toggleEditMode = () => {
    setEditMode(!editState.isEditMode);
    renderFilters();
    renderList();
};

const setLeftPanelHidden = (hidden) => {
    document.getElementById('leftPanel').classList.toggle('hidden', hidden);
    sessionStorage.setItem('leftPanelHidden', hidden);
};

const startItemEdit = (item) => {
    if (!editState.isEditMode) {
        setEditMode(true);
        renderFilters({ syncSelections: false });
    }
    if (document.getElementById('leftPanel').classList.contains('hidden')) {
        setLeftPanelHidden(false);
    }
    editState.editingItemId = item.id;
    document.getElementById('itemWindowSelect').value = item.windowId;
    updateGroupSelectBox(item.groupId);
    document.getElementById('title').value = item.title;
    document.getElementById('url').value = item.url;
    editState.imageDataBase64 = '';
    if (item.image) {
        preview.src = item.image;
        preview.style.display = 'inline-block';
        pasteArea.classList.add('has-image');
    } else {
        preview.style.display = 'none';
        pasteArea.classList.remove('has-image');
    }
    renderSaveBtn();
    renderList();
    document.getElementById('title').focus();
};

const endItemEdit = () => {
    editState.editingItemId = null;
    document.getElementById('title').value = '';
    document.getElementById('url').value = '';
    editState.imageDataBase64 = '';
    preview.style.display = 'none';
    pasteArea.classList.remove('has-image');
    renderSaveBtn();
};

const renderSaveBtn = () => {
    const btn = document.getElementById('saveBtn');
    btn.textContent =
        editState.editingItemId !== null ? 'アイテムを更新' : 'アイテムを保存';
};

const trimBackground = (img) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const { data, width } = ctx.getImageData(0, 0, img.width, img.height);
    const midY = Math.floor(img.height / 2);
    const margin = Math.max(1, Math.floor(width * 0.01));

    const bgColorLeft = sampleColor(data, width, margin, midY);
    const bgColorRight = sampleColor(data, width, width - 1 - margin, midY);

    let trimLeft = margin;
    let trimRight = margin;
    while (trimLeft < width - 1) {
        if (sampleColor(data, width, trimLeft, midY) !== bgColorLeft) break;
        trimLeft++;
    }
    while (trimRight < width - trimLeft - 1) {
        if (
            sampleColor(data, width, width - 1 - trimRight, midY) !==
            bgColorRight
        )
            break;
        trimRight++;
    }

    return {
        trimLeft,
        trimmedW: width - trimLeft - trimRight,
        trimmedH: img.height
    };
};

const resizeToJpeg = (img, trimLeft, trimW, trimH) => {
    let w = trimW;
    let h = trimH;

    if (w > IMAGE.MAX_W || h > IMAGE.MAX_H) {
        const ratio = Math.min(IMAGE.MAX_W / w, IMAGE.MAX_H / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, trimLeft, 0, trimW, trimH, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', IMAGE.JPEG_QUALITY);
};

const searchItemsByTitle = async (
    applicationId,
    accessKey,
    query,
    rawResponses
) => {
    const searchOnce = async (q) => {
        const url = buildRakutenUrl(applicationId, accessKey, q);
        console.log('[synopsis] リクエストURL:', url);
        let res;
        try {
            res = await fetch(url);
        } catch (e) {
            console.error('[synopsis] fetch例外:', e);
            return { error: 'network' };
        }
        if (!res.ok) {
            console.error('[synopsis] HTTPエラー:', res.status);
            let errBody = null;
            try {
                errBody = await res.json();
            } catch {
                errBody = {
                    httpStatus: res.status,
                    statusText: res.statusText
                };
            }
            rawResponses.push({ query: q, error: 'http', body: errBody });
            return { error: 'http' };
        }
        let data;
        try {
            data = await res.json();
        } catch (e) {
            console.error('[synopsis] JSONパース例外:', e);
            return { error: 'network' };
        }
        rawResponses.push({ query: q, body: data });
        if (data.error || data.errors) {
            console.error('[synopsis] APIエラー:', data);
            return { error: 'api' };
        }
        return { data };
    };

    const first = await searchOnce(query);
    if (first.error) return first;
    if (first.data && first.data.Items && first.data.Items.length > 0)
        return { data: first.data };

    console.warn('[synopsis] 検索結果0件、クエリ短縮で再検索:', query);
    const tokens = tokenizeQuery(query);
    for (let len = tokens.length - 1; len >= 1; len--) {
        await sleep(TIMING.SYNOPSIS.RETRY_INTERVAL);
        const shorter = shortenQuery(tokens, len);
        const r = await searchOnce(shorter);
        if (r.error) return r;
        if (r.data && r.data.Items && r.data.Items.length > 0)
            return { data: r.data };
        console.warn('[synopsis] 検索結果0件、更に短縮:', shorter);
    }
    return { data: { Items: [] } };
};

const fetchSynopsis = async (title, explicitVolume) => {
    if (!window.RAKUTEN_CONFIG || !window.RAKUTEN_CONFIG.applicationId) {
        console.warn('[synopsis] config.js に楽天APIの認証情報が未設定');
        alert('config.js に楽天APIの認証情報が設定されていません');
        return null;
    }
    const { applicationId, accessKey } = window.RAKUTEN_CONFIG;
    const baseTitle = parseBaseTitle(title);
    const currentVolume = explicitVolume
        ? parseInt(explicitVolume, 10)
        : parseVolume(title);
    console.log(
        '[synopsis] 検索タイトル:',
        baseTitle,
        '(巻数:',
        currentVolume + ')'
    );

    const rawResponses = [];
    const result = await searchItemsByTitle(
        applicationId,
        accessKey,
        baseTitle,
        rawResponses
    );
    if (result.error) return { error: result.error, rawResponses };
    const data = result.data;
    if (!data.Items || data.Items.length === 0) {
        console.warn('[synopsis] 最終的に検索結果0件:', baseTitle);
        return { empty: true, rawResponses };
    }

    const volumeMap = buildVolumeMap(data.Items, parseVolume);
    const targetVolumes = selectTargetVolumes(volumeMap, currentVolume);

    if (targetVolumes.length === 0) {
        console.warn(
            '[synopsis] あらすじデータなし（APIレスポンスにitemCaptionが無い）:',
            baseTitle
        );
        return { empty: true, rawResponses };
    }
    console.log(
        '[synopsis] 取得巻:',
        targetVolumes.map((t) => t.volume).join(',')
    );

    return { synopsis: targetVolumes, rawResponses };
};

const updateSynopsis = async (itemId, title, url, explicitVolume) => {
    if (!isKindleUrl(url)) return { skipped: true };
    const result = await fetchSynopsis(title, explicitVolume);
    if (result && result.error) {
        const msg =
            SYNOPSIS_ERROR_MESSAGES[result.error] ||
            'あらすじ取得に失敗しました';
        showToast(`${msg}: ${title.slice(0, TOAST_TITLE_MAX_LEN)}`, {
            error: true
        });
        return { error: result.error, rawResponses: result.rawResponses };
    }
    if (!result || result.empty)
        return { empty: true, rawResponses: result?.rawResponses };
    const synopsis = result.synopsis;
    const tx = db.transaction(['items'], 'readwrite');
    const store = tx.objectStore('items');
    store.get(itemId).onsuccess = (e) => {
        const data = e.target.result;
        if (data) {
            data.synopsis = synopsis;
            store.put(data);
        }
    };
    tx.oncomplete = () => renderList();
    return { ok: true };
};

const appendSynopsisCreatedAt = (item, bodyEl) => {
    if (!item.createdAt) return;
    const meta = document.createElement('p');
    meta.className = 'synopsis-meta';
    meta.textContent = `登録日時: ${formatCreatedAtJst(item.createdAt)}`;
    bodyEl.appendChild(meta);
};

const renderSynopsisContent = (item, bodyEl) => {
    if (!hasSynopsis(item)) {
        const empty = document.createElement('p');
        empty.className = 'synopsis-empty';
        if (isKindleUrl(item.url)) {
            empty.textContent = 'あらすじが取得されていません';
        } else {
            empty.textContent =
                'このカードは対象外です（Kindleドメインのみ対応）';
        }
        bodyEl.appendChild(empty);
        return;
    }
    item.synopsis.forEach((s) => {
        const wrap = document.createElement('div');
        wrap.className = 'synopsis-volume';
        const t = document.createElement('p');
        t.className = 'synopsis-volume-title';
        t.textContent = `${s.volume}巻`;
        wrap.appendChild(t);
        const text = document.createElement('p');
        text.className = 'synopsis-volume-text';
        text.textContent = s.caption;
        wrap.appendChild(text);
        bodyEl.appendChild(wrap);
    });
};

const createRefetchButton = (item, titleInput, volInput) => {
    const btn = document.createElement('button');
    btn.textContent = hasSynopsis(item) ? '再取得' : '取得';
    btn.className = 'synopsis-fetch-btn';
    btn.onclick = async () => {
        const editedTitle = titleInput.value.trim();
        const editedVolume = volInput.value.trim();
        if (!editedTitle) return;
        btn.disabled = true;
        btn.textContent = '取得中...';
        const r = await updateSynopsis(
            item.id,
            editedTitle,
            item.url,
            editedVolume
        );
        storeSynopsisResponse(item.id, r);
        db
            .transaction(['items'], 'readonly')
            .objectStore('items')
            .get(item.id).onsuccess = (ev) => {
            if (ev.target.result) {
                showSynopsisPanel(ev.target.result, {
                    title: editedTitle,
                    volume: editedVolume
                });
            }
        };
    };
    return btn;
};

const storeSynopsisResponse = (itemId, result) => {
    const isError =
        result && (result.error || result.empty) && result.rawResponses;
    if (isError) {
        synopsisState.errorResponsesByItem[itemId] = {
            rawResponses: result.rawResponses
        };
    } else {
        delete synopsisState.errorResponsesByItem[itemId];
    }
};

const renderSynopsisErrorResponse = (result, jsonContainer) => {
    if (!jsonContainer) return;
    jsonContainer.innerHTML = '';

    const responses = result?.rawResponses;
    const jsonText = formatSynopsisResponses(responses);
    if (!jsonText) return;

    const title = document.createElement('p');
    title.className = 'synopsis-json-title';
    title.textContent = 'APIレスポンス（取得失敗 / あらすじ無し）';
    jsonContainer.appendChild(title);

    const pre = document.createElement('pre');
    pre.className = 'synopsis-json';
    pre.textContent = jsonText;
    jsonContainer.appendChild(pre);
};

const renderSynopsisForm = (item, bodyEl, editedState) => {
    if (!isKindleUrl(item.url)) return;

    const formWrap = document.createElement('div');
    formWrap.className = 'synopsis-form';

    const titleLabel = document.createElement('label');
    titleLabel.textContent = 'タイトル（取得に使う作品名）';
    titleLabel.htmlFor = 'synopsisTitleInput';
    formWrap.appendChild(titleLabel);

    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.id = 'synopsisTitleInput';
    titleInput.className = 'synopsis-input';
    titleInput.value = editedState ? editedState.title : item.title;
    formWrap.appendChild(titleInput);

    const volLabel = document.createElement('label');
    volLabel.textContent = '巻数';
    volLabel.htmlFor = 'synopsisVolumeInput';

    const volInput = document.createElement('input');
    volInput.type = 'number';
    volInput.id = 'synopsisVolumeInput';
    volInput.className = 'synopsis-input synopsis-volume-input';
    volInput.value = editedState ? editedState.volume : parseVolume(item.title);

    const jsonContainer = document.createElement('div');
    jsonContainer.className = 'synopsis-json-container';
    const errorResponse = synopsisState.errorResponsesByItem[item.id] ?? null;
    renderSynopsisErrorResponse(errorResponse, jsonContainer);

    const refetchBtn = createRefetchButton(item, titleInput, volInput);
    const deleteBtn = createDeleteButton(item.id, 'btn-danger', '🗑 削除');

    const volRow = document.createElement('div');
    volRow.className = 'synopsis-vol-row';
    volRow.appendChild(volLabel);
    volRow.appendChild(volInput);
    volRow.appendChild(refetchBtn);
    volRow.appendChild(deleteBtn);
    formWrap.appendChild(volRow);
    formWrap.appendChild(jsonContainer);

    bodyEl.appendChild(formWrap);
};

const setCardFocus = (stateKey, itemId, className) => {
    clearCardFocus(stateKey, className);
    uiState[stateKey] = itemId;
    const target = document.querySelector(`.card[data-id="${itemId}"]`);
    if (target) target.classList.add(className);
};

const clearCardFocus = (stateKey, className) => {
    uiState[stateKey] = null;
    document
        .querySelectorAll(`.card.${className}`)
        .forEach((c) => c.classList.remove(className));
};

const createItemLink = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
};

const showSynopsisPanel = (
    item,
    editedState,
    { toggleOnRepeat = false } = {}
) => {
    const titleEl = document.getElementById('synopsisPanelTitle');
    const bodyEl = document.getElementById('synopsisPanelBody');

    const switchedFromAsin = uiState.rightPaneMode === 'asin';
    switchRightPaneMode('synopsis');

    if (
        !switchedFromAsin &&
        !editedState &&
        shouldClearSynopsisSelection(
            uiState.synopsisPanelItemId,
            item.id,
            toggleOnRepeat
        )
    ) {
        clearSynopsisPanelSelection();
        return;
    }
    uiState.synopsisPanelItemId = item.id;

    setCardFocus('synopsisPanelItemId', item.id, 'synopsis-active');

    const titleLink = createItemLink(item.url);
    titleLink.textContent = item.title;
    titleEl.replaceChildren(titleLink);
    bodyEl.innerHTML = '';
    appendSynopsisCreatedAt(item, bodyEl);
    if (item.image) {
        const imageLink = createItemLink(item.url);
        imageLink.className = 'synopsis-image-link';
        imageLink.setAttribute('aria-label', item.title);
        imageLink.appendChild(createItemImage(item.image, 'synopsis-image'));
        bodyEl.appendChild(imageLink);
    }
    renderSynopsisContent(item, bodyEl);
    renderSynopsisForm(item, bodyEl, editedState);
};

const clearSynopsisPanelSelection = () => {
    const bodyEl = document.getElementById('synopsisPanelBody');
    const titleEl = document.getElementById('synopsisPanelTitle');
    clearCardFocus('synopsisPanelItemId', 'synopsis-active');
    const focusedElement = document.activeElement;
    if (focusedElement?.closest('#listSection > .card')) {
        focusedElement.blur();
    }
    titleEl.textContent = 'カード詳細';
    bodyEl.innerHTML =
        '<p class="synopsis-empty">カードをクリックすると詳細を表示します</p>';
};

const showToast = (msg, opts = {}) => {
    const toast = document.getElementById('synopsisToast');
    toast.textContent = msg;
    toast.classList.toggle('error', !!opts.error);

    if (uiState.toastVisible) {
        if (uiState.toastTimer) {
            clearTimeout(uiState.toastTimer);
            uiState.toastTimer = null;
        }
        if (!opts.persistent) {
            uiState.toastTimer = setTimeout(
                () => hideToast(),
                TIMING.TOAST_DURATION
            );
        }
        return;
    }

    uiState.toastVisible = true;
    toast.classList.remove('synopsis-toast-hide');
    toast.style.display = 'block';
    toast.classList.remove('synopsis-toast-show');
    void toast.offsetWidth;
    toast.classList.add('synopsis-toast-show');

    if (!opts.persistent) {
        uiState.toastTimer = setTimeout(
            () => hideToast(),
            TIMING.TOAST_DURATION
        );
    }
};

const hideToast = () => {
    const toast = document.getElementById('synopsisToast');
    if (!uiState.toastVisible) return;
    uiState.toastVisible = false;
    toast.classList.remove('synopsis-toast-show');
    toast.classList.add('synopsis-toast-hide');
    if (uiState.toastTimer) {
        clearTimeout(uiState.toastTimer);
        uiState.toastTimer = null;
    }
    setTimeout(() => {
        toast.style.display = 'none';
    }, TIMING.TOAST_HIDE_ANIM);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchAllSynopsis = async (force) => {
    const message = force
        ? '表示中のKindleアイテムのあらすじを全件再取得（上書き）しますか？'
        : '表示中のKindleアイテムのうち、あらすじ未取得のものを取得しますか？';
    if (!confirm(message)) return;

    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').getAll().onsuccess = async (e) => {
        const items = filterVisibleItems(
            e.target.result,
            filterState.selectedWindowId,
            filterState.selectedGroupId,
            filterState.searchQuery,
            TRASH.WINDOW_ID
        );
        const targets = items.filter(
            (item) => isKindleUrl(item.url) && (force || !hasSynopsis(item))
        );
        if (targets.length === 0) {
            showToast('取得対象のアイテムはありません', { error: true });
            return;
        }
        const btn = document.getElementById('fetchAllSynopsisBtn');
        const btnForce = document.getElementById('fetchAllSynopsisForceBtn');
        btn.disabled = true;
        btnForce.disabled = true;
        showToast(`あらすじ取得中... (0/${targets.length})`, {
            persistent: true
        });
        let done = 0;
        let errorCount = 0;
        for (const item of targets) {
            showToast(
                `あらすじ取得中... (${done}/${targets.length}) ${item.title.slice(0, TOAST_TITLE_MAX_LEN)}`,
                { persistent: true }
            );
            const r = await updateSynopsis(item.id, item.title, item.url);
            storeSynopsisResponse(item.id, r);
            done++;
            if (r && r.error) errorCount++;
            if (done < targets.length)
                await sleep(TIMING.SYNOPSIS.FETCH_INTERVAL);
        }
        const summary = `あらすじ取得完了 (${done}/${targets.length}${errorCount > 0 ? `, エラー${errorCount}件` : ''})`;
        showToast(summary, { error: errorCount > 0 });
        btn.disabled = false;
        btnForce.disabled = false;
    };
};

const handleImagePaste = (e) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            e.preventDefault();
            const blob = items[i].getAsFile();
            const img = new Image();
            img.onload = () => {
                const { trimLeft, trimmedW, trimmedH } = trimBackground(img);
                editState.imageDataBase64 = resizeToJpeg(
                    img,
                    trimLeft,
                    trimmedW,
                    trimmedH
                );

                preview.src = editState.imageDataBase64;
                preview.style.display = 'inline-block';
                pasteArea.classList.add('has-image');
                URL.revokeObjectURL(img.src);

                const titleInput = document.getElementById('title');
                const urlInput = document.getElementById('url');
                if (titleInput.value.trim() && urlInput.value.trim()) {
                    saveItem();
                }
            };
            img.src = URL.createObjectURL(blob);
            break;
        }
    }
};

const setFormItemFieldsFromLines = (lines) => {
    if (lines.length < 2 || !lines[1].startsWith('http')) return false;
    document.getElementById('title').value = lines[0];
    document.getElementById('url').value = lines[1];
    return true;
};

const handleTwoLinePaste = (e) => {
    const pastedText = (e.clipboardData || window.clipboardData).getData(
        'text'
    );
    const lines = splitPasteLines(pastedText);
    if (setFormItemFieldsFromLines(lines)) {
        e.preventDefault();
    }
};

const renderSortButtons = () => {
    const sortRow = document.getElementById('sortRow');
    sortRow.innerHTML = '';
    SORT_OPTIONS.forEach((opt) => {
        const btn = document.createElement('button');
        const isActive = filterState.sortKey === opt.key;
        btn.className = `sort-btn ${isActive ? 'active' : ''}`;
        btn.textContent = opt.label;
        if (isActive && opt.key !== 'sortOrder') {
            const arrow = document.createElement('span');
            arrow.className = 'arrow';
            arrow.textContent = filterState.sortAsc ? '▲' : '▼';
            btn.appendChild(arrow);
        }
        btn.onclick = () => {
            if (filterState.sortKey === opt.key && opt.key !== 'sortOrder') {
                filterState.sortAsc = !filterState.sortAsc;
            } else {
                filterState.sortKey = opt.key;
                filterState.sortAsc = true;
            }
            saveUIState();
            renderSortButtons();
            renderList({ resetScroll: true });
        };
        sortRow.appendChild(btn);
    });
};

const applyFilterChange = (windowId, groupId) => {
    filterState.selectedWindowId = windowId;
    filterState.selectedGroupId = groupId;
    if (groupId !== null && windowId !== null) {
        filterState.selectedGroupByWindow = updateGroupMemory(
            filterState.selectedGroupByWindow,
            windowId,
            groupId
        );
    }
    clearSynopsisPanelSelection();
    saveUIState();
    renderFilters();
    renderList({ resetScroll: true });
};

const changeWindow = (windowId) => {
    const remembered = getRememberedGroup(
        filterState.selectedGroupByWindow,
        windowId
    );
    applyFilterChange(windowId, remembered);
};

const createFilterButton = (entry, isActive, onSelect, canReorder = true) => {
    const btn = document.createElement('button');
    btn.className = isActive ? 'filter-btn active' : 'filter-btn';
    btn.onclick = onSelect;
    const label = document.createElement('span');
    label.className = 'filter-label';
    label.textContent = entry.name;
    btn.appendChild(label);
    if (canReorder) {
        btn.dataset.filterId = entry.id;
    }
    return btn;
};

const renderFilters = ({ syncSelections = true } = {}) => {
    const myId = ++filterState.renderId;
    const winRow = document.getElementById('windowFilterRow');
    const tx = db.transaction(['windows', 'groups'], 'readonly');
    tx.objectStore('windows').getAll().onsuccess = (e) => {
        if (myId !== filterState.renderId) return;
        winRow.innerHTML = '';
        const windows = sortFilterEntries(e.target.result);
        updateFilterEditForm(
            'windowEditForm',
            windows.find(
                (w) =>
                    w.id === filterState.selectedWindowId &&
                    w.id !== TRASH.WINDOW_ID
            )
        );

        const allBtn = document.createElement('button');
        allBtn.className = `filter-btn ${filterState.selectedWindowId === null ? 'active' : ''}`;
        allBtn.textContent = 'すべて';
        allBtn.onclick = () => changeWindow(null);
        winRow.appendChild(allBtn);

        windows.forEach((w) => {
            if (w.id === TRASH.WINDOW_ID) return;
            winRow.appendChild(
                createFilterButton(
                    w,
                    filterState.selectedWindowId === w.id,
                    () => changeWindow(w.id)
                )
            );
        });

        const trashWindow = windows.find((w) => w.id === TRASH.WINDOW_ID);
        if (trashWindow) {
            const trashBtn = document.createElement('button');
            const classes = ['filter-btn', 'trash-btn'];
            if (filterState.selectedWindowId === TRASH.WINDOW_ID)
                classes.push('active');
            trashBtn.className = classes.join(' ');
            trashBtn.textContent = trashWindow.name;
            trashBtn.onclick = () => changeWindow(TRASH.WINDOW_ID);
            winRow.appendChild(trashBtn);
        }
        renderGroupFilters(tx);
        if (syncSelections) syncItemSelects();
        renderAsinPanel(tx, windows);
    };
};

const renderGroupFilters = (tx) => {
    const myId = filterState.renderId;
    const windowId = filterState.selectedWindowId;
    const groupRow = document.getElementById('groupFilterRow');
    if (windowId === null) {
        updateFilterEditForm('groupEditForm');
        delete groupRow.dataset.windowId;
        groupRow.innerHTML =
            '<span style="font-size:11px; color:#555;">ウィンドウを選択してください</span>';
        return;
    }
    tx.objectStore('groups').getAll().onsuccess = (e) => {
        if (myId !== filterState.renderId) return;
        groupRow.innerHTML = '';
        groupRow.dataset.windowId = windowId;
        const groups = sortFilterEntries(
            e.target.result.filter((g) => g.windowId === windowId)
        );
        filterState.selectedGroupId = validateRememberedGroup(
            filterState.selectedGroupId,
            groups
        );
        updateFilterEditForm(
            'groupEditForm',
            windowId === TRASH.WINDOW_ID
                ? undefined
                : groups.find(
                      (g) =>
                          g.id === filterState.selectedGroupId &&
                          g.id !== TRASH.GROUP_ID
                  )
        );

        const allBtn = document.createElement('button');
        allBtn.className = `filter-btn ${filterState.selectedGroupId === null ? 'active' : ''}`;
        allBtn.textContent = 'すべて';
        allBtn.onclick = () =>
            applyFilterChange(filterState.selectedWindowId, null);
        groupRow.appendChild(allBtn);

        groups.forEach((g) => {
            groupRow.appendChild(
                createFilterButton(
                    g,
                    filterState.selectedGroupId === g.id,
                    () => applyFilterChange(windowId, g.id),
                    windowId !== TRASH.WINDOW_ID && g.id !== TRASH.GROUP_ID
                )
            );
        });
    };
};

const renderAsinPanel = (tx, windows) => {
    const myId = filterState.renderId;
    const windowNameEl = document.getElementById('asinWindowName');
    const executeBtn = document.getElementById('executeAsinExportBtn');

    if (filterState.selectedWindowId === null) {
        windowNameEl.textContent = 'ウィンドウを選択してください';
        document.getElementById('asinGroupList').innerHTML = '';
        executeBtn.disabled = true;
        return;
    }
    if (filterState.selectedWindowId === TRASH.WINDOW_ID) {
        windowNameEl.textContent = 'ゴミ箱ウィンドウは対象外です';
        document.getElementById('asinGroupList').innerHTML = '';
        executeBtn.disabled = true;
        return;
    }

    if (asinState.windowId !== filterState.selectedWindowId) {
        asinState.windowId = filterState.selectedWindowId;
        asinState.uncheckedGroupIds.clear();
    }

    const windowName = windows.find(
        (w) => w.id === filterState.selectedWindowId
    )?.name;
    windowNameEl.textContent = `対象ウィンドウ: ${windowName}`;
    executeBtn.disabled = false;

    tx.objectStore('groups').getAll().onsuccess = (e) => {
        if (myId !== filterState.renderId) return;
        const groups = sortFilterEntries(
            e.target.result.filter(
                (g) => g.windowId === filterState.selectedWindowId
            )
        );
        renderAsinGroupList(groups);
    };
};

const renderAsinGroupList = (groups) => {
    const groupListEl = document.getElementById('asinGroupList');
    groupListEl.innerHTML = '';
    groups.forEach((g) => {
        const label = document.createElement('label');
        label.className = 'asin-group-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = g.id;
        cb.checked = !asinState.uncheckedGroupIds.has(g.id);
        cb.onchange = () => {
            if (cb.checked) asinState.uncheckedGroupIds.delete(g.id);
            else asinState.uncheckedGroupIds.add(g.id);
        };
        label.appendChild(cb);
        label.appendChild(document.createTextNode(g.name));
        groupListEl.appendChild(label);
    });
};

const executeAsinExport = () => {
    const windowId = filterState.selectedWindowId;
    if (windowId === null || windowId === TRASH.WINDOW_ID) return;

    const groupIds = [
        ...document.querySelectorAll(
            '#asinGroupList input[type="checkbox"]:checked'
        )
    ].map((cb) => parseInt(cb.value, 10));
    if (groupIds.length === 0) {
        showToast('グループを1つ以上選択してください', { error: true });
        return;
    }

    db
        .transaction(['items'], 'readonly')
        .objectStore('items')
        .getAll().onsuccess = (e) => {
        const selected = selectAsinItems(e.target.result, windowId, groupIds);
        const asins = extractAsins(selected);
        const json = JSON.stringify(asins);
        document.getElementById('asinOutput').value = json;
        navigator.clipboard.writeText(json).then(
            () => showToast(`ASIN ${asins.length}件をコピーしました`),
            (err) => {
                console.error('クリップボードへのコピーに失敗しました', err);
                showToast(`ASIN ${asins.length}件を抽出（コピー失敗）`, {
                    error: true
                });
            }
        );
    };
};

const openRandomVisibleItem = () => {
    const openedIds = uiState.randomOpenedItemIds;
    const { item, startsNewRound } = pickRandomItem(
        filterState.visibleItems,
        openedIds,
        Math.random()
    );
    if (!item) {
        showToast('表示中のアイテムがありません', { error: true });
        return;
    }
    if (startsNewRound) openedIds.clear();
    openedIds.add(item.id);
    showSynopsisPanel(item);
    const card = document.querySelector(`.card[data-id="${item.id}"]`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

const updateFilterEditForm = (formId, entry) => {
    const form = document.getElementById(formId);
    const input = form.elements.namedItem('filterName');
    const entryId = entry ? String(entry.id) : '';
    const name = entry?.name ?? '';
    const canEdit = editState.isEditMode && Boolean(entry);
    form.querySelector('fieldset').disabled = !canEdit;
    if (
        !canEdit ||
        form.dataset.entryId !== entryId ||
        input.value === input.defaultValue ||
        input.value.trim() === name
    ) {
        input.value = name;
    }
    input.defaultValue = name;
    form.dataset.entryId = entryId;
};

const refreshFilterLabels = () => {
    updateSelectBoxes();
    renderFilters({ syncSelections: false });
};

const renameFilter = (storeName, id, name) => {
    const tx = db.transaction([storeName], 'readwrite');
    const store = tx.objectStore(storeName);
    store.get(id).onsuccess = (e) => {
        const entry = e.target.result;
        if (entry && entry.name !== name) {
            store.put({ ...entry, name });
        }
    };
    tx.oncomplete = refreshFilterLabels;
    tx.onabort = () => {
        showToast('名前を保存できませんでした', { error: true });
    };
};

const initFilterEditForm = (formId, storeName, getSelectedId, deleteEntry) => {
    const form = document.getElementById(formId);
    const input = form.elements.namedItem('filterName');
    const getTargetId = () => {
        const id = getSelectedId();
        return editState.isEditMode && form.dataset.entryId === String(id)
            ? id
            : null;
    };
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = getTargetId();
        const name = input.value.trim();
        if (id !== null && name && name !== input.defaultValue) {
            renameFilter(storeName, id, name);
        }
    });
    form.querySelector('.btn-danger').addEventListener('click', () => {
        const id = getTargetId();
        if (id !== null) deleteEntry(id, input.defaultValue);
    });
};

const deleteWindow = (id, name) => {
    if (id === TRASH.WINDOW_ID) return;
    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').getAll().onsuccess = (e) => {
        const count = e.target.result.filter(
            (item) => item.windowId === id
        ).length;
        if (count > 0) {
            alert(
                `このウィンドウには${count}件のアイテムが存在します。\n先にアイテムを削除してください。`
            );
            return;
        }
        if (!confirm(`ウィンドウ「${name}」を削除しますか？`)) return;

        const tx2 = db.transaction(['windows', 'groups'], 'readwrite');
        tx2.objectStore('windows').delete(id);
        tx2.objectStore('groups').getAll().onsuccess = (e2) => {
            e2.target.result
                .filter((g) => g.windowId === id)
                .forEach((g) => {
                    tx2.objectStore('groups').delete(g.id);
                });
        };
        tx2.oncomplete = () => {
            if (filterState.selectedWindowId === id) {
                filterState.selectedWindowId = null;
                filterState.selectedGroupId = null;
                saveUIState();
            }
            refreshDataView();
            syncItemSelects();
        };
    };
};

const deleteGroup = (id, name) => {
    if (id === TRASH.GROUP_ID) return;
    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').getAll().onsuccess = (e) => {
        const count = e.target.result.filter(
            (item) => item.groupId === id
        ).length;
        if (count > 0) {
            alert(
                `このグループには${count}件のアイテムが存在します。\n先にアイテムを削除してください。`
            );
            return;
        }
        if (!confirm(`グループ「${name}」を削除しますか？`)) return;

        db
            .transaction(['groups'], 'readwrite')
            .objectStore('groups')
            .delete(id).onsuccess = () => {
            if (filterState.selectedGroupId === id) {
                filterState.selectedGroupId = null;
                saveUIState();
            }
            refreshDataView();
            syncItemSelects();
        };
    };
};

const emptyTrash = () => {
    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').getAll().onsuccess = (e) => {
        const trashItems = filterItemsByWindowId(
            e.target.result,
            TRASH.WINDOW_ID
        );
        if (trashItems.length === 0) {
            showToast('ゴミ箱は空です');
            return;
        }
        if (
            !confirm(
                `ゴミ箱内の${trashItems.length}件のアイテムを完全に削除しますか？\nこの操作は取り消せません。`
            )
        )
            return;

        const tx2 = db.transaction(['items'], 'readwrite');
        const store = tx2.objectStore('items');
        trashItems.forEach((item) => store.delete(item.id));
        tx2.oncomplete = () => {
            renderList({ resetScroll: true });
            showToast(`ゴミ箱を空にしました（${trashItems.length}件削除）`);
        };
    };
};

const moveToTrash = (itemId) => {
    if (uiState.synopsisPanelItemId === itemId) {
        clearSynopsisPanelSelection();
    }
    const tx = db.transaction(['items'], 'readwrite');
    const store = tx.objectStore('items');
    store.getAll().onsuccess = (e) => {
        const trashItems = filterItemsByWindowId(
            e.target.result,
            TRASH.WINDOW_ID
        );
        store.get(itemId).onsuccess = (e2) => {
            const data = e2.target.result;
            if (data) {
                data.windowId = TRASH.WINDOW_ID;
                data.groupId = TRASH.GROUP_ID;
                data.sortOrder = calcNextSortOrder(trashItems, false);
                store.put(data);
            }
        };
    };
    tx.oncomplete = () => renderList();
};

const createDeleteButton = (itemId, className, label) => {
    const btn = document.createElement('button');
    btn.className = className;
    btn.textContent = label;
    btn.onclick = () => moveToTrash(itemId);
    return btn;
};

const createCardEditButton = (item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'edit-icon-btn';
    btn.textContent = '✎';
    btn.title = 'カードを編集';
    btn.setAttribute('aria-label', 'カードを編集');
    btn.setAttribute(
        'aria-pressed',
        String(editState.editingItemId === item.id)
    );
    btn.onclick = () => {
        if (editState.editingItemId === item.id) {
            toggleEditMode();
            return;
        }
        startItemEdit(item);
    };
    return btn;
};

const createItemImage = (src, className) => {
    const img = document.createElement('img');
    img.className = className;
    img.alt = '';
    img.src = src;
    img.classList.toggle('blurred', uiState.blurEnabled);
    return img;
};

const createCardImage = (item) => {
    const imgBox = document.createElement('div');
    imgBox.className = 'card-img-box';
    if (item.image) {
        const img = createItemImage(item.image, 'card-img');
        img.addEventListener(
            'load',
            () => {
                img.classList.toggle(
                    'is-landscape',
                    isLandscapeImage(img.naturalWidth, img.naturalHeight)
                );
            },
            { once: true }
        );
        imgBox.appendChild(img);
    }
    return imgBox;
};

const createCardContent = (item) => {
    const content = document.createElement('div');
    content.className = 'card-content';
    const title = document.createElement('p');
    title.className = 'card-title';
    title.textContent = item.title;
    content.appendChild(title);
    return content;
};

const createCardElement = (item) => {
    const card = document.createElement('div');
    card.className = 'card';
    if (editState.editingItemId === item.id) {
        card.classList.add('editing-image');
    }
    if (uiState.synopsisPanelItemId === item.id) {
        card.classList.add('synopsis-active');
    }
    if (isNoSynopsisItem(item)) {
        card.classList.add('no-synopsis');
    }
    card.dataset.id = item.id;
    card.tabIndex = 0;
    card.title = item.title;

    card.onclick = (e) => {
        if (e.target.closest('.edit-icon-btn, .delete-icon-btn')) return;
        if (editState.isEditMode) {
            startItemEdit(item);
            return;
        }
        showSynopsisPanel(item);
        window.open(item.url, '_blank', 'noopener,noreferrer');
    };
    card.oncontextmenu = (e) => {
        if (editState.isEditMode) return;
        e.preventDefault();
        showSynopsisPanel(item, undefined, { toggleOnRepeat: true });
    };

    card.appendChild(createCardEditButton(item));
    card.appendChild(createDeleteButton(item.id, 'delete-icon-btn', '×'));
    card.appendChild(createCardImage(item));
    card.appendChild(createCardContent(item));
    return card;
};

const getCardColumnCount = (cards) => {
    const firstRowTop = cards[0].offsetTop;
    const nextRowStart = cards.findIndex(
        (card) => card.offsetTop !== firstRowTop
    );
    return nextRowStart === -1 ? cards.length : nextRowStart;
};

const handleCardNavigation = (e) => {
    if (
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) ||
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        !(e.target instanceof Element) ||
        e.target.closest('input, textarea, select, [contenteditable]')
    ) {
        return;
    }

    const cards = [...document.querySelectorAll('#listSection > .card')];
    if (cards.length === 0) return;

    let index = cards.indexOf(e.target.closest('.card'));
    if (index === -1) {
        index = cards.findIndex((card) =>
            card.classList.contains('synopsis-active')
        );
    }

    e.preventDefault();
    const isVertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    const columns = isVertical ? getCardColumnCount(cards) : cards.length;
    const nextIndex = getNextCardIndex(index, e.key, cards.length, columns);
    const card = cards[nextIndex];
    if (!card) return;

    const item = filterState.visibleItems.find(
        (item) => String(item.id) === card.dataset.id
    );
    if (!item) return;

    showSynopsisPanel(item);
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

const reconcileList = (listSection, items) => {
    const existing = new Map();
    listSection.querySelectorAll(':scope > .card').forEach((el) => {
        existing.set(el.dataset.id, el);
    });

    items.forEach((item) => {
        const idStr = String(item.id);
        const fresh = createCardElement(item);
        const old = existing.get(idStr);
        if (old) {
            old.replaceWith(fresh);
            existing.delete(idStr);
        }
        listSection.appendChild(fresh);
    });

    existing.forEach((el) => el.remove());
};

const renderList = ({ resetScroll = false } = {}) => {
    const listSection = document.getElementById('listSection');

    const tx = db.transaction(['items'], 'readonly');
    tx.objectStore('items').getAll().onsuccess = (e) => {
        let items = filterVisibleItems(
            e.target.result,
            filterState.selectedWindowId,
            filterState.selectedGroupId,
            filterState.searchQuery,
            TRASH.WINDOW_ID
        );
        if (filterState.noSynopsisOnly) {
            items = items.filter(isNoSynopsisItem);
        }
        items = sortItems(
            items,
            filterState.sortKey,
            filterState.sortAsc,
            parseVolume
        );
        if (filterState.dupCheckEnabled) {
            items = filterDuplicates(
                items,
                filterState.dupCheckLength,
                parseBaseTitle
            );
        }

        filterState.visibleItems = items;
        reconcileList(listSection, items);
        updateDragEnabled();

        if (resetScroll) {
            listSection.parentElement.scrollTop = 0;
        }

        document.getElementById('cardCount').textContent = `${items.length}件`;
    };
};

const initDragAndDrop = () => {
    if (sortableInstance) return;
    const listSection = document.getElementById('listSection');
    sortableInstance = Sortable.create(listSection, {
        animation: 150,
        disabled: filterState.sortKey !== 'sortOrder',
        onEnd: () => saveNewOrder()
    });
    initFilterDragAndDrop('windowFilterRow', 'windows');
    initFilterDragAndDrop('groupFilterRow', 'groups');
};

const initFilterDragAndDrop = (rowId, storeName) => {
    const row = document.getElementById(rowId);
    Sortable.create(row, {
        animation: 150,
        draggable: '[data-filter-id]',
        handle: '.filter-label',
        ghostClass: 'filter-sort-ghost',
        onMove: ({ related }) => related.matches('[data-filter-id]'),
        onEnd: ({ item, oldDraggableIndex, newDraggableIndex }) => {
            if (oldDraggableIndex !== newDraggableIndex && row.contains(item)) {
                saveFilterOrder(row, storeName);
            }
        }
    });
};

const saveFilterOrder = (row, storeName) => {
    const ids = Array.from(row.querySelectorAll('[data-filter-id]'), (btn) =>
        Number(btn.dataset.filterId)
    );
    const windowId = Number(row.dataset.windowId);
    const tx = db.transaction([storeName], 'readwrite');
    const store = tx.objectStore(storeName);
    store.getAll().onsuccess = (e) => {
        const entries = e.target.result.filter((entry) =>
            storeName === 'windows'
                ? entry.id !== TRASH.WINDOW_ID
                : entry.windowId === windowId && entry.id !== TRASH.GROUP_ID
        );
        reorderFilterEntries(entries, ids).forEach((entry) => store.put(entry));
    };
    tx.oncomplete = refreshFilterLabels;
    tx.onabort = () => {
        renderFilters({ syncSelections: false });
        showToast('並び順を保存できませんでした', { error: true });
    };
};

const updateDragEnabled = () => {
    if (sortableInstance) {
        sortableInstance.option(
            'disabled',
            filterState.sortKey !== 'sortOrder'
        );
    }
};

const saveNewOrder = () => {
    const cards = [...document.querySelectorAll('#listSection .card')];
    const tx = db.transaction(['items'], 'readwrite');
    const store = tx.objectStore('items');
    cards.forEach((card, index) => {
        const id = parseInt(card.dataset.id);
        store.get(id).onsuccess = (e) => {
            const data = e.target.result;
            if (data) {
                data.sortOrder = index;
                store.put(data);
            }
        };
    });
};

const fetchAllData = (callback) => {
    const backupData = { windows: [], groups: [], items: [] };
    const tx = db.transaction(['windows', 'groups', 'items'], 'readonly');
    tx.objectStore('windows').getAll().onsuccess = (e) =>
        (backupData.windows = e.target.result);
    tx.objectStore('groups').getAll().onsuccess = (e) =>
        (backupData.groups = e.target.result);
    tx.objectStore('items').getAll().onsuccess = (e) => {
        backupData.items = e.target.result.map(stripSynopsisForExport);
    };
    tx.oncomplete = () => callback(backupData);
};

const handleSaveFile = () => {
    fetchAllData(async (backupData) => {
        try {
            const handle = await window.showSaveFilePicker({
                suggestedName: 'url-vault-backup.json',
                types: [
                    {
                        description: 'JSON',
                        accept: { 'application/json': ['.json'] }
                    }
                ]
            });
            const writable = await handle.createWritable();
            await writable.write(JSON.stringify(backupData));
            await writable.close();
        } catch (e) {
            if (e.name !== 'AbortError')
                console.error('ファイルの保存に失敗しました', e);
        }
    });
};

const importData = (parsedData) => {
    if (!parsedData.windows || !parsedData.groups || !parsedData.items) {
        alert('データ構造が不正です');
        return false;
    }
    if (
        !confirm(
            'インポートを実行しますか？\n既存のデータはすべて置き換えられます。'
        )
    )
        return false;

    const tx = db.transaction(['windows', 'groups', 'items'], 'readwrite');
    tx.objectStore('windows').clear();
    tx.objectStore('groups').clear();
    tx.objectStore('items').clear();

    parsedData.windows.forEach((w) => tx.objectStore('windows').put(w));
    parsedData.groups.forEach((g) => tx.objectStore('groups').put(g));
    parsedData.items.forEach((i) => tx.objectStore('items').put(i));

    tx.oncomplete = () => {
        filterState.selectedWindowId = null;
        filterState.selectedGroupId = null;
        saveUIState();
        initApp();
    };
    return true;
};

const handleLoadFile = async () => {
    try {
        const [handle] = await window.showOpenFilePicker({
            types: [
                {
                    description: 'JSON',
                    accept: { 'application/json': ['.json'] }
                }
            ]
        });
        const file = await handle.getFile();
        const jsonString = await file.text();
        let parsedData;
        try {
            parsedData = JSON.parse(jsonString);
        } catch {
            alert('JSONのパースに失敗しました。');
            return;
        }
        importData(parsedData);
    } catch (e) {
        if (e.name !== 'AbortError')
            console.error('ファイルの読み込みに失敗しました', e);
    }
};

const pasteArea = document.getElementById('pasteArea');
const preview = document.getElementById('preview');

const request = indexedDB.open(DB.NAME, DB.VERSION);
request.onupgradeneeded = (e) => {
    db = e.target.result;
    db.createObjectStore('windows', { keyPath: 'id', autoIncrement: true });
    db.createObjectStore('groups', { keyPath: 'id', autoIncrement: true });
    db.createObjectStore('items', { keyPath: 'id', autoIncrement: true });
};
request.onsuccess = (e) => {
    db = e.target.result;
    initApp();
};

document.getElementById('toggleLeftBtn').addEventListener('click', () => {
    const leftPanel = document.getElementById('leftPanel');
    setLeftPanelHidden(!leftPanel.classList.contains('hidden'));
});

document.getElementById('toggleRightBtn').addEventListener('click', () => {
    uiState.rightPaneHidden = !uiState.rightPaneHidden;
    sessionStorage.setItem('synopsisPanelHidden', uiState.rightPaneHidden);
    updateRightPaneVisibility();
});

document.getElementById('toggleAsinModeBtn').addEventListener('click', () => {
    const nextMode = uiState.rightPaneMode === 'asin' ? 'synopsis' : 'asin';
    if (nextMode === 'asin' && uiState.rightPaneHidden) {
        uiState.rightPaneHidden = false;
        sessionStorage.setItem('synopsisPanelHidden', false);
    }
    switchRightPaneMode(nextMode);
});

document.getElementById('asinSelectAllBtn').addEventListener('click', () => {
    asinState.uncheckedGroupIds.clear();
    document
        .querySelectorAll('#asinGroupList input[type="checkbox"]')
        .forEach((cb) => {
            cb.checked = true;
        });
});

document.getElementById('asinDeselectAllBtn').addEventListener('click', () => {
    document
        .querySelectorAll('#asinGroupList input[type="checkbox"]')
        .forEach((cb) => {
            asinState.uncheckedGroupIds.add(parseInt(cb.value, 10));
            cb.checked = false;
        });
});

document
    .getElementById('executeAsinExportBtn')
    .addEventListener('click', executeAsinExport);

const randomOpenBtn = document.getElementById('randomOpenBtn');
randomOpenBtn.addEventListener('click', openRandomVisibleItem);

const resetRandomOpenHistory = (e) => {
    if (
        randomOpenBtn.contains(e.target) &&
        (e.type === 'click' ||
            (e.type === 'pointerdown' && e.button === 0) ||
            (e.type === 'keydown' && (e.key === 'Enter' || e.key === ' ')))
    ) {
        return;
    }
    uiState.randomOpenedItemIds.clear();
};

for (const type of [
    'pointerdown',
    'click',
    'contextmenu',
    'keydown',
    'input',
    'change',
    'paste',
    'wheel'
]) {
    document.addEventListener(type, resetRandomOpenHistory, {
        capture: true,
        passive: true
    });
}

document.getElementById('toggleNavBtn').addEventListener('click', () => {
    const navContainer = document.getElementById('navContainer');
    navContainer.classList.toggle('hidden');
    sessionStorage.setItem(
        'navContainerHidden',
        navContainer.classList.contains('hidden')
    );
});

document
    .getElementById('toggleEditModeBtn')
    .addEventListener('click', toggleEditMode);

initFilterEditForm(
    'windowEditForm',
    'windows',
    () => filterState.selectedWindowId,
    deleteWindow
);
initFilterEditForm(
    'groupEditForm',
    'groups',
    () => filterState.selectedGroupId,
    deleteGroup
);

document
    .getElementById('toggleDupCheckBtn')
    .addEventListener('click', toggleDupCheck);

document
    .getElementById('toggleNoSynopsisBtn')
    .addEventListener('click', toggleNoSynopsisOnly);

document
    .getElementById('dupCheckLengthInput')
    .addEventListener('input', (e) => {
        changeDupCheckLength(e.target.value);
    });

document.getElementById('toggleBlurBtn').addEventListener('click', () => {
    uiState.blurEnabled = !uiState.blurEnabled;
    const btn = document.getElementById('toggleBlurBtn');
    btn.style.backgroundColor = uiState.blurEnabled ? '#c62828' : '';
    btn.style.color = uiState.blurEnabled ? '#fff' : '';
    btn.textContent = uiState.blurEnabled ? '🔓 ぼかし解除' : '🔒 ぼかし';
    document.querySelectorAll('.card-img, .synopsis-image').forEach((img) => {
        img.classList.toggle('blurred', uiState.blurEnabled);
    });
});

document.getElementById('searchInput').addEventListener('input', (e) => {
    filterState.searchQuery = e.target.value.trim();
    updateSearchClearBtn();
    renderList({ resetScroll: true });
});

document.getElementById('searchClearBtn').addEventListener('click', () => {
    const searchInput = document.getElementById('searchInput');
    searchInput.value = '';
    filterState.searchQuery = '';
    updateSearchClearBtn();
    renderList({ resetScroll: true });
    searchInput.focus();
});

document.getElementById('searchInput').addEventListener('paste', (e) => {
    const pastedText = (e.clipboardData || window.clipboardData).getData(
        'text'
    );
    const lines = splitPasteLines(pastedText);
    if (lines.length < 2) return;
    e.preventDefault();
    const searchQuery = parseBaseTitle(lines[0]);
    e.target.value = searchQuery;
    filterState.searchQuery = searchQuery;
    updateSearchClearBtn();
    renderList({ resetScroll: true });
    document.getElementById('title').value = lines[0];
    document.getElementById('url').value = lines[1];
});

document
    .getElementById('itemWindowSelect')
    .addEventListener('change', () => updateGroupSelectBox());

document
    .getElementById('addWindowBtn')
    .addEventListener('click', executeAddWindow);

document
    .getElementById('addGroupBtn')
    .addEventListener('click', executeAddGroup);

document.getElementById('title').addEventListener('paste', (e) => {
    const hasImage = [...e.clipboardData.items].some(
        (item) => item.type.indexOf('image') !== -1
    );
    const hasPlainText = [...e.clipboardData.items].some(
        (item) => item.type === 'text/plain'
    );
    if (hasImage && !hasPlainText) {
        handleImagePaste(e);
    } else {
        handleTwoLinePaste(e);
    }
});
document.getElementById('url').addEventListener('paste', (e) => {
    const hasImage = [...e.clipboardData.items].some(
        (item) => item.type.indexOf('image') !== -1
    );
    const hasPlainText = [...e.clipboardData.items].some(
        (item) => item.type === 'text/plain'
    );
    if (hasImage && !hasPlainText) handleImagePaste(e);
});
pasteArea.addEventListener('paste', handleImagePaste);

document.getElementById('saveBtn').addEventListener('click', saveItem);

document
    .getElementById('fetchAllSynopsisBtn')
    .addEventListener('click', () => fetchAllSynopsis(false));
document
    .getElementById('fetchAllSynopsisForceBtn')
    .addEventListener('click', () => fetchAllSynopsis(true));

document.getElementById('emptyTrashBtn').addEventListener('click', emptyTrash);

document.addEventListener('keydown', handleCardNavigation);

document
    .querySelector('.list-section-wrapper')
    .addEventListener('click', (e) => {
        if (e.target.closest('.card')) return;
        clearSynopsisPanelSelection();
    });

document
    .getElementById('toggleAddPositionBtn')
    .addEventListener('click', () => {
        editState.addPositionTop = !editState.addPositionTop;
        updateAddPositionBtn();
        saveUIState();
    });

document
    .getElementById('exportFileBtn')
    .addEventListener('click', handleSaveFile);
document
    .getElementById('importFileBtn')
    .addEventListener('click', handleLoadFile);
