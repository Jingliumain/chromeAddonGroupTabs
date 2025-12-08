const VALID_COLORS = [
    "grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"
];

function getDomainColor(domain) {
    let hash = 0;
    for (let i = 0; i < domain.length; i++) {
        hash = domain.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % VALID_COLORS.length;
    return VALID_COLORS[index];
}

// --- Persistence Logic ---
async function saveCollapsedState(domain, isCollapsed) {
    const data = {};
    data[`collapsed_${domain}`] = isCollapsed;
    await chrome.storage.local.set(data);
}

async function getCollapsedState(domain) {
    const result = await chrome.storage.local.get(`collapsed_${domain}`);
    return result[`collapsed_${domain}`] || false;
}

// --- Core Logic ---

async function groupTabsByDomain() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = {};

    tabs.forEach(tab => {
        if (!tab.url) return;
        try {
            const url = new URL(tab.url);
            const domain = url.hostname;
            if (!groups[domain]) groups[domain] = [];
            groups[domain].push(tab.id);
        } catch (e) { }
    });

    for (const [domain, tabIds] of Object.entries(groups)) {
        // Single tab exclusion
        if (tabIds.length < 2) continue;

        const groupId = await chrome.tabs.group({ tabIds });
        const color = getDomainColor(domain);
        const title = `${domain} (${tabIds.length})`;

        // Restore collapsed state
        const collapsed = await getCollapsedState(domain);

        await chrome.tabGroups.update(groupId, {
            title: title,
            color: color,
            collapsed: collapsed
        });
    }
}

async function ungroupAll() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const tabIds = tabs.map(t => t.id);
    await chrome.tabs.ungroup(tabIds);
}

async function checkAndUngroupEmptyGroups() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = {};

    // Map groupIds to tabs
    tabs.forEach(tab => {
        if (tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
            if (!groups[tab.groupId]) groups[tab.groupId] = [];
            groups[tab.groupId].push(tab);
        }
    });

    for (const [groupId, groupTabs] of Object.entries(groups)) {
        // If group has 1 or 0 tabs, ungroup it
        if (groupTabs.length <= 1) {
            const ids = groupTabs.map(t => t.id);
            try {
                await chrome.tabs.ungroup(ids);
            } catch (e) { /* ignore if already ungrouped */ }
        } else {
            // Update Title count if > 1
            try {
                const firstTab = groupTabs[0];
                const url = new URL(firstTab.url);
                const domain = url.hostname;
                const title = `${domain} (${groupTabs.length})`;
                await chrome.tabGroups.update(parseInt(groupId), { title: title });
                // We don't force collapse state here, let user toggle it naturally
            } catch (e) { }
        }
    }
}

// --- Event Listeners ---

// 1. Commands
chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'group-tabs') {
        await groupTabsByDomain();
    } else if (command === 'ungroup-tabs') {
        await ungroupAll();
    }
});

// 2. Messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'group') {
        groupTabsByDomain();
    } else if (request.action === 'ungroup') {
        ungroupAll();
    } else if (request.action === 'openShortcuts') {
        chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    }
});

// 3. Auto-Ungroup Monitoring
chrome.tabs.onRemoved.addListener(checkAndUngroupEmptyGroups);
chrome.tabs.onUpdated.addListener(checkAndUngroupEmptyGroups);
chrome.tabs.onDetached.addListener(checkAndUngroupEmptyGroups);

// 4. Persistence Monitoring (Group Collapsed/Expanded)
chrome.tabGroups.onUpdated.addListener(async (group) => {
    // We need to find the domain for this group to save state
    // Groups don't store "domain" metadata natively, but we put it in title "domain.com (3)"
    // Parsing title is risky if user renames it, but it's our best bet or query tabs.
    // Querying tabs is safer to find domain.

    if (group.title) {
        const match = group.title.match(/^(.+) \(\d+\)$/);
        if (match) {
            const domain = match[1];
            await saveCollapsedState(domain, group.collapsed);
            return;
        }
    }

    // Fallback: check tabs in group
    const tabs = await chrome.tabs.query({ groupId: group.id });
    if (tabs.length > 0 && tabs[0].url) {
        try {
            const domain = new URL(tabs[0].url).hostname;
            await saveCollapsedState(domain, group.collapsed);
        } catch (e) { }
    }
});

// 5. Auto-Join Logic (New Tab Inherits Group)
chrome.tabs.onCreated.addListener(async (tab) => {
    // If tab has openerTabId, check it
    let parentTabId = tab.openerTabId;

    // If no opener, check sensitive active tab in current window
    if (!parentTabId) {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            parentTabId = activeTab.id;
        }
    }

    if (parentTabId) {
        try {
            const parentTab = await chrome.tabs.get(parentTabId);
            if (parentTab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
                await chrome.tabs.group({ tabIds: tab.id, groupId: parentTab.groupId });
            }
        } catch (e) {
            console.log("Error inheriting group:", e);
        }
    }
});
