(function () {
  "use strict";

  var ERROR_MAP = [
    { match: /invalid username or password/i, text: "رقم الكرت أو كلمة السر غير صحيحة، تأكد وأعد المحاولة." },
    { match: /user .* is already logged in|simultaneous session limit/i, text: "هذا الكرت مستخدم حالياً على جهاز آخر." },
    { match: /no more sessions|uptime limit/i, text: "انتهت مدة صلاحية الكرت." },
    { match: /traffic limit|transfer limit|download limit/i, text: "انتهى رصيد البيانات (الجيجا) الخاص بهذا الكرت." },
    { match: /radius timeout|not responding/i, text: "تعذر الاتصال بالخادم، يرجى المحاولة بعد قليل." },
    { match: /chap|web browser did not send/i, text: "انتهت مهلة الجلسة، يرجى إعادة إدخال الكرت." },
    { match: /not allowed to log in from this mac/i, text: "هذا الكرت مربوط بجهاز آخر ولا يمكن استخدامه هنا." }
  ];

  function toEnglishDigits(str) {
    return String(str || "")
      .replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x0660; })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return d.charCodeAt(0) - 0x06F0; })
      .replace(/\s+/g, "");
  }

  function isPlaceholder(val) {
    return !val || /^\$\([^)]+\)$/.test(String(val).trim());
  }

  function translateError(raw) {
    if (!raw || isPlaceholder(raw)) return "";
    for (var i = 0; i < ERROR_MAP.length; i++) {
      if (ERROR_MAP[i].match.test(raw)) return ERROR_MAP[i].text;
    }
    return raw;
  }

  function showToast(msg) {
    var existing = document.getElementById("alhussamToast");
    if (existing) existing.remove();
    var el = document.createElement("div");
    el.id = "alhussamToast";
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.remove();
    }, 2600);
  }

  function setupLoginForm() {
    var form = document.getElementById("loginForm");
    if (!form) return;

    var userInput = document.getElementById("usernameInput");
    var passInput = document.getElementById("passwordInput");
    var passWrap = document.getElementById("passwordWrap");
    var passToggle = document.getElementById("togglePwdBtn");
    var errorBox = document.getElementById("errorBanner");
    var errorText = document.getElementById("errorText");
    var scanBtn = document.getElementById("scanCardBtn");

    // Translate MikroTik error if present; hide if raw placeholder or empty
    if (errorBox && errorText) {
      var rawErr = errorBox.getAttribute("data-error") || "";
      var translated = translateError(rawErr);
      if (translated) {
        errorText.textContent = translated;
        errorBox.classList.remove("is-hidden");
      } else {
        errorBox.classList.add("is-hidden");
      }
    }

    // Restore last saved card
    if (userInput) {
      try {
        var lastCard = localStorage.getItem("alhussam_last_card");
        if (lastCard && !userInput.value) {
          userInput.value = lastCard;
        }
      } catch (e) {}

      userInput.addEventListener("input", function () {
        var cleaned = toEnglishDigits(userInput.value);
        if (cleaned !== userInput.value) userInput.value = cleaned;
      });
    }

    if (passInput) {
      passInput.addEventListener("input", function () {
        var cleaned = toEnglishDigits(passInput.value);
        if (cleaned !== passInput.value) passInput.value = cleaned;
      });
    }

    if (passToggle && passWrap) {
      passToggle.addEventListener("click", function () {
        var hidden = passWrap.classList.toggle("is-hidden");
        passToggle.textContent = hidden ? "هل لديك كلمة سر للكرت؟" : "إخفاء حقل كلمة السر";
        if (!hidden && passInput) passInput.focus();
      });
    }

    if (scanBtn) {
      scanBtn.addEventListener("click", function () {
        var modal = document.getElementById("qrModal");
        if (modal) modal.classList.remove("is-hidden");
        else showToast("وجّه الكاميرا أو الصق رقم الكرت يدوياً");
      });
    }

    form.addEventListener("submit", function (e) {
      if (!userInput) return;
      var card = toEnglishDigits(userInput.value);
      userInput.value = card;

      if (!card) {
        e.preventDefault();
        if (errorBox && errorText) {
          errorText.textContent = "يرجى إدخال رقم الكرت أولاً.";
          errorBox.classList.remove("is-hidden");
        } else {
          showToast("يرجى إدخال رقم الكرت أولاً");
        }
        userInput.focus();
        return;
      }

      if (passInput) {
        passInput.value = toEnglishDigits(passInput.value);
      }

      try {
        localStorage.setItem("alhussam_last_card", card);
      } catch (err) {}

      // If opened as local preview (unparsed MikroTik action placeholder), demo transition to alogin.html
      var action = form.getAttribute("action") || "";
      if (isPlaceholder(action)) {
        e.preventDefault();
        showToast("معاينة محلية — جاري تحويلك...");
        setTimeout(function () {
          window.location.href = "alogin.html";
        }, 550);
      }
    });
  }

  function setupModals() {
    var openButtons = document.querySelectorAll("[data-open-modal]");
    for (var i = 0; i < openButtons.length; i++) {
      openButtons[i].addEventListener("click", function () {
        var id = this.getAttribute("data-open-modal");
        var target = document.getElementById(id);
        if (target) target.classList.remove("is-hidden");
      });
    }

    var closeButtons = document.querySelectorAll("[data-close-modal]");
    for (var j = 0; j < closeButtons.length; j++) {
      closeButtons[j].addEventListener("click", function () {
        var modal = this.closest(".modal-backdrop");
        if (modal) modal.classList.add("is-hidden");
      });
    }

    var backdrops = document.querySelectorAll(".modal-backdrop");
    for (var k = 0; k < backdrops.length; k++) {
      backdrops[k].addEventListener("click", function (e) {
        if (e.target === this) this.classList.add("is-hidden");
      });
    }
  }

  function formatBytes(bytes) {
    var b = parseFloat(bytes);
    if (!isFinite(b) || b <= 0) return "مفتوح";
    var units = ["B", "KB", "MB", "GB", "TB"];
    var idx = 0;
    while (b >= 1024 && idx < units.length - 1) {
      b /= 1024;
      idx++;
    }
    return b.toFixed(idx === 0 ? 0 : 1) + " " + units[idx];
  }

  function setupStatusPage() {
    var ring = document.getElementById("quotaRing");
    if (!ring) return;

    var usedIn = parseFloat(ring.getAttribute("data-bytes-in")) || 0;
    var usedOut = parseFloat(ring.getAttribute("data-bytes-out")) || 0;
    var remain = parseFloat(ring.getAttribute("data-remain")) || 0;
    var pctEl = document.getElementById("quotaPercent");
    var lblEl = document.getElementById("quotaLabel");

    var used = usedIn + usedOut;
    var total = used + remain;
    var pct = 100;
    if (remain > 0 && total > 0) {
      pct = Math.max(0, Math.min(100, Math.round((remain / total) * 100)));
      if (lblEl) lblEl.textContent = "متبقي " + formatBytes(remain);
    } else if (lblEl) {
      lblEl.textContent = "الرصيد مفتوح";
    }

    if (pctEl) pctEl.textContent = pct + "%";
    var circ = 2 * Math.PI * 62;
    ring.setAttribute("stroke-dasharray", circ.toFixed(1));
    ring.setAttribute("stroke-dashoffset", (circ * (1 - pct / 100)).toFixed(1));

    // Clean preview placeholders on status page
    var fields = document.querySelectorAll("[data-mk-fallback]");
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (isPlaceholder(el.textContent)) {
        el.textContent = el.getAttribute("data-mk-fallback");
      }
    }
  }

  function setupErrorPage() {
    var errEl = document.getElementById("pageErrorText");
    if (!errEl) return;
    var raw = errEl.getAttribute("data-raw-error") || "";
    var translated = translateError(raw);
    errEl.textContent = translated || "حدث خطأ غير متوقع أثناء الاتصال بالشبكة، يرجى إعادة المحاولة.";
  }

  function setupPopularPackageShortcut() {
    var rows = document.querySelectorAll(".packages-table tbody tr[data-plan]");
    for (var i = 0; i < rows.length; i++) {
      rows[i].addEventListener("click", function () {
        var plan = this.getAttribute("data-plan");
        showToast("فئة " + plan + " متوفرة لدى نقاط البيع المعتمدة");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupLoginForm();
    setupModals();
    setupStatusPage();
    setupErrorPage();
    setupPopularPackageShortcut();
  });
})();