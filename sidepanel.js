// Emojis mapping for common domains (only used for display in list if needed, but requested to remove emojis from group title)
// We will just show domain in the list for now.

const DOMAIN_EMOJIS = {
    'github.com': '💻',
    'google.com': '🔍',
    'youtube.com': '🎥',
    // ... (Optional for list UI, but user asked to remove icons from group title. We can keep them in side panel for decoration if desired, or remove.)
};

function getEmoji(domain) {
    // Simple fallback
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
        // Display: Domain (count)
        header.textContent = `${domain} (${domainTabs.length})`;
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

document.addEventListener('DOMContentLoaded', () => {
    renderTabList();

    document.getElementById('groupBtn').addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'group' });
    });

    document.getElementById('ungroupBtn').addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'ungroup' });
    });
});

// Update list on tab changes
chrome.tabs.onUpdated.addListener(renderTabList);
chrome.tabs.onActivated.addListener(renderTabList);
chrome.tabs.onRemoved.addListener(renderTabList);
chrome.tabs.onCreated.addListener(renderTabList);
chrome.tabGroups.onUpdated.addListener(renderTabList); // Listen to group updates
