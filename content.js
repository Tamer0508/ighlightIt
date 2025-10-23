let currentLanguage = "en";
let translationCache = {};
let currentTheme = "dark";

chrome.storage.sync.get({ theme: "dark" }, (res) => {
  currentTheme = res.theme;
  applyTheme(currentTheme);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.theme) {
    currentTheme = changes.theme.newValue;
    applyTheme(currentTheme);
  }
});

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

// === Загрузка языка ===
chrome.storage.sync.get({ language: "en" }, (res) => {
  currentLanguage = res.language;
});
chrome.storage.sync.get({ themeColor: "#6366f1" }, (res) => {
  currentThemeColor = res.themeColor;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.language) {
    currentLanguage = changes.language.newValue;
    const overlay = document.getElementById("dictionary-overlay");
    if (overlay) loadDictionary();
  }
});

// === Локализация ===
const dictionaryTexts = {
  en: { word: "Word", translation: "Translation", empty: "The dictionary is empty" },
  ru: { word: "Слово", translation: "Перевод", empty: "Словарь пуст" },
  kk: { word: "Сөз", translation: "Аударма", empty: "Сөздік бос" },
};

// === Показ словаря ===
async function showDictionary() {
  if (document.getElementById("dictionary-overlay")) return;

  const cssURL = chrome.runtime.getURL("dictionary.css");
  const html = `
    <div id="dictionary-overlay">
      <div id="dictionary-container">
        <div id="dictionary-header">
          <div id="logo-area"><img id="logo"></div>
          <div id="header-buttons">
            <img id="settings-icon" title="Настройки">
            <img id="close-icon" title="Закрыть">
          </div>
        </div>
        <div id="dictionary-content">
          <div id="table-header">
            <div>${dictionaryTexts[currentLanguage]?.word || "Word"}</div>
            <div>${dictionaryTexts[currentLanguage]?.translation || "Translation"}</div>
          </div>
          <div id="dictionary-list"></div>
        </div>
      </div>
    </div>
  `;

  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  // Подключаем CSS один раз
  if (!document.querySelector("#dict-style")) {
    const style = document.createElement("link");
    style.id = "dict-style";
    style.rel = "stylesheet";
    style.href = cssURL;
    document.head.appendChild(style);
  }

  document.getElementById("logo").src = chrome.runtime.getURL("images/logo.png");
  document.getElementById("settings-icon").src = chrome.runtime.getURL("images/settings.png");
  document.getElementById("close-icon").src = chrome.runtime.getURL("images/close.png");

  // === Кнопка закрытия ===
  document.getElementById("close-icon").addEventListener("click", () => {
    const overlay = document.getElementById("dictionary-overlay");
    overlay.classList.add("fade-out");
    setTimeout(() => overlay?.remove(), 200);
  });

  // === Кнопка настроек (popup) ===
  document.getElementById("settings-icon").addEventListener("click", async () => {
    try {
      await chrome.runtime.sendMessage({ action: "openPopupMenu" });
    } catch {
      chrome.runtime.openOptionsPage?.();
    }
  });

  loadDictionary();
}

// === Перевод пачкой ===
async function batchTranslate(words, sourceLang = "auto", targetLang = "ru") {
  const results = [];
  for (const w of words) {
    try {
      const res = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
          w
        )}`
      );
      const data = await res.json();
      results.push(data[0][0][0]);
    } catch {
      results.push("—");
    }
  }
  return results;
}

// === Загрузка словаря ===
async function loadDictionary() {
  chrome.storage.local.get({ dictionary: [], translationCache: {} }, async (data) => {
    translationCache = data.translationCache || {};

    const list = document.getElementById("dictionary-list");
    const header = document.getElementById("table-header");
    if (!list || !header) return;

    header.children[0].textContent =
      dictionaryTexts[currentLanguage]?.word || "Word";
    header.children[1].textContent =
      dictionaryTexts[currentLanguage]?.translation || "Translation";
    list.innerHTML = "";

    if (!data.dictionary.length) {
      list.innerHTML = `<p class="empty">${
        dictionaryTexts[currentLanguage]?.empty || "Empty"
      }</p>`;
      return;
    }

    const missing = data.dictionary
      .map(({ word }) => word)
      .filter((word) => !translationCache[`${word}|${currentLanguage}`]);

    if (missing.length) {
      const translations = await batchTranslate(missing, "auto", currentLanguage);
      missing.forEach((word, i) => {
        const pretty =
          translations[i].charAt(0).toUpperCase() +
          translations[i].slice(1).toLowerCase();
        translationCache[`${word}|${currentLanguage}`] = pretty;
      });
      await chrome.storage.local.set({ translationCache });
    }

    data.dictionary.forEach(({ word }) => {
      const translation =
        translationCache[`${word}|${currentLanguage}`] || "—";

      const prettyWord =
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      const prettyTranslation =
        translation.charAt(0).toUpperCase() +
        translation.slice(1).toLowerCase();

      const row = document.createElement("div");
      row.className = "word-row";
      row.innerHTML = `
        <div class="word-cell">${prettyWord}</div>
        <div class="translation-cell">
          ${prettyTranslation}
          <img src="${chrome.runtime.getURL(
            "images/close.png"
          )}" class="delete-icon" title="Удалить">
        </div>
      `;

      const deleteIcon = row.querySelector(".delete-icon");
      deleteIcon.addEventListener("click", async (e) => {
        e.stopPropagation();
        row.classList.add("fade-out");

        setTimeout(async () => {
          const updated = data.dictionary.filter((item) => item.word !== word);
          await chrome.storage.local.set({ dictionary: updated });
          delete translationCache[`${word}|${currentLanguage}`];
          await chrome.storage.local.set({ translationCache });
          row.remove();

          if (updated.length === 0) {
            list.innerHTML = `<p class="empty">${
              dictionaryTexts[currentLanguage]?.empty || "Empty"
            }</p>`;
          }
        }, 200);
      });

      list.appendChild(row);
    });
  });
}

// === Обработчик перевода выделенного текста ===
// === Обработчик перевода выделенного текста ===
async function showTranslationPopup(text, rect) {
  const oldPopup = document.getElementById("translate-popup");
  if (oldPopup) oldPopup.remove();

  const popup = document.createElement("div");
  popup.id = "translate-popup";
  popup.innerHTML = `
    <div class="translate-header">
      <span>Translation</span>
      <button id="close-translate">×</button>
    </div>
    <div class="translate-body">Translating...</div>
  `;
  document.body.appendChild(popup);

  const style = document.createElement("style");
  style.textContent = `
    #translate-popup {
      position: absolute;
      z-index: 999999;
      max-width: 380px;
      min-width: 220px;
      background: linear-gradient(145deg, #1c1c1c, #2a2a2a);
      color: #fff;
      font-family: 'Segoe UI', sans-serif;
      font-size: 14px;
      border-radius: 12px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.4);
      padding: 12px;
      animation: fadeIn 0.15s ease;
      backdrop-filter: blur(8px);
    }
    .translate-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 600;
      border-bottom: 1px solid rgba(255,255,255,0.1);
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    #close-translate {
      background: none;
      border: none;
      color: #aaa;
      font-size: 18px;
      cursor: pointer;
      transition: color 0.2s;
    }
    #close-translate:hover { color: #fff; }
    .translate-body { line-height: 1.5; word-wrap: break-word; }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;
  document.head.appendChild(style);

  // === Умное позиционирование ===
  let popupX = rect?.left + window.scrollX;
  let popupY = rect?.top + window.scrollY - popup.offsetHeight - 10;
  if (popupX + popup.offsetWidth > window.innerWidth) {
    popupX = window.innerWidth - popup.offsetWidth - 10;
  }
  if (popupY < window.scrollY) {
    popupY = rect.bottom + window.scrollY + 10;
  }
  popup.style.left = `${popupX}px`;
  popup.style.top = `${popupY}px`;

  // === Перевод ===
  try {
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${currentLanguage}&dt=t&q=${encodeURIComponent(text)}`
    );
    const data = await res.json();
    const translated = data[0]?.map((a) => a[0]).join(" ") || "—";
    popup.querySelector(".translate-body").textContent = translated;
  } catch {
    popup.querySelector(".translate-body").textContent = "Ошибка перевода";
  }

  // === Закрытие popup ===
  const closeBtn = document.getElementById("close-translate");

  const removePopup = () => {
    popup.remove();
    document.removeEventListener("mousedown", outsideHandler, true);
  };

  closeBtn.addEventListener("click", removePopup);

  function outsideHandler(e) {
    if (!popup.contains(e.target)) {
      removePopup();
    }
  }

  // ✅ Важно: capture=true, чтобы ловить клик ДО всплытия (фикс двойного клика)
  document.addEventListener("mousedown", outsideHandler, true);
}


// === Обработчики событий ===
function autoTranslateHandler() {
  const text = window.getSelection().toString().trim();
  if (text.length === 0) return;
  const rect = window.getSelection().getRangeAt(0).getBoundingClientRect();
  showTranslationPopup(text, rect);
}

function clickTranslateHandler(e) {
  const selection = window.getSelection();
  if (!selection.isCollapsed) return; // если уже выделено — игнорируем

  const range = document.caretRangeFromPoint
    ? document.caretRangeFromPoint(e.clientX, e.clientY)
    : document.caretPositionFromPoint(e.clientX, e.clientY);

  // если клик не попал в текст
  if (!range || !range.startContainer || range.startContainer.nodeType !== 3) return;

  const textNode = range.startContainer;
  const text = textNode.textContent || "";
  const offset = range.startOffset;

  // если текстовый узел пустой или это просто пробелы
  if (!text.trim()) return;

  // определяем границы слова
  const leftMatch = text.slice(0, offset).match(/\b[\p{L}\p{N}’'-]+$/u);
  const rightMatch = text.slice(offset).match(/^[\p{L}\p{N}’'-]+\b/u);

  const left = leftMatch ? offset - leftMatch[0].length : offset;
  const right = rightMatch ? offset + rightMatch[0].length : offset;

  const word = text.slice(left, right).trim();

  // если слова нет или оно короткое
  if (!word || word.length < 2) return;

  // выделяем слово
  const selRange = document.createRange();
  selRange.setStart(textNode, left);
  selRange.setEnd(textNode, right);
  selection.removeAllRanges();
  selection.addRange(selRange);

  const rect = selRange.getBoundingClientRect();

  // ✅ Проверка: если клик был вне текста (или текст невидим)
  const inX = e.clientX >= rect.left && e.clientX <= rect.right;
  const inY = e.clientY >= rect.top && e.clientY <= rect.bottom;
  if (!rect.width || !rect.height || !inX || !inY) return;

  showTranslationPopup(word, rect);
}



// === Включаем режимы в зависимости от настроек ===
chrome.storage.sync.get({ autoTranslate: false, clickTranslate: false, translateEnabled: true }, (settings) => {
  if (!settings.translateEnabled) return;
  if (settings.autoTranslate) document.addEventListener('mouseup', autoTranslateHandler);
  if (settings.clickTranslate) document.addEventListener('click', clickTranslateHandler);
});

// === Реагируем на изменения настроек без перезагрузки ===
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;

  if (changes.autoTranslate) {
    document.removeEventListener('mouseup', autoTranslateHandler);
    if (changes.autoTranslate.newValue) document.addEventListener('mouseup', autoTranslateHandler);
  }

  if (changes.clickTranslate) {
    document.removeEventListener('click', clickTranslateHandler);
    if (changes.clickTranslate.newValue) document.addEventListener('click', clickTranslateHandler);
  }
});

// === Сообщения из background.js ===
// === Получаем команду от background.js при клике ПКМ → "JHI — Translate" ===
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "openDictionary") {
    showDictionary();
  }

  if (msg.action === "translateSelection" && msg.text) {
    // создаём виртуальный прямоугольник по центру экрана, чтобы показать popup
    const rect = {
      left: window.innerWidth / 2 - 100,
      top: window.innerHeight / 2 - 60,
      bottom: window.innerHeight / 2 + 40
    };
    showTranslationPopup(msg.text, rect);
  }
});

