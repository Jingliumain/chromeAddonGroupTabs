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

        await chrome.tabGroups.update(groupId, {
            title: title,
            color: color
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
            } catch (e) { }
        }
    }
}

// Listen for commands
chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'group-tabs') {
        await groupTabsByDomain();
    } else if (command === 'ungroup-tabs') {
        await ungroupAll();
    }
});

// Listen for messages from popup/sidepanel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'group') {
        groupTabsByDomain();
    } else if (request.action === 'ungroup') {
        ungroupAll();
    }
});

// Auto-ungroup monitoring
chrome.tabs.onRemoved.addListener(checkAndUngroupEmptyGroups);
chrome.tabs.onUpdated.addListener(checkAndUngroupEmptyGroups);
chrome.tabs.onDetached.addListener(checkAndUngroupEmptyGroups);
