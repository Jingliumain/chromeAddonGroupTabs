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
    for (const [key, emoji] of Object.entries(DOMAIN_EMOJIS)) {
        if (domain === key || domain.endsWith('.' + key)) {
            return emoji;
        }
    }
    return '📄';
}

document.addEventListener('DOMContentLoaded', () => {
    const groupBtn = document.getElementById('groupTabsBtn');
    const ungroupBtn = document.getElementById('ungroupBtn');

    // Group Logic
    groupBtn.addEventListener('click', async () => {
        try {
            const tabs = await chrome.tabs.query({ currentWindow: true });
            const groups = {};

            // Group tabs by domain
            tabs.forEach(tab => {
                if (!tab.url) return;
                try {
                    const url = new URL(tab.url);
                    const domain = url.hostname;
                    if (!groups[domain]) {
                        groups[domain] = [];
                    }
                    groups[domain].push(tab.id);
                } catch (e) { }
            });

            // Create tab groups
            for (const [domain, tabIds] of Object.entries(groups)) {
                // [NEW] Single tab exclusion
                if (tabIds.length < 2) continue;

                const groupId = await chrome.tabs.group({ tabIds });

                // [NEW] Smart Emojis & Colors
                const emoji = getEmoji(domain);
                const color = getDomainColor(domain);

                await chrome.tabGroups.update(groupId, {
                    title: `${emoji} ${domain}`,
                    color: color
                });
            }

        } catch (error) {
            console.error('Error grouping tabs:', error);
        }
    });

    // Ungroup Logic
    if (ungroupBtn) {
        ungroupBtn.addEventListener('click', async () => {
            try {
                const tabs = await chrome.tabs.query({ currentWindow: true });
                const tabIds = tabs.map(t => t.id);
                await chrome.tabs.ungroup(tabIds);
            } catch (error) {
                console.error('Error ungrouping:', error);
            }
        });
    }
});
