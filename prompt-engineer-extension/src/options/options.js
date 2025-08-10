// Options page controller
class OptionsController {
  constructor() {
    this.settings = {
      apiKey: '',
      apiEndpoint: 'https://api.anthropic.com',
      enabledSites: ['*'],
      autoLint: true,
      showQualityScore: true,
      defaultModel: 'anthropic',
      defaultStyle: 'concise-analyst'
    };
    
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.setupEventListeners();
    this.updateUI();
  }

  async loadSettings() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_SETTINGS'
      });
      
      if (response && !response.error) {
        this.settings = { ...this.settings, ...response };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.showError('Failed to load settings');
    }
  }

  setupEventListeners() {
    // Save button
    document.getElementById('saveBtn').addEventListener('click', () => {
      this.saveSettings();
    });

    // Reset button
    document.getElementById('resetBtn').addEventListener('click', () => {
      this.resetSettings();
    });

    // Enable all sites checkbox
    document.getElementById('enableAllSites').addEventListener('change', (e) => {
      if (e.target.checked) {
        this.settings.enabledSites = ['*'];
        this.updateSiteList();
      }
    });

    // Add site button
    document.getElementById('addSiteBtn').addEventListener('click', () => {
      this.addSite();
    });

    // Enter key in site input
    document.getElementById('newSite').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.addSite();
      }
    });

    // Form inputs
    ['apiKey', 'apiEndpoint', 'defaultModel', 'defaultStyle'].forEach(id => {
      document.getElementById(id).addEventListener('change', (e) => {
        this.settings[id] = e.target.value;
      });
    });

    ['autoLint', 'showQualityScore'].forEach(id => {
      document.getElementById(id).addEventListener('change', (e) => {
        this.settings[id] = e.target.checked;
      });
    });
  }

  updateUI() {
    // Update form fields
    document.getElementById('apiKey').value = this.settings.apiKey || '';
    document.getElementById('apiEndpoint').value = this.settings.apiEndpoint || '';
    document.getElementById('autoLint').checked = this.settings.autoLint;
    document.getElementById('showQualityScore').checked = this.settings.showQualityScore;
    document.getElementById('defaultModel').value = this.settings.defaultModel || 'anthropic';
    document.getElementById('defaultStyle').value = this.settings.defaultStyle || 'concise-analyst';

    // Update site permissions
    const enableAllSites = this.settings.enabledSites.includes('*');
    document.getElementById('enableAllSites').checked = enableAllSites;

    this.updateSiteList();
  }

  updateSiteList() {
    const siteList = document.getElementById('siteList');
    siteList.innerHTML = '';

    const sites = this.settings.enabledSites.filter(site => site !== '*');
    
    if (sites.length === 0 && !this.settings.enabledSites.includes('*')) {
      siteList.innerHTML = '<div style="color: #6b7280; text-align: center; padding: 16px;">No specific sites enabled</div>';
      return;
    }

    if (this.settings.enabledSites.includes('*')) {
      siteList.innerHTML = '<div style="color: #059669; text-align: center; padding: 16px;">✅ Enabled on all websites</div>';
      return;
    }

    sites.forEach(site => {
      const siteItem = document.createElement('div');
      siteItem.className = 'site-item';
      siteItem.innerHTML = `
        <span>${site}</span>
        <button class="remove-btn" data-site="${site}">✕</button>
      `;
      
      siteItem.querySelector('.remove-btn').addEventListener('click', () => {
        this.removeSite(site);
      });
      
      siteList.appendChild(siteItem);
    });
  }

  addSite() {
    const siteInput = document.getElementById('newSite');
    const site = siteInput.value.trim().toLowerCase();
    
    if (!site) return;

    // Basic validation
    if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(site)) {
      this.showError('Please enter a valid domain (e.g., example.com)');
      return;
    }

    // Remove "enable all sites" if adding specific site
    if (this.settings.enabledSites.includes('*')) {
      this.settings.enabledSites = [];
      document.getElementById('enableAllSites').checked = false;
    }

    if (!this.settings.enabledSites.includes(site)) {
      this.settings.enabledSites.push(site);
      siteInput.value = '';
      this.updateSiteList();
    }
  }

  removeSite(site) {
    this.settings.enabledSites = this.settings.enabledSites.filter(s => s !== site);
    this.updateSiteList();
  }

  async saveSettings() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        payload: this.settings
      });

      if (response && response.success) {
        this.showSuccess('Settings saved successfully!');
      } else {
        this.showError('Failed to save settings');
      }
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showError('Failed to save settings');
    }
  }

  resetSettings() {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      this.settings = {
        apiKey: '',
        apiEndpoint: 'https://api.anthropic.com',
        enabledSites: ['*'],
        autoLint: true,
        showQualityScore: true,
        defaultModel: 'anthropic',
        defaultStyle: 'concise-analyst'
      };
      
      this.updateUI();
      this.saveSettings();
    }
  }

  showSuccess(message) {
    const successEl = document.getElementById('successMessage');
    successEl.textContent = message;
    successEl.style.display = 'block';
    
    const errorEl = document.getElementById('errorMessage');
    errorEl.style.display = 'none';
    
    setTimeout(() => {
      successEl.style.display = 'none';
    }, 3000);
  }

  showError(message) {
    const errorEl = document.getElementById('errorMessage');
    errorEl.textContent = message;
    errorEl.style.display = 'block';
    
    const successEl = document.getElementById('successMessage');
    successEl.style.display = 'none';
    
    setTimeout(() => {
      errorEl.style.display = 'none';
    }, 5000);
  }
}

// Initialize options page when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new OptionsController();
  });
} else {
  new OptionsController();
}
