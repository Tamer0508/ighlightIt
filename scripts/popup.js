// scripts/popup.js
document.addEventListener('DOMContentLoaded', () => {
    const toggleTranslate = document.getElementById('toggleTranslate');
    const toggleAutoTranslate = document.getElementById('toggleAutoTranslate');
    const toggleClickTranslate = document.getElementById('toggleClickTranslate');
    const langSelect = document.getElementById('langSelect');
    const colorPicker = document.getElementById('colorPicker');
  
    // Установим безопасные дефолты и отобразим
    chrome.storage.sync.get({
      translateEnabled: true,
      autoTranslate: false,
      clickTranslate: false,
      language: 'en',
      themeColor: '#6366f1'
    }, (res) => {
      toggleTranslate.checked = !!res.translateEnabled;
      if (toggleAutoTranslate) toggleAutoTranslate.checked = !!res.autoTranslate;
      if (toggleClickTranslate) toggleClickTranslate.checked = !!res.clickTranslate;
      langSelect.value = res.language || 'en';
      colorPicker.value = res.themeColor || '#6366f1';
      document.body.style.setProperty('--accent-color', res.themeColor || '#6366f1');
    });
  
    // Слушаем изменения и сохраняем
    toggleTranslate.addEventListener('change', () => {
      chrome.storage.sync.set({ translateEnabled: toggleTranslate.checked });
    });
  
    if (toggleAutoTranslate) {
      toggleAutoTranslate.addEventListener('change', () => {
        chrome.storage.sync.set({ autoTranslate: toggleAutoTranslate.checked });
      });
    }
  
    if (toggleClickTranslate) {
      toggleClickTranslate.addEventListener('change', () => {
        chrome.storage.sync.set({ clickTranslate: toggleClickTranslate.checked });
      });
    }
  
    langSelect.addEventListener('change', () => {
      chrome.storage.sync.set({ language: langSelect.value });
    });
  
    colorPicker.addEventListener('input', () => {
      const color = colorPicker.value;
      document.body.style.setProperty('--accent-color', color);
      chrome.storage.sync.set({ themeColor: color });
    });
  });
  