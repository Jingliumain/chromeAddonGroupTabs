document.addEventListener('DOMContentLoaded', () => {
    const groupBtn = document.getElementById('groupTabsBtn');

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
                } catch (e) {
                    // Ignore invalid URLs
                }
            });

            // Create tab groups
            for (const [domain, tabIds] of Object.entries(groups)) {
                if (tabIds.length > 0) {
                    const groupId = await chrome.tabs.group({ tabIds });
                    await chrome.tabGroups.update(groupId, { title: domain });
                }
            }

            // Close popup after action (optional)
            // window.close();

        } catch (error) {
            console.error('Error grouping tabs:', error);
        }
    });
});
