window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.App = {
  modal: null, // { type, payload }
  lastDockIndex: 0,

  init() {
    this.disableTextCopy();
    this.render();
  },

  disableTextCopy() {
    if (window._optikCopyDisabled) return;
    window._optikCopyDisabled = true;

    const isEditable = (target) => {
      if (!target || !target.tagName) return false;
      const tag = target.tagName.toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    document.addEventListener('copy', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });
    document.addEventListener('cut', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });
    document.addEventListener('selectstart', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });
    document.addEventListener('contextmenu', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });
  },

  render(options = {}) {
    const { Store, LoginView, BranchView, OwnerView, Motion } = window.OptikCloud;
    const root = document.getElementById('app-root');
    if (!root) return;

    const user = Store.getCurrentUser();
    if (!user) {
      root.innerHTML = LoginView.render();
      LoginView.bindEvents(() => this.render());
      this.bindThemeToggleEvents();
      this.refreshIcons();
      Motion.animatePage();
      return;
    }

    const headerHtml = this.renderHeader(user);
    const bodyHtml = user.role === 'owner_mitra' ? OwnerView.render(user) : BranchView.render(user);
    const bottomNavHtml = this.renderBottomNav(user);
    const modalHtml = this.modal ? this.renderModal(user) : '';

    root.innerHTML = `
      <div class="min-h-screen flex flex-col bg-[#F2F3F5]">
        ${headerHtml}
        <main class="flex-1">
          ${bodyHtml}
        </main>
        ${bottomNavHtml}
        <div id="modal-root">${modalHtml}</div>
      </div>
    `;

    this.bindHeaderEvents();
    this.bindThemeToggleEvents();
    this.bindBottomNavEvents(user);
    if (user.role === 'owner_mitra') {
      OwnerView.bindEvents(user);
    } else {
      BranchView.bindEvents(user);
    }
    this.bindGlobalModalTriggers();
    if (this.modal) {
      this.bindModalEvents(user);
    }
    this.refreshIcons();

    if (options.modalOnly) {
      Motion.animateModalOpen(document.getElementById('modal-root') || document);
    } else {
      Motion.animatePage(options);
      if (this.modal) Motion.animateModalOpen(document.getElementById('modal-root') || document);
    }
  },

  renderHeader(user) {
    const { Store, Utils } = window.OptikCloud;
    const state = Store.getState();
    const isOwner = user.role === 'owner_mitra';

    let branchLabel = 'Semua Cabang';
    let isOpen = false;
    let openCount = 0;

    if (!isOwner) {
      const branch = Store.getBranchById(user.branchId);
      branchLabel = branch ? branch.name : 'Cabang';
      isOpen = Boolean(Store.getActiveShift(user.branchId, user.id));
    } else {
      const filterId = state.ownerBranchFilter || 'ALL';
      if (filterId !== 'ALL') {
        const b = Store.getBranchById(filterId);
        branchLabel = b ? b.name : 'Cabang';
        isOpen = Boolean(Store.getActiveShift(filterId));
      } else {
        openCount = state.branches.filter((b) => b.isActive && Store.getActiveShift(b.id)).length;
        isOpen = openCount > 0;
      }
    }

    const initials = user.name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    if (!isOwner && window.OptikCloud.BranchView.activeTab === 'unpaid') {
      return `
        <header class="pt-5 pb-3 px-4 sm:px-6 max-w-2xl w-full mx-auto">
          <div class="flex items-center justify-between gap-3">
            <button type="button" id="btn-branch-back" title="Kembali ke Kasir" class="tactile-btn soft-pill w-10 h-10 flex items-center justify-center text-[#111315] hover:text-[#256D49] transition">
              <i data-lucide="chevron-left" class="w-5 h-5"></i>
            </button>
            <h1 class="text-base sm:text-lg font-extrabold text-[#111315] tracking-tight">Nota Belum Lunas / DP</h1>
            <div class="w-10"></div>
          </div>
        </header>
      `;
    }

    if (isOwner && (window.OptikCloud.OwnerView.activeTab === 'management' || window.OptikCloud.OwnerView.activeTab === 'monthly_recap')) {
      const pageTitle = window.OptikCloud.OwnerView.activeTab === 'monthly_recap' ? 'Rekap Bulanan Kas Owner' : 'Pengaturan';
      return `
        <header class="pt-5 pb-3 px-4 sm:px-6 max-w-6xl w-full mx-auto">
          <div class="flex items-center justify-between gap-3">
            <button type="button" id="btn-owner-back" title="Kembali ke Dashboard" class="tactile-btn soft-pill w-10 h-10 flex items-center justify-center text-[#111315] hover:text-[#256D49] transition">
              <i data-lucide="chevron-left" class="w-5 h-5"></i>
            </button>
            <h1 class="text-base sm:text-lg font-extrabold text-[#111315] tracking-tight">${pageTitle}</h1>
            <div class="flex items-center gap-2">
              ${Utils.renderThemeToggleBtn(false)}
            </div>
          </div>
        </header>
      `;
    }

    return `
      <header class="pt-5 pb-3 px-4 sm:px-6 max-w-6xl w-full mx-auto">
        <div class="flex items-start justify-between gap-3">
          <!-- Friendly Greeting (matching reference top-left) -->
          <div class="min-w-0">
            <div class="text-sm sm:text-base font-medium text-[#7A828E] leading-snug">Halo,</div>
            <h1 class="text-xl sm:text-2xl font-extrabold text-[#111315] tracking-tight truncate">
              ${Utils.escapeHtml(user.name)}!
            </h1>
            <div class="flex items-center gap-2 flex-wrap mt-1">
              <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#256D49] shadow-2xs">
                ${Utils.escapeHtml(branchLabel)}
              </span>
              <span class="inline-flex items-center gap-1.5 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
              }">
                <span class="w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}"></span>
                ${
                  isOwner && state.ownerBranchFilter === 'ALL'
                    ? `${openCount}/${state.branches.filter((b) => b.isActive).length} BUKA`
                    : isOpen
                    ? 'BUKA'
                    : 'TUTUP'
                }
              </span>
            </div>
          </div>

          <!-- Right Floating Profile Capsule (matching reference top-right) -->
          <div class="soft-pill p-1.5 flex items-center gap-1.5 shrink-0">
            ${!isOwner ? Utils.renderThemeToggleBtn('icon') : ''}
            ${
              isOwner
                ? `<button type="button" id="btn-owner-monthly-recap" title="Rekap Bulanan Kas Owner" aria-label="Rekap Bulanan Kas Owner" class="tactile-btn w-9 h-9 rounded-full bg-[#E8F6EE] text-[#256D49] hover:bg-[#3E8E63] hover:text-white flex items-center justify-center transition">
                    <i data-lucide="calendar-range" class="w-4 h-4"></i>
                  </button>
                  <button type="button" id="btn-owner-settings" title="Pengaturan Staf & Cabang" class="tactile-btn w-9 h-9 rounded-full bg-[#E8F6EE] text-[#256D49] hover:bg-[#3E8E63] hover:text-white flex items-center justify-center transition">
                    <i data-lucide="settings" class="w-4 h-4"></i>
                  </button>`
                : isOpen
                ? `<button type="button" data-open-modal="close-shift" title="Absen Tutup" class="tactile-btn w-9 h-9 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center transition">
                    <i data-lucide="lock" class="w-4 h-4"></i>
                  </button>`
                : `<button type="button" data-open-modal="open-shift" title="Absen Buka" class="tactile-btn w-9 h-9 rounded-full bg-[#E8F6EE] text-[#256D49] hover:bg-[#3E8E63] hover:text-white flex items-center justify-center transition">
                    <i data-lucide="unlock" class="w-4 h-4"></i>
                  </button>`
            }
            <div class="w-9 h-9 rounded-full hero-indigo text-white text-xs font-extrabold flex items-center justify-center">
              ${initials}
            </div>
            <button type="button" id="btn-logout" title="Keluar" class="tactile-btn w-9 h-9 rounded-full bg-[#F2F3F5] hover:bg-rose-50 hover:text-rose-600 text-[#7A828E] flex items-center justify-center transition">
              <i data-lucide="log-out" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </header>
    `;
  },

  renderBottomNav(user) {
    const { BranchView, OwnerView } = window.OptikCloud;
    const isOwner = user.role === 'owner_mitra';

    if (isOwner && (OwnerView.activeTab === 'management' || OwnerView.activeTab === 'monthly_recap')) {
      return '';
    }
    if (!isOwner && BranchView.activeTab === 'unpaid') {
      return '';
    }

    const items = isOwner
      ? [
          { id: 'overview', label: 'Ringkasan', icon: 'home' },
          { id: 'owner_cash', label: 'Kas Owner', icon: 'wallet' },
          { id: 'audit', label: 'Audit', icon: 'shield-check' },
          { id: 'dp', label: 'Piutang', icon: 'clock' },
        ]
      : [
          { id: 'income', label: 'Kasir', icon: 'wallet' },
          { id: 'expense', label: 'Biaya', icon: 'receipt' },
          { id: 'history', label: 'Shift', icon: 'clock' },
        ];

    const current = isOwner ? OwnerView.activeTab : BranchView.activeTab;
    const activeIndex = Math.max(0, items.findIndex((it) => it.id === current));
    const gridColsClass = items.length === 4 ? 'grid-cols-4' : 'grid-cols-3';

    return `
      <nav class="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md">
        <div id="glass-bottom-dock" data-active-index="${activeIndex}" class="bottom-dock relative rounded-full p-1.5 grid ${gridColsClass} items-center select-none touch-none cursor-grab active:cursor-grabbing">
          <!-- Sliding Liquid Glass Indicator -->
          <div id="dock-glass-thumb" class="dock-glass-thumb" style="width: calc((100% - 12px) / ${items.length});"></div>

          ${items
            .map((item, idx) => {
              const active = idx === activeIndex;
              return `
                <button
                  type="button"
                  data-dock-nav="${item.id}"
                  data-dock-idx="${idx}"
                  title="${item.label}"
                  aria-label="${item.label}"
                  class="relative z-10 flex items-center justify-center h-12 rounded-full transition-colors duration-200 ${
                    active ? 'text-[#111315]' : 'text-[#7A828E] hover:text-[#111315]'
                  }"
                >
                  <i data-lucide="${item.icon}" class="w-5 h-5 shrink-0"></i>
                </button>
              `;
            })
            .join('')}
        </div>
      </nav>
    `;
  },

  openModal(type, payload = {}) {
    const { Store, Motion } = window.OptikCloud;
    const user = Store.getCurrentUser();
    this.modal = { type, payload };
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && user) {
      modalRoot.innerHTML = this.renderModal(user);
      this.bindModalEvents(user);
      this.refreshIcons();
      Motion.animateModalOpen(modalRoot);
      return;
    }
    this.render({ modalOnly: true });
  },

  closeModal(skipPageRender = false) {
    const { Motion } = window.OptikCloud;
    this.modal = null;
    if (skipPageRender) {
      const modalRoot = document.getElementById('modal-root');
      if (modalRoot) modalRoot.innerHTML = '';
      if (Motion && typeof Motion.cleanupOrphanedSelectMenus === 'function') {
        Motion.cleanupOrphanedSelectMenus();
      }
      return;
    }
    this.render();
  },

  renderModal(user) {
    const { Store, Utils, Constants } = window.OptikCloud;
    const { type, payload } = this.modal;
    let title = '';
    let content = '';

    if (type === 'open-shift') {
      const branch = Store.getBranchById(user.branchId);
      const lastClosed = Store.getState()
        .shifts.filter((s) => s.branchId === user.branchId && s.status !== 'OPEN')
        .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt))[0];
      const defaultCash = lastClosed ? Number(lastClosed.actualCash ?? lastClosed.expectedCash ?? 0) : 0;
      const formattedDefault = defaultCash > 0 ? Utils.formatMoneyInput(defaultCash) : '0';

      title = `Absen Buka — ${Utils.escapeHtml(branch?.name)}`;
      content = `
        <form id="modal-open-shift-form" class="space-y-4">
          ${
            lastClosed
              ? `<div class="bg-[#E8F6EE] rounded-2xl px-4 py-3 text-xs text-[#256D49] font-semibold flex items-center justify-between gap-2">
                  <span>Kas tutup shift sebelumnya</span>
                  <strong class="font-extrabold text-[#111315]">${Utils.formatRupiah(defaultCash)}</strong>
                </div>`
              : ''
          }
          <div>
            <div class="flex items-center justify-between mb-1.5 px-1">
              <label class="block text-xs font-bold text-[#7A828E]">Awal Laci Kasir</label>
              <button type="button" id="btn-reset-open-cash" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500 transition">Reset</button>
            </div>
            <div class="relative">
              <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
              <input id="open-cash-input" type="text" inputmode="numeric" required value="${formattedDefault}" placeholder="0" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>
            <div class="flex flex-wrap gap-1.5 mt-2.5">
              ${[
                { label: '+50rb', val: 50000 },
                { label: '+100rb', val: 100000 },
                { label: '+250rb', val: 250000 },
                { label: '+500rb', val: 500000 },
                { label: '+1jt', val: 1000000 },
              ]
                .map(
                  (chip) => `
                <button type="button" data-add-open-cash="${chip.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-xs font-bold text-[#256D49] transition">
                  ${chip.label}
                </button>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Konfirmasi Buka</button>
          </div>
        </form>
      `;
    } else if (type === 'close-shift') {
      const shift = Store.getActiveShift(user.branchId, user.id);
      const metrics = shift ? Store.getShiftMetrics(shift.id) : { expectedCash: 0 };
      title = 'Absen Tutup & Hitung Fisik Kas';
      content = `
        <form id="modal-close-shift-form" class="space-y-4">
          <div class="bg-[#E8F6EE] rounded-2xl p-4 flex items-center justify-between">
            <span class="text-xs font-bold text-[#256D49]">Kas Sistem Saat Ini</span>
            <span class="text-base font-extrabold text-[#111315]">${Utils.formatRupiah(metrics.expectedCash)}</span>
          </div>

          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nominal Fisik Uang Tunai Laci</label>
            <div class="relative">
              <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
              <input id="close-actual-cash" type="text" inputmode="numeric" required placeholder="${Utils.formatMoneyInput(metrics.expectedCash)}" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>
          </div>

          <div id="close-variance-box" class="hidden rounded-2xl p-3.5 text-xs font-bold"></div>

          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Alasan / Catatan <span id="reason-req-label" class="text-rose-600 hidden">(Wajib jika selisih)</span></label>
            <textarea id="close-reason" rows="2" placeholder="Isi alasan jika terdapat selisih kas..." class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40"></textarea>
          </div>

          <div class="text-[11px] text-amber-800 bg-amber-50 rounded-2xl p-3">
            <strong>Shift Lock:</strong> Setelah ditutup, catatan kas shift ini terkunci otomatis untuk staf.
          </div>

          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold">Kunci & Tutup Shift</button>
          </div>
        </form>
      `;
    } else if (type === 'settle-dp') {
      const tx = Store.getState().transactions.find((t) => t.id === payload.txId);
      const rem = tx ? Math.max(0, Number(tx.totalAmount) - Number(tx.paidAmount)) : 0;
      title = `Pelunasan Cepat — ${Utils.escapeHtml(tx?.orderCode)}`;
      content = `
        <form id="modal-settle-form" class="space-y-4">
          <div class="bg-amber-50 rounded-2xl p-4 text-sm">
            <div class="font-extrabold text-[#111315]">${Utils.escapeHtml(tx?.customerName)}</div>
            <div class="text-base font-extrabold text-amber-700 mt-1">Sisa Tagihan: ${Utils.formatRupiah(rem)}</div>
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Metode Pelunasan</label>
            <select id="settle-method" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]">
              ${Constants.PAYMENT_METHODS.map((m) => `<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Konfirmasi Lunas</button>
          </div>
        </form>
      `;
    } else if (type === 'audit-shift') {
      const isBranchMode = Boolean(payload.branchId && !payload.shiftId);
      const branch = isBranchMode
        ? Store.getBranchById(payload.branchId)
        : Store.getBranchById(Store.getState().shifts.find((s) => s.id === payload.shiftId)?.branchId);
      const sh = isBranchMode
        ? Store.getState()
            .shifts.filter((s) => s.branchId === payload.branchId && s.status !== 'OPEN')
            .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt))[0]
        : Store.getState().shifts.find((s) => s.id === payload.shiftId);
      const branchSummary = isBranchMode ? Store.getBranchSummary(payload.branchId) : null;
      const curVar = isBranchMode ? Number(branchSummary?.totalVariance || 0) : Number(sh?.variance || 0);
      const initMode = curVar === 0 ? 'zero' : curVar < 0 ? 'minus' : 'plus';
      const absVar = Math.abs(curVar);
      title = `Ubah Selisih Kas — ${Utils.escapeHtml(branch?.code || '')}`;
      content = `
        <form id="modal-audit-form" class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 text-xs space-y-1">
            ${
              isBranchMode
                ? `<div>Cabang: <strong class="text-[#111315]">${Utils.escapeHtml(branch?.name)}</strong></div>
                   <div>Akumulasi Selisih Saat Ini: <strong class="${curVar === 0 ? 'text-emerald-600' : 'text-rose-600'}">${Utils.formatRupiah(curVar)}</strong></div>`
                : `<div>Petugas: <strong class="text-[#111315]">${Utils.escapeHtml(sh?.staffName)}</strong></div>
                   <div>Kas Sistem: <strong class="text-[#111315]">${Utils.formatRupiah(sh?.expectedCash)}</strong> • Fisik Saat Ini: <strong class="text-[#111315]">${Utils.formatRupiah(sh?.actualCash)}</strong></div>
                   <div>Selisih Saat Ini: <strong class="${curVar === 0 ? 'text-emerald-600' : 'text-rose-600'}">${Utils.formatRupiah(curVar)}</strong></div>`
            }
          </div>

          <div class="space-y-2.5">
            <label class="block text-xs font-bold text-[#7A828E] ml-1">Status Selisih Kas Baru</label>
            <div class="grid grid-cols-3 gap-2">
              <button type="button" data-var-mode="zero" class="tactile-btn py-2.5 rounded-2xl text-xs font-bold transition ${
                initMode === 'zero' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-[#F2F3F5] text-[#7A828E]'
              }">Sesuai (Rp 0)</button>
              <button type="button" data-var-mode="minus" class="tactile-btn py-2.5 rounded-2xl text-xs font-bold transition ${
                initMode === 'minus' ? 'bg-rose-600 text-white shadow-xs' : 'bg-[#F2F3F5] text-[#7A828E]'
              }">Kurang (−)</button>
              <button type="button" data-var-mode="plus" class="tactile-btn py-2.5 rounded-2xl text-xs font-bold transition ${
                initMode === 'plus' ? 'bg-[#256D49] text-white shadow-xs' : 'bg-[#F2F3F5] text-[#7A828E]'
              }">Lebih (+)</button>
            </div>
            <input type="hidden" id="audit-var-mode" value="${initMode}" />
          </div>

          <div id="audit-var-input-wrap" class="${initMode === 'zero' ? 'hidden' : ''} space-y-2">
            <div class="flex items-center justify-between px-1">
              <label class="block text-xs font-bold text-[#7A828E]">Nominal Selisih</label>
              <button type="button" id="btn-reset-audit-var" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500">Reset</button>
            </div>
            <div class="relative">
              <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
              <input id="audit-var-amt" type="text" inputmode="numeric" value="${absVar > 0 ? Utils.formatMoneyInput(absVar) : ''}" placeholder="0" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${[
                { label: '+10rb', val: 10000 },
                { label: '+50rb', val: 50000 },
                { label: '+100rb', val: 100000 },
                { label: '+500rb', val: 500000 },
              ]
                .map(
                  (c) => `<button type="button" data-add-audit-var="${c.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-xs font-bold text-[#256D49] transition">${c.label}</button>`
                )
                .join('')}
            </div>
          </div>

          <div id="audit-new-preview" class="bg-[#E8F6EE] rounded-2xl px-4 py-3 text-xs font-bold text-[#256D49] flex items-center justify-between">
            <span>Fisik Laci Setelah Koreksi</span>
            <strong id="audit-new-actual" class="text-sm font-extrabold text-[#111315]">${Utils.formatRupiah(sh?.actualCash)}</strong>
          </div>

          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Catatan Audit <span class="font-medium text-[#9CA3AF]">(Opsional)</span></label>
            <textarea id="audit-reason" rows="2" placeholder="Contoh: Selisih sudah diverifikasi & disesuaikan." class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]"></textarea>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Selisih</button>
          </div>
        </form>
      `;
    } else if (type === 'add-owner') {
      const nextNum = Store.getState().users.filter((u) => u.role === 'owner_mitra').length + 1;
      title = `Tambah Akun Owner ${nextNum}`;
      content = `
        <form id="modal-add-owner-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Pengguna</label>
            <input id="owner-add-name" type="text" required placeholder="Contoh: Budi Hartono" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">PIN Keamanan (6 Digit Angka)</label>
            <input id="owner-add-pin" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="123456" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-extrabold text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Owner ${nextNum}</button>
          </div>
        </form>
      `;
    } else if (type === 'edit-owner') {
      const target = Store.getState().users.find((u) => u.id === payload.userId);
      title = `Ubah Akun — ${Utils.escapeHtml(target?.roleLabel || 'Owner')}`;
      content = `
        <form id="modal-edit-owner-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Label Jabatan</label>
            <input id="owner-edit-label" type="text" required value="${Utils.escapeHtml(target?.roleLabel || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Pengguna</label>
            <input id="owner-edit-name" type="text" required value="${Utils.escapeHtml(target?.name || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">PIN Keamanan (6 Digit Angka)</label>
            <input id="owner-edit-pin" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required value="${Utils.escapeHtml(target?.pin || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-extrabold text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
          </div>
        </form>
      `;
    } else if (type === 'add-staff') {
      const branches = Store.getState().branches.filter((b) => b.isActive);
      title = 'Tambah Staf Keuangan Cabang';
      content = `
        <form id="modal-add-staff-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Pengguna</label>
            <input id="staff-name" type="text" required placeholder="Contoh: Raka Pratama" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">PIN (6 Digit)</label>
              <input id="staff-pin" type="text" pattern="[0-9]{6}" maxlength="6" required placeholder="555555" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-extrabold text-[#111315]" />
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Cabang Tugas</label>
              <select id="staff-branch" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                ${branches.map((b) => `<option value="${b.id}">${Utils.escapeHtml(b.code)} - ${Utils.escapeHtml(b.name.split('-')[0].trim())}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Staf</button>
          </div>
        </form>
      `;
    } else if (type === 'edit-branch') {
      const target = Store.getBranchById(payload.branchId);
      title = `Ubah Cabang — ${Utils.escapeHtml(target?.code || '')}`;
      content = `
        <form id="modal-edit-branch-form" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Cabang</label>
            <input id="br-edit-name" type="text" required value="${Utils.escapeHtml(target?.name || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Alamat Singkat</label>
            <input id="br-edit-address" type="text" value="${Utils.escapeHtml(target?.address || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
          </div>
        </form>
      `;
    } else if (type === 'add-branch') {
      title = 'Tambah Cabang Optik Baru';
      content = `
        <form id="modal-add-branch-form" class="space-y-3.5">
          <div class="grid grid-cols-3 gap-3">
            <div class="col-span-2">
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Cabang</label>
              <input id="br-name" type="text" required placeholder="Cabang Selatan - Kemang" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Kode</label>
              <input id="br-code" type="text" maxlength="5" required placeholder="SLT" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm uppercase font-extrabold text-[#111315]" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Alamat Singkat</label>
            <input id="br-address" type="text" placeholder="Jl. Kemang Raya No. 10" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Tambah Cabang</button>
          </div>
        </form>
      `;
    } else if (type === 'add-expense-category') {
      title = 'Tambah Kategori Biaya';
      content = `
        <form id="modal-add-cat-form" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Kategori Biaya</label>
            <input id="cat-add-name" type="text" required placeholder="Contoh: Internet / Air / Gaji" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Kategori</button>
          </div>
        </form>
      `;
    } else if (type === 'edit-expense-category') {
      const target = (Store.getState().expenseCategories || []).find((c) => c.id === payload.catId);
      title = 'Ubah Kategori Biaya';
      content = `
        <form id="modal-edit-cat-form" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Kategori Biaya</label>
            <input id="cat-edit-name" type="text" required value="${Utils.escapeHtml(target?.name || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]" />
          </div>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
          </div>
        </form>
      `;
    } else if (type === 'category-actions') {
      const target = (Store.getState().expenseCategories || []).find((c) => c.id === payload.catId);
      const canDelete = (Store.getState().expenseCategories || []).length > 1;
      title = 'Aksi Kategori Biaya';
      content = `
        <div class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 text-sm font-extrabold text-[#111315]">
            ${Utils.escapeHtml(target?.name || '')}
          </div>
          <div class="space-y-2.5">
            <button type="button" id="btn-action-edit-cat" class="tactile-btn btn-indigo w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2">
              <i data-lucide="pencil" class="w-4 h-4"></i>
              <span>Ubah Kategori</span>
            </button>
            ${
              canDelete
                ? `<button type="button" id="btn-action-del-cat" class="tactile-btn w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                    <span>Hapus Kategori</span>
                  </button>`
                : ''
            }
            <button type="button" data-close-modal class="tactile-btn w-full py-3 rounded-full bg-[#F2F3F5] text-[#7A828E] text-sm font-bold">Batal</button>
          </div>
        </div>
      `;
    } else if (type === 'owner-actions') {
      const target = Store.getState().users.find((u) => u.id === payload.userId);
      const owners = Store.getState().users.filter((u) => u.role === 'owner_mitra');
      const isSelf = user && user.id === target?.id;
      title = 'Aksi Akun Owner';
      content = `
        <div class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(target?.name)}</div>
              <div class="text-xs text-[#7A828E] mt-0.5">${Utils.escapeHtml(target?.roleLabel)} • PIN: ${Utils.escapeHtml(target?.pin)}</div>
            </div>
          </div>
          <div class="space-y-2.5">
            <button type="button" id="btn-action-edit-owner" class="tactile-btn btn-indigo w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2">
              <i data-lucide="pencil" class="w-4 h-4"></i>
              <span>Ubah Akun Owner</span>
            </button>
            ${
              !isSelf && owners.length > 1
                ? `<button type="button" id="btn-action-del-owner" class="tactile-btn w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                    <span>Hapus Akun Owner</span>
                  </button>`
                : ''
            }
            <button type="button" data-close-modal class="tactile-btn w-full py-3 rounded-full bg-[#F2F3F5] text-[#7A828E] text-sm font-bold">Batal</button>
          </div>
        </div>
      `;
    } else if (type === 'staff-actions') {
      const target = Store.getState().users.find((u) => u.id === payload.userId);
      const br = Store.getBranchById(target?.branchId);
      title = 'Aksi Akun Staf';
      content = `
        <div class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(target?.name)}</div>
              <div class="text-xs text-[#7A828E] mt-0.5">${Utils.escapeHtml(br?.name || 'Cabang')} • PIN: ${Utils.escapeHtml(target?.pin)}</div>
            </div>
            <span class="text-[10px] font-bold px-2.5 py-1 rounded-full ${target?.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
              ${target?.isActive ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>
          <div class="space-y-2.5">
            <button type="button" id="btn-action-edit-staff" class="tactile-btn btn-indigo w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2">
              <i data-lucide="pencil" class="w-4 h-4"></i>
              <span>Ubah Staf / Pindah Cabang</span>
            </button>
            <button type="button" id="btn-action-toggle-staff" class="tactile-btn w-full py-3.5 rounded-full bg-white/70 hover:bg-white text-[#111315] text-sm font-bold flex items-center justify-center gap-2 transition">
              <i data-lucide="power" class="w-4 h-4"></i>
              <span>${target?.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}</span>
            </button>
            <button type="button" id="btn-action-del-staff" class="tactile-btn w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
              <span>Hapus Staf</span>
            </button>
            <button type="button" data-close-modal class="tactile-btn w-full py-3 rounded-full bg-[#F2F3F5] text-[#7A828E] text-sm font-bold">Batal</button>
          </div>
        </div>
      `;
    } else if (type === 'edit-staff') {
      const target = Store.getState().users.find((u) => u.id === payload.userId);
      const branches = Store.getState().branches.filter((b) => b.isActive);
      title = `Ubah Staf — ${Utils.escapeHtml(target?.name || '')}`;
      content = `
        <form id="modal-edit-staff-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Pengguna</label>
            <input id="staff-edit-name" type="text" required value="${Utils.escapeHtml(target?.name || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">PIN (6 Digit)</label>
              <input id="staff-edit-pin" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required value="${Utils.escapeHtml(target?.pin || '')}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-extrabold text-[#111315]" />
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Cabang Tugas</label>
              <select id="staff-edit-branch" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                ${branches.map((b) => `<option value="${b.id}" ${target?.branchId === b.id ? 'selected' : ''}>${Utils.escapeHtml(b.code)} - ${Utils.escapeHtml(b.name.split('-')[0].trim())}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
          </div>
        </form>
      `;
    } else if (type === 'branch-actions') {
      const target = Store.getBranchById(payload.branchId);
      const canDelete = Store.getState().branches.length > 1;
      title = 'Aksi Cabang';
      content = `
        <div class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(target?.name)}</div>
              <div class="text-xs text-[#7A828E] mt-0.5">${Utils.escapeHtml(target?.address)}</div>
            </div>
            <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-white text-[#256D49]">${Utils.escapeHtml(target?.code)}</span>
          </div>
          <div class="space-y-2.5">
            <button type="button" id="btn-action-edit-branch" class="tactile-btn btn-indigo w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2">
              <i data-lucide="pencil" class="w-4 h-4"></i>
              <span>Ubah Cabang</span>
            </button>
            ${
              canDelete
                ? `<button type="button" id="btn-action-del-branch" class="tactile-btn w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                    <span>Hapus Cabang</span>
                  </button>`
                : ''
            }
            <button type="button" data-close-modal class="tactile-btn w-full py-3 rounded-full bg-[#F2F3F5] text-[#7A828E] text-sm font-bold">Batal</button>
          </div>
        </div>
      `;
    } else if (type === 'tx-actions') {
      const tx = Store.getState().transactions.find((t) => t.id === payload.txId);
      const isExpense = tx?.type === 'EXPENSE';
      const isOwnerScope = tx?.branchId === 'OWNER';
      const isOwnerTx = Boolean(tx?.isOwnerTx || isOwnerScope);
      const branch = isOwnerScope ? null : Store.getBranchById(tx?.branchId);
      const paid = isExpense
        ? Number(tx?.totalAmount || 0)
        : (Number(tx?.paidAmount || 0) + Number(tx?.settlementAmount || 0));
      title = 'Aksi Transaksi';
      content = `
        <div class="space-y-4">
          <div class="bg-[#F2F3F5] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isOwnerScope ? 'bg-[#111315] text-white' : 'bg-white text-[#256D49]'
                }">${isOwnerScope ? 'OWNER' : Utils.escapeHtml(branch?.code || 'CBG')}</span>
                <span class="text-sm font-extrabold text-[#111315] truncate">
                  ${isExpense || isOwnerTx ? Utils.escapeHtml(tx?.category || tx?.customerName) : `Nota: ${Utils.escapeHtml(tx?.customerName)}`}
                </span>
              </div>
              <div class="text-xs text-[#7A828E] mt-1">${Utils.escapeHtml(tx?.paymentMethod)} • ${Utils.formatDateTime(tx?.createdAt)}</div>
            </div>
            <div class="text-base font-extrabold shrink-0 ${isExpense ? 'text-rose-600' : 'text-emerald-700'}">
              ${isExpense ? '-' : '+'}${Utils.formatRupiah(paid)}
            </div>
          </div>

          <div class="space-y-2.5">
            <button type="button" id="btn-action-edit-tx" class="tactile-btn btn-indigo w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2">
              <i data-lucide="pencil" class="w-4 h-4"></i>
              <span>Ubah Nilai Transaksi</span>
            </button>
            <button type="button" id="btn-action-del-tx" class="tactile-btn w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
              <span>Hapus Transaksi</span>
            </button>
            <button type="button" data-close-modal class="tactile-btn w-full py-3 rounded-full bg-[#F2F3F5] text-[#7A828E] text-sm font-bold">
              Batal
            </button>
          </div>
        </div>
      `;
    } else if (type === 'edit-tx') {
      const tx = Store.getState().transactions.find((t) => t.id === payload.txId);
      const isExpense = tx?.type === 'EXPENSE';
      const isOwnerScope = tx?.branchId === 'OWNER';
      const isOwnerTx = Boolean(tx?.isOwnerTx || isOwnerScope);
      const branch = isOwnerScope ? null : Store.getBranchById(tx?.branchId);
      const scopeTag = isOwnerScope ? 'OWNER' : branch?.code || '';
      title = `Ubah ${isExpense ? 'Pengeluaran' : 'Pemasukan'} — ${Utils.escapeHtml(scopeTag)}`;

      if (isExpense || isOwnerTx) {
        let catList = [];
        if (isExpense) {
          const base = isOwnerTx
            ? [...(Constants.OWNER_EXPENSE_CATEGORIES || []), ...(Store.getExpenseCategories() || [])]
            : Store.getExpenseCategories();
          base.forEach((c) => {
            if (c && c !== 'Custom' && !catList.includes(c)) catList.push(c);
          });
          catList.push('Custom');
        } else {
          catList = [...(Constants.OWNER_INCOME_CATEGORIES || ['Setoran Cabang', 'Modal Masuk', 'Custom'])];
        }
        const isKnownCat = catList.includes(tx.category) && tx.category !== 'Custom';
        const methodOptions = isOwnerTx
          ? (Constants.PAYMENT_METHODS || ['Tunai', 'QRIS', 'Transfer'])
              .map((m) => `<option value="${m}" ${tx.paymentMethod === m ? 'selected' : ''}>${m}</option>`)
              .join('')
          : `<option value="Tunai" ${tx.paymentMethod === 'Tunai' ? 'selected' : ''}>Tunai (Laci Kasir)</option>
             <option value="Transfer" ${tx.paymentMethod === 'Transfer' ? 'selected' : ''}>Transfer Cabang</option>`;
        const maxEditCash = isExpense
          ? Store.getAvailableCashForExpense(isOwnerTx ? 'OWNER' : tx.branchId, tx.id)
          : Infinity;
        content = `
          <form id="modal-edit-tx-form" data-max-cash="${isExpense ? maxEditCash : ''}" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">${isExpense ? 'Kategori Biaya' : 'Kategori Pemasukan'}</label>
              <select id="edit-tx-category" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                ${catList.map(
                  (c) => `<option value="${Utils.escapeHtml(c)}" ${(isKnownCat ? tx.category === c : c === 'Custom') ? 'selected' : ''}>${Utils.escapeHtml(c)}</option>`
                ).join('')}
              </select>
            </div>
            <div id="edit-tx-custom-cat-wrap" class="${isKnownCat ? 'hidden' : ''}">
              <label class="block text-xs font-bold text-[#256D49] mb-1.5 ml-1">Nama Kategori Custom</label>
              <input id="edit-tx-custom-cat" type="text" value="${isKnownCat ? '' : Utils.escapeHtml(tx.category)}" class="w-full rounded-2xl bg-[#E8F6EE]/60 px-4 py-3 text-sm font-semibold text-[#111315]" />
            </div>
            <div>
              <div class="flex items-center justify-between mb-1.5 px-1">
                <label class="block text-xs font-bold text-[#7A828E]">Nominal ${isExpense ? 'Pengeluaran' : 'Pemasukan'} ${
                  isExpense ? `<span class="text-[#256D49]">(Maks: ${Utils.formatRupiah(maxEditCash)})</span>` : ''
                }</label>
                <button type="button" id="btn-reset-edit-tx" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500">Reset</button>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
                <input id="edit-tx-total" type="text" inputmode="numeric" required value="${Utils.formatMoneyInput(tx.totalAmount)}" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
              </div>
              <div id="edit-tx-limit-warning" class="hidden text-[11px] font-bold text-rose-600 mt-1.5 ml-1"></div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${[
                  { label: '+10rb', val: 10000 },
                  { label: '+50rb', val: 50000 },
                  { label: '+100rb', val: 100000 },
                  { label: '+250rb', val: 250000 },
                  { label: '+500rb', val: 500000 },
                ]
                  .map(
                    (c) => `<button type="button" data-add-edit-tx="${c.val}" class="tactile-btn px-3 py-1.5 rounded-full ${
                      isExpense
                        ? 'bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600'
                        : 'bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-[#256D49]'
                    } text-xs font-bold transition">${c.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">${isOwnerTx ? 'Metode Bayar' : 'Sumber Dana'}</label>
              <select id="edit-tx-method" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                ${methodOptions}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Keterangan (Opsional)</label>
              <textarea id="edit-tx-notes" rows="2" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315]">${Utils.escapeHtml(tx.notes || '')}</textarea>
            </div>
            <div class="flex justify-end gap-2 pt-1">
              <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
              <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
            </div>
          </form>
        `;
      } else {
        const isDp = tx.paymentStatus === 'DP / Uang Muka';
        content = `
          <form id="modal-edit-tx-form" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nomor Nota</label>
              <input id="edit-tx-customer" type="text" required value="${Utils.escapeHtml(tx.customerName)}" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-bold text-[#111315]" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Metode Bayar</label>
                <select id="edit-tx-method" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                  ${Constants.PAYMENT_METHODS.map((m) => `<option value="${m}" ${tx.paymentMethod === m ? 'selected' : ''}>${m}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Status Bayar</label>
                <select id="edit-tx-status" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315]">
                  <option value="Lunas" ${!isDp ? 'selected' : ''}>Lunas</option>
                  <option value="DP / Uang Muka" ${isDp ? 'selected' : ''}>DP / Uang Muka</option>
                </select>
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1.5 px-1">
                <label class="block text-xs font-bold text-[#7A828E]">Total Harga</label>
                <button type="button" id="btn-reset-edit-tx" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500">Reset</button>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
                <input id="edit-tx-total" type="text" inputmode="numeric" required value="${Utils.formatMoneyInput(tx.totalAmount)}" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${[
                  { label: '+50rb', val: 50000 },
                  { label: '+100rb', val: 100000 },
                  { label: '+250rb', val: 250000 },
                  { label: '+500rb', val: 500000 },
                  { label: '+1jt', val: 1000000 },
                ]
                  .map(
                    (c) => `<button type="button" data-add-edit-tx="${c.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-xs font-bold text-[#256D49] transition">${c.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div id="edit-tx-dp-wrap" class="${isDp ? '' : 'hidden'} bg-amber-50/70 rounded-2xl p-3.5 space-y-2">
              <label class="block text-xs font-bold text-amber-800">Nominal DP Dibayar</label>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-amber-500">Rp</span>
                <input id="edit-tx-dp" type="text" inputmode="numeric" value="${Utils.formatMoneyInput(tx.paidAmount)}" class="w-full rounded-2xl bg-white pl-11 pr-4 py-2.5 text-base font-extrabold text-[#111315]" />
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-1">
              <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
              <button type="submit" class="tactile-btn btn-indigo px-6 py-2.5 rounded-full text-sm font-bold">Simpan Perubahan</button>
            </div>
          </form>
        `;
      }
    } else if (type === 'confirm-delete') {
      title = 'Konfirmasi & Aktivasi Hapus';
      content = `
        <form id="modal-confirm-delete-form" class="space-y-4">
          <div class="bg-rose-50 rounded-2xl p-4 flex items-start gap-3">
            <div class="w-9 h-9 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <i data-lucide="alert-triangle" class="w-4 h-4"></i>
            </div>
            <div class="text-xs text-rose-800">
              <div class="font-extrabold text-sm text-rose-900">Tindakan Permanen</div>
              <p class="mt-0.5">Anda akan menghapus <strong>${Utils.escapeHtml(payload.label || 'data ini')}</strong>. Data yang dihapus tidak dapat dikembalikan.</p>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Masukkan PIN Anda (6 Digit) untuk Konfirmasi</label>
            <input id="del-pin-input" type="password" inputmode="numeric" maxlength="6" required placeholder="••••••" class="w-full text-center tracking-[0.5em] rounded-2xl bg-[#F2F3F5] px-4 py-3 text-base font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-rose-400 focus:bg-white transition" />
            <div id="del-pin-error" class="hidden text-xs font-bold text-rose-600 mt-1.5 text-center"></div>
          </div>

          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-close-modal class="tactile-btn px-5 py-2.5 rounded-full bg-[#F2F3F5] text-sm font-bold text-[#7A828E]">Batal</button>
            <button type="submit" id="btn-confirm-delete-submit" disabled class="tactile-btn px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:pointer-events-none text-white text-sm font-bold transition">
              Ya, Hapus Permanen
            </button>
          </div>
        </form>
      `;
    }

    return `
      <div class="modal-backdrop fixed inset-0 z-50 bg-[#111315]/30 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div class="modal-sheet bg-white/80 backdrop-blur-2xl border border-white/85 w-full sm:max-w-lg rounded-t-[30px] sm:rounded-[28px] shadow-[0_24px_60px_rgba(26,29,46,0.18)] p-6 max-h-[92vh] overflow-y-auto">
          <div class="w-10 h-1 rounded-full bg-slate-300/80 mx-auto mb-4 sm:hidden"></div>
          <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/60">
            <h3 class="text-base font-extrabold text-[#111315]">${title}</h3>
            <button type="button" data-close-modal class="w-8 h-8 rounded-full bg-white/70 text-[#7A828E] hover:text-[#111315] flex items-center justify-center shadow-2xs transition">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
          ${content}
        </div>
      </div>
    `;
  },

  bindThemeToggleEvents() {
    const { Utils, Motion } = window.OptikCloud;
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Utils.toggleTheme();
        const icon = next === 'dark' ? 'sun' : 'moon';
        const label = next === 'dark' ? 'Terang' : 'Gelap';
        document.querySelectorAll('[data-theme-toggle]').forEach((el) => {
          el.title = `Ganti ke Mode ${label}`;
          const span = el.querySelector('span');
          if (span) span.textContent = label;
          const svg = el.querySelector('svg, i');
          if (svg) {
            const newIcon = document.createElement('i');
            newIcon.setAttribute('data-lucide', icon);
            newIcon.className = 'w-4 h-4';
            svg.replaceWith(newIcon);
          }
          Motion.pulseElement(el);
        });
        this.refreshIcons();
      });
    });
  },

  bindHeaderEvents() {
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        window.OptikCloud.Store.logout();
        window.OptikCloud.OwnerView.activeTab = 'overview';
        this.modal = null;
        this.render();
      });
    }

    const monthlyRecapBtn = document.getElementById('btn-owner-monthly-recap');
    if (monthlyRecapBtn) {
      monthlyRecapBtn.addEventListener('click', () => {
        window.OptikCloud.OwnerView.activeTab = 'monthly_recap';
        this.render();
      });
    }

    const settingsBtn = document.getElementById('btn-owner-settings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        window.OptikCloud.OwnerView.activeTab = 'management';
        this.render();
      });
    }

    const branchBackBtn = document.getElementById('btn-branch-back');
    if (branchBackBtn) {
      branchBackBtn.addEventListener('click', () => {
        window.OptikCloud.BranchView.activeTab = 'income';
        this.render();
      });
    }

    const backBtn = document.getElementById('btn-owner-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        window.OptikCloud.OwnerView.activeTab = 'overview';
        this.render();
      });
    }
  },

  bindBottomNavEvents(user) {
    const { BranchView, OwnerView } = window.OptikCloud;
    const isOwner = user.role === 'owner_mitra';
    const dock = document.getElementById('glass-bottom-dock');
    const thumb = document.getElementById('dock-glass-thumb');
    if (!dock || !thumb) return;

    const buttons = Array.from(dock.querySelectorAll('[data-dock-nav]'));
    const count = buttons.length;
    if (count === 0) return;

    const activeIdx = Number(dock.dataset.activeIndex) || 0;
    const getSlotWidth = () => (dock.clientWidth - 12) / count;

    // Animate thumb smoothly from lastDockIndex to current activeIdx
    const slotW = getSlotWidth();
    const fromX = Math.min(count - 1, Math.max(0, this.lastDockIndex)) * slotW;
    const toX = activeIdx * slotW;
    this.lastDockIndex = activeIdx;

    if (typeof window.gsap !== 'undefined') {
      if (Math.abs(fromX - toX) > 1) {
        gsap.fromTo(thumb, { x: fromX }, { x: toX, duration: 0.38, ease: 'expo.out' });
      } else {
        gsap.set(thumb, { x: toX });
      }
    } else {
      thumb.style.transform = `translateX(${toX}px)`;
    }

    const highlightBtn = (idx) => {
      buttons.forEach((b, i) => {
        b.classList.toggle('text-[#111315]', i === idx);
        b.classList.toggle('text-[#7A828E]', i !== idx);
      });
    };

    const switchToIndex = (idx) => {
      const clamped = Math.max(0, Math.min(count - 1, idx));
      const targetTab = buttons[clamped]?.dataset.dockNav;
      if (!targetTab) return;
      const currentTab = isOwner ? OwnerView.activeTab : BranchView.activeTab;
      if (targetTab === currentTab) {
        // Snap thumb smoothly back to current slot
        if (typeof window.gsap !== 'undefined') {
          gsap.to(thumb, { x: clamped * getSlotWidth(), scale: 1, duration: 0.3, ease: 'back.out(1.6)' });
        }
        return;
      }
      if (isOwner) OwnerView.activeTab = targetTab;
      else BranchView.activeTab = targetTab;
      this.render();
    };

    let dragging = false;
    let moved = false;
    let startX = 0;
    let currentX = toX;
    let cachedRect = null;
    let cachedSw = slotW;
    let lastHoverIdx = activeIdx;

    dock.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      dock.setPointerCapture?.(e.pointerId);

      cachedRect = dock.getBoundingClientRect();
      cachedSw = (cachedRect.width - 12) / count;
      currentX = Math.max(0, Math.min((count - 1) * cachedSw, e.clientX - cachedRect.left - 6 - cachedSw / 2));
      lastHoverIdx = activeIdx;

      if (typeof window.gsap !== 'undefined') {
        gsap.to(thumb, { scale: 1.04, duration: 0.16, ease: 'power2.out' });
      }
    });

    dock.addEventListener('pointermove', (e) => {
      if (!dragging || !cachedRect) return;
      if (!moved && Math.abs(e.clientX - startX) > 6) moved = true;
      if (!moved) return;

      currentX = Math.max(0, Math.min((count - 1) * cachedSw, e.clientX - cachedRect.left - 6 - cachedSw / 2));
      if (typeof window.gsap !== 'undefined') {
        gsap.to(thumb, { x: currentX, duration: 0.08, ease: 'power1.out', overwrite: 'auto' });
      } else {
        thumb.style.transform = `translateX(${currentX}px)`;
      }
      const hoverIdx = Math.round(currentX / cachedSw);
      if (hoverIdx !== lastHoverIdx) {
        lastHoverIdx = hoverIdx;
        highlightBtn(hoverIdx);
      }
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try {
        dock.releasePointerCapture?.(e.pointerId);
      } catch (err) {}

      const rect = cachedRect || dock.getBoundingClientRect();
      const sw = cachedSw || getSlotWidth();
      cachedRect = null;
      if (moved) {
        const snapIdx = Math.max(0, Math.min(count - 1, Math.round(currentX / sw)));
        this.lastDockIndex = activeIdx;
        if (navigator.vibrate) navigator.vibrate(10);
        switchToIndex(snapIdx);
      } else {
        const relX = e.clientX - rect.left - 6;
        const tappedIdx = Math.max(0, Math.min(count - 1, Math.floor(relX / sw)));
        this.lastDockIndex = activeIdx;
        switchToIndex(tappedIdx);
      }
    };

    dock.addEventListener('pointerup', endDrag);
    dock.addEventListener('pointercancel', endDrag);
  },

  bindGlobalModalTriggers() {
    document.querySelectorAll('[data-open-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.openModal(btn.dataset.openModal);
      });
    });
  },

  bindModalEvents(user) {
    const { Store, Utils, Motion } = window.OptikCloud;

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeModal(true));
    });

    const openShiftForm = document.getElementById('modal-open-shift-form');
    if (openShiftForm) {
      const openCashEl = document.getElementById('open-cash-input');
      if (openCashEl) {
        openCashEl.addEventListener('input', () => {
          openCashEl.value = Utils.formatMoneyInput(openCashEl.value);
        });
      }
      document.querySelectorAll('[data-add-open-cash]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!openCashEl) return;
          const next = Utils.parseMoney(openCashEl.value) + Number(btn.dataset.addOpenCash);
          openCashEl.value = Utils.formatMoneyInput(next);
          Motion.pulseElement(openCashEl);
        });
      });
      const resetOpenCashBtn = document.getElementById('btn-reset-open-cash');
      if (resetOpenCashBtn && openCashEl) {
        resetOpenCashBtn.addEventListener('click', () => {
          openCashEl.value = '';
          openCashEl.focus();
        });
      }

      openShiftForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.openShift({
          openingCash: Utils.parseMoney(openCashEl.value),
        });
        if (res.ok) {
          Utils.showToast('Toko resmi BUKA! Selamat bertugas.');
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const closeShiftForm = document.getElementById('modal-close-shift-form');
    if (closeShiftForm) {
      const shift = Store.getActiveShift(user.branchId, user.id);
      const expected = shift ? Store.getShiftMetrics(shift.id).expectedCash : 0;
      const actualInput = document.getElementById('close-actual-cash');
      const varianceBox = document.getElementById('close-variance-box');
      const reqLabel = document.getElementById('reason-req-label');

      const updateVariancePreview = () => {
        if (actualInput.value.trim() === '') {
          varianceBox.classList.add('hidden');
          reqLabel.classList.add('hidden');
          return;
        }
        const diff = Utils.parseMoney(actualInput.value) - expected;
        varianceBox.classList.remove('hidden', 'bg-emerald-50', 'text-emerald-700', 'bg-rose-50', 'text-rose-600');
        if (diff === 0) {
          varianceBox.classList.add('bg-emerald-50', 'text-emerald-700');
          varianceBox.textContent = 'Selisih: Rp 0 (Kas Fisik Sesuai Sistem)';
          reqLabel.classList.add('hidden');
        } else {
          varianceBox.classList.add('bg-rose-50', 'text-rose-600');
          varianceBox.textContent = `Selisih Kas: ${Utils.formatRupiah(diff)} (${diff > 0 ? 'Lebih' : 'Kurang'})`;
          reqLabel.classList.remove('hidden');
        }
      };

      actualInput.addEventListener('input', () => {
        actualInput.value = Utils.formatMoneyInput(actualInput.value);
        updateVariancePreview();
      });

      closeShiftForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.closeShift({
          actualCash: Utils.parseMoney(actualInput.value),
          closingReason: document.getElementById('close-reason').value,
        });
        if (res.ok) {
          Utils.showToast('Shift ditutup & dikunci (Shift Lock).', 'info');
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const settleForm = document.getElementById('modal-settle-form');
    if (settleForm) {
      settleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.settleDpTransaction(this.modal.payload.txId, document.getElementById('settle-method').value);
        if (res.ok) {
          Utils.showToast('Pelunasan berhasil! Status kini LUNAS.');
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const auditForm = document.getElementById('modal-audit-form');
    if (auditForm) {
      const isBranchMode = Boolean(this.modal.payload.branchId && !this.modal.payload.shiftId);
      const sh = isBranchMode
        ? Store.getState()
            .shifts.filter((s) => s.branchId === this.modal.payload.branchId && s.status !== 'OPEN')
            .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt))[0]
        : Store.getState().shifts.find((s) => s.id === this.modal.payload.shiftId);
      const expectedCash = Number(sh?.expectedCash || 0);
      const modeInput = document.getElementById('audit-var-mode');
      const amtWrap = document.getElementById('audit-var-input-wrap');
      const amtInput = document.getElementById('audit-var-amt');
      const newActualEl = document.getElementById('audit-new-actual');

      const getSignedVariance = () => {
        const mode = modeInput.value;
        if (mode === 'zero') return 0;
        const abs = Utils.parseMoney(amtInput.value);
        return mode === 'minus' ? -abs : abs;
      };

      const syncPreview = () => {
        if (newActualEl) {
          newActualEl.textContent = Utils.formatRupiah(expectedCash + getSignedVariance());
        }
      };

      document.querySelectorAll('[data-var-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.dataset.varMode;
          modeInput.value = nextMode;
          document.querySelectorAll('[data-var-mode]').forEach((b) => {
            b.className = 'tactile-btn py-2.5 rounded-2xl text-xs font-bold transition bg-[#F2F3F5] text-[#7A828E]';
          });
          if (nextMode === 'zero') {
            btn.className = 'tactile-btn py-2.5 rounded-2xl text-xs font-bold transition bg-emerald-600 text-white shadow-xs';
          } else if (nextMode === 'minus') {
            btn.className = 'tactile-btn py-2.5 rounded-2xl text-xs font-bold transition bg-rose-600 text-white shadow-xs';
          } else {
            btn.className = 'tactile-btn py-2.5 rounded-2xl text-xs font-bold transition bg-[#256D49] text-white shadow-xs';
          }
          if (amtWrap) amtWrap.classList.toggle('hidden', nextMode === 'zero');
          syncPreview();
        });
      });

      if (amtInput) {
        amtInput.addEventListener('input', () => {
          amtInput.value = Utils.formatMoneyInput(amtInput.value);
          syncPreview();
        });
      }

      document.querySelectorAll('[data-add-audit-var]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!amtInput) return;
          amtInput.value = Utils.formatMoneyInput(Utils.parseMoney(amtInput.value) + Number(btn.dataset.addAuditVar));
          Motion.pulseElement(amtInput);
          syncPreview();
        });
      });

      const resetVarBtn = document.getElementById('btn-reset-audit-var');
      if (resetVarBtn && amtInput) {
        resetVarBtn.addEventListener('click', () => {
          amtInput.value = '';
          syncPreview();
          amtInput.focus();
        });
      }

      auditForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = isBranchMode
          ? Store.setBranchVariance(this.modal.payload.branchId, {
              newVariance: getSignedVariance(),
              reason: document.getElementById('audit-reason').value,
            })
          : Store.auditShift(this.modal.payload.shiftId, {
              newVariance: getSignedVariance(),
              reason: document.getElementById('audit-reason').value,
            });
        if (res.ok) {
          Utils.showToast('Selisih kas berhasil diperbarui.');
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const addStaffForm = document.getElementById('modal-add-staff-form');
    if (addStaffForm) {
      addStaffForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.addStaff({
          name: document.getElementById('staff-name').value,
          pin: document.getElementById('staff-pin').value,
          branchId: document.getElementById('staff-branch').value,
        });
        if (res.ok) {
          Utils.showToast(`Staf ${res.user.name} ditambahkan.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const confirmDelForm = document.getElementById('modal-confirm-delete-form');
    if (confirmDelForm) {
      const pinInput = document.getElementById('del-pin-input');
      const errEl = document.getElementById('del-pin-error');
      const submitBtn = document.getElementById('btn-confirm-delete-submit');

      const syncDeleteBtn = () => {
        if (!submitBtn || !pinInput) return;
        submitBtn.disabled = pinInput.value.trim().length !== 6;
      };

      if (pinInput) {
        pinInput.addEventListener('input', () => {
          pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 6);
          if (errEl) errEl.classList.add('hidden');
          syncDeleteBtn();
        });
      }

      confirmDelForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (pinInput.value !== user.pin) {
          if (errEl) {
            errEl.textContent = 'PIN konfirmasi tidak sesuai.';
            errEl.classList.remove('hidden');
          }
          Motion.shakeElement(document.querySelector('.modal-sheet'));
          return;
        }
        if (this.modal.payload.kind === 'staff') {
          const res = Store.removeStaff(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Akun staf berhasil dihapus.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'owner') {
          const res = Store.removeOwner(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Akun Owner berhasil dihapus.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'transaction') {
          const res = Store.deleteTransactionByOwner(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Transaksi berhasil dihapus & kas diperbarui.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'branch') {
          const res = Store.removeBranch(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Cabang berhasil dihapus.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'category') {
          const res = Store.removeExpenseCategory(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Kategori biaya berhasil dihapus.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'shift') {
          const res = Store.deleteShiftByOwner(this.modal.payload.id);
          if (res.ok) {
            Utils.showToast('Riwayat audit shift berhasil dihapus.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        } else if (this.modal.payload.kind === 'clear-financial') {
          const res = Store.clearAllFinancialData();
          if (res.ok) {
            Utils.showToast('Seluruh transaksi, pengeluaran & selisih berhasil dikosongkan.', 'info');
            this.closeModal();
          } else {
            Utils.showToast(res.error, 'error');
          }
        }
      });
    }

    // Expense Category forms & actions
    const addCatForm = document.getElementById('modal-add-cat-form');
    if (addCatForm) {
      addCatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.addExpenseCategory(document.getElementById('cat-add-name').value);
        if (res.ok) {
          Utils.showToast(`Kategori "${res.category.name}" ditambahkan.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const editCatForm = document.getElementById('modal-edit-cat-form');
    if (editCatForm) {
      editCatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.updateExpenseCategory(this.modal.payload.catId, document.getElementById('cat-edit-name').value);
        if (res.ok) {
          Utils.showToast(`Kategori diperbarui menjadi "${res.category.name}".`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const actEditCat = document.getElementById('btn-action-edit-cat');
    if (actEditCat) {
      actEditCat.addEventListener('click', () => this.openModal('edit-expense-category', { catId: this.modal.payload.catId }));
    }
    const actDelCat = document.getElementById('btn-action-del-cat');
    if (actDelCat) {
      actDelCat.addEventListener('click', () => {
        const target = (Store.getState().expenseCategories || []).find((c) => c.id === this.modal.payload.catId);
        if (!target) return;
        this.openModal('confirm-delete', {
          kind: 'category',
          id: target.id,
          label: `Kategori biaya "${target.name}"`,
        });
      });
    }

    // Action sheets for Owner, Staff, and Branch long-press
    const actEditOwner = document.getElementById('btn-action-edit-owner');
    if (actEditOwner) {
      actEditOwner.addEventListener('click', () => this.openModal('edit-owner', { userId: this.modal.payload.userId }));
    }
    const actDelOwner = document.getElementById('btn-action-del-owner');
    if (actDelOwner) {
      actDelOwner.addEventListener('click', () => {
        const target = Store.getState().users.find((u) => u.id === this.modal.payload.userId);
        if (!target) return;
        this.openModal('confirm-delete', {
          kind: 'owner',
          id: target.id,
          label: `Akun ${target.roleLabel} "${target.name}"`,
        });
      });
    }

    const actEditStaff = document.getElementById('btn-action-edit-staff');
    if (actEditStaff) {
      actEditStaff.addEventListener('click', () => this.openModal('edit-staff', { userId: this.modal.payload.userId }));
    }
    const actToggleStaff = document.getElementById('btn-action-toggle-staff');
    if (actToggleStaff) {
      actToggleStaff.addEventListener('click', () => {
        const target = Store.getState().users.find((u) => u.id === this.modal.payload.userId);
        if (!target) return;
        const res = Store.updateStaff(target.id, { isActive: !target.isActive });
        if (res.ok) {
          Utils.showToast(res.user.isActive ? 'Akun staf diaktifkan.' : 'Akun staf dinonaktifkan.', 'info');
          this.closeModal();
        }
      });
    }
    const actDelStaff = document.getElementById('btn-action-del-staff');
    if (actDelStaff) {
      actDelStaff.addEventListener('click', () => {
        const target = Store.getState().users.find((u) => u.id === this.modal.payload.userId);
        if (!target) return;
        this.openModal('confirm-delete', {
          kind: 'staff',
          id: target.id,
          label: `Akun staf "${target.name}"`,
        });
      });
    }

    const editStaffForm = document.getElementById('modal-edit-staff-form');
    if (editStaffForm) {
      editStaffForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.updateStaff(this.modal.payload.userId, {
          name: document.getElementById('staff-edit-name').value,
          pin: document.getElementById('staff-edit-pin').value,
          branchId: document.getElementById('staff-edit-branch').value,
        });
        if (res.ok) {
          Utils.showToast(`Akun staf ${res.user.name} diperbarui.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const actEditBranch = document.getElementById('btn-action-edit-branch');
    if (actEditBranch) {
      actEditBranch.addEventListener('click', () => this.openModal('edit-branch', { branchId: this.modal.payload.branchId }));
    }
    const actDelBranch = document.getElementById('btn-action-del-branch');
    if (actDelBranch) {
      actDelBranch.addEventListener('click', () => {
        const target = Store.getBranchById(this.modal.payload.branchId);
        if (!target) return;
        this.openModal('confirm-delete', {
          kind: 'branch',
          id: target.id,
          label: `Cabang "${target.name}" (${target.code})`,
        });
      });
    }

    const actionEditTxBtn = document.getElementById('btn-action-edit-tx');
    if (actionEditTxBtn) {
      actionEditTxBtn.addEventListener('click', () => {
        this.openModal('edit-tx', { txId: this.modal.payload.txId });
      });
    }

    const actionDelTxBtn = document.getElementById('btn-action-del-tx');
    if (actionDelTxBtn) {
      actionDelTxBtn.addEventListener('click', () => {
        const tx = Store.getState().transactions.find((t) => t.id === this.modal.payload.txId);
        if (!tx) return;
        const isOwnerScope = tx.branchId === 'OWNER';
        const branch = isOwnerScope ? null : Store.getBranchById(tx.branchId);
        const scopeTag = isOwnerScope ? 'OWNER' : branch?.code || 'CBG';
        const kindLabel =
          tx.type === 'EXPENSE'
            ? `Pengeluaran ${tx.category}`
            : tx.isOwnerTx || isOwnerScope
            ? `Pemasukan Owner ${tx.category || tx.customerName}`
            : `Pemasukan Nota ${tx.customerName}`;
        this.openModal('confirm-delete', {
          kind: 'transaction',
          id: tx.id,
          label: `${kindLabel} (${scopeTag}) sebesar ${Utils.formatRupiah(tx.totalAmount)}`,
        });
      });
    }

    const editTxForm = document.getElementById('modal-edit-tx-form');
    if (editTxForm) {
      const tx = Store.getState().transactions.find((t) => t.id === this.modal.payload.txId);
      const totalEl = document.getElementById('edit-tx-total');
      const dpEl = document.getElementById('edit-tx-dp');
      const statusEl = document.getElementById('edit-tx-status');
      const dpWrap = document.getElementById('edit-tx-dp-wrap');
      const catEl = document.getElementById('edit-tx-category');
      const customCatWrap = document.getElementById('edit-tx-custom-cat-wrap');

      const editMaxAttr = editTxForm.dataset.maxCash;
      const editMaxCash = editMaxAttr !== undefined && editMaxAttr !== '' ? Number(editMaxAttr) : Infinity;
      const editWarnEl = document.getElementById('edit-tx-limit-warning');

      const clampEditTotal = (rawVal) => {
        if (!totalEl) return 0;
        const parsed = Utils.parseMoney(rawVal);
        if (parsed > editMaxCash) {
          totalEl.value = editMaxCash > 0 ? Utils.formatMoneyInput(editMaxCash) : '';
          if (editWarnEl) {
            editWarnEl.textContent = `Nominal tidak boleh melebihi kas tersedia (${Utils.formatRupiah(editMaxCash)}).`;
            editWarnEl.classList.remove('hidden');
          }
          Motion.shakeElement(totalEl);
          return editMaxCash;
        }
        totalEl.value = Utils.formatMoneyInput(parsed);
        if (editWarnEl) editWarnEl.classList.add('hidden');
        return parsed;
      };

      if (totalEl) {
        totalEl.addEventListener('input', () => {
          clampEditTotal(totalEl.value);
        });
      }
      if (dpEl) {
        dpEl.addEventListener('input', () => {
          dpEl.value = Utils.formatMoneyInput(dpEl.value);
        });
      }
      document.querySelectorAll('[data-add-edit-tx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!totalEl) return;
          clampEditTotal(Utils.parseMoney(totalEl.value) + Number(btn.dataset.addEditTx));
          Motion.pulseElement(totalEl);
        });
      });
      const resetEditBtn = document.getElementById('btn-reset-edit-tx');
      if (resetEditBtn && totalEl) {
        resetEditBtn.addEventListener('click', () => {
          totalEl.value = '';
          totalEl.focus();
        });
      }
      if (statusEl && dpWrap) {
        statusEl.addEventListener('change', () => {
          dpWrap.classList.toggle('hidden', statusEl.value !== 'DP / Uang Muka');
        });
      }
      if (catEl && customCatWrap) {
        catEl.addEventListener('change', () => {
          customCatWrap.classList.toggle('hidden', catEl.value !== 'Custom');
        });
      }

      editTxForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!tx) return;
        const payload = {
          totalAmount: Utils.parseMoney(totalEl.value),
          paymentMethod: document.getElementById('edit-tx-method').value,
        };
        if (tx.type === 'EXPENSE' || tx.isOwnerTx || tx.branchId === 'OWNER') {
          const selCat = catEl.value;
          const cust = (document.getElementById('edit-tx-custom-cat')?.value || '').trim();
          if (selCat === 'Custom' && !cust) {
            Utils.showToast('Tulis nama kategori custom terlebih dahulu.', 'error');
            return;
          }
          payload.category = selCat === 'Custom' ? cust : selCat;
          payload.notes = document.getElementById('edit-tx-notes').value;
        } else {
          payload.customerName = document.getElementById('edit-tx-customer').value;
          payload.paymentStatus = statusEl.value;
          payload.paidAmount = dpEl ? Utils.parseMoney(dpEl.value) : payload.totalAmount;
        }

        const res = Store.updateTransactionByOwner(tx.id, payload);
        if (res.ok) {
          Utils.showToast('Nilai transaksi berhasil diperbarui.');
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const addOwnerForm = document.getElementById('modal-add-owner-form');
    if (addOwnerForm) {
      addOwnerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.addOwner({
          name: document.getElementById('owner-add-name').value,
          pin: document.getElementById('owner-add-pin').value,
        });
        if (res.ok) {
          Utils.showToast(`${res.user.roleLabel} (${res.user.name}) berhasil ditambahkan.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const editOwnerForm = document.getElementById('modal-edit-owner-form');
    if (editOwnerForm) {
      editOwnerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.updateOwnerAccount(this.modal.payload.userId, {
          roleLabel: document.getElementById('owner-edit-label').value,
          name: document.getElementById('owner-edit-name').value,
          pin: document.getElementById('owner-edit-pin').value,
        });
        if (res.ok) {
          Utils.showToast(`Akun ${res.user.roleLabel} berhasil diperbarui.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const editBranchForm = document.getElementById('modal-edit-branch-form');
    if (editBranchForm) {
      editBranchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.updateBranch(this.modal.payload.branchId, {
          name: document.getElementById('br-edit-name').value,
          address: document.getElementById('br-edit-address').value,
          expenseApprovalLimit: 0,
        });
        if (res.ok) {
          Utils.showToast(`Profil ${res.branch.name} berhasil diperbarui.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const addBranchForm = document.getElementById('modal-add-branch-form');
    if (addBranchForm) {
      addBranchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.addBranch({
          name: document.getElementById('br-name').value,
          code: document.getElementById('br-code').value,
          address: document.getElementById('br-address').value,
          expenseApprovalLimit: 0,
        });
        if (res.ok) {
          Utils.showToast(`Cabang baru ${res.branch.name} ditambahkan.`);
          this.closeModal();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }
  },

  refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  window.OptikCloud.App.init();
});
