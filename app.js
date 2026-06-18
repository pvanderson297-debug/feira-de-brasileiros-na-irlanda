const storeKey = "feiraOnlineBrasileirosApp";
const legacyStoreKey = "flavorOfBrazilApp";

const euro = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const statuses = ["Recebido", "Preparando", "Saiu para entrega", "Entregue"];
const premiumPrice = 6.99;
const freePostLimit = 5;

const seedData = createSeedData();
let state = loadState();

function createSeedData() {
  const sellers = [
    { id: crypto.randomUUID(), name: "Mariana Costa", phone: "(11) 96666-0101", email: "mariana@feira.test", pin: "1234", role: "Vendedor", plan: "premium" },
    { id: crypto.randomUUID(), name: "Joao Pereira", phone: "(11) 95555-0202", email: "joao@feira.test", pin: "4321", role: "Entregador", plan: "free" }
  ];
  const customers = [
    { id: crypto.randomUUID(), name: "Ana Souza", phone: "(11) 98888-1200", email: "ana@email.com", password: "1234", address: "Rua Brasil, 120 - Centro", notes: "Gosta de pouco sal" },
    { id: crypto.randomUUID(), name: "Carlos Lima", phone: "(11) 97777-4500", email: "carlos@email.com", password: "4321", address: "Av. Paulista, 900 - Bela Vista", notes: "Predio azul, apto 42" }
  ];
  const menu = [
    { id: crypto.randomUUID(), sellerId: sellers[0].id, name: "Feijoada completa", category: "Pratos principais", price: 13.5, time: "30 min", description: "Feijao preto, carnes, arroz, couve, farofa e laranja.", photo: "" },
    { id: crypto.randomUUID(), sellerId: sellers[0].id, name: "Picanha acebolada", category: "Grelhados", price: 18.9, time: "25 min", description: "Picanha fatiada com arroz, fritas, vinagrete e farofa.", photo: "" },
    { id: crypto.randomUUID(), sellerId: sellers[0].id, name: "Moqueca baiana", category: "Especiais", price: 16.5, time: "35 min", description: "Peixe ao leite de coco com pimentao, coentro e arroz.", photo: "" },
    { id: crypto.randomUUID(), sellerId: sellers[1].id, name: "Pao de queijo", category: "Entradas", price: 6.0, time: "12 min", description: "Porcao com 10 unidades quentinhas.", photo: "" }
  ];
  return {
    accessMode: "admin",
    activeSellerId: sellers[0].id,
    activeCustomerId: customers[0].id,
    sellers,
    customers,
    menu,
    promos: [
      { id: crypto.randomUUID(), name: "Combo Brasil", discount: "15% OFF", validUntil: "2026-07-15", description: "Feijoada + pao de queijo + refrigerante." },
      { id: crypto.randomUUID(), name: "Entrega amiga", discount: "Frete gratis", validUntil: "2026-06-30", description: "Pedidos acima de 25,00 EUR no bairro." }
    ],
    orders: [
      makeOrder(customers[0].id, menu[0].id, sellers[0].id, 2, 6, "Transferencia bancaria", "Caprichar na couve", "Preparando"),
      makeOrder(customers[1].id, menu[1].id, sellers[0].id, 1, 8, "Transferencia bancaria", "Levar maquininha", "Saiu para entrega"),
      makeOrder(customers[0].id, menu[3].id, sellers[1].id, 1, 6, "Transferencia bancaria", "", "Entregue")
    ],
    whatsappRequests: [],
    premiumRequests: [],
    chats: {},
    customerChats: []
  };
}

function makeOrder(customerId, menuItemId, sellerId, quantity, deliveryFee, payment, notes, status = "Recebido", source = "Manual") {
  return { id: crypto.randomUUID(), customerId, menuItemId, sellerId, quantity, deliveryFee, payment, notes, status, source, createdAt: new Date().toISOString() };
}

function loadState() {
  const saved = localStorage.getItem(storeKey) || localStorage.getItem(legacyStoreKey);
  if (!saved) return structuredClone(seedData);
  const parsed = JSON.parse(saved);
  parsed.accessMode ||= "admin";
  parsed.sellers ||= structuredClone(seedData.sellers);
  parsed.customers ||= structuredClone(seedData.customers);
  parsed.menu ||= [];
  parsed.orders ||= [];
  parsed.promos ||= [];
  parsed.whatsappRequests ||= [];
  parsed.premiumRequests ||= [];
  parsed.chats ||= {};
  parsed.customerChats ||= [];
  parsed.activeSellerId ||= parsed.sellers[0]?.id || null;
  parsed.activeCustomerId ||= parsed.customers[0]?.id || null;
  parsed.sellers = parsed.sellers.map((seller) => ({ role: "Vendedor", ...seller, plan: seller.plan || (seller.commission ? "premium" : "free") }));
  parsed.customers = parsed.customers.map((customer) => ({ email: "", password: "", ...customer }));
  parsed.menu = parsed.menu.map((item) => ({ photo: "", sellerId: item.sellerId || parsed.activeSellerId, ...item }));
  parsed.orders = parsed.orders.map((order) => ({ ...order, sellerId: order.sellerId || parsed.activeSellerId, payment: order.payment === "Pix" ? "Transferencia bancaria" : order.payment }));
  return parsed;
}

function saveState() {
  localStorage.setItem(storeKey, JSON.stringify(state));
  syncToServer();
}

async function syncToServer() {
  try {
    await fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state })
    });
  } catch (error) {
    // O app tambem funciona como arquivo estatico; nesse caso nao ha API para sincronizar.
  }
}

async function syncFromServer() {
  try {
    const response = await fetch("/api/db");
    if (!response.ok) return;
    const data = await response.json();
    if (!data.state) {
      await syncToServer();
      return;
    }
    state = data.state;
    localStorage.setItem(storeKey, JSON.stringify(state));
    render();
  } catch (error) {
    // Sem servidor, continua usando localStorage.
  }
}

function render() {
  applyAccessMode();
  renderMetrics();
  renderMenu();
  renderCustomers();
  renderPromos();
  renderSellers();
  renderPremiumRequests();
  renderWhatsappInbox();
  renderOrders();
  renderRecentOrders();
  renderTopItems();
  renderCustomerChats();
  fillSelects();
}

function applyAccessMode() {
  const adminMode = state.accessMode === "admin";
  const sellerMode = state.accessMode === "seller";
  const customerMode = state.accessMode === "customer";
  const hiddenForCustomer = ["dashboard", "orders", "whatsapp", "sellers"];
  const hiddenForSeller = ["customers", "promos"];
  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.hidden = (customerMode && hiddenForCustomer.includes(button.dataset.tab)) || (sellerMode && hiddenForSeller.includes(button.dataset.tab));
  });
  document.querySelectorAll(".admin-only").forEach((element) => {
    element.hidden = !adminMode;
  });
  document.querySelector(".customer-picker").hidden = !customerMode;
  document.querySelector(".seller-picker").hidden = customerMode;
  if (customerMode && hiddenForCustomer.some((tab) => document.querySelector(`#${tab}`)?.classList.contains("active"))) {
    switchTab("menu");
  }
  if (sellerMode && hiddenForSeller.some((tab) => document.querySelector(`#${tab}`)?.classList.contains("active"))) {
    switchTab("dashboard");
  }
}

function renderMetrics() {
  const visibleOrders = scopedOrders();
  const revenue = visibleOrders.filter((order) => order.status === "Entregue").reduce((sum, order) => sum + itemTotal(order), 0);
  setText("#revenueMetric", formatEuro(revenue));
  setText("#openOrdersMetric", visibleOrders.filter((order) => order.status !== "Entregue").length);
  setText("#customerMetric", state.customers.length);
  setText("#promoMetric", state.promos.length);
  setText("#sellerMetric", state.sellers.length);
  setText("#pendingWhatsappMetric", scopedWhatsappRequests().length);
  setText("#premiumPlanMetric", `Pague ${formatEuro(premiumPrice)}/mes`);
  setText("#premiumRevenueMetric", isAdmin() ? `Receita atual: ${formatEuro(premiumSellerCount() * premiumPrice)}` : "Solicite Premium para liberar postagens");
}

function renderMenu() {
  const container = document.querySelector("#menuList");
  container.innerHTML = scopedMenu().map((item) => `
    <article class="item-card">
      ${item.photo ? `<img class="product-photo" src="${item.photo}" alt="${escapeHtml(item.name)}" />` : `<div class="product-photo photo-placeholder">Foto</div>`}
      <header>
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <p>${escapeHtml(item.category)} - ${escapeHtml(item.time)}</p>
          <p>Vendedor: ${escapeHtml(sellerName(item.sellerId))}</p>
        </div>
        <span class="pill">${euro.format(Number(item.price))}</span>
      </header>
      <p>${escapeHtml(item.description)}</p>
      ${state.accessMode === "customer" ? `<div class="order-actions"><button class="primary-button" data-open-customer-chat="${item.id}" type="button">Falar com vendedor</button><a class="primary-link" href="${whatsappOrderUrl(item.id)}" target="_blank" rel="noopener">Pedir pelo WhatsApp</a></div>` : ""}
      ${state.accessMode !== "customer" ? `<button class="danger-button" data-delete="menu" data-id="${item.id}" type="button">Remover</button>` : ""}
    </article>
  `).join("") || empty("Nenhum produto cadastrado ainda.");
}

function renderCustomers() {
  const container = document.querySelector("#customerList");
  container.innerHTML = state.customers.map((customer) => `
    <article class="item-card">
      <header>
        <div><strong>${escapeHtml(customer.name)}</strong><p>Cliente - ${escapeHtml(customer.email || "sem e-mail")}</p></div>
        ${state.accessMode === "seller" ? `<button class="danger-button" data-delete="customers" data-id="${customer.id}" type="button">Remover</button>` : ""}
      </header>
      <p>Telefone: ${escapeHtml(customer.phone)}</p>
      <p>${escapeHtml(customer.address)}</p>
      <p>Senha: ${maskSecret(customer.password)}</p>
      <p>${escapeHtml(customer.notes || "Sem observacoes")}</p>
    </article>
  `).join("") || empty("Nenhum cliente cadastrado ainda.");
}

function renderPromos() {
  const container = document.querySelector("#promoList");
  container.innerHTML = state.promos.map((promo) => `
    <article class="item-card">
      <header><div><strong>${escapeHtml(promo.name)}</strong><p>Valida ate ${formatDate(promo.validUntil)}</p></div><span class="pill">${escapeHtml(promo.discount)}</span></header>
      <p>${escapeHtml(promo.description)}</p>
      ${state.accessMode === "seller" ? `<button class="danger-button" data-delete="promos" data-id="${promo.id}" type="button">Remover</button>` : ""}
    </article>
  `).join("") || empty("Nenhuma promocao criada ainda.");
}

function renderSellers() {
  const container = document.querySelector("#sellerList");
  container.innerHTML = scopedSellers().map((seller) => {
    const total = state.orders.filter((order) => order.sellerId === seller.id).reduce((sum, order) => sum + itemTotal(order), 0);
    const premium = seller.plan === "premium";
    const posts = sellerPostCount(seller.id);
    return `
      <article class="item-card">
        <header><div><strong>${escapeHtml(seller.name)}</strong><p>${escapeHtml(seller.role)} - ${escapeHtml(seller.email)}</p></div><span class="pill">${premium ? "Premium 6,99 EUR/mes" : "Gratis"}</span></header>
        <p>WhatsApp: ${escapeHtml(seller.phone)}</p>
        <p>${premium ? "Postagens ilimitadas, destaque na feira, chat e aprovacao de pedidos." : `${posts}/${freePostLimit} postagens gratis usadas. Seja Premium: pague ${euro.format(premiumPrice)}/mes e tenha postagens ilimitadas.`}</p>
        <p>Total vendido: ${euro.format(total)}</p>
        <p>Mensalidade para voce: ${premium ? euro.format(premiumPrice) : euro.format(0)}</p>
        <p>Senha: ${maskSecret(seller.pin)}</p>
        <div class="order-actions">
          ${state.accessMode === "admin" ? `<button class="primary-button" data-set-seller="${seller.id}" type="button">Usar vendedor</button>` : ""}
          <button class="primary-button" data-request-premium="${seller.id}" type="button">${premium ? "Premium ativo" : premiumRequestStatus(seller.id)}</button>
          ${state.accessMode === "admin" ? `<button class="danger-button" data-delete="sellers" data-id="${seller.id}" type="button">Remover</button>` : ""}
        </div>
      </article>
    `;
  }).join("") || empty("Cadastre o primeiro vendedor.");
}

function renderPremiumRequests() {
  const container = document.querySelector("#premiumRequests");
  container.innerHTML = state.premiumRequests.map((request) => `
    <article class="order-card">
      <strong>${escapeHtml(sellerName(request.sellerId))}</strong>
      <span>Plano Premium: ${euro.format(premiumPrice)}/mes</span>
      <span>Status: ${escapeHtml(request.status)}</span>
      <small>So aprove depois de confirmar a transferencia bancaria.</small>
      <div class="order-actions">
        <button class="primary-button" data-approve-premium="${request.id}" type="button">Autorizar Premium</button>
        <button class="danger-button" data-reject-premium="${request.id}" type="button">Recusar</button>
      </div>
    </article>
  `).join("") || empty("Nenhum pedido de Premium aguardando pagamento.");
}

function renderOrders() {
  document.querySelector("#orderColumns").innerHTML = statuses.map((status) => {
    const orders = scopedOrders().filter((order) => order.status === status);
    return `<section class="order-column"><h3>${status}</h3>${orders.map(orderCard).join("") || empty("Sem pedidos aqui.")}</section>`;
  }).join("");
}

function orderCard(order) {
  const item = menuItem(order.menuItemId);
  const nextStatus = statuses[statuses.indexOf(order.status) + 1];
  return `
    <article class="order-card">
      <strong>${escapeHtml(customerName(order.customerId))}</strong>
      <span>${Number(order.quantity)}x ${escapeHtml(item?.name || "Item removido")}</span>
      <span>Vendedor: ${escapeHtml(sellerName(order.sellerId))}</span>
      <span>${euro.format(itemTotal(order))} - ${escapeHtml(order.payment)}</span>
      ${order.source === "WhatsApp" ? `<span class="pill">Aprovado do WhatsApp</span>` : ""}
      ${order.notes ? `<small>${escapeHtml(order.notes)}</small>` : ""}
      <div class="order-actions">
        ${nextStatus ? `<button class="primary-button" data-advance="${order.id}" type="button">Avancar</button>` : ""}
        <button class="danger-button" data-delete="orders" data-id="${order.id}" type="button">Remover</button>
      </div>
    </article>
  `;
}

function renderWhatsappInbox() {
  document.querySelector("#whatsappInbox").innerHTML = scopedWhatsappRequests().map((request) => `
    <article class="order-card">
      <strong>${escapeHtml(customerName(request.customerId))}</strong>
      <span>${Number(request.quantity)}x ${escapeHtml(menuItem(request.menuItemId)?.name || "Item removido")} - ${euro.format(requestTotal(request))}</span>
      <span>Vendedor individual: ${escapeHtml(sellerName(request.sellerId))}</span>
      <span>Pagamento: ${escapeHtml(request.payment)}</span>
      <small>${escapeHtml(request.message)}</small>
      <div class="order-actions">
        <button class="primary-button" data-approve-whatsapp="${request.id}" type="button">Aprovar pedido</button>
        <button class="danger-button" data-reject-whatsapp="${request.id}" type="button">Recusar</button>
      </div>
    </article>
  `).join("") || empty("Nenhum pedido do WhatsApp aguardando aprovacao.");
}

function renderRecentOrders() {
  document.querySelector("#recentOrders").innerHTML = scopedOrders().slice(-4).reverse().map((order) => `
    <div class="list-row"><div><strong>${escapeHtml(customerName(order.customerId))}</strong><p>${Number(order.quantity)}x ${escapeHtml(menuItem(order.menuItemId)?.name || "Item removido")} - ${escapeHtml(sellerName(order.sellerId))}</p></div><span class="pill">${escapeHtml(order.status)}</span></div>
  `).join("") || empty("Os pedidos novos aparecem aqui.");
}

function renderTopItems() {
  const counts = scopedOrders().reduce((acc, order) => {
    acc[order.menuItemId] = (acc[order.menuItemId] || 0) + Number(order.quantity || 1);
    return acc;
  }, {});
  const ranked = Object.entries(counts).map(([id, quantity]) => ({ item: menuItem(id), quantity })).filter((entry) => entry.item).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  document.querySelector("#topItems").innerHTML = ranked.map((entry, index) => `<div class="list-row"><div><strong>${index + 1}. ${escapeHtml(entry.item.name)}</strong><p>${entry.quantity} vendidos</p></div><span class="pill">${euro.format(entry.item.price)}</span></div>`).join("") || empty("Venda algum item para criar o ranking.");
}

function renderChat() {
  const sellerId = document.querySelector("#chatSeller").value || state.activeSellerId || state.sellers[0]?.id;
  const messages = state.chats[sellerId] || [];
  document.querySelector("#chatMessages").innerHTML = messages.map((message) => `<div class="chat-message ${message.from === "loja" ? "mine" : ""}"><strong>${escapeHtml(message.from === "loja" ? "Loja" : sellerName(sellerId))}</strong><span>${escapeHtml(message.text)}</span><small>${formatChatTime(message.createdAt)}</small></div>`).join("") || empty(`Nenhuma mensagem para ${escapeHtml(sellerName(sellerId))} ainda.`);
}

function renderCustomerChats() {
  const sellerId = state.activeSellerId || state.sellers[0]?.id;
  const chats = state.customerChats.filter((chat) => chat.sellerId === sellerId);
  document.querySelector("#customerChats").innerHTML = chats.map((chat) => {
    const item = menuItem(chat.menuItemId);
    const messages = chat.messages.map((message) => `<div class="chat-message ${message.from === "seller" ? "mine" : ""}"><strong>${escapeHtml(message.from === "seller" ? sellerName(chat.sellerId) : customerName(chat.customerId))}</strong><span>${escapeHtml(message.text)}</span><small>${formatChatTime(message.createdAt)}</small></div>`).join("");
    return `<section class="chat-thread"><strong>${escapeHtml(customerName(chat.customerId))} - ${escapeHtml(item?.name || "Produto removido")}</strong>${messages}<form class="chat-form" data-reply-chat="${chat.id}"><input name="message" required placeholder="Responder cliente" /><button class="primary-button" data-send-customer-reply="${chat.id}" type="button">Responder</button></form></section>`;
  }).join("") || empty("Nenhuma conversa de cliente para este vendedor.");
}

function fillSelects() {
  fillSellerSelect("#activeSeller");
  fillSellerSelect("#chatSeller");
  fillSellerSelect("#menuForm select[name='sellerId']");
  fillCustomerSelect("#activeCustomer");
  fillCustomerSelect("#customerChatForm select[name='customerId']");
  fillOrderForm(document.querySelector("#orderForm"));
  fillOrderForm(document.querySelector("#whatsappForm"));
  document.querySelector("#accessMode").value = state.accessMode;
}

function fillSellerSelect(selector) {
  const select = document.querySelector(selector);
  if (!select) return;
  const sellers = state.accessMode === "seller" ? scopedSellers() : state.sellers;
  select.innerHTML = sellers.map((seller) => `<option value="${seller.id}">${escapeHtml(seller.name)}</option>`).join("");
  select.value = state.activeSellerId || state.sellers[0]?.id || "";
}

function fillCustomerSelect(selector) {
  const select = document.querySelector(selector);
  if (!select) return;
  select.innerHTML = state.customers.map((customer) => `<option value="${customer.id}">${escapeHtml(customer.name)}</option>`).join("");
  select.value = state.activeCustomerId || state.customers[0]?.id || "";
}

function fillOrderForm(form) {
  if (!form) return;
  form.elements.customerId.innerHTML = state.customers.map((customer) => `<option value="${customer.id}">${escapeHtml(customer.name)}</option>`).join("");
  form.elements.menuItemId.innerHTML = state.menu.map((item) => `<option value="${item.id}">${escapeHtml(item.name)} - ${euro.format(item.price)}</option>`).join("");
  const sellers = state.accessMode === "seller" ? scopedSellers() : state.sellers;
  form.elements.sellerId.innerHTML = sellers.map((seller) => `<option value="${seller.id}">${escapeHtml(seller.name)}</option>`).join("");
  form.elements.sellerId.value = state.activeSellerId || state.sellers[0]?.id || "";
}

function switchTab(tabId) {
  document.querySelectorAll(".nav-tab, .tab-panel").forEach((entry) => entry.classList.remove("active"));
  document.querySelector(`.nav-tab[data-tab='${tabId}']`)?.classList.add("active");
  document.querySelector(`#${tabId}`)?.classList.add("active");
}

function itemTotal(order) {
  const item = menuItem(order.menuItemId);
  return (item?.price || 0) * Number(order.quantity || 1) + Number(order.deliveryFee || 0);
}

function isAdmin() {
  return state.accessMode === "admin";
}

function isSeller() {
  return state.accessMode === "seller";
}

function scopedSellers() {
  return isSeller() ? state.sellers.filter((seller) => seller.id === state.activeSellerId) : state.sellers;
}

function scopedMenu() {
  return isSeller() ? state.menu.filter((item) => item.sellerId === state.activeSellerId) : state.menu;
}

function scopedOrders() {
  return isSeller() ? state.orders.filter((order) => order.sellerId === state.activeSellerId) : state.orders;
}

function scopedWhatsappRequests() {
  return isSeller() ? state.whatsappRequests.filter((request) => request.sellerId === state.activeSellerId) : state.whatsappRequests;
}

function requestTotal(request) {
  const item = menuItem(request.menuItemId);
  return (item?.price || 0) * Number(request.quantity || 1) + Number(request.deliveryFee || 0);
}

function premiumSellerCount() {
  return state.sellers.filter((seller) => seller.plan === "premium").length;
}

function premiumRequestStatus(sellerId) {
  return state.premiumRequests.some((request) => request.sellerId === sellerId) ? "Aguardando pagamento" : "Quero ser Premium";
}

function sellerPostCount(sellerId) {
  return state.menu.filter((item) => item.sellerId === sellerId).length;
}

function canAddPost(sellerId) {
  const seller = state.sellers.find((entry) => entry.id === sellerId);
  return seller?.plan === "premium" || sellerPostCount(sellerId) < freePostLimit;
}

function menuItem(id) {
  return state.menu.find((item) => item.id === id);
}

function sellerName(id) {
  return state.sellers.find((seller) => seller.id === id)?.name || "Sem vendedor";
}

function customerName(id) {
  return state.customers.find((customer) => customer.id === id)?.name || "Cliente removido";
}

function findCustomerChat(customerId, menuItemId) {
  return state.customerChats.find((chat) => chat.customerId === customerId && chat.menuItemId === menuItemId);
}

function whatsappOrderUrl(menuItemId) {
  const item = menuItem(menuItemId);
  const seller = state.sellers.find((entry) => entry.id === item?.sellerId);
  const customer = state.customers.find((entry) => entry.id === state.activeCustomerId);
  const phone = normalizePhone(seller?.phone);
  const text = [
    "Ola, quero fazer um pedido pela Feira Online de brasileiros.",
    `Produto: ${item?.name || ""}`,
    `Preco: ${formatEuro(item?.price || 0)}`,
    `Vendedor: ${seller?.name || ""}`,
    customer ? `Cliente: ${customer.name}` : "",
    customer?.address ? `Endereco: ${customer.address}` : "",
    "Pode confirmar disponibilidade e forma de entrega?"
  ].filter(Boolean).join("\n");
  return `https://wa.me/${phone || ""}?text=${encodeURIComponent(text)}`;
}

function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.length <= 11) return `55${digits}`;
  return digits;
}

function empty(text) {
  return `<div class="empty-state">${text}</div>`;
}

function setText(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = value;
}

function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR");
}

function formatEuro(value) {
  return `€ ${Number(value || 0).toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatChatTime(date) {
  return new Date(date).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" });
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function maskSecret(value) {
  return "*".repeat(Math.max(4, String(value || "").length));
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function readPhoto(file) {
  return new Promise((resolve) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

document.querySelectorAll(".nav-tab").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));

document.querySelector("#accessMode").addEventListener("change", (event) => {
  state.accessMode = event.target.value;
  saveState();
  render();
});

document.querySelector("#activeSeller").addEventListener("change", (event) => {
  state.activeSellerId = event.target.value;
  saveState();
  render();
});

document.querySelector("#activeCustomer").addEventListener("change", (event) => {
  state.activeCustomerId = event.target.value;
  saveState();
  render();
});

document.querySelector("#menuForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.currentTarget);
  if (isSeller()) data.sellerId = state.activeSellerId;
  if (!canAddPost(data.sellerId)) {
    alert("Este vendedor ja usou as 5 postagens gratis. Ative o Premium de 6,99 EUR/mes para postagens ilimitadas.");
    return;
  }
  readPhoto(event.currentTarget.elements.photo.files[0]).then((photo) => {
    delete data.photo;
    state.menu.push({ id: crypto.randomUUID(), ...data, price: Number(data.price), photo });
    event.currentTarget.reset();
    saveState();
    render();
  });
});

document.querySelector("#customerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.customers.push({ id: crypto.randomUUID(), ...formData(event.currentTarget) });
  event.currentTarget.reset();
  saveState();
  render();
});

document.querySelector("#promoForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.promos.push({ id: crypto.randomUUID(), ...formData(event.currentTarget) });
  event.currentTarget.reset();
  saveState();
  render();
});

document.querySelector("#sellerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const seller = { id: crypto.randomUUID(), ...formData(event.currentTarget) };
  state.sellers.push(seller);
  state.activeSellerId = seller.id;
  state.chats[seller.id] = [{ id: crypto.randomUUID(), from: "loja", text: "Bem-vindo ao time. Use este chat para combinar pedidos e entregas.", createdAt: new Date().toISOString() }];
  event.currentTarget.reset();
  saveState();
  render();
});

document.querySelector("#orderForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.currentTarget);
  state.orders.push(makeOrder(data.customerId, data.menuItemId, data.sellerId, Number(data.quantity), Number(data.deliveryFee || 0), data.payment, data.notes, "Recebido"));
  event.currentTarget.reset();
  document.querySelector("#orderDialog").close();
  saveState();
  render();
});

document.querySelector("#whatsappForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.currentTarget);
  state.whatsappRequests.push({ id: crypto.randomUUID(), ...data, quantity: Number(data.quantity), deliveryFee: Number(data.deliveryFee || 0), status: "Aguardando aprovacao", createdAt: new Date().toISOString() });
  event.currentTarget.reset();
  saveState();
  render();
});

document.querySelector("#chatSeller").addEventListener("change", renderChat);

document.querySelector("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const sellerId = document.querySelector("#chatSeller").value || state.activeSellerId;
  state.chats[sellerId] ||= [];
  state.chats[sellerId].push({ id: crypto.randomUUID(), from: "loja", text: formData(event.currentTarget).message, createdAt: new Date().toISOString() });
  event.currentTarget.reset();
  saveState();
  renderChat();
});

document.querySelector("#customerChatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.currentTarget);
  const item = menuItem(data.menuItemId);
  if (!item) return;
  let chat = findCustomerChat(data.customerId, data.menuItemId);
  if (!chat) {
    chat = { id: crypto.randomUUID(), customerId: data.customerId, sellerId: item.sellerId, menuItemId: data.menuItemId, messages: [] };
    state.customerChats.push(chat);
  }
  chat.messages.push({ id: crypto.randomUUID(), from: "customer", text: data.message, createdAt: new Date().toISOString() });
  state.activeCustomerId = data.customerId;
  event.currentTarget.reset();
  document.querySelector("#customerChatDialog").close();
  saveState();
  render();
});

document.body.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete]");
  const advanceButton = event.target.closest("[data-advance]");
  const approveButton = event.target.closest("[data-approve-whatsapp]");
  const rejectButton = event.target.closest("[data-reject-whatsapp]");
  const sellerButton = event.target.closest("[data-set-seller]");
  const requestPremiumButton = event.target.closest("[data-request-premium]");
  const approvePremiumButton = event.target.closest("[data-approve-premium]");
  const rejectPremiumButton = event.target.closest("[data-reject-premium]");
  const openCustomerChatButton = event.target.closest("[data-open-customer-chat]");
  const sendCustomerReplyButton = event.target.closest("[data-send-customer-reply]");

  if (deleteButton) {
    if (deleteButton.dataset.delete === "sellers" && !isAdmin()) return;
    state[deleteButton.dataset.delete] = state[deleteButton.dataset.delete].filter((entry) => entry.id !== deleteButton.dataset.id);
  }
  if (advanceButton) {
    const order = state.orders.find((entry) => entry.id === advanceButton.dataset.advance);
    const nextStatus = statuses[statuses.indexOf(order.status) + 1];
    if (nextStatus) order.status = nextStatus;
  }
  if (approveButton) {
    const request = state.whatsappRequests.find((entry) => entry.id === approveButton.dataset.approveWhatsapp);
    if (request) {
      state.orders.push(makeOrder(request.customerId, request.menuItemId, request.sellerId, request.quantity, request.deliveryFee, request.payment || "Transferencia bancaria", request.message, "Recebido", "WhatsApp"));
      state.whatsappRequests = state.whatsappRequests.filter((entry) => entry.id !== request.id);
    }
  }
  if (rejectButton) {
    state.whatsappRequests = state.whatsappRequests.filter((entry) => entry.id !== rejectButton.dataset.rejectWhatsapp);
  }
  if (sellerButton) {
    if (!isAdmin()) return;
    state.activeSellerId = sellerButton.dataset.setSeller;
  }
  if (requestPremiumButton) {
    const seller = state.sellers.find((entry) => entry.id === requestPremiumButton.dataset.requestPremium);
    if (isSeller() && seller?.id !== state.activeSellerId) return;
    if (seller && seller.plan !== "premium" && !state.premiumRequests.some((request) => request.sellerId === seller.id)) {
      state.premiumRequests.push({ id: crypto.randomUUID(), sellerId: seller.id, status: "Aguardando pagamento por transferencia", createdAt: new Date().toISOString() });
    }
  }
  if (approvePremiumButton) {
    if (!isAdmin()) return;
    const request = state.premiumRequests.find((entry) => entry.id === approvePremiumButton.dataset.approvePremium);
    const seller = state.sellers.find((entry) => entry.id === request?.sellerId);
    if (seller) seller.plan = "premium";
    state.premiumRequests = state.premiumRequests.filter((entry) => entry.id !== approvePremiumButton.dataset.approvePremium);
  }
  if (rejectPremiumButton) {
    if (!isAdmin()) return;
    state.premiumRequests = state.premiumRequests.filter((entry) => entry.id !== rejectPremiumButton.dataset.rejectPremium);
  }
  if (openCustomerChatButton) {
    const item = menuItem(openCustomerChatButton.dataset.openCustomerChat);
    const form = document.querySelector("#customerChatForm");
    form.elements.menuItemId.value = item.id;
    form.elements.productName.value = item.name;
    fillCustomerSelect("#customerChatForm select[name='customerId']");
    document.querySelector("#customerChatDialog").showModal();
    return;
  }
  if (sendCustomerReplyButton) {
    const form = sendCustomerReplyButton.closest("[data-reply-chat]");
    const chat = state.customerChats.find((entry) => entry.id === sendCustomerReplyButton.dataset.sendCustomerReply);
    const text = form.elements.message.value.trim();
    if (chat && text) {
      chat.messages.push({ id: crypto.randomUUID(), from: "seller", text, createdAt: new Date().toISOString() });
      form.reset();
    }
  }
  saveState();
  render();
});

document.querySelector("#customerChats").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target.closest("[data-reply-chat]");
  if (!form) return;
  const chat = state.customerChats.find((entry) => entry.id === form.dataset.replyChat);
  if (!chat) return;
  chat.messages.push({ id: crypto.randomUUID(), from: "seller", text: formData(form).message, createdAt: new Date().toISOString() });
  form.reset();
  saveState();
  render();
});

document.querySelectorAll("[data-open-order]").forEach((button) => button.addEventListener("click", () => {
  fillSelects();
  document.querySelector("#orderDialog").showModal();
}));

document.querySelector("[data-close-dialog]").addEventListener("click", () => document.querySelector("#orderDialog").close());
document.querySelector("[data-close-customer-chat]").addEventListener("click", () => document.querySelector("#customerChatDialog").close());

document.querySelector("#resetData").addEventListener("click", () => {
  state = structuredClone(seedData);
  saveState();
  render();
});

render();
syncFromServer();
