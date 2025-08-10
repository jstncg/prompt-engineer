// Simple popup script (vanilla JS for minimal bundle size)

class PopupController {
  constructor() {
    this.isEnabled = true;
    this.stats = {
      promptsImproved: 0,
      fixesApplied: 0,
      totalQuality: 0,
      qualityCount: 0
    };
    
    this.init();
  }

  async init() {
    await this.loadSettings();
    await this.loadStats();
    this.setupEventListeners();
    this.updateUI();
  }

  async loadSettings() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_SETTINGS'
      });
      
      if (response && !response.error) {
        const currentHost = await this.getCurrentHost();
        this.isEnabled = response.enabledSites.includes('*') || 
                        response.enabledSites.includes(currentHost);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  async loadStats() {
    try {
      const result = await chrome.storage.local.get(['dailyStats']);
      if (result.dailyStats) {
        this.stats = { ...this.stats, ...result.dailyStats };
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }

  async getCurrentHost() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return new URL(tab.url).hostname;
    } catch (error) {
      return '';
    }
  }

  setupEventListeners() {
    document.getElementById('toggleBtn').addEventListener('click', () => {
      this.toggleExtension();
    });

    document.getElementById('settingsBtn').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });

    document.getElementById('helpLink').addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ 
        url: 'https://github.com/your-repo/prompt-engineer-extension#readme' 
      });
    });
  }

  async toggleExtension() {
    try {
      const currentHost = await this.getCurrentHost();
      const settings = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
      
      if (!settings || settings.error) return;

      let enabledSites = settings.enabledSites || [];
      
      if (this.isEnabled) {
        // Disable for this site
        enabledSites = enabledSites.filter(site => site !== '*' && site !== currentHost);
        if (enabledSites.length === 0) {
          enabledSites = [];
        }
        this.isEnabled = false;
      } else {
        // Enable for this site
        if (!enabledSites.includes(currentHost)) {
          enabledSites.push(currentHost);
        }
        this.isEnabled = true;
      }

      await chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        payload: { enabledSites }
      });

      this.updateUI();
      
      // Reload the current tab to apply changes
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab.id) {
        chrome.tabs.reload(tab.id);
      }
      
    } catch (error) {
      console.error('Failed to toggle extension:', error);
    }
  }

  updateUI() {
    const statusEl = document.getElementById('status');
    const statusTextEl = document.getElementById('statusText');
    const toggleBtn = document.getElementById('toggleBtn');

    if (this.isEnabled) {
      statusEl.className = 'status enabled';
      statusTextEl.textContent = '✅ Active on this site';
      toggleBtn.textContent = 'Disable for this site';
    } else {
      statusEl.className = 'status disabled';
      statusTextEl.textContent = '❌ Disabled on this site';
      toggleBtn.textContent = 'Enable for this site';
    }

    // Update stats
    document.getElementById('promptsImproved').textContent = this.stats.promptsImproved;
    document.getElementById('fixesApplied').textContent = this.stats.fixesApplied;
    
    const avgQuality = this.stats.qualityCount > 0 
      ? Math.round(this.stats.totalQuality / this.stats.qualityCount)
      : '--';
    document.getElementById('avgQuality').textContent = avgQuality;
  }
}

// Initialize popup when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
  });
} else {
  new PopupController();
}
