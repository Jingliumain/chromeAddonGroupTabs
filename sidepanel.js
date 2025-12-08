// Emojis mapping for common domains
const DOMAIN_EMOJIS = {
    'github.com': '💻',
    'google.com': '🔍',
    'youtube.com': '🎥',
    'twitter.com': '🐦',
    'x.com': '🐦',
    'reddit.com': '👽',
    'amazon.com': '🛒',
    'amazon.co.jp': '🛒',
    'gmail.com': '📧',
    'stackoverflow.com': '📚',
    'chatgpt.com': '🤖',
    'notion.so': '📓'
};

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

function getEmoji(domain) {
    // Check exact match or if domain ends with key
    for (const [key, emoji] of Object.entries(DOMAIN_EMOJIS)) {
        if (domain === key || domain.endsWith('.' + key)) {
            return emoji;
        }
    }
    return '📄';
}

async function renderTabList() {
    const listContainer = document.getElementById('tabList');
    listContainer.innerHTML = '';

    const tabs = await chrome.tabs.query({ currentWindow: true });

    // Group by domain for display
    const groups = {};
    tabs.forEach(tab => {
        let domain = 'Other';
        try {
            if (tab.url) {
                domain = new URL(tab.url).hostname;
            }
        } catch (e) { }

        if (!groups[domain]) groups[domain] = [];
        groups[domain].push(tab);
    });

    for (const [domain, domainTabs] of Object.entries(groups)) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'domain-group';

        const header = document.createElement('div');
        header.className = 'domain-header';
        header.textContent = `${getEmoji(domain)} ${domain}`;
        groupDiv.appendChild(header);

        domainTabs.forEach(tab => {
            const tabDiv = document.createElement('div');
            tabDiv.className = 'tab-item' + (tab.active ? ' active' : '');

            // Favicon if available
            if (tab.favIconUrl) {
                const img = document.createElement('img');
                img.src = tab.favIconUrl;
                img.className = 'tab-icon';
                tabDiv.appendChild(img);
            }

            const title = document.createElement('span');
            title.className = 'tab-title';
            title.textContent = tab.title;
            tabDiv.appendChild(title);

            tabDiv.onclick = () => {
                chrome.tabs.update(tab.id, { active: true });
            };

            groupDiv.appendChild(tabDiv);
        });

        listContainer.appendChild(groupDiv);
    }
}

async function groupTabsSmart() {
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
        const emoji = getEmoji(domain);
        const color = getDomainColor(domain);

        await chrome.tabGroups.update(groupId, {
            title: `${emoji} ${domain}`,
            color: color
        });
    }
}

async function ungroupAll() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const tabIds = tabs.map(t => t.id);
    await chrome.tabs.ungroup(tabIds);
}

document.addEventListener('DOMContentLoaded', () => {
    renderTabList();

    document.getElementById('groupBtn').addEventListener('click', async () => {
        await groupTabsSmart();
        renderTabList(); // Re-render logic? Actually Chrome events will trigger re-render
    });

    document.getElementById('ungroupBtn').addEventListener('click', async () => {
        await ungroupAll();
    });
});

// Update list on tab changes
chrome.tabs.onUpdated.addListener(renderTabList);
chrome.tabs.onActivated.addListener(renderTabList);
chrome.tabs.onRemoved.addListener(renderTabList);
chrome.tabs.onCreated.addListener(renderTabList);
