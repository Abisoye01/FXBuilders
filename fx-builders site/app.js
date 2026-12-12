(() => {
  "use strict";

  const STORE_KEY = "northline-studio-data-v1";
  const VISITOR_KEY = "northline-studio-visitor-v1";
  const OWNER_KEY = "northline-studio-owner-hash-v1";
  const OWNER_SESSION = "northline-studio-owner-session";
  const layer = document.getElementById("app-layer");
  if (!layer) return;

  const emptyData = { messages: [], bookings: [], posts: [] };
  let data = loadData();
  let ownerOpen = sessionStorage.getItem(OWNER_SESSION) === "true";
  let selectedThread = "";
  let activeOwnerTab = "inbox";
  let toastTimer;

  function getVisitorId() {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = makeId();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  }

  const visitorId = getVisitorId();

  function makeId() {
    return globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function loadData() {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return structuredClone(emptyData);
    try {
      const parsed = JSON.parse(raw);
      return {
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
        posts: Array.isArray(parsed.posts) ? parsed.posts : []
      };
    } catch (error) {
      console.error("Northline data could not be read from this browser.", error);
      announce("Saved browser data could not be read. New changes may not be saved.");
      return structuredClone(emptyData);
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
      updateOwnerBadge();
      return true;
    } catch (error) {
      console.error("Northline data could not be saved in this browser.", error);
      announce("Your browser could not save this change. Check available storage and try again.");
      return false;
    }
  }

  function updateOwnerBadge() {
    const button = document.querySelector(".owner-link");
    if (!button) return;
    const count = data.messages.filter(item => !item.fromOwner).length + data.bookings.length;
    button.innerHTML = `Owner login${count ? '<span class="unread-dot" aria-label="New activity"></span>' : ""}`;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-GB", options).format(date);
  }

  function announce(message, title = "Northline Studio") {
    let toast = document.querySelector(".notification-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "notification-toast";
      document.body.append(toast);
    }
    toast.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = title;
    const body = document.createElement("span");
    body.textContent = message;
    toast.append(heading, body);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 4200);
  }

  function sendBrowserNotification(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  }

  function openModal(title, eyebrow, content, wide = false) {
    layer.innerHTML = `<div class="modal-backdrop" data-dismiss="true"><section class="modal${wide ? " wide-modal" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}"><header class="modal-head"><div><p class="eyebrow">${escapeHTML(eyebrow)}</p><h2>${escapeHTML(title)}</h2></div><button class="modal-close" aria-label="Close dialog" data-close>×</button></header>${content}</section></div>`;
    layer.querySelector(".modal-close").focus();
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    layer.replaceChildren();
    document.body.style.overflow = "";
  }

  function formField(label, name, type = "text", required = true, placeholder = "", extra = "") {
    const requiredAttr = required ? "required" : "";
    if (type === "textarea") {
      return `<div class="field full"><label for="${name}">${label}</label><textarea id="${name}" name="${name}" placeholder="${placeholder}" ${requiredAttr} ${extra}></textarea></div>`;
    }
    return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" placeholder="${placeholder}" ${requiredAttr} ${extra}></div>`;
  }

  function showBooking() {
    const today = new Date();
    const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const content = `<div class="modal-body"><form id="booking-form"><div class="form-grid">
      ${formField("YOUR NAME", "booking-name", "text", true, "Full name", 'autocomplete="name"')}
      ${formField("EMAIL ADDRESS", "booking-email", "email", true, "you@example.com", 'autocomplete="email"')}
      ${formField("PHONE NUMBER", "booking-phone", "tel", true, "+44", 'autocomplete="tel"')}
      <div class="field"><label for="booking-type">WHAT ARE YOU PLANNING?</label><select id="booking-type" name="type" required><option value="">Choose a service</option><option>Renovation or extension</option><option>Interiors and furnishing</option><option>Kitchen or joinery</option><option>Something else</option></select></div>
      <div class="field"><label for="booking-date">PREFERRED DATE</label><input id="booking-date" name="date" type="date" min="${minDate}" required></div>
      <div class="field"><label for="booking-time">PREFERRED TIME</label><select id="booking-time" name="time" required><option value="">Choose a time</option><option>09:00</option><option>10:30</option><option>12:00</option><option>14:00</option><option>15:30</option><option>17:00</option></select></div>
      ${formField("A LITTLE ABOUT YOUR PROJECT", "booking-message", "textarea", false, "Location, ideas, or anything you’d like us to know")}
      </div><button class="button button-dark form-submit" type="submit">Request this appointment <span>↗</span></button><p class="form-note">This is a request, not a confirmed booking. We’ll be in touch to arrange a time.</p></form></div>`;
    openModal("Let’s find a time.", "A GOOD PLACE TO START", content);
  }

  function showMessage() {
    const ownMessages = data.messages.filter(item => item.visitorId === visitorId);
    const messages = ownMessages.map(item => `<article class="thread-item ${item.fromOwner ? "outgoing" : ""}"><div class="thread-top"><span>${item.fromOwner ? "Northline Studio" : escapeHTML(item.name)}</span><span class="thread-time">${formatDate(item.createdAt)}</span></div><p>${escapeHTML(item.body)}</p></article>`).join("");
    const content = `<div class="modal-body"><div class="thread-list">${messages || '<div class="thread-empty">Your conversation starts here. Send us a note and we’ll reply in this thread.</div>'}</div><form id="message-form"><div class="form-grid" style="margin-top:16px">
      ${formField("YOUR NAME", "message-name", "text", true, "Full name", 'autocomplete="name"')}
      ${formField("EMAIL ADDRESS", "message-email", "email", true, "you@example.com", 'autocomplete="email"')}
      ${formField("PHONE NUMBER", "message-phone", "tel", false, "Optional", 'autocomplete="tel"')}
      ${formField("YOUR MESSAGE", "message-body", "textarea", true, "Tell us a little about what you have in mind")}
      </div><button class="button button-dark form-submit" type="submit">Send message <span>↗</span></button><p class="privacy-note">This demo keeps your conversation in this browser only. It is not sent to the company or securely private across devices.</p></form></div>`;
    openModal("A note to our team.", "YOUR PRIVATE CONVERSATION", content, true);
  }

  function allThreads() {
    const groups = new Map();
    for (const item of data.messages) {
      if (!groups.has(item.visitorId)) groups.set(item.visitorId, []);
      groups.get(item.visitorId).push(item);
    }
    return [...groups.entries()].map(([id, messages]) => ({
      id,
      messages,
      latest: messages[messages.length - 1],
      name: messages.find(message => !message.fromOwner)?.name || "Client"
    })).sort((a, b) => new Date(b.latest.createdAt) - new Date(a.latest.createdAt));
  }

  function renderOwnerInbox() {
    const threads = allThreads();
    if (!selectedThread && threads.length) selectedThread = threads[0].id;
    const selected = threads.find(thread => thread.id === selectedThread);
    const list = threads.length ? threads.map(thread => `<button class="thread-item ${thread.id === selectedThread ? "outgoing" : ""}" data-thread="${escapeHTML(thread.id)}" style="text-align:left;width:100%;cursor:pointer"><div class="thread-top"><span>${escapeHTML(thread.name)}</span><span class="thread-time">${formatDate(thread.latest.createdAt)}</span></div><p>${escapeHTML(thread.latest.body.slice(0, 100))}</p></button>`).join("") : '<div class="thread-empty">No client conversations yet.</div>';
    const conversation = selected ? `<div class="thread-list">${selected.messages.map(item => `<article class="thread-item ${item.fromOwner ? "outgoing" : ""}"><div class="thread-top"><span>${item.fromOwner ? "You · Northline" : `${escapeHTML(item.name)} · ${escapeHTML(item.email)}`}</span><span class="thread-time">${formatDate(item.createdAt)}</span></div>${item.phone ? `<p>☎ ${escapeHTML(item.phone)}</p>` : ""}<p>${escapeHTML(item.body)}</p></article>`).join("")}</div><form class="reply-form" id="reply-form"><input name="reply" aria-label="Reply to client" placeholder="Write a reply…" required><button type="submit">Reply</button></form>` : '<div class="thread-empty">Select a conversation to read and reply.</div>';
    return `<div class="owner-tabbar"><button class="owner-tab ${activeOwnerTab === "inbox" ? "active" : ""}" data-owner-tab="inbox">Inbox (${threads.length})</button><button class="owner-tab ${activeOwnerTab === "bookings" ? "active" : ""}" data-owner-tab="bookings">Appointments (${data.bookings.length})</button><button class="owner-tab ${activeOwnerTab === "works" ? "active" : ""}" data-owner-tab="works">Post work</button></div><div class="modal-body owner-panel active"><div class="owner-columns"><div class="thread-list">${list}</div><div>${conversation}</div></div></div>`;
  }

  function renderBookings() {
    const rows = [...data.bookings].sort((a, b) => new Date(a.date) - new Date(b.date)).map(item => `<div class="booking-row"><div><strong>${escapeHTML(item.name)} · ${escapeHTML(item.type)}</strong><span>${escapeHTML(item.date)} at ${escapeHTML(item.time)} · ${escapeHTML(item.email)} · ${escapeHTML(item.phone)}</span>${item.message ? `<br><span>${escapeHTML(item.message)}</span>` : ""}</div><span class="status-pill">REQUESTED</span></div>`).join("");
    return `<div class="owner-tabbar"><button class="owner-tab ${activeOwnerTab === "inbox" ? "active" : ""}" data-owner-tab="inbox">Inbox (${allThreads().length})</button><button class="owner-tab ${activeOwnerTab === "bookings" ? "active" : ""}" data-owner-tab="bookings">Appointments (${data.bookings.length})</button><button class="owner-tab ${activeOwnerTab === "works" ? "active" : ""}" data-owner-tab="works">Post work</button></div><div class="modal-body owner-panel active">${rows || '<div class="thread-empty">No appointment requests yet.</div>'}</div>`;
  }

  function renderPosts() {
    const rows = data.posts.map(post => `<div class="post-card">${post.mediaType === "video" ? `<video src="${escapeHTML(post.mediaUrl)}" controls preload="metadata"></video>` : `<img src="${escapeHTML(post.mediaUrl)}" alt="${escapeHTML(post.title)}" onerror="this.hidden=true">`}<h4>${escapeHTML(post.title)}</h4><p>${escapeHTML(post.category)} · ${escapeHTML(post.location)}</p><p>${escapeHTML(post.description)}</p></div>`).join("");
    return `<div class="owner-tabbar"><button class="owner-tab ${activeOwnerTab === "inbox" ? "active" : ""}" data-owner-tab="inbox">Inbox (${allThreads().length})</button><button class="owner-tab ${activeOwnerTab === "bookings" ? "active" : ""}" data-owner-tab="bookings">Appointments (${data.bookings.length})</button><button class="owner-tab ${activeOwnerTab === "works" ? "active" : ""}" data-owner-tab="works">Post work</button></div><div class="modal-body owner-panel active"><p class="owner-warning">Demo limitation: posts are stored in this browser. Use a public image or video URL; file uploads and secure, shared publishing need a protected server.</p><form class="owner-project-form" id="post-form"><div class="form-grid">${formField("PROJECT TITLE", "post-title", "text", true, "A softer kind of city living")}<div class="field"><label for="post-category">TYPE</label><select id="post-category" name="category"><option>Renovation</option><option>Interiors</option><option>Furnishing</option><option>Kitchen & joinery</option><option>Extension</option></select></div>${formField("LOCATION", "post-location", "text", true, "Hampstead, London")}<div class="field"><label for="post-media-type">MEDIA</label><select id="post-media-type" name="mediaType"><option value="image">Image URL</option><option value="video">Video URL</option></select></div>${formField("IMAGE OR VIDEO URL", "post-media", "url", true, "https://example.com/project.jpg")}${formField("PROJECT STORY", "post-description", "textarea", true, "What made this project special?")}</div><button class="button button-dark form-submit" type="submit">Publish project <span>↗</span></button></form><div>${rows || '<div class="thread-empty">No owner-published projects yet.</div>'}</div></div>`;
  }

  function renderOwner() {
    if (!ownerOpen) {
      const hasOwner = Boolean(localStorage.getItem(OWNER_KEY));
      const content = `<div class="modal-body"><p class="owner-auth-note">${hasOwner ? "Enter your owner passphrase to access appointments, client conversations and project publishing." : "Create a passphrase to unlock this browser’s demo owner workspace. For a live website, owner access must be secured by a server — this browser-only gate is not secure."}</p><form id="owner-login-form"><div class="field"><label for="owner-pass">${hasOwner ? "OWNER PASSPHRASE" : "CREATE OWNER PASSPHRASE"}</label><input id="owner-pass" name="password" type="password" minlength="12" autocomplete="${hasOwner ? "current-password" : "new-password"}" placeholder="At least 12 characters" required></div>${hasOwner ? "" : '<div class="field" style="margin-top:12px"><label for="owner-pass-confirm">CONFIRM PASSPHRASE</label><input id="owner-pass-confirm" name="confirm" type="password" minlength="12" autocomplete="new-password" placeholder="Enter it again" required></div>'}<button class="button button-dark form-submit" type="submit">${hasOwner ? "Open owner workspace" : "Create local demo passphrase"} <span>↗</span></button><p class="privacy-note">This does not protect data from someone with access to this browser. Don’t reuse a real account password.</p></form></div>`;
      openModal("Owner workspace", "NORTHLINE STUDIO", content);
      return;
    }
    const body = activeOwnerTab === "bookings" ? renderBookings() : activeOwnerTab === "works" ? renderPosts() : renderOwnerInbox();
    openModal("Your studio desk.", "OWNER WORKSPACE · BROWSER DEMO", `<div class="owner-warning" style="margin:15px 28px 0">Browser-only prototype: client-side storage does not provide private owner access, reliable notifications, or backups. Connect a secure backend before using real client information.</div><div class="owner-tools"><button class="button button-dark" type="button" data-enable-notifications>Enable browser notifications</button><button class="owner-logout" type="button" data-logout>Log out</button></div>${body}`, true);
  }

  async function hashPassphrase(passphrase) {
    if (!crypto.subtle) throw new Error("Secure browser hashing is unavailable in this context.");
    const bytes = new TextEncoder().encode(passphrase);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function renderPublishedProjects() {
    const container = document.getElementById("owner-posts");
    if (!container) return;
    container.innerHTML = data.posts.map(post => `<article class="work-card" data-category="${escapeHTML(post.category.toLowerCase().includes("interior") || post.category.toLowerCase().includes("furnish") ? "interiors" : "renovation")}"><div class="work-image">${post.mediaType === "video" ? `<video src="${escapeHTML(post.mediaUrl)}" controls preload="metadata"></video>` : `<img src="${escapeHTML(post.mediaUrl)}" alt="${escapeHTML(post.title)}" loading="lazy">`}</div><div class="work-card-meta"><div><span class="project-type">${escapeHTML(post.category.toUpperCase())} · ${escapeHTML(post.location.toUpperCase())}</span><h3>${escapeHTML(post.title)}</h3><p class="post-description">${escapeHTML(post.description)}</p></div><span class="work-year">NEW</span></div></article>`).join("");
    const count = document.querySelector('.filter-chip[data-filter="all"] span');
    if (count) count.textContent = String(6 + data.posts.length).padStart(2, "0");
  }

  function setOwnerTab(tab) {
    activeOwnerTab = tab;
    renderOwner();
  }

  document.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "booking") {
      event.preventDefault();
      showBooking();
    } else if (action === "message") {
      event.preventDefault();
      showMessage();
    } else if (action === "owner") {
      event.preventDefault();
      renderOwner();
    } else if (event.target.closest("[data-logout]")) {
      ownerOpen = false;
      sessionStorage.removeItem(OWNER_SESSION);
      closeModal();
      announce("Owner workspace closed.");
    } else if (event.target.closest("[data-close]") || (event.target.matches("[data-dismiss]"))) {
      closeModal();
    } else if (event.target.closest("[data-owner-tab]")) {
      setOwnerTab(event.target.closest("[data-owner-tab]").dataset.ownerTab);
    } else if (event.target.closest("[data-thread]")) {
      selectedThread = event.target.closest("[data-thread]").dataset.thread;
      renderOwner();
    }

    const filter = event.target.closest("[data-filter]");
    if (filter) {
      document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("selected", chip === filter));
      document.querySelectorAll(".work-card[data-category]").forEach(card => {
        card.classList.toggle("hidden", filter.dataset.filter !== "all" && card.dataset.category !== filter.dataset.filter);
      });
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && layer.firstElementChild) closeModal();
  });

  window.addEventListener("storage", event => {
    if (event.key !== STORE_KEY || !event.newValue) return;
    const previousMessageCount = data.messages.length;
    const previousBookingCount = data.bookings.length;
    data = loadData();
    updateOwnerBadge();
    if (ownerOpen && data.messages.length > previousMessageCount) {
      announce("A new client message was received in another tab.", "New client message");
      sendBrowserNotification("New client message", "A client sent Northline a message.");
    } else if (ownerOpen && data.bookings.length > previousBookingCount) {
      announce("A new appointment request was received in another tab.", "New appointment request");
      sendBrowserNotification("New appointment request", "A client requested an appointment.");
    }
    if (ownerOpen && layer.firstElementChild) renderOwner();
  });

  document.querySelector(".nav-toggle")?.addEventListener("click", event => {
    const button = event.currentTarget;
    const nav = document.querySelector(".main-nav");
    const isOpen = nav.classList.toggle("open");
    button.setAttribute("aria-expanded", String(isOpen));
    button.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });

  document.addEventListener("submit", async event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form).entries());

    if (form.id === "booking-form") {
      const booking = {
        id: makeId(), visitorId, name: fields["booking-name"].trim(), email: fields["booking-email"].trim(),
        phone: fields["booking-phone"].trim(), type: fields.type, date: fields.date, time: fields.time,
        message: fields["booking-message"].trim(), createdAt: new Date().toISOString()
      };
      data.bookings.push(booking);
      if (!saveData()) return;
      openModal("Request received.", "THANK YOU", `<div class="modal-body success-panel"><div class="success-icon">✓</div><h3>We’ll be in touch.</h3><p>Your ${escapeHTML(booking.type.toLowerCase())} conversation request for ${escapeHTML(booking.date)} at ${escapeHTML(booking.time)} is saved in this browser demo. It has not been sent to Northline.</p><button class="button button-dark" data-close>Done <span>✓</span></button></div>`);
      sendBrowserNotification("New appointment request", `${booking.name} · ${booking.date} at ${booking.time}`);
      return;
    }

    if (form.id === "message-form") {
      const message = {
        id: makeId(), visitorId, name: fields["message-name"].trim(), email: fields["message-email"].trim(),
        phone: fields["message-phone"].trim(), body: fields["message-body"].trim(),
        fromOwner: false, createdAt: new Date().toISOString()
      };
      data.messages.push(message);
      if (!saveData()) return;
      announce("Your message has been added to this browser’s conversation.");
      showMessage();
      sendBrowserNotification("New message received", `${message.name} sent a message.`);
      return;
    }

    if (form.id === "owner-login-form") {
      const password = fields.password;
      const savedHash = localStorage.getItem(OWNER_KEY);
      if (!savedHash) {
        if (password !== fields.confirm) {
          announce("The passphrases do not match.");
          return;
        }
        try {
          localStorage.setItem(OWNER_KEY, await hashPassphrase(password));
        } catch (error) {
          console.error("Owner demo passphrase could not be set.", error);
          announce("Could not set a passphrase in this browser. Please try a secure context such as localhost.");
          return;
        }
      } else {
        let submittedHash;
        try {
          submittedHash = await hashPassphrase(password);
        } catch (error) {
          console.error("Owner demo passphrase could not be checked.", error);
          announce("Could not check the passphrase in this browser.");
          return;
        }
        if (submittedHash !== savedHash) {
          announce("That passphrase did not match.");
          return;
        }
      }
      ownerOpen = true;
      sessionStorage.setItem(OWNER_SESSION, "true");
      announce("Owner workspace opened for this browser session.");
      renderOwner();
      return;
    }

    if (form.id === "reply-form") {
      const thread = allThreads().find(item => item.id === selectedThread);
      if (!thread) {
        announce("Select a client conversation before replying.");
        return;
      }
      const latestClientMessage = [...thread.messages].reverse().find(item => !item.fromOwner);
      data.messages.push({
        id: makeId(), visitorId: selectedThread, name: "Northline Studio",
        email: "hello@northlinestudio.co.uk", body: fields.reply.trim(), fromOwner: true,
        createdAt: new Date().toISOString(), recipientEmail: latestClientMessage?.email || ""
      });
      if (!saveData()) return;
      announce("Reply added to this browser’s conversation.");
      renderOwner();
      return;
    }

    if (form.id === "post-form") {
      const url = new URL(fields["post-media"]);
      if (!["http:", "https:"].includes(url.protocol)) {
        announce("Use a valid public http or https media URL.");
        return;
      }
      data.posts.unshift({
        id: makeId(), title: fields["post-title"].trim(), category: fields.category,
        location: fields["post-location"].trim(), mediaType: fields.mediaType,
        mediaUrl: url.href, description: fields["post-description"].trim(),
        createdAt: new Date().toISOString()
      });
      if (!saveData()) return;
      renderPublishedProjects();
      announce("Project published in this browser demo.");
      renderOwner();
    }
  });

  document.getElementById("owner-posts") && renderPublishedProjects();
  updateOwnerBadge();

  document.addEventListener("click", async event => {
    if (event.target.closest("[data-enable-notifications]")) {
      if (!("Notification" in window)) {
        announce("This browser does not support desktop notifications.");
        return;
      }
      const permission = await Notification.requestPermission();
      announce(permission === "granted" ? "Browser notifications enabled for this session." : "Browser notifications were not enabled.");
    }
  });
})();