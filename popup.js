document.addEventListener('DOMContentLoaded', () => {
    const groupBtn = document.getElementById('groupTabsBtn');
    const ungroupBtn = document.getElementById('ungroupBtn');

    groupBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'group' });
        // window.close(); // Optional
    });

    if (ungroupBtn) {
        ungroupBtn.addEventListener('click', () => {
            chrome.runtime.sendMessage({ action: 'ungroup' });
        });
    }
});
