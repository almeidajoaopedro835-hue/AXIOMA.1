
const GOOGLE_SHEETS_URL = "https://script.google.com/macros/s/AKfycbxFm-CHbgE2nP4txwKxx5BAlAAJbd7Q7ugRNBMIs1X4TNgVYaRewvPmhSI-1Dk9nrCH0w/exec";



// =========================================================================
// CONFIGURAÇÃO DO TAILWIND
// =========================================================================
if (typeof tailwind !== 'undefined') {
  tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        fontFamily: {
          sans: ['Inter', 'sans-serif'],
          serif: ['Cormorant Garamond', 'serif'],
          mono: ['JetBrains Mono', 'monospace'],
        },
        colors: {
          brand: {
            dark: '#011D4B',
            darker: '#011333',
            card: '#03265E',
            border: '#0B3A82',
            blue: '#0064B0',
            sky: '#3898EC',
            cream: '#F8F4EA'
          }
        }
      }
    }
  };
}

// =========================================================================
// ESTADO DA APLICAÇÃO & ARMAZENAMENTO LOCAL (LOCALSTORAGE)
// =========================================================================
const TOTAL_CAPACITY = 300;
let activeDiscount = 0;
let isAdminLogged = false;
let adminToken = null;


const DEFAULT_REGISTRATIONS = [
 
];

let registrations = JSON.parse(localStorage.getItem('axioma_ademicre_regs')) || DEFAULT_REGISTRATIONS;


// =========================================================================
// CONFIGURAÇÃO DOS LOTES - ADEM​​ICRE 2027
// =========================================================================

const TIERS = [
  {
    id: 'lote1',
    name: '1º Lote — Individual',
    price: 200.00,
    desc: '60 primeiras vagas — Livro + Kit caderno e caneta + Certificado + Café, almoço e lanche',
    badge: '1º LOTE — 60 VAGAS'
  },
  {
    id: 'lote2',
    name: '2º Lote — Individual',
    price: 180.00,
    desc: 'Kit caderno e caneta + Certificado + Café, almoço e lanche',
    badge: '2º LOTE — 240 VAGAS'
  },
  {
    id: 'lote3',
    name: '3º Lote — Individual',
    price: 180.00,
    desc: 'Certificado + Café, almoço e lanche',
    badge: '3º LOTE — 100 VAGAS'
  }
];

// =========================================================================
// CONTROLE DE VAGAS DOS LOTES
// =========================================================================

function getTierRemaining(tierId) {
  const limits = {
    lote1: 60,
    lote2: 240,
    lote3: 100
  };

  const inscritos = registrations.filter(r =>
    r.tierId === tierId && r.status !== 'CANCELADO'
  ).length;

  return Math.max(0, (limits[tierId] || 0) - inscritos);
}

function getActiveTierId() {
  if (getTierRemaining('lote1') > 0) return 'lote1';

  if (getTierRemaining('lote2') > 0) return 'lote2';

  if (getTierRemaining('lote3') > 0) return 'lote3';

  return null;
}

// =========================================================================
// SALVAR INSCRIÇÕES
// =========================================================================

function saveRegistrations() {
  localStorage.setItem(
    'axioma_ademicre_regs',
    JSON.stringify(registrations)
  );
}

// =========================================================================
// RENDERIZAÇÃO SITE PÚBLICO
// =========================================================================

function renderPublicTiers() {
  const container = document.getElementById('public-tiers-grid');
  if (!container) return;

  const activeTierId = getActiveTierId();

  container.innerHTML = TIERS.map(tier => {
    const remaining = getTierRemaining(tier.id);
    const active = tier.id === activeTierId && remaining > 0;

    return `
      <div class="p-6 rounded-3xl bg-[#03265E] border ${active ? 'border-[#0064B0]' : 'border-[#0B3A82]'} flex flex-col">

        <span class="text-xs font-mono font-bold text-[#7CC4FA]">
          ${tier.badge}
        </span>

        <h3 class="text-xl font-bold text-[#F8F4EA] mt-3">
          ${tier.name}
        </h3>

        <p class="text-sm text-[#F8F4EA]/75 mt-3 flex-grow">
          ${tier.desc}
        </p>

        <p class="text-3xl font-extrabold text-[#7CC4FA] mt-5">
          R$ ${tier.price.toFixed(2).replace('.', ',')}
        </p>

        <p class="text-xs text-[#F8F4EA]/70 mt-2">
          ${active ? remaining + ' vagas disponíveis' : 'Aguardando liberação'}
        </p>

        <button
          onclick="openRegistrationWizard('${tier.id}')"
          ${active ? '' : 'disabled'}
          class="w-full mt-5 py-3 rounded-xl font-bold text-sm ${active ? 'bg-[#0064B0] hover:bg-[#1A7FD1] text-white' : 'bg-[#011D4B] text-gray-400 cursor-not-allowed'}">

          ${active ? 'GARANTIR MINHA VAGA' : 'LOTE NÃO LIBERADO'}

        </button>

      </div>
    `;
  }).join('');
}


// =========================================================================
// FLUXO DE INSCRIÇÃO & CHECKOUT
// =========================================================================
function openRegistrationWizard(tierId = getActiveTierId() || 'lote1') {
  const select = document.getElementById('reg-tier');
  const activeTierId = getActiveTierId();

  if (!activeTierId) {
    showToast('Todos os lotes estão esgotados.', 'error');
    return;
  }

  select.innerHTML = TIERS.map(tier => {
    const remaining = getTierRemaining(tier.id);
    const available = tier.id === activeTierId && remaining > 0;

    return `
      <option value="${tier.id}" ${available ? '' : 'disabled'}>
        ${tier.name} — ${available ? remaining + ' vagas disponíveis' : 'Aguardando liberação'}
      </option>
    `;
  }).join('');

  select.value = activeTierId;

  activeDiscount = 0;
  document.getElementById('reg-coupon').value = '';
  document.getElementById('checkout-discount-badge').classList.add('hidden');

  renderParticipantFields();
  updateCheckoutSummary();

  document.getElementById('modal-register').classList.remove('hidden');
}
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function renderParticipantFields() {
  const qty = parseInt(document.getElementById('reg-qty').value) || 1;
  const container = document.getElementById('extra-participants-container');
  container.innerHTML = '';

  for (let i = 2; i <= qty; i++) {
    container.innerHTML += `
      <div class="p-3.5 rounded-2xl bg-[#011D4B]/60 border border-[#0B3A82] space-y-2">
        <p class="text-[11px] font-mono font-bold text-[#7CC4FA]">PARTICIPANTE #${i} (INGRESSO INDIVIDUAL)</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" class="extra-name px-3 py-2 rounded-xl bg-[#03265E] border border-[#0B3A82] text-xs text-[#F8F4EA]" placeholder="Nome completo do participante #${i} *" required>
          <input type="text" class="extra-cpf px-3 py-2 rounded-xl bg-[#03265E] border border-[#0B3A82] text-xs text-[#F8F4EA]" placeholder="CPF ou E-mail #${i} *" required>
        </div>
      </div>
    `;
  }
}

function applyCoupon() {
  const code = document.getElementById('reg-coupon').value.trim().toUpperCase();
  if (code === 'ADEMICRE10' || code === 'AXIOMA10') {
    activeDiscount = 0.10;
    document.getElementById('checkout-discount-badge').classList.remove('hidden');
    showToast('Cupom aplicado com sucesso (10% OFF)!', 'success');
  } else {
    activeDiscount = 0;
    document.getElementById('checkout-discount-badge').classList.add('hidden');
    showToast('Cupom inválido ou expirado.', 'error');
  }
  updateCheckoutSummary();
}

function updateCheckoutSummary() {
  const tierId = document.getElementById('reg-tier').value;
  const qty = parseInt(document.getElementById('reg-qty').value) || 1;
  const tier = TIERS.find(t => t.id === tierId) || TIERS[0];
  const subtotal = tier.price * qty;
  const total = subtotal * (1 - activeDiscount);
  document.getElementById('checkout-total').textContent = `R$ ${total.toFixed(2).replace('.', ',')}`;
}


function submitRegistration(e) {
  e.preventDefault();
  const tierId = document.getElementById('reg-tier').value;
  const tier = TIERS.find(t => t.id === tierId);
  const qty = parseInt(document.getElementById('reg-qty').value) || 1;
 const activeTierId = getActiveTierId();
const remaining = getTierRemaining(tierId);

if (tierId !== activeTierId) {
  showToast('Este lote ainda não está liberado.', 'error');
  return;
}

if (qty > remaining) {
  showToast(
    `Restam apenas ${remaining} vagas neste lote.`,
    'error'
  );
  return;
}
  if (registrations.filter(r => r.status !== 'CANCELADO').length + qty > TOTAL_CAPACITY) {
    showToast('Limite de vagas excedido para este lote.', 'error');
    return;
  }

  const unitPrice = Number((tier.price * (1 - activeDiscount)).toFixed(2));
 const baseData = {
  email: document.getElementById('reg-email').value.trim(),
  phone: document.getElementById('reg-whats').value.trim(),
  whats: document.getElementById('reg-whats').value.trim(),
  paymentMethod: document.getElementById('reg-payment').value
};

  const participants = [
    { name: document.getElementById('reg-name').value.trim(), cpf: document.getElementById('reg-cpf').value.trim() }
  ];

  const extraNames = document.querySelectorAll('.extra-name');
  const extraCpfs = document.querySelectorAll('.extra-cpf');
  extraNames.forEach((el, idx) => {
    participants.push({ name: el.value.trim(), cpf: extraCpfs[idx].value.trim() });
  });

  const createdTickets = [];
  participants.forEach(p => {
    const nextNum = String(registrations.length + 1).padStart(3, '0');
    const newReg = {
      code: `AXM-2027-${nextNum}`,
      token: `TK-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      name: p.name,
      email: baseData.email,
      phone: baseData.phone,
      whats: baseData.whats,
      cpf: p.cpf,
      tierId: tier.id,
      tierName: tier.name,
      amount: unitPrice,
      paymentMethod: baseData.paymentMethod,
      status: 'PENDENTE',
      checkedIn: false,
      checkedInAt: null,
      createdAt: new Date().toLocaleDateString('pt-BR')
    };
    registrations.unshift(newReg);
    createdTickets.push(newReg);
  });

  // ENVIAR INSCRIÇÕES PARA O GOOGLE PLANILHAS
  
  createdTickets.forEach(ticket => {
    fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      body: JSON.stringify(ticket)
    })
    .then(response => response.json())
    .then(result => {
      if (!result.success) {
        console.error('Erro no registro:', result.message);
      } else {
        console.log('Inscrição registrada no Google Planilhas!');
      }
    })
    .catch(error => {
      console.error('Falha na integração:', error);
    });
  });

  saveRegistrations();
  closeModal('modal-register');
  openTicketModal(createdTickets[0].code);
  showToast('Pedido criado! Aguardando confirmação do pagamento.', 'success');
}


// =========================================================================
// EXIBIÇÃO DO INGRESSO & CONFIRMAÇÃO DE PAGAMENTO
// =========================================================================
function openTicketModal(code) {
  const reg = registrations.find(r => r.code === code);
  if (!reg) return;

  const isPaid = reg.status === 'APROVADO';
  const container = document.getElementById('ticket-content');

  container.innerHTML = `
    <div class="p-3.5 rounded-2xl bg-[#011D4B] text-[#F8F4EA] flex items-center justify-between">
      <div>
        <span class="text-[10px] font-mono text-[#7CC4FA] block">CÓDIGO ÚNICO</span>
        <span class="font-mono font-bold text-base">${reg.code}</span>
      </div>
      <span class="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${isPaid ? 'bg-[#0064B0] text-[#F8F4EA]' : 'bg-amber-400 text-[#011D4B]'}">
        ${isPaid ? 'PAGAMENTO APROVADO' : 'AGUARDANDO PAGAMENTO'}
      </span>
    </div>

    <div class="text-sm space-y-1.5 border-b border-[#011D4B]/15 pb-3">
      <p><strong>Participante:</strong> ${reg.name}</p>
      <p><strong>Categoria:</strong> ${reg.tierName}</p>
      <p><strong>Data:</strong> 08 de Maio de 2027 • 08h30</p>
      <p><strong>Local:</strong> Igreja ADEMICRE — R. Carlos Alberto Raposo, 590</p>
    </div>

    ${isPaid ? `
      <div class="flex flex-col items-center justify-center py-2">
        <div id="ticket-qrcode" class="p-3 bg-white rounded-2xl border-2 border-[#011D4B]"></div>
        <span class="text-[10px] font-mono text-[#011D4B]/70 mt-2">TOKEN SEGURO: ${reg.token}</span>
      </div>
    ` : `
      <div class="p-4 rounded-2xl bg-[#0064B0]/10 border border-[#0064B0] text-center space-y-3">
        <p class="text-xs font-semibold text-[#011D4B]">Pagamento via ${reg.paymentMethod} pendente (R$ ${reg.amount.toFixed(2).replace('.', ',')}). O QR Code oficial será liberado após confirmação.</p>
      </div>
    `}
  `;

  document.getElementById('modal-ticket').classList.remove('hidden');

  if (isPaid) {
    setTimeout(() => {
      const qrEl = document.getElementById('ticket-qrcode');
      if (qrEl) {
        qrEl.innerHTML = '';
        new QRCode(qrEl, {
          text: JSON.stringify({ code: reg.code, token: reg.token, event: 'AXIOMA-2027' }),
          width: 140,
          height: 140,
          colorDark: '#011D4B',
          colorLight: '#FFFFFF'
        });
      }
    }, 50);
  }
}

// =========================================================================
// CONSULTA DE INGRESSOS PÚBLICA
// =========================================================================
function openLookupModal() {
  document.getElementById('lookup-results').innerHTML = '';
  document.getElementById('lookup-query').value = '';
  document.getElementById('modal-lookup').classList.remove('hidden');
}

function searchMyTickets() {
  const q = document.getElementById('lookup-query').value.trim().toLowerCase();
  const box = document.getElementById('lookup-results');
  if (!q) return;

  const matches = registrations.filter(r =>
    r.code.toLowerCase().includes(q) ||
    r.email.toLowerCase().includes(q) ||
    r.cpf.toLowerCase().includes(q)
  );

  if (matches.length === 0) {
    box.innerHTML = `<p class="text-xs text-[#F8F4EA]/70 text-center py-4">Nenhuma inscrição encontrada.</p>`;
    return;
  }

  box.innerHTML = matches.map(r => `
    <div class="p-3 rounded-xl bg-[#011D4B] border border-[#0B3A82] flex items-center justify-between">
      <div>
        <p class="text-xs font-bold text-[#F8F4EA]">${r.name}</p>
        <p class="text-[11px] font-mono text-[#7CC4FA]">${r.code} • ${r.status}</p>
      </div>
      <button onclick="closeModal('modal-lookup'); openTicketModal('${r.code}')" class="px-3 py-1.5 rounded-lg bg-[#0064B0] text-[#F8F4EA] text-xs font-bold">
        Abrir
      </button>
    </div>
  `).join('');
}

// =========================================================================
// PAINEL ADMINISTRATIVO, PDV & CHECK-IN
// =========================================================================
function handleAdminNavClick() {
  if (isAdminLogged) {
    switchView('admin');
  } else {
    document.getElementById('modal-admin-login').classList.remove('hidden');
  }
}



async function loginAdmin(e) {
  e.preventDefault();

  const email = document.getElementById('admin-email-input').value.trim();
  const senha = document.getElementById('admin-pass-input').value;

  try {
    const response = await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'adminLogin',
        email: email,
        senha: senha
      })
    });

    const result = await response.json();

    if (!result.success || !result.token) {
      showToast(result.message || 'E-mail ou senha incorretos.', 'error');
      return;
    }

    adminToken = result.token;
    isAdminLogged = true;

    document.getElementById('admin-logged-email').textContent = email;
    document.getElementById('nav-admin-label').textContent = 'Painel ADM';

    closeModal('modal-admin-login');
    switchView('admin');

    showToast('Acesso administrativo autorizado!', 'success');

  } catch (error) {
    console.error('Erro no login administrativo:', error);
    showToast('Falha ao conectar com o servidor.', 'error');
  }
}

function logoutAdmin() {
  isAdminLogged = false;
  adminToken = null;

  document.getElementById('nav-admin-label').textContent = 'Área ADM';

  switchView('public');
}

async function confirmPaymentAction(code) {
  if (!isAdminLogged || !adminToken) {
    showToast('Sessão administrativa inválida. Faça login novamente.', 'error');
    logoutAdmin();
    return;
  }

  const reg = registrations.find(r => r.code === code);

  if (!reg || reg.status !== 'PENDENTE') {
    showToast('Inscrição não encontrada ou já processada.', 'error');
    return;
  }

  try {
    const response = await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'aprovarPagamento',
        token: adminToken,
        codigo: code
      })
    });

    const result = await response.json();

    if (!result.success) {
      showToast(result.message || 'Não foi possível aprovar o pagamento.', 'error');
      return;
    }

    reg.status = 'APROVADO';
    saveRegistrations();

    renderAdminDashboard();
    openTicketModal(code);

    showToast('Pagamento confirmado no servidor!', 'success');

  } catch (error) {
    console.error('Erro ao aprovar pagamento:', error);
    showToast('Falha na comunicação com o servidor.', 'error');
  }
}


function renderAdminDashboard() {
  const approved = registrations.filter(r => r.status === 'APROVADO');
  const pending = registrations.filter(r => r.status === 'PENDENTE');
  const grossRevenue = approved.reduce((sum, r) => sum + r.amount, 0);
  const fees = grossRevenue * 0.0399;
  const netRevenue = grossRevenue - fees;

  document.getElementById('admin-kpi-grid').innerHTML = `
    <div class="p-5 rounded-3xl bg-[#03265E] border border-[#0B3A82]">
      <span class="text-xs font-mono text-[#7CC4FA]">INSCRIÇÕES APROVADAS</span>
      <p class="text-3xl font-extrabold text-[#F8F4EA] mt-1">${approved.length}</p>
      <span class="text-[11px] text-[#F8F4EA]/70">${pending.length} aguardando pagamento</span>
    </div>
    <div class="p-5 rounded-3xl bg-[#03265E] border border-[#0B3A82]">
      <span class="text-xs font-mono text-[#7CC4FA]">RECEITA BRUTA CONFIRMADA</span>
      <p class="text-3xl font-extrabold text-[#F8F4EA] mt-1">R$ ${grossRevenue.toFixed(2).replace('.', ',')}</p>
      <span class="text-[11px] text-[#F8F4EA]/70">Taxas gateway: R$ ${fees.toFixed(2).replace('.', ',')}</span>
    </div>
    <div class="p-5 rounded-3xl bg-[#03265E] border border-[#0064B0]">
      <span class="text-xs font-mono text-[#7CC4FA]">RECEITA LÍQUIDA ESTIMADA</span>
      <p class="text-3xl font-extrabold text-[#7CC4FA] mt-1">R$ ${netRevenue.toFixed(2).replace('.', ',')}</p>
      <span class="text-[11px] text-[#F8F4EA]/70">Disponível para repasse</span>
    </div>
    <div class="p-5 rounded-3xl bg-[#03265E] border border-[#0B3A82]">
      <span class="text-xs font-mono text-[#7CC4FA]">VAGAS DISPONÍVEIS</span>
      <p class="text-3xl font-extrabold text-[#F8F4EA] mt-1">${TOTAL_CAPACITY - registrations.filter(r => r.status !== 'CANCELADO').length}</p>
      <span class="text-[11px] text-[#F8F4EA]/70">Capacidade total: ${TOTAL_CAPACITY}</span>
    </div>
  `;

  const chartBox = document.getElementById('admin-profit-chart');
  chartBox.innerHTML = TIERS.map(tier => {
    const tierRev = approved.filter(r => r.tierId === tier.id).reduce((s, r) => s + r.amount, 0);
    const pct = grossRevenue > 0 ? Math.round((tierRev / grossRevenue) * 100) : 0;
    return `
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="font-semibold text-[#F8F4EA]">${tier.name}</span>
          <span class="font-mono text-[#7CC4FA]">R$ ${tierRev.toFixed(2).replace('.', ',')} (${pct}%)</span>
        </div>
        <div class="w-full h-2.5 bg-[#011D4B] rounded-full overflow-hidden">
          <div class="h-full bg-gradient-to-r from-[#0064B0] to-[#7CC4FA] rounded-full" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  const days = ['18/11', '19/11', '20/11', '21/11', '22/11'];
  const vals = [180, 320, 240, 420, Math.max(180, grossRevenue)];
  const maxVal = Math.max(...vals);
  document.getElementById('admin-daily-bars').innerHTML = days.map((d, i) => {
    const h = Math.max(20, Math.round((vals[i] / maxVal) * 100));
    return `
      <div class="flex flex-col items-center gap-1 h-full justify-end">
        <div class="w-full max-w-[32px] bg-[#0064B0] hover:bg-[#7CC4FA] transition rounded-t-lg" style="height: ${h}%"></div>
        <span class="text-[10px] font-mono text-[#F8F4EA]/70">${d}</span>
      </div>
    `;
  }).join('');

  const checkedCount = approved.filter(r => r.checkedIn).length;
  document.getElementById('checkin-counter').textContent = `${checkedCount} / ${approved.length}`;

  renderAdminTable();
}

async function deleteRegistration(code) {
  if (!isAdminLogged || !adminToken) {
    showToast('Sessão administrativa inválida. Faça login novamente.', 'error');
    logoutAdmin();
    return;
  }

  const reg = registrations.find(r => r.code === code);

  if (!reg) {
    showToast('Inscrição não encontrada.', 'error');
    return;
  }

  const confirmar = confirm(
    `ATENÇÃO!\n\nDeseja realmente excluir a inscrição de ${reg.name} (${reg.code})?\n\nEssa ação também excluirá o registro da planilha e não poderá ser desfeita.`
  );

  if (!confirmar) return;

  try {
    const response = await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'excluirInscricao',
        token: adminToken,
        codigo: code
      })
    });

    const result = await response.json();

    if (!result.success) {
      showToast(result.message || 'Não foi possível excluir a inscrição.', 'error');
      return;
    }

    registrations = registrations.filter(r => r.code !== code);

    saveRegistrations();
    renderAdminDashboard();

    showToast('Inscrição excluída com sucesso!', 'success');

  } catch (error) {
    console.error('Erro ao excluir inscrição:', error);
    showToast('Falha na comunicação com o servidor.', 'error');
  }
}

function renderAdminTable() {
  const search = (document.getElementById('admin-search')?.value || '').toLowerCase();
  const statusFilter = document.getElementById('admin-filter-status')?.value || 'ALL';
  const tbody = document.getElementById('admin-participants-tbody');

  const filtered = registrations.filter(r => {
    const matchesSearch = r.name.toLowerCase().includes(search) || r.email.toLowerCase().includes(search) || r.code.toLowerCase().includes(search);
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  tbody.innerHTML = filtered.map(r => `
    <tr class="hover:bg-[#011D4B]/40 transition">
      <td class="py-3 px-3 font-mono font-bold text-[#7CC4FA]">${r.code}</td>
      <td class="py-3 px-3">
        <p class="font-semibold text-[#F8F4EA]">${r.name}</p>
        <p class="text-[11px] text-[#F8F4EA]/65">${r.email} • ${r.church}</p>
      </td>
      <td class="py-3 px-3 text-[#F8F4EA]/85">${r.tierName}</td>
      <td class="py-3 px-3 font-mono text-[#F8F4EA]">R$ ${r.amount.toFixed(2).replace('.', ',')}</td>
      <td class="py-3 px-3">
        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
          r.status === 'APROVADO' ? 'bg-[#0064B0] text-[#F8F4EA]' :
          r.status === 'PENDENTE' ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40' :
          'bg-red-500/20 text-red-200'
        }">${r.status}</span>
      </td>
      <td class="py-3 px-3">
        ${r.checkedIn ? `<span class="text-[#7CC4FA] font-semibold">✓ Presente</span>` : `<span class="text-[#F8F4EA]/50">Aguardando</span>`}
      </td>
      
<td class="py-3 px-3 text-right space-x-1">
  ${r.status === 'PENDENTE' ? `<button onclick="confirmPaymentAction('${r.code}')" class="px-2 py-1 rounded bg-[#0064B0] text-[#F8F4EA] text-[10px] font-bold">Aprovar</button>` : ''}
  <button onclick="openTicketModal('${r.code}')" class="px-2 py-1 rounded bg-[#F8F4EA]/15 text-[#F8F4EA] text-[10px] font-bold">Ingresso</button>
  <button onclick="deleteRegistration('${r.code}')" class="px-2 py-1 rounded bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold">Excluir</button>
</td>
    </tr>
  `).join('');
}

function processCheckin() {
  const q = document.getElementById('checkin-input').value.trim().toLowerCase();
  const fb = document.getElementById('checkin-feedback');
  if (!q) return;

  const reg = registrations.find(r =>
    r.code.toLowerCase() === q ||
    r.token.toLowerCase() === q ||
    r.name.toLowerCase().includes(q)
  );

  fb.classList.remove('hidden');

  if (!reg) {
    fb.className = 'mt-4 p-4 rounded-2xl text-xs bg-red-500/20 border border-red-400 text-red-100';
    fb.innerHTML = '<strong>BLOQUEADO:</strong> Ingresso ou participante não localizado.';
    return;
  }

  if (reg.status !== 'APROVADO') {
    fb.className = 'mt-4 p-4 rounded-2xl text-xs bg-amber-500/20 border border-amber-400 text-amber-100';
    fb.innerHTML = `<strong>ENTRADA NÃO LIBERADA:</strong> Pagamento com status <u>${reg.status}</u> (${reg.name}).`;
    return;
  }

  if (reg.checkedIn) {
    fb.className = 'mt-4 p-4 rounded-2xl text-xs bg-amber-500/20 border border-amber-400 text-amber-100';
    fb.innerHTML = `<strong>ALERTA DE DUPLICIDADE:</strong> ${reg.name} (${reg.code}) já realizou check-in em ${reg.checkedInAt}.`;
    return;
  }

  reg.checkedIn = true;
  reg.checkedInAt = new Date().toLocaleString('pt-BR');
  saveRegistrations();

  fb.className = 'mt-4 p-4 rounded-2xl text-xs bg-[#0064B0]/40 border border-[#7CC4FA] text-[#F8F4EA]';
  fb.innerHTML = `<strong>CHECK-IN LIBERADO!</strong> Bem-vindo(a), ${reg.name} (${reg.code}).`;
  document.getElementById('checkin-input').value = '';
}

function exportCSV() {
  const headers = ['Codigo', 'Nome', 'Email', 'Telefone', 'CPF', 'Igreja', 'Categoria', 'Valor', 'Status', 'CheckIn'];
  const rows = registrations.map(r => [
    r.code, `"${r.name}"`, r.email, `"${r.phone}"`, r.cpf, `"${r.church}"`, `"${r.tierName}"`, r.amount.toFixed(2), r.status, r.checkedIn ? 'SIM' : 'NAO'
  ]);
  const csv = [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'inscritos-axioma-escola-principios.csv';
  a.click();
}

// =========================================================================
// NAVEGAÇÃO & UTILITÁRIOS
// =========================================================================
function switchView(view) {
    if (view === 'admin' && !isAdminLogged) {
    showToast('Acesso restrito ao administrador.', 'error');
    return;
  }
  document.getElementById('view-public').classList.toggle('hidden', view !== 'public');
  document.getElementById('view-admin').classList.toggle('hidden', view !== 'admin');
  if (view === 'admin') renderAdminDashboard();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToSection(id) {
  setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }, 60);
}



function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `pointer-events-auto px-4 py-3 rounded-2xl text-xs font-bold shadow-xl border ${
    type === 'error' ? 'bg-red-900/95 border-red-400 text-white' : 'bg-[#03265E] border-[#7CC4FA] text-[#F8F4EA]'
  }`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}


 // Inicialização
document.addEventListener('DOMContentLoaded', function () {
  renderPublicTiers();

});
