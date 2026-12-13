window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.BranchView = {
  activeTab: 'income', // 'income' | 'expense' | 'history' | 'unpaid'
  searchQuery: '',

  render(user) {
    const { Store, Utils, Constants } = window.OptikCloud;
    const state = Store.getState();
    const branch = Store.getBranchById(user.branchId);
    const activeShift = Store.getActiveShift(user.branchId, user.id);
    const branchTxs = state.transactions.filter((t) => t.branchId === user.branchId);
    const branchShifts = state.shifts
      .filter((s) => s.branchId === user.branchId)
      .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));

    if (!['income', 'expense', 'history', 'unpaid'].includes(this.activeTab)) {
      this.activeTab = 'income';
    }

    if (this.activeTab === 'unpaid') {
      return this.renderUnpaidDpScreen(branchTxs, activeShift);
    }

    const metrics = activeShift ? Store.getShiftMetrics(activeShift.id) : null;

    return `
      <div class="max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 space-y-5">
        <!-- Search Pill Bar -->
        <div class="anim-card">
          <div class="relative soft-pill flex items-center">
            <i data-lucide="search" class="w-4 h-4 text-[#7A828E] absolute left-4"></i>
            <input
              id="branch-search-input"
              type="text"
              value="${Utils.escapeHtml(this.searchQuery)}"
              placeholder="Cari nomor nota atau kode transaksi..."
              class="w-full bg-transparent pl-11 pr-10 py-3.5 rounded-full text-sm text-[#111315] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <button type="button" id="btn-clear-search" class="${this.searchQuery ? '' : 'hidden'} absolute right-3.5 p-1 rounded-full text-[#7A828E] hover:bg-slate-100"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>

        <!-- Hero Shift Status Card -->
        ${this.renderHeroShiftCard(branch, activeShift, metrics)}

        <!-- Active Tab Section -->
        <div>
          ${this.activeTab === 'income' ? this.renderIncomeTab(activeShift, branchTxs, Constants) : ''}
          ${this.activeTab === 'expense' ? this.renderExpenseTab(activeShift, branchTxs, branch, Constants) : ''}
          ${this.activeTab === 'history' ? this.renderHistoryTab(branchShifts, branchTxs) : ''}
        </div>
      </div>
    `;
  },

  renderHeroShiftCard(branch, activeShift, metrics) {
    const { Utils } = window.OptikCloud;

    if (!activeShift) {
      return `
        <div class="anim-hero hero-indigo rounded-[26px] p-5 sm:p-6 text-white relative overflow-hidden">
          <div class="pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-xl"></div>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div class="flex items-center gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                <i data-lucide="store" class="w-6 h-6 text-white"></i>
              </div>
              <div>
                <div class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 text-white mb-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-rose-300"></span>
                  TOKO TUTUP
                </div>
                <h2 class="text-base sm:text-lg font-extrabold">${Utils.escapeHtml(branch?.name)}</h2>
                <p class="text-xs text-white/80 mt-0.5">Lakukan Absen Buka (input awal laci kasir) untuk mulai transaksi hari ini.</p>
              </div>
            </div>
            <button
              type="button"
              data-open-modal="open-shift"
              class="tactile-btn shrink-0 px-5 py-3 rounded-full bg-white text-[#256D49] hover:bg-indigo-50 font-extrabold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition"
            >
              <i data-lucide="unlock" class="w-4 h-4"></i>
              <span>Absen Buka Toko</span>
            </button>
          </div>
        </div>
      `;
    }

    return `
      <div class="anim-hero hero-indigo rounded-[26px] p-5 sm:p-6 text-white relative overflow-hidden">
        <div class="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl"></div>
        <div class="relative z-10 space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 text-white mb-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
                TOKO BUKA • ${Utils.formatTime(activeShift.openedAt)}
              </div>
              <div class="text-xs text-white/75 font-medium">Kas Tunai Laci (Sistem)</div>
              <div class="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5" data-count-rupiah="${metrics.expectedCash}">
                ${Utils.formatRupiah(metrics.expectedCash)}
              </div>
            </div>
            <button
              type="button"
              data-open-modal="close-shift"
              class="tactile-btn shrink-0 px-4 py-2 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md text-white font-bold text-xs flex items-center gap-1.5 transition"
            >
              <i data-lucide="lock" class="w-3.5 h-3.5"></i>
              <span>Absen Tutup</span>
            </button>
          </div>

          <!-- Inner translucent pill stats (matching reference date/time bar) -->
          <div class="bg-white/15 backdrop-blur-md rounded-2xl px-4 py-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <span class="text-white/70 block text-[11px]">Awal Laci</span>
              <span class="font-bold text-white">${Utils.formatRupiah(activeShift.openingCash)}</span>
            </div>
            <div class="border-x border-white/15 px-2.5">
              <span class="text-white/70 block text-[11px]">QRIS / Transfer</span>
              <span class="font-bold text-white">${Utils.formatRupiah(metrics.nonCashIn)}</span>
            </div>
            <div class="pl-1">
              <span class="text-white/70 block text-[11px]">Keluar Tunai</span>
              <span class="font-bold text-rose-200">${Utils.formatRupiah(metrics.cashOut)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  renderIncomeTab(activeShift, branchTxs, Constants) {
    const { Utils } = window.OptikCloud;
    const q = this.searchQuery.trim().toLowerCase();
    const allShiftTxs = activeShift
      ? branchTxs.filter((t) => t.shiftId === activeShift.id && t.type === 'INCOME')
      : [];
    const matchedCount = q
      ? allShiftTxs.filter(
        (t) => t.customerName.toLowerCase().includes(q) || t.orderCode.toLowerCase().includes(q)
      ).length
      : allShiftTxs.length;

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Form Pemasukan Sederhana -->
        <div class="lg:col-span-5 soft-card p-5 sm:p-6 anim-card">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-extrabold text-[#111315]">Catat Pemasukan</h3>
            ${!activeShift ? '<span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-[#7A828E]">Terkunci</span>' : ''}
          </div>

          <form id="income-form" class="space-y-4 ${!activeShift ? 'opacity-50 pointer-events-none' : ''}">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nomor Nota</label>
              <input id="inc-customer" type="text" required placeholder="Contoh: NOTA-001" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm font-medium text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Metode Bayar</label>
                <select id="inc-method" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition">
                  ${Constants.PAYMENT_METHODS.map((m) => `<option value="${m}">${m}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Status Bayar</label>
                <select id="inc-pay-status" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition">
                  <option value="Lunas">Lunas</option>
                  <option value="DP / Uang Muka">DP / Uang Muka</option>
                </select>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5 px-1">
                <label class="block text-xs font-bold text-[#7A828E]">Total Harga</label>
                <button type="button" id="btn-reset-total" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500 transition">Reset</button>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
                <input id="inc-total" type="text" inputmode="numeric" required placeholder="500.000" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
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
                  <button type="button" data-add-total="${chip.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-xs font-bold text-[#256D49] transition">
                    ${chip.label}
                  </button>
                `
        )
        .join('')}
              </div>
            </div>

            <div id="dp-amount-wrap" class="hidden bg-amber-50/70 rounded-2xl p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <label class="block text-xs font-bold text-amber-800">Nominal DP Dibayar</label>
                <div class="flex items-center gap-2.5">
                  <span id="dp-remaining-preview" class="text-[11px] font-extrabold text-amber-700"></span>
                  <button type="button" id="btn-reset-dp" class="text-[11px] font-bold text-amber-700/70 hover:text-rose-600 transition">Reset</button>
                </div>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-amber-500">Rp</span>
                <input id="inc-dp" type="text" inputmode="numeric" placeholder="0" class="w-full rounded-2xl bg-white pl-11 pr-4 py-2.5 text-base font-extrabold text-[#111315] focus:outline-none focus:ring-2 focus:ring-amber-400" />
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-dp-pct="0.5" class="tactile-btn px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-bold shadow-2xs">50%</button>
                ${[
        { label: '+25rb', val: 25000 },
        { label: '+50rb', val: 50000 },
        { label: '+100rb', val: 100000 },
        { label: '+250rb', val: 250000 },
        { label: '+500rb', val: 500000 },
      ]
        .map(
          (chip) => `
                  <button type="button" data-add-dp="${chip.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-white hover:bg-amber-100 text-xs font-bold text-amber-800 shadow-2xs transition">
                    ${chip.label}
                  </button>
                `
        )
        .join('')}
              </div>
            </div>

            <button type="submit" class="tactile-btn btn-indigo w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2">
              <i data-lucide="check-circle" class="w-4 h-4"></i>
              <span>Simpan Transaksi</span>
            </button>
          </form>
        </div>

        <!-- Daftar Transaksi Hari Ini -->
        <div class="lg:col-span-7 space-y-4 anim-card">
          ${this.renderUnpaidShortcutCard(branchTxs)}

          <div class="space-y-3">
            <div class="flex items-center justify-between px-1">
              <h3 class="text-base font-extrabold text-[#111315]">Transaksi Hari Ini</h3>
              <span id="branch-income-count" class="text-xs font-bold px-3 py-1 rounded-full bg-[#E8F6EE] text-[#256D49]">${matchedCount} Transaksi</span>
            </div>

            ${allShiftTxs.length === 0
        ? `<div class="soft-card p-10 text-center text-sm text-[#7A828E]">Belum ada pemasukan tercatat hari ini.</div>`
        : `<div class="space-y-3" id="branch-income-list">
                  ${allShiftTxs.map((tx) => this.renderIncomeCard(tx, q)).join('')}
                  <div id="branch-search-empty" class="${matchedCount === 0 ? '' : 'hidden'} soft-card p-10 text-center text-sm text-[#7A828E]">Belum ada pemasukan tercatat hari ini.</div>
                </div>`
      }
          </div>
        </div>
      </div>
    `;
  },

  renderUnpaidShortcutCard(branchTxs) {
    const { Utils } = window.OptikCloud;
    const unpaidList = branchTxs.filter(
      (t) => t.type === 'INCOME' && t.paymentStatus === 'DP / Uang Muka'
    );
    const totalRemaining = unpaidList.reduce(
      (sum, t) => sum + Math.max(0, (Number(t.totalAmount) || 0) - (Number(t.paidAmount) || 0)),
      0
    );

    return `
      <button
        type="button"
        id="btn-open-unpaid-dp"
        class="tactile-btn card-yellow-grad w-full p-5 text-left flex items-center justify-between gap-4 transition group"
      >
        <div class="space-y-1">
          <div class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700">
            <i data-lucide="clock" class="w-3.5 h-3.5"></i>
            <span>Nota Belum Lunas / DP</span>
          </div>
          <div class="text-xl font-extrabold text-[#111315] tracking-tight">${Utils.formatRupiah(totalRemaining)}</div>
          <div class="text-xs font-semibold text-amber-900/70">
            ${unpaidList.length > 0 ? `${unpaidList.length} nota menunggu pelunasan` : 'Semua nota saat ini sudah lunas'}
          </div>
        </div>
        <div class="w-10 h-10 rounded-full bg-white/80 group-hover:bg-white text-amber-700 flex items-center justify-center shrink-0 shadow-2xs transition">
          <i data-lucide="chevron-right" class="w-5 h-5"></i>
        </div>
      </button>
    `;
  },

  renderUnpaidDpScreen(branchTxs, activeShift) {
    const { Utils } = window.OptikCloud;
    const unpaidList = branchTxs
      .filter((t) => t.type === 'INCOME' && t.paymentStatus === 'DP / Uang Muka')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return `
      <div class="max-w-2xl mx-auto px-4 sm:px-6 pt-2 pb-12 space-y-3.5">
        ${unpaidList.length === 0
        ? `<div class="anim-card soft-card p-10 text-center space-y-2">
                <div class="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <i data-lucide="check-circle-2" class="w-6 h-6"></i>
                </div>
                <div class="text-sm font-extrabold text-[#111315]">Tidak Ada Nota Belum Lunas</div>
                <p class="text-xs text-[#7A828E]">Seluruh nota DP pada cabang ini telah dilunasi.</p>
              </div>`
        : unpaidList
          .map((tx) => {
            const total = Number(tx.totalAmount) || 0;
            const paid = Number(tx.paidAmount) || 0;
            const remaining = Math.max(0, total - paid);
            const dateLabel = Utils.isToday(tx.createdAt)
              ? `Hari ini • ${Utils.formatTime(tx.createdAt)}`
              : Utils.formatDateTime(tx.createdAt);

            return `
                    <div
                      data-settle-tx="${tx.id}"
                      class="anim-item tactile-btn bg-white hover:bg-[#FFFDF5] rounded-[22px] p-5 shadow-[0_6px_24px_rgba(26,29,46,0.04)] border border-slate-100/90 cursor-pointer transition space-y-1.5"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-bold text-amber-600">DP • ${Utils.escapeHtml(tx.paymentMethod)}</span>
                        <span class="text-[11px] font-semibold text-[#9CA3AF]">DP Masuk ${Utils.formatRupiah(paid)}</span>
                      </div>

                      <div class="flex items-center justify-between gap-3">
                        <div class="text-sm sm:text-base font-extrabold text-[#111315] flex items-center gap-1.5 min-w-0 truncate">
                          <span class="truncate">Nota ${Utils.escapeHtml(tx.customerName)}</span>
                          <span class="text-[#7A828E] font-semibold">→</span>
                          <span class="text-[#256D49] shrink-0">Sisa</span>
                        </div>
                        <div class="text-sm sm:text-base font-extrabold text-[#111315] shrink-0">
                          ${Utils.formatRupiah(remaining)}
                        </div>
                      </div>

                      <div class="flex items-center justify-between pt-0.5">
                        <span class="text-xs text-[#9CA3AF]">${dateLabel}</span>
                        <span class="text-[11px] font-bold text-amber-600">${activeShift ? 'Ketuk untuk lunasi' : 'Buka shift untuk lunasi'}</span>
                      </div>
                    </div>
                  `;
          })
          .join('')
      }

        <!-- Bottom Action Bar (matching "View all history >" in reference) -->
        <button
          type="button"
          id="btn-unpaid-back-kasir"
          class="anim-card tactile-btn w-full bg-white hover:bg-slate-50 rounded-[20px] px-5 py-4 shadow-[0_4px_18px_rgba(26,29,46,0.04)] border border-slate-100 flex items-center justify-between text-sm font-bold text-[#111315] transition"
        >
          <span>Kembali Menu Awal</span>
          <i data-lucide="chevron-right" class="w-4 h-4 text-[#111315]"></i>
        </button>
      </div>
    `;
  },

  renderIncomeCard(tx, q = '') {
    const { Utils } = window.OptikCloud;
    const isDp = tx.paymentStatus === 'DP / Uang Muka';
    const remaining = Math.max(0, Number(tx.totalAmount) - Number(tx.paidAmount));
    const initials = (tx.customerName || 'P').slice(0, 2).toUpperCase();
    const searchText = `${tx.customerName || ''} ${tx.orderCode || ''}`.toLowerCase();
    const isHidden = q && !searchText.includes(q);

    return `
      <div data-search-item="${Utils.escapeHtml(searchText)}" class="${isHidden ? 'hidden ' : ''}anim-item soft-card p-4 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-2xl ${isDp ? 'bg-amber-50 text-amber-600' : 'bg-[#E8F6EE] text-[#256D49]'} font-extrabold text-xs flex items-center justify-center shrink-0">
              ${Utils.escapeHtml(initials)}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-sm font-extrabold text-[#111315] truncate">${Utils.escapeHtml(tx.customerName)}</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isDp ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-emerald-700'
      }">${Utils.escapeHtml(tx.paymentStatus)}</span>
              </div>
              <div class="text-xs text-[#7A828E] mt-0.5">
                ${Utils.escapeHtml(tx.orderCode)} • ${Utils.escapeHtml(tx.paymentMethod)} • ${Utils.formatTime(tx.createdAt)}
              </div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-sm font-extrabold text-[#111315]">${Utils.formatRupiah(tx.paidAmount)}</div>
            ${isDp ? `<div class="text-[11px] font-bold text-amber-600">Sisa ${Utils.formatRupiah(remaining)}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  },

  renderExpenseTab(activeShift, branchTxs, branch, Constants) {
    const { Store, Utils } = window.OptikCloud;
    const expenses = branchTxs.filter((t) => t.type === 'EXPENSE');
    const availableCash = activeShift ? Math.max(0, Store.getShiftMetrics(activeShift.id).expectedCash) : 0;

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 soft-card p-5 sm:p-6 anim-card">
          <div class="flex items-center justify-between gap-2 mb-4">
            <h3 class="text-base font-extrabold text-[#111315]">Catat Pengeluaran</h3>
            ${
              activeShift
                ? `<span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                    availableCash > 0 ? 'bg-[#E8F6EE] text-[#256D49]' : 'bg-rose-50 text-rose-600'
                  }">Maks: ${Utils.formatRupiah(availableCash)}</span>`
                : ''
            }
          </div>

          <form id="expense-form" data-max-cash="${availableCash}" class="space-y-3.5 ${!activeShift ? 'opacity-50 pointer-events-none' : ''}">
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Kategori Biaya</label>
              <select id="exp-category" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40">
                ${window.OptikCloud.Store.getExpenseCategories().map((c) => `<option value="${Utils.escapeHtml(c)}">${Utils.escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div id="exp-custom-cat-wrap" class="hidden">
              <label class="block text-xs font-bold text-[#256D49] mb-1.5 ml-1">Nama Kategori Custom</label>
              <input id="exp-custom-category" type="text" placeholder="Contoh: Perbaikan AC / Air Galon" class="w-full rounded-2xl bg-[#E8F6EE]/60 px-4 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>
            <div>
              <div class="flex items-center justify-between mb-1.5 px-1">
                <label class="block text-xs font-bold text-[#7A828E]">Nominal</label>
                <button type="button" id="btn-reset-exp" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500 transition">Reset</button>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
                <input id="exp-amount" type="text" inputmode="numeric" required ${availableCash <= 0 ? 'disabled' : ''} placeholder="${availableCash > 0 ? '50.000' : 'Kas kosong (Rp 0)'}" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-base font-extrabold text-[#111315] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
              </div>
              <div id="exp-limit-warning" class="${availableCash <= 0 && activeShift ? '' : 'hidden'} text-[11px] font-bold text-rose-600 mt-1.5 ml-1">
                ${availableCash <= 0 ? 'Kas cabang saat ini Rp 0. Tidak dapat mencatat pengeluaran.' : ''}
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${[
        { label: '+10rb', val: 10000 },
        { label: '+20rb', val: 20000 },
        { label: '+50rb', val: 50000 },
        { label: '+100rb', val: 100000 },
        { label: '+250rb', val: 250000 },
      ]
        .map(
          (chip) => `
                  <button type="button" data-add-exp="${chip.val}" class="tactile-btn px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-500 hover:text-white text-xs font-bold text-rose-600 transition">
                    ${chip.label}
                  </button>
                `
        )
        .join('')}
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Sumber Dana</label>
              <select id="exp-method" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none">
                <option value="Tunai">Tunai (Laci Kasir)</option>
                <option value="Transfer">Transfer Cabang</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Keterangan <span class="font-medium text-[#9CA3AF]">(Opsional)</span></label>
              <textarea id="exp-notes" rows="2" placeholder="Contoh: Setor tunai / bayar listrik" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition"></textarea>
            </div>
            <button type="submit" id="btn-submit-exp" ${availableCash <= 0 ? 'disabled' : ''} class="tactile-btn btn-indigo disabled:opacity-45 disabled:pointer-events-none w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2">
              <i data-lucide="receipt" class="w-4 h-4"></i>
              <span>Simpan Pengeluaran</span>
            </button>
          </form>
        </div>

        <div class="lg:col-span-7 space-y-3 anim-card">
          <h3 class="text-base font-extrabold text-[#111315] px-1">Riwayat Pengeluaran</h3>
          ${expenses.length === 0
        ? `<div class="soft-card p-10 text-center text-sm text-[#7A828E]">Belum ada pengeluaran tercatat.</div>`
        : `<div class="space-y-3">
                  ${expenses
          .map((tx) => {
            return `
                        <div class="anim-item soft-card p-4 flex items-start justify-between gap-3">
                          <div>
                            <div class="flex items-center gap-2 flex-wrap">
                              <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(tx.category)}</span>
                              <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Tercatat</span>
                            </div>
                            ${tx.notes ? `<p class="text-xs text-[#7A828E] mt-1">${Utils.escapeHtml(tx.notes)}</p>` : ''}
                            <div class="text-[11px] text-[#9CA3AF] mt-1">${Utils.escapeHtml(tx.paymentMethod)} • ${Utils.formatDateTime(tx.createdAt)}</div>
                          </div>
                          <div class="text-sm font-extrabold text-rose-600 shrink-0">-${Utils.formatRupiah(tx.totalAmount)}</div>
                        </div>
                      `;
          })
          .join('')}
                </div>`
      }
        </div>
      </div>
    `;
  },

  renderHistoryTab(branchShifts, branchTxs) {
    const { Utils } = window.OptikCloud;
    const todayShifts = branchShifts.filter((sh) => Utils.isToday(sh.openedAt));

    return `
      <div class="space-y-3.5 anim-card">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            <h3 class="text-base font-extrabold text-[#111315]">Riwayat Shift Hari Ini</h3>
            <p class="text-xs text-[#7A828E]">Reset otomatis setiap hari. Riwayat hari sebelumnya tersimpan di Owner/Mitra.</p>
          </div>
          <span class="self-start sm:self-auto text-xs font-bold px-3 py-1 rounded-full bg-[#E8F6EE] text-[#256D49]">${todayShifts.length} Shift</span>
        </div>

        ${todayShifts.length === 0
        ? `<div class="soft-card p-10 text-center text-sm text-[#7A828E]">Belum ada shift dibuka hari ini.</div>`
        : `<div class="space-y-3">
                ${todayShifts
          .map((sh) => {
            const isClosed = sh.status !== 'OPEN';
            const variance = Number(sh.variance) || 0;
            const varColor = variance === 0 ? 'text-emerald-600' : 'text-rose-600';
            const shiftTxCount = branchTxs.filter((t) => t.shiftId === sh.id).length;

            return `
                      <div class="anim-item soft-card p-4 sm:p-5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="flex items-center gap-2">
                            <span class="px-3 py-1 rounded-full text-[11px] font-bold ${sh.status === 'OPEN'
                ? 'bg-emerald-50 text-emerald-700'
                : sh.status === 'AUDITED'
                  ? 'bg-[#E8F6EE] text-[#256D49]'
                  : 'bg-slate-100 text-[#7A828E]'
              }">
                              ${sh.status === 'OPEN' ? 'BUKA' : sh.status === 'AUDITED' ? 'TERKUNCI • DIAUDIT' : 'TUTUP • TERKUNCI'}
                            </span>
                            <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(sh.staffName)}</span>
                          </div>
                          <span class="text-xs text-[#7A828E]">${Utils.formatTime(sh.openedAt)} ${sh.closedAt ? `→ ${Utils.formatTime(sh.closedAt)}` : ''}</span>
                        </div>

                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
                          <div class="bg-[#F2F3F5] rounded-2xl p-3">
                            <span class="text-[#7A828E] block text-[11px]">Awal Laci</span>
                            <span class="font-extrabold text-[#111315]">${Utils.formatRupiah(sh.openingCash)}</span>
                          </div>
                          <div class="bg-[#F2F3F5] rounded-2xl p-3">
                            <span class="text-[#7A828E] block text-[11px]">Kas Sistem</span>
                            <span class="font-extrabold text-[#111315]">${isClosed ? Utils.formatRupiah(sh.expectedCash) : 'Berjalan'}</span>
                          </div>
                          <div class="bg-[#F2F3F5] rounded-2xl p-3">
                            <span class="text-[#7A828E] block text-[11px]">Fisik Laci</span>
                            <span class="font-extrabold text-[#111315]">${isClosed ? Utils.formatRupiah(sh.actualCash) : '-'}</span>
                          </div>
                          <div class="bg-[#F2F3F5] rounded-2xl p-3">
                            <span class="text-[#7A828E] block text-[11px]">Selisih (${shiftTxCount} trx)</span>
                            <span class="font-extrabold ${isClosed ? varColor : 'text-[#7A828E]'}">${isClosed ? Utils.formatRupiah(variance) : '-'}</span>
                          </div>
                        </div>
                        ${sh.closingReason ? `<div class="mt-3 text-xs text-[#7A828E] bg-[#F2F3F5] rounded-xl px-3.5 py-2">Catatan: ${Utils.escapeHtml(sh.closingReason)}</div>` : ''}
                      </div>
                    `;
          })
          .join('')}
              </div>`
      }
      </div>
    `;
  },

  bindEvents(user) {
    const { Store, Utils, App, Motion } = window.OptikCloud;
    const branch = Store.getBranchById(user.branchId);

    const searchInput = document.getElementById('branch-search-input');
    const clearSearch = document.getElementById('btn-clear-search');
    const applyInPlaceSearch = (rawQuery) => {
      this.searchQuery = rawQuery;
      const q = rawQuery.trim().toLowerCase();
      if (clearSearch) clearSearch.classList.toggle('hidden', !rawQuery);
      const items = document.querySelectorAll('[data-search-item]');
      if (!items.length) return;
      let visibleCount = 0;
      items.forEach((el) => {
        const match = !q || (el.dataset.searchItem || '').includes(q);
        el.classList.toggle('hidden', !match);
        if (match) visibleCount += 1;
      });
      const countBadge = document.getElementById('branch-income-count');
      if (countBadge) countBadge.textContent = `${visibleCount} Transaksi`;
      const emptyEl = document.getElementById('branch-search-empty');
      if (emptyEl) emptyEl.classList.toggle('hidden', visibleCount > 0);
    };

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        applyInPlaceSearch(e.target.value);
      });
    }

    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        applyInPlaceSearch('');
      });
    }

    const openUnpaidBtn = document.getElementById('btn-open-unpaid-dp');
    if (openUnpaidBtn) {
      openUnpaidBtn.addEventListener('click', () => {
        this.activeTab = 'unpaid';
        App.render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    const backKasirBtn = document.getElementById('btn-unpaid-back-kasir');
    if (backKasirBtn) {
      backKasirBtn.addEventListener('click', () => {
        this.activeTab = 'income';
        App.render();
      });
    }

    document.querySelectorAll('[data-branch-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.branchTab;
        App.render();
      });
    });

    // Money formatting & quick amount helpers
    const totalEl = document.getElementById('inc-total');
    const dpEl = document.getElementById('inc-dp');
    const payStatusEl = document.getElementById('inc-pay-status');
    const dpWrap = document.getElementById('dp-amount-wrap');
    const dpPreview = document.getElementById('dp-remaining-preview');

    const updateDpPreview = () => {
      if (!dpPreview || !totalEl || !dpEl) return;
      const tot = Utils.parseMoney(totalEl.value);
      const dp = Utils.parseMoney(dpEl.value);
      if (tot > 0 && dp > 0) {
        dpPreview.textContent = `Sisa: ${Utils.formatRupiah(Math.max(0, tot - dp))}`;
      } else {
        dpPreview.textContent = '';
      }
    };

    if (totalEl) {
      totalEl.addEventListener('input', () => {
        totalEl.value = Utils.formatMoneyInput(totalEl.value);
        updateDpPreview();
      });
    }

    if (dpEl) {
      dpEl.addEventListener('input', () => {
        dpEl.value = Utils.formatMoneyInput(dpEl.value);
        updateDpPreview();
      });
    }

    document.querySelectorAll('[data-add-total]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!totalEl) return;
        const next = Utils.parseMoney(totalEl.value) + Number(btn.dataset.addTotal);
        totalEl.value = Utils.formatMoneyInput(next);
        Motion.pulseElement(totalEl);
        updateDpPreview();
      });
    });

    const resetTotalBtn = document.getElementById('btn-reset-total');
    if (resetTotalBtn && totalEl) {
      resetTotalBtn.addEventListener('click', () => {
        totalEl.value = '';
        updateDpPreview();
        totalEl.focus();
      });
    }

    document.querySelectorAll('[data-dp-pct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!totalEl || !dpEl) return;
        const tot = Utils.parseMoney(totalEl.value);
        dpEl.value = Utils.formatMoneyInput(Math.round(tot * Number(btn.dataset.dpPct)));
        Motion.pulseElement(dpEl);
        updateDpPreview();
      });
    });

    document.querySelectorAll('[data-add-dp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!dpEl) return;
        const next = Utils.parseMoney(dpEl.value) + Number(btn.dataset.addDp);
        dpEl.value = Utils.formatMoneyInput(next);
        Motion.pulseElement(dpEl);
        updateDpPreview();
      });
    });

    const resetDpBtn = document.getElementById('btn-reset-dp');
    if (resetDpBtn && dpEl) {
      resetDpBtn.addEventListener('click', () => {
        dpEl.value = '';
        updateDpPreview();
        dpEl.focus();
      });
    }

    if (payStatusEl && dpWrap) {
      payStatusEl.addEventListener('change', () => {
        dpWrap.classList.toggle('hidden', payStatusEl.value !== 'DP / Uang Muka');
        updateDpPreview();
      });
    }

    const incForm = document.getElementById('income-form');
    if (incForm) {
      incForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = Store.addTransaction({
          type: 'INCOME',
          category: 'Penjualan Optik',
          customerName: document.getElementById('inc-customer').value,
          paymentMethod: document.getElementById('inc-method').value,
          paymentStatus: document.getElementById('inc-pay-status').value,
          totalAmount: Utils.parseMoney(document.getElementById('inc-total').value),
          paidAmount: Utils.parseMoney(document.getElementById('inc-dp')?.value || 0),
        });
        if (res.ok) {
          Utils.showToast(`Transaksi ${res.tx.orderCode} berhasil disimpan!`);
          App.render();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    const expForm = document.getElementById('expense-form');
    const expAmtEl = document.getElementById('exp-amount');
    const expWarnEl = document.getElementById('exp-limit-warning');
    const maxBranchCash = Number(expForm?.dataset.maxCash || 0);

    const clampBranchExpense = (rawVal) => {
      if (!expAmtEl) return 0;
      const parsed = Utils.parseMoney(rawVal);
      if (parsed > maxBranchCash) {
        expAmtEl.value = maxBranchCash > 0 ? Utils.formatMoneyInput(maxBranchCash) : '';
        if (expWarnEl) {
          expWarnEl.textContent = `Nominal tidak boleh melebihi kas cabang (${Utils.formatRupiah(maxBranchCash)}).`;
          expWarnEl.classList.remove('hidden');
        }
        Motion.shakeElement(expAmtEl);
        return maxBranchCash;
      }
      expAmtEl.value = Utils.formatMoneyInput(parsed);
      if (expWarnEl && maxBranchCash > 0) {
        expWarnEl.classList.add('hidden');
      }
      return parsed;
    };

    if (expAmtEl) {
      expAmtEl.addEventListener('input', () => {
        clampBranchExpense(expAmtEl.value);
      });
    }
    document.querySelectorAll('[data-add-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!expAmtEl || maxBranchCash <= 0) return;
        const next = Utils.parseMoney(expAmtEl.value) + Number(btn.dataset.addExp);
        clampBranchExpense(next);
        Motion.pulseElement(expAmtEl);
      });
    });
    const resetExpBtn = document.getElementById('btn-reset-exp');
    if (resetExpBtn && expAmtEl) {
      resetExpBtn.addEventListener('click', () => {
        expAmtEl.value = '';
        if (expWarnEl && maxBranchCash > 0) expWarnEl.classList.add('hidden');
        expAmtEl.focus();
      });
    }

    const expCatEl = document.getElementById('exp-category');
    const expCustomWrap = document.getElementById('exp-custom-cat-wrap');
    const expCustomInput = document.getElementById('exp-custom-category');
    if (expCatEl && expCustomWrap) {
      expCatEl.addEventListener('change', () => {
        const isCustom = expCatEl.value === 'Custom';
        expCustomWrap.classList.toggle('hidden', !isCustom);
        if (isCustom && expCustomInput) {
          expCustomInput.focus();
          if (typeof window.gsap !== 'undefined') {
            gsap.fromTo(expCustomWrap, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' });
          }
        }
      });
    }

    if (expForm) {
      expForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const selectedCat = document.getElementById('exp-category').value;
        const customCat = (document.getElementById('exp-custom-category')?.value || '').trim();
        if (selectedCat === 'Custom' && !customCat) {
          Utils.showToast('Tulis nama kategori custom terlebih dahulu.', 'error');
          return;
        }
        const res = Store.addTransaction({
          type: 'EXPENSE',
          category: selectedCat === 'Custom' ? customCat : selectedCat,
          totalAmount: Utils.parseMoney(document.getElementById('exp-amount').value),
          paymentMethod: document.getElementById('exp-method').value,
          notes: document.getElementById('exp-notes').value,
        });
        if (res.ok) {
          Utils.showToast('Pengeluaran cabang berhasil dicatat.');
          App.render();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    document.querySelectorAll('[data-settle-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.openModal('settle-dp', { txId: btn.dataset.settleTx });
      });
    });
  },
};
