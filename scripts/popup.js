document.addEventListener('DOMContentLoaded', () => {
  const toggleAutoTranslate = document.getElementById('toggleAutoTranslate');
  const toggleClickTranslate = document.getElementById('toggleClickTranslate');
  const langSelect = document.getElementById('langSelect');
  const colorPicker = document.getElementById('colorPicker');

  // === Локализация текста ===
  const translations = {
    en: {
      popupTitle: "Settings",
      langOpen: "Open Settings",
      langClose: "Open Dictionary",
      editOpen: "Edit",
      editClose: "Edit",
      autoTranslateLabel: "Auto translate selection",
      autoTranslateDesc: "Automatically translate highlighted text.",
      clickTranslateLabel: "Click to translate",
      clickTranslateDesc: "Click on any word to translate it.",
      langLabel: "Language",
      colorLabel: "Customize color"
    },
    ru: {
      popupTitle: "Настройки",
      langOpen: "Открыть Настройки",
      langClose: "Открыть Словарь",
      editOpen: "Изменить",
      editClose: "Изменить",
      autoTranslateLabel: "Автоматический перевод выделенного",
      autoTranslateDesc: "Автоматически переводить выделенный текст.",
      clickTranslateLabel: "Перевод по клику",
      clickTranslateDesc: "Переводить слово по клику.",
      langLabel: "Язык интерфейса",
      colorLabel: "Настроить цвет"
    },
    kk: {
      popupTitle: "Баптаулар",
      langOpen: "Параметрлерді Ашу",
      langClose: "Сөздікті Ашу",
      editOpen: "Өзгерту",
      editClose: "Өзгерту",
      autoTranslateLabel: "Мәтінді автоматты аудару",
      autoTranslateDesc: "Бөлектелген мәтінді автоматты түрде аударады.",
      clickTranslateLabel: "Басқанда аудару",
      clickTranslateDesc: "Сөзді басқанда аударады.",
      langLabel: "Тіл",
      colorLabel: "Түсті баптау"
    }
  };

  function applyTranslations(lang) {
    const t = translations[lang] || translations.en;
    for (const [id, text] of Object.entries(t)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
  }

  // === Загружаем настройки ===
  chrome.storage.sync.get({
    autoTranslate: false,
    clickTranslate: false,
    language: 'en',
    themeColor: '#6366f1'
  }, (res) => {
    toggleAutoTranslate.checked = !!res.autoTranslate;
    toggleClickTranslate.checked = !!res.clickTranslate;
    langSelect.value = res.language || 'en';
    colorPicker.value = res.themeColor || '#6366f1';

    document.body.style.setProperty('--accent-color', res.themeColor || '#6366f1');
    applyTranslations(res.language || 'en');
  });

  // === Обработчики изменений ===
  toggleAutoTranslate.addEventListener('change', () => {
    chrome.storage.sync.set({ autoTranslate: toggleAutoTranslate.checked });
  });

  toggleClickTranslate.addEventListener('change', () => {
    chrome.storage.sync.set({ clickTranslate: toggleClickTranslate.checked });
  });

  langSelect.addEventListener('change', () => {
    const lang = langSelect.value;
    chrome.storage.sync.set({ language: lang });
    applyTranslations(lang);
  });

  colorPicker.addEventListener('input', () => {
    const color = colorPicker.value;
    document.body.style.setProperty('--accent-color', color);
    chrome.storage.sync.set({ themeColor: color });
  
    chrome.tabs.query({}, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, { action: "updateTheme", color });
      }
    });
  });  
});

document.addEventListener("DOMContentLoaded", () => {
  const themeSelect = document.getElementById("theme");

  let darkLink = document.getElementById("dark-theme");
  let lightLink = document.getElementById("light-theme");

  if (!darkLink) {
    darkLink = document.createElement("link");
    darkLink.id = "dark-theme";
    darkLink.rel = "stylesheet";
    darkLink.href = "styles/popup-dark.css";
    document.head.appendChild(darkLink);
  }

  if (!lightLink) {
    lightLink = document.createElement("link");
    lightLink.id = "light-theme";
    lightLink.rel = "stylesheet";
    lightLink.href = "styles/popup-light.css";
    lightLink.disabled = true;
    document.head.appendChild(lightLink);
  }

  chrome.storage.sync.get({ theme: "dark" }, (res) => {
    const theme = res.theme;
    themeSelect.value = theme;
    applyTheme(theme, false); // без анимации при старте
  });

  themeSelect.addEventListener("change", (e) => {
    const newTheme = e.target.value;
    chrome.storage.sync.set({ theme: newTheme });
    applyTheme(newTheme, true);
  });

  function applyTheme(theme, animate = true) {
    const body = document.body;

    if (animate) {
      body.classList.add("theme-fade");
      setTimeout(() => body.classList.remove("theme-fade"), 300);
    }

    if (theme === "light") {
      darkLink.disabled = true;
      lightLink.disabled = false;
    } else {
      darkLink.disabled = false;
      lightLink.disabled = true;
    }
  }
});
