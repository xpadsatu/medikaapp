window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.OwnerView = {
  activeTab: 'overview', // 'overview' | 'owner_cash' | 'audit' | 'dp' | 'management'
  chartRange: '1W', // '1W' | '1M' | '3M' | '6M' | '1Y'
  chartYear: new Date().getFullYear(),
  selectedChartIdx: null,
  isHeroFlipped: false,
  justFlipped: false,
  txTypeFilter: 'ALL', // 'ALL' | 'INCOME' | 'EXPENSE'
  txSearchQuery: '',
  ownerTxMode: 'EXPENSE', // 'EXPENSE' | 'INCOME'
  ownerCashFilter: 'ALL', // 'ALL' | 'INCOME' | 'EXPENSE'
  ownerCashMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`, // 'YYYY-MM' | 'ALL'
  showBranchFilterBar: false,
  justRevealedFilterBar: false,

  render(user) {
    const { Store, Utils } = window.OptikCloud;

    if (this.activeTab === 'management') {
      return `
        <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-12 space-y-5">
          ${this.renderManagementTab()}
        </div>
      `;
    }

    if (this.activeTab === 'monthly_recap') {
      return `
        <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-12 space-y-5">
          ${this.renderMonthlyRecapCard()}
        </div>
      `;
    }

    if (this.activeTab === 'owner_cash') {
      return `
        <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-28 space-y-5">
          ${this.renderOwnerCashTab(user)}
        </div>
      `;
    }

    const state = Store.getState();
    const filterId = state.ownerBranchFilter || 'ALL';
    const activeBranches = state.branches.filter((b) => b.isActive);
    const displayedBranches = filterId === 'ALL' ? activeBranches : activeBranches.filter((b) => b.id === filterId);

    const summaries = displayedBranches.map((b) => Store.getBranchSummary(b.id));
    const totals = summaries.reduce(
      (acc, s) => {
        acc.omzet += s.omzet;
        acc.cashInDrawer += s.cashInDrawer;
        acc.qrisTransfer += s.qrisTransfer;
        acc.totalVariance += s.totalVariance;
        return acc;
      },
      { omzet: 0, cashInDrawer: 0, qrisTransfer: 0, totalVariance: 0 }
    );

    const pendingApprovals = state.transactions.filter(
      (t) =>
        t.type === 'EXPENSE' &&
        t.approvalStatus === 'PENDING_APPROVAL' &&
        (filterId === 'ALL' || t.branchId === filterId)
    );

    const unpaidDpList = state.transactions.filter(
      (t) =>
        t.type === 'INCOME' &&
        t.paymentStatus === 'DP / Uang Muka' &&
        (filterId === 'ALL' || t.branchId === filterId)
    );

    const filterVisible = this.showBranchFilterBar || filterId !== 'ALL';

    return `
      <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-28 space-y-5">
        <!-- Branch Filter Pills (tersembunyi di awal, tampil dengan GSAP saat kartu perbandingan cabang diklik) -->
        ${
          filterVisible
            ? `<div id="owner-branch-filter-bar" class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  data-owner-filter="ALL"
                  class="owner-filter-pill tactile-btn shrink-0 px-4 py-2 rounded-full text-xs font-bold transition ${
                    filterId === 'ALL' ? 'btn-indigo' : 'soft-pill text-[#7A828E] hover:text-[#111315]'
                  }"
                >
                  Semua Cabang (${activeBranches.length})
                </button>
                ${activeBranches
                  .map(
                    (b) => `
                  <button
                    type="button"
                    data-owner-filter="${b.id}"
                    class="owner-filter-pill tactile-btn shrink-0 px-4 py-2 rounded-full text-xs font-bold transition ${
                      filterId === b.id ? 'btn-indigo' : 'soft-pill text-[#7A828E] hover:text-[#111315]'
                    }"
                  >
                    ${Utils.escapeHtml(b.code)} • ${Utils.escapeHtml(b.name.split('-')[0].trim())}
                  </button>
                `
                  )
                  .join('')}
              </div>`
            : ''
        }

        <!-- Flippable Hero Card: Front (Total Omzet) <-> Back (Grafik Omzet) (hanya tampil di tab Ringkasan) -->
        ${
          this.activeTab === 'overview'
            ? `<div class="flip-scene">
                <div id="owner-flip-card" class="flip-card-inner">
                  ${
                    !this.isHeroFlipped
                      ? `
                        <div id="hero-omzet-front" class="${this.justFlipped ? '' : 'anim-hero'} hero-indigo rounded-[28px] p-5 sm:p-6 text-white relative overflow-hidden cursor-pointer group">
                          <div class="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl"></div>
                          <div class="relative z-10 space-y-4">
                            <div class="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div class="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-white/20 text-white mb-1.5">
                                  <i data-lucide="sparkles" class="w-3 h-3"></i>
                                  <span>${filterId === 'ALL' ? `Gabungan ${displayedBranches.length} Cabang` : 'Laporan Cabang Terpilih'}</span>
                                </div>
                                <div class="text-xs text-white/75 font-medium">Total Omzet</div>
                                <div class="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5" data-count-rupiah="${totals.omzet}">
                                  ${Utils.formatRupiah(totals.omzet)}
                                </div>
                              </div>
                              <div class="text-right flex flex-col items-end gap-1.5">
                                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 group-hover:bg-white/30 backdrop-blur-md text-[11px] font-bold text-white transition">
                                  <i data-lucide="trending-up" class="w-3.5 h-3.5"></i>
                                  <span>Grafik Omzet</span>
                                </span>
                                <span class="text-[10px] text-white/70">Selisih: ${Utils.formatRupiah(totals.totalVariance)}</span>
                              </div>
                            </div>

                            <div class="bg-white/15 backdrop-blur-md rounded-2xl px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                              <div>
                                <span class="text-white/70 block text-[11px]">Saldo Tunai Laci</span>
                                <span class="font-extrabold text-sm text-white">${Utils.formatRupiah(totals.cashInDrawer)}</span>
                              </div>
                              <div class="sm:border-x sm:border-white/15 sm:px-3">
                                <span class="text-white/70 block text-[11px]">QRIS & Transfer</span>
                                <span class="font-extrabold text-sm text-white">${Utils.formatRupiah(totals.qrisTransfer)}</span>
                              </div>
                              <div class="col-span-2 sm:col-span-1">
                                <span class="text-white/70 block text-[11px]">Pesanan DP Aktif</span>
                                <span class="font-extrabold text-sm text-amber-200">${unpaidDpList.length} Pesanan</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      `
                      : this.renderRevenueChartCard(filterId)
                  }
                </div>
              </div>`
            : ''
        }

        <!-- Tab Content -->
        <div>
          ${this.activeTab === 'overview' ? this.renderOverviewTab(summaries, filterId) : ''}
          ${this.activeTab === 'audit' ? this.renderAuditTab(filterId) : ''}
          ${this.activeTab === 'dp' ? this.renderDpTab(unpaidDpList) : ''}
          ${this.activeTab === 'management' ? this.renderManagementTab() : ''}
        </div>
      </div>
    `;
  },

  renderOverviewTab(summaries, filterId) {
    const { Store } = window.OptikCloud;
    const handoverAlerts = Store.getHandoverDiscrepancies(filterId, false);

    return `
      <div class="space-y-5">
        ${handoverAlerts.length > 0 ? this.renderHandoverAlerts(handoverAlerts) : ''}

        <div class="space-y-3">
          <div class="flex items-center justify-between px-1">
            <h3 class="text-base font-extrabold text-[#111315]">Perbandingan Cabang</h3>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${summaries.map((s) => this.renderBranchComparisonCard(s)).join('')}
          </div>
        </div>

        ${this.renderBranchCashflowSection(filterId)}
      </div>
    `;
  },

  renderHandoverAlerts(alerts) {
    const { Utils } = window.OptikCloud;
    return `
      <div class="anim-card soft-card p-5 bg-gradient-to-br from-rose-50 via-white to-amber-50/40 border border-rose-200/80 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <i data-lucide="alert-triangle" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="text-sm sm:text-base font-extrabold text-rose-900">Peringatan Selisih Serah Terima Kas (${alerts.length})</h3>
              <p class="text-[11px] text-rose-700/80">Nominal awal buka shift berbeda dari fisik kas tutup shift sebelumnya.</p>
            </div>
          </div>
        </div>

        <div class="space-y-2.5">
          ${alerts
            .map((a) => {
              const isShort = a.diff < 0;
              return `
                <div class="bg-white rounded-2xl p-4 border border-rose-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#E8F6EE] text-[#256D49]">${Utils.escapeHtml(a.branchCode)}</span>
                      <span class="text-xs font-extrabold text-[#111315]">${Utils.escapeHtml(a.branchName)}</span>
                      <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        isShort ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                      }">
                        Selisih ${Utils.formatRupiah(a.diff)} (${isShort ? 'Kurang' : 'Lebih'})
                      </span>
                    </div>
                    <div class="text-xs text-[#7A828E]">
                      Tutup shift <strong class="text-[#111315]">${Utils.escapeHtml(a.prevStaffName)}</strong>:
                      <strong class="text-[#111315]">${Utils.formatRupiah(a.prevClosingCash)}</strong>
                      → Buka shift <strong class="text-[#111315]">${Utils.escapeHtml(a.currStaffName)}</strong>:
                      <strong class="text-rose-600">${Utils.formatRupiah(a.currOpeningCash)}</strong>
                    </div>
                    <div class="text-[11px] text-[#9CA3AF]">Waktu buka: ${Utils.formatDateTime(a.currOpenedAt)}</div>
                  </div>
                  <button
                    type="button"
                    data-ack-handover="${a.shiftId}"
                    class="tactile-btn shrink-0 px-4 py-2 rounded-full bg-[#111315] hover:bg-slate-800 text-white text-xs font-bold transition"
                  >
                    Tandai Sudah Dicek
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  },

  renderBranchCashflowSection(filterId) {
    const { Store, Utils } = window.OptikCloud;
    const state = Store.getState();
    const branchObj = filterId === 'ALL' ? null : Store.getBranchById(filterId);
    const scopeLabel = branchObj ? branchObj.name : 'Semua Cabang';

    const scopedTxs = state.transactions
      .filter((t) => filterId === 'ALL' || t.branchId === filterId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const incomeTxs = scopedTxs.filter((t) => t.type === 'INCOME');
    const expenseTxs = scopedTxs.filter((t) => t.type === 'EXPENSE');

    const totalIncome = incomeTxs.reduce(
      (sum, t) => sum + (Number(t.paidAmount) || 0) + (Number(t.settlementAmount) || 0),
      0
    );
    const totalExpense = expenseTxs.reduce((sum, t) => sum + (Number(t.totalAmount) || 0), 0);

    const visibleTxs =
      this.txTypeFilter === 'INCOME'
        ? incomeTxs
        : this.txTypeFilter === 'EXPENSE'
        ? expenseTxs
        : scopedTxs;

    const searchQ = (this.txSearchQuery || '').trim().toLowerCase();
    const buildSearchHaystack = (tx, badgeLabel, branch) =>
      [
        badgeLabel,
        branch?.name || '',
        tx.customerName || '',
        tx.orderCode || '',
        tx.category || '',
        tx.notes || '',
        tx.paymentMethod || '',
        tx.paymentStatus || '',
        tx.createdBy || '',
        String(tx.totalAmount || ''),
      ]
        .join(' ')
        .toLowerCase();

    let matchedVisibleCount = 0;
    visibleTxs.forEach((tx) => {
      const isOwnerScope = tx.branchId === 'OWNER';
      const branch = isOwnerScope ? null : Store.getBranchById(tx.branchId);
      const badgeLabel = isOwnerScope ? 'OWNER' : branch?.code || 'CBG';
      const hay = buildSearchHaystack(tx, badgeLabel, branch);
      if (!searchQ || hay.includes(searchQ)) matchedVisibleCount += 1;
    });

    return `
      <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-extrabold text-[#111315]">Rincian Pemasukan & Pengeluaran</h3>
            <p class="text-xs text-[#7A828E]">Menampilkan daftar transaksi dari <strong class="text-[#111315]">${Utils.escapeHtml(scopeLabel)}</strong>. <span class="text-[#256D49] font-semibold">Tekan lama transaksi untuk ubah/hapus.</span></p>
          </div>

          <!-- Filter Pills -->
          <div class="flex items-center gap-1.5 bg-[#F2F3F5] p-1 rounded-full self-start sm:self-auto">
            ${[
              { id: 'ALL', label: `Semua (${scopedTxs.length})` },
              { id: 'INCOME', label: `Pemasukan (${incomeTxs.length})` },
              { id: 'EXPENSE', label: `Pengeluaran (${expenseTxs.length})` },
            ]
              .map((tab) => {
                const active = this.txTypeFilter === tab.id;
                return `
                  <button
                    type="button"
                    data-owner-tx-filter="${tab.id}"
                    class="tactile-btn px-3 py-1.5 rounded-full text-xs font-bold transition ${
                      active ? 'bg-[#111315] text-white shadow-xs' : 'text-[#7A828E] hover:text-[#111315]'
                    }"
                  >
                    ${tab.label}
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <!-- Ringkasan Masuk vs Keluar -->
        <div class="grid grid-cols-2 gap-3 text-xs">
          <div class="bg-emerald-50/70 rounded-2xl p-3.5">
            <span class="text-emerald-700/80 font-bold block text-[11px]">Total Pemasukan</span>
            <span class="text-sm sm:text-base font-extrabold text-emerald-700">+${Utils.formatRupiah(totalIncome)}</span>
          </div>
          <div class="bg-rose-50/70 rounded-2xl p-3.5">
            <span class="text-rose-700/80 font-bold block text-[11px]">Total Pengeluaran</span>
            <span class="text-sm sm:text-base font-extrabold text-rose-600">-${Utils.formatRupiah(totalExpense)}</span>
          </div>
        </div>

        <!-- Kartu Pencarian Transaksi -->
        <div class="relative bg-[#F2F3F5] rounded-2xl flex items-center">
          <i data-lucide="search" class="w-4 h-4 text-[#7A828E] absolute left-4 pointer-events-none"></i>
          <input
            id="owner-tx-search-input"
            type="text"
            value="${Utils.escapeHtml(this.txSearchQuery || '')}"
            placeholder="Cari nomor nota, kategori, petugas, cabang, atau nominal..."
            class="w-full bg-transparent pl-11 pr-10 py-3 rounded-2xl text-xs sm:text-sm font-medium text-[#111315] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/35 focus:bg-white transition"
          />
          <button
            type="button"
            id="btn-clear-owner-tx-search"
            title="Hapus pencarian"
            class="${this.txSearchQuery ? '' : 'hidden'} absolute right-3 p-1.5 rounded-full text-[#7A828E] hover:bg-white/80 hover:text-[#111315] transition"
          >
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <!-- Daftar Rincian Transaksi -->
        ${
          visibleTxs.length === 0
            ? `<div class="py-10 text-center text-sm text-[#7A828E]">Belum ada catatan pemasukan atau pengeluaran untuk filter ini.</div>`
            : `<div class="space-y-2.5 max-h-[420px] overflow-y-auto pr-1" id="owner-tx-list">
                ${visibleTxs
                  .map((tx) => {
                    const isOwnerScope = tx.branchId === 'OWNER';
                    const branch = isOwnerScope ? null : Store.getBranchById(tx.branchId);
                    const isIncome = tx.type === 'INCOME';
                    const isDp = isIncome && tx.paymentStatus === 'DP / Uang Muka';
                    const paid = isIncome
                      ? (Number(tx.paidAmount) || 0) + (Number(tx.settlementAmount) || 0)
                      : Number(tx.totalAmount) || 0;
                    const rem = isDp ? Math.max(0, (Number(tx.totalAmount) || 0) - paid) : 0;
                    const badgeLabel = isOwnerScope ? 'OWNER' : branch?.code || 'CBG';
                    const badgeClass = isOwnerScope
                      ? 'bg-[#111315] text-white'
                      : 'bg-white text-[#256D49]';
                    const titleText = isIncome
                      ? tx.isOwnerTx || isOwnerScope
                        ? Utils.escapeHtml(tx.category || tx.customerName)
                        : `Nota: ${Utils.escapeHtml(tx.customerName)}`
                      : Utils.escapeHtml(tx.category);
                    const haystack = buildSearchHaystack(tx, badgeLabel, branch);
                    const hiddenClass = searchQ && !haystack.includes(searchQ) ? 'hidden' : '';

                    return `
                      <div data-longpress-tx="${tx.id}" data-owner-tx-search="${Utils.escapeHtml(haystack)}" class="${hiddenClass} anim-item bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 rounded-2xl p-3.5 flex items-start justify-between gap-3 select-none cursor-pointer transition">
                        <div class="flex items-start gap-3 min-w-0">
                          <div class="w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${
                            isIncome ? 'bg-emerald-100/80 text-emerald-700' : 'bg-rose-100/80 text-rose-600'
                          }">
                            <i data-lucide="${isIncome ? 'arrow-down-left' : 'arrow-up-right'}" class="w-4 h-4"></i>
                          </div>
                          <div class="min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${badgeClass}">${Utils.escapeHtml(badgeLabel)}</span>
                              <span class="text-sm font-extrabold text-[#111315] truncate">
                                ${titleText}
                              </span>
                              ${
                                isIncome
                                  ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      isDp ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                                    }">${tx.isOwnerTx || isOwnerScope ? 'Pemasukan Owner' : Utils.escapeHtml(tx.paymentStatus)}</span>`
                                  : `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">${
                                      tx.isOwnerTx || isOwnerScope ? 'Pengeluaran Owner' : 'Pengeluaran'
                                    }</span>`
                              }
                            </div>
                            ${tx.notes ? `<p class="text-xs text-[#7A828E] mt-0.5">${Utils.escapeHtml(tx.notes)}</p>` : ''}
                            <div class="text-[11px] text-[#9CA3AF] mt-1">
                              ${Utils.escapeHtml(tx.paymentMethod)} • Petugas: ${Utils.escapeHtml(tx.createdBy)} • ${Utils.formatDateTime(tx.createdAt)}
                            </div>
                          </div>
                        </div>

                        <div class="text-right shrink-0">
                          <div class="text-sm font-extrabold ${isIncome ? 'text-emerald-700' : 'text-rose-600'}">
                            ${isIncome ? '+' : '-'}${Utils.formatRupiah(paid)}
                          </div>
                          ${isDp && rem > 0 ? `<div class="text-[11px] font-bold text-amber-600">Sisa ${Utils.formatRupiah(rem)}</div>` : ''}
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
                <div id="owner-tx-search-empty" class="${matchedVisibleCount === 0 ? '' : 'hidden'} py-8 text-center text-xs font-semibold text-[#7A828E]">
                  Tidak ada transaksi yang cocok dengan pencarian Anda.
                </div>
              </div>`
        }
      </div>
    `;
  },

  BRANCH_CHART_COLORS: [
    '#3E8E63', // Emerald
    '#2563EB', // Royal Blue
    '#D97706', // Amber
    '#7C3AED', // Violet
    '#E11D48', // Rose
    '#0891B2', // Cyan
    '#EA580C', // Orange
    '#65A30D', // Lime
  ],

  getBranchChartColor(branchId) {
    const { Store } = window.OptikCloud;
    const activeBranches = Store.getState().branches.filter((b) => b.isActive);
    const idx = activeBranches.findIndex((b) => b.id === branchId);
    const safeIdx = idx >= 0 ? idx : 0;
    return this.BRANCH_CHART_COLORS[safeIdx % this.BRANCH_CHART_COLORS.length];
  },

  buildSmoothPath(points, minY = null, maxY = null) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    const clampY = (y) => {
      let res = y;
      if (minY !== null) res = Math.max(minY, res);
      if (maxY !== null) res = Math.min(maxY, res);
      return res;
    };
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? i : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  },

  renderRevenueChartCard(filterId) {
    const { Store, Utils } = window.OptikCloud;
    const currentYear = new Date().getFullYear();
    const isAllMode = filterId === 'ALL';
    const activeBranches = Store.getState().branches.filter((b) => b.isActive);
    const series = Store.getRevenueSeries(filterId, this.chartRange, this.chartYear);
    const { buckets, totalIncome, totalExpense, maxVal } = series;

    const branchObj = isAllMode ? null : Store.getBranchById(filterId);
    const scopeTitle = branchObj ? branchObj.name : 'Semua Cabang';

    const ranges = [
      { id: '1W', label: '1Mgg' },
      { id: '1M', label: '1Bln' },
      { id: '3M', label: '3Bln' },
      { id: '6M', label: '6Bln' },
      { id: '1Y', label: '1Thn' },
    ];

    // SVG coordinate space
    const W = 560;
    const H = 220;
    const padL = 16;
    const padR = 54;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    // Multi-branch series when filterId === 'ALL'
    const rawBranchSeries = isAllMode
      ? activeBranches.map((b, idx) => {
          const s = Store.getRevenueSeries(b.id, this.chartRange, this.chartYear);
          return {
            branch: b,
            color: this.BRANCH_CHART_COLORS[idx % this.BRANCH_CHART_COLORS.length],
            gradId: `omzetAreaGrad-${idx}`,
            buckets: s.buckets,
            totalIncome: s.totalIncome,
            totalExpense: s.totalExpense,
            maxVal: s.maxVal,
          };
        })
      : [];

    const effectiveMaxVal =
      isAllMode && rawBranchSeries.length > 0
        ? Math.max(100000, ...rawBranchSeries.map((bs) => bs.maxVal))
        : maxVal;
    const yMax = Math.ceil(effectiveMaxVal / 100000) * 100000 || 100000;

    const points = buckets.map((b, idx) => {
      const x = padL + (buckets.length === 1 ? plotW / 2 : (idx / (buckets.length - 1)) * plotW);
      const y = baseY - (b.income / yMax) * plotH;
      return { x, y, ...b, idx };
    });

    const activeIdx =
      this.selectedChartIdx !== null && this.selectedChartIdx < points.length
        ? this.selectedChartIdx
        : points.length - 1;
    const activePt = points[activeIdx] || points[0];

    const singleColor = isAllMode ? '#3E8E63' : this.getBranchChartColor(filterId);
    const linePath = this.buildSmoothPath(points, padT, baseY);
    const areaPath = points.length
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
      : '';

    const branchLines = rawBranchSeries.map((bs) => {
      const pts = bs.buckets.map((b, idx) => {
        const x = padL + (bs.buckets.length === 1 ? plotW / 2 : (idx / (bs.buckets.length - 1)) * plotW);
        const y = baseY - (b.income / yMax) * plotH;
        return { x, y, ...b, idx };
      });
      const lp = this.buildSmoothPath(pts, padT, baseY);
      const ap = pts.length
        ? `${lp} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';
      return {
        ...bs,
        points: pts,
        activePoint: pts[activeIdx] || pts[0],
        linePath: lp,
        areaPath: ap,
      };
    });

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
      val: yMax * r,
      y: baseY - r * plotH,
    }));

    // Tooltip positioning (safe on narrow mobile screens, never clips right edge)
    const isRightHalf = activePt.x / W > 0.55;
    const focusY =
      isAllMode && branchLines.length > 0
        ? Math.min(...branchLines.map((bl) => bl.activePoint?.y ?? baseY))
        : activePt.y;
    const tipPosStyle = isRightHalf
      ? `right: 8px; top: ${Math.min(44, Math.max(6, (focusY / H) * 100 - 10))}%;`
      : `left: ${Math.max(4, (activePt.x / W) * 100 - 10)}%; top: ${Math.min(44, Math.max(6, (focusY / H) * 100 - 10))}%;`;

    const netIncome = totalIncome - totalExpense;
    const activeNet = activePt.income - activePt.expense;

    return `
      <div id="hero-chart-back" class="soft-card rounded-[28px] p-5 sm:p-6 space-y-4 cursor-pointer">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div class="text-xs font-bold text-[#7A828E]">Grafik Omzet • ${Utils.escapeHtml(scopeTitle)}</div>
            <div class="text-xl sm:text-2xl font-extrabold text-[#111315] mt-0.5">${Utils.formatRupiah(netIncome)}</div>
            <div class="text-[11px] font-bold text-[#7A828E] mt-0.5">Jumlah Bersih (Omzet − Pengeluaran)</div>
          </div>
          ${
            this.chartRange === '1Y'
              ? `<div class="flex items-center gap-1 bg-[#F2F3F5] p-1 rounded-full">
                  <button type="button" data-chart-year-step="-1" title="Tahun Sebelumnya" class="tactile-btn w-7 h-7 rounded-full bg-white text-[#111315] hover:bg-[#E8F6EE] hover:text-[#256D49] flex items-center justify-center shadow-2xs transition">
                    <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                  </button>
                  <span class="px-2.5 text-xs font-extrabold text-[#111315]">${this.chartYear}</span>
                  <button type="button" data-chart-year-step="1" title="Tahun Berikutnya" ${
                    this.chartYear >= currentYear ? 'disabled' : ''
                  } class="tactile-btn w-7 h-7 rounded-full bg-white text-[#111315] hover:bg-[#E8F6EE] hover:text-[#256D49] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center shadow-2xs transition">
                    <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
                  </button>
                </div>`
              : ''
          }
        </div>

        <!-- Ringkasan Nominal Omzet, Pengeluaran & Jumlah Bersih -->
        <div class="grid grid-cols-3 gap-2 text-xs">
          <div class="bg-[#F2F3F5] rounded-2xl px-3 py-2.5">
            <span class="text-[10px] font-bold text-[#7A828E] block">Omzet</span>
            <span class="font-extrabold text-[#256D49] text-xs sm:text-sm">${Utils.formatRupiah(totalIncome)}</span>
          </div>
          <div class="bg-[#F2F3F5] rounded-2xl px-3 py-2.5">
            <span class="text-[10px] font-bold text-[#7A828E] block">Pengeluaran</span>
            <span class="font-extrabold text-rose-600 text-xs sm:text-sm">-${Utils.formatRupiah(totalExpense)}</span>
          </div>
          <div class="bg-[#E8F6EE]/70 rounded-2xl px-3 py-2.5">
            <span class="text-[10px] font-bold text-[#256D49] block">Bersih</span>
            <span class="font-extrabold text-xs sm:text-sm ${netIncome >= 0 ? 'text-[#111315]' : 'text-rose-600'}">${Utils.formatRupiah(netIncome)}</span>
          </div>
        </div>

        <!-- Timeframe Selector Pills (1Mgg -> 1Thn, matching reference dark active pill) -->
        <div class="flex items-center justify-between gap-1.5 bg-[#F2F3F5] p-1.5 rounded-full">
          ${ranges
            .map((r) => {
              const active = this.chartRange === r.id;
              return `
                <button
                  type="button"
                  data-chart-range="${r.id}"
                  class="tactile-btn flex-1 py-1.5 px-2 rounded-full text-xs font-bold transition ${
                    active ? 'bg-[#111315] text-white shadow-xs' : 'text-[#7A828E] hover:text-[#111315]'
                  }"
                >
                  ${r.label}
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          isAllMode && branchLines.length > 0
            ? `<div class="flex flex-wrap items-center gap-2">
                ${branchLines
                  .map(
                    (bl) => `
                  <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2F3F5] text-[11px] font-bold text-[#111315]">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${bl.color};"></span>
                    <span>${Utils.escapeHtml(bl.branch.name.split('-')[0].trim())}</span>
                    <span class="text-[#7A828E] font-semibold">(${Utils.formatCompactRupiah(bl.totalIncome)})</span>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : ''
        }

        <!-- Curved SVG Chart with Dashed Crosshair & Frosted Floating Tooltip -->
        <div class="relative w-full select-none" id="revenue-chart-wrap">
          <svg viewBox="0 0 ${W} ${H}" class="w-full h-52 sm:h-60 overflow-visible">
            <defs>
              ${
                isAllMode && branchLines.length > 0
                  ? branchLines
                      .map(
                        (bl) => `
                    <linearGradient id="${bl.gradId}" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="${bl.color}" stop-opacity="0.14" />
                      <stop offset="100%" stop-color="${bl.color}" stop-opacity="0.0" />
                    </linearGradient>
                  `
                      )
                      .join('')
                  : `<linearGradient id="omzetAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="${singleColor}" stop-opacity="0.22" />
                      <stop offset="100%" stop-color="${singleColor}" stop-opacity="0.0" />
                    </linearGradient>`
              }
            </defs>

            <!-- Horizontal Grid Lines & Right Y-Axis Labels -->
            ${yTicks
              .map(
                (t) => `
              <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${W - padR}" y2="${t.y.toFixed(1)}" stroke="#ECEFF5" stroke-width="1" />
              <text x="${W - padR + 8}" y="${(t.y + 4).toFixed(1)}" fill="#9CA3AF" font-size="10" font-weight="600">${Utils.formatCompactRupiah(t.val)}</text>
            `
              )
              .join('')}

            <!-- Vertical Grid Lines & X-Axis Labels -->
            ${points
              .map(
                (p) => `
              <line x1="${p.x.toFixed(1)}" y1="${padT}" x2="${p.x.toFixed(1)}" y2="${baseY}" stroke="#F1F3F9" stroke-width="1" />
              <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="${
                p.idx === activePt.idx ? '#111315' : '#9CA3AF'
              }" font-size="10" font-weight="${p.idx === activePt.idx ? '800' : '600'}">${p.label}</text>
            `
              )
              .join('')}

            ${
              isAllMode && branchLines.length > 0
                ? `
                  <!-- Multi-Branch Area Fills & Smooth Lines -->
                  ${branchLines
                    .map(
                      (bl) => `
                    <path d="${bl.areaPath}" fill="url(#${bl.gradId})" />
                    <path class="omzet-chart-line" d="${bl.linePath}" fill="none" stroke="${bl.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                  `
                    )
                    .join('')}

                  <!-- Vertical Dashed Crosshair at Active Point -->
                  <line x1="${activePt.x.toFixed(1)}" y1="${padT}" x2="${activePt.x.toFixed(1)}" y2="${baseY}" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4 4" />

                  <!-- Active Point Glowing Markers per Branch -->
                  ${branchLines
                    .map(
                      (bl) => `
                    <circle cx="${bl.activePoint.x.toFixed(1)}" cy="${bl.activePoint.y.toFixed(1)}" r="7" fill="${bl.color}" fill-opacity="0.22" />
                    <circle cx="${bl.activePoint.x.toFixed(1)}" cy="${bl.activePoint.y.toFixed(1)}" r="4" fill="${bl.color}" stroke="#FFFFFF" stroke-width="2" />
                  `
                    )
                    .join('')}
                `
                : `
                  <!-- Single-Branch Area Fill & Smooth Line -->
                  <path d="${areaPath}" fill="url(#omzetAreaGrad)" />
                  <path class="omzet-chart-line" id="omzet-chart-line" d="${linePath}" fill="none" stroke="${singleColor}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />

                  <!-- Dashed Crosshair at Active Point -->
                  <line x1="${activePt.x.toFixed(1)}" y1="${padT}" x2="${activePt.x.toFixed(1)}" y2="${baseY}" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4 4" />
                  <line x1="${padL}" y1="${activePt.y.toFixed(1)}" x2="${W - padR}" y2="${activePt.y.toFixed(1)}" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4 4" />

                  <!-- Active Point Glowing Marker -->
                  <circle cx="${activePt.x.toFixed(1)}" cy="${activePt.y.toFixed(1)}" r="8" fill="${singleColor}" fill-opacity="0.2" />
                  <circle cx="${activePt.x.toFixed(1)}" cy="${activePt.y.toFixed(1)}" r="4.5" fill="${singleColor}" stroke="#FFFFFF" stroke-width="2" />
                `
            }

            <!-- Interactive Hit Targets -->
            ${points
              .map(
                (p) => `
              <rect
                data-chart-idx="${p.idx}"
                x="${Math.max(0, p.x - plotW / Math.max(2, points.length) / 2).toFixed(1)}"
                y="${padT}"
                width="${(plotW / Math.max(1, points.length - 1)).toFixed(1)}"
                height="${plotH}"
                fill="transparent"
                class="cursor-pointer"
              />
            `
              )
              .join('')}
          </svg>

          <!-- Transparent Frosted-Glass Floating Tooltip -->
          <div
            style="${tipPosStyle}"
            class="pointer-events-none absolute bg-white/55 backdrop-blur-md border border-white/80 text-[#111315] rounded-2xl px-3.5 py-2.5 shadow-[0_8px_24px_rgba(26,29,46,0.08)] text-[11px] min-w-[164px] transition-all duration-200"
          >
            <div class="text-[10px] font-bold text-[#7A828E] mb-1">${Utils.escapeHtml(activePt.subLabel)}</div>
            ${
              isAllMode && branchLines.length > 0
                ? `${branchLines
                    .map(
                      (bl) => `
                  <div class="flex items-center justify-between gap-3 mt-0.5">
                    <span class="text-[#111315]/80 font-semibold flex items-center gap-1.5 truncate max-w-[105px]">
                      <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${bl.color};"></span>
                      <span class="truncate">${Utils.escapeHtml(bl.branch.name.split('-')[0].trim())}</span>
                    </span>
                    <span class="font-extrabold text-[#111315] shrink-0">${Utils.formatRupiah(bl.activePoint?.income || 0)}</span>
                  </div>
                `
                    )
                    .join('')}
                  <div class="mt-1.5 pt-1.5 border-t border-slate-200/70 space-y-0.5">
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-[#111315]/75 font-semibold">Total Omzet</span>
                      <span class="font-extrabold text-[#111315]">${Utils.formatRupiah(activePt.income)}</span>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-[#111315]/75 font-semibold">Pengeluaran</span>
                      <span class="font-extrabold text-rose-600">-${Utils.formatRupiah(activePt.expense)}</span>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-[#111315]/80 font-bold">Bersih</span>
                      <span class="font-extrabold ${activeNet >= 0 ? 'text-[#256D49]' : 'text-rose-600'}">${Utils.formatRupiah(activeNet)}</span>
                    </div>
                  </div>`
                : `<div class="flex items-center justify-between gap-3">
                    <span class="text-[#111315]/75 font-semibold flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full" style="background-color: ${singleColor};"></span>Omzet</span>
                    <span class="font-extrabold text-[#111315]">${Utils.formatRupiah(activePt.income)}</span>
                  </div>
                  <div class="flex items-center justify-between gap-3 mt-0.5">
                    <span class="text-[#111315]/75 font-semibold flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Pengeluaran</span>
                    <span class="font-extrabold text-rose-600">-${Utils.formatRupiah(activePt.expense)}</span>
                  </div>
                  <div class="flex items-center justify-between gap-3 mt-1 pt-1 border-t border-slate-200/70">
                    <span class="text-[#111315]/80 font-bold">Bersih</span>
                    <span class="font-extrabold ${activeNet >= 0 ? 'text-[#256D49]' : 'text-rose-600'}">${Utils.formatRupiah(activeNet)}</span>
                  </div>`
            }
          </div>
        </div>
      </div>
    `;
  },

  renderMiniSparkline(branchId) {
    const { Store } = window.OptikCloud;
    const { buckets, maxVal } = Store.getRevenueSeries(branchId, this.chartRange);
    const color = this.getBranchChartColor(branchId);
    const W = 72;
    const H = 26;
    const yMax = Math.max(1, maxVal);
    const pts = buckets.map((b, i) => ({
      x: buckets.length === 1 ? W / 2 : (i / (buckets.length - 1)) * W,
      y: H - 3 - (b.income / yMax) * (H - 6),
    }));
    const d = this.buildSmoothPath(pts, 3, H - 3);
    return `
      <svg viewBox="0 0 ${W} ${H}" class="w-16 h-6 overflow-visible shrink-0">
        <path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;
  },

  renderBranchComparisonCard(s) {
    const { Store, Utils } = window.OptikCloud;
    const varColor = s.totalVariance === 0 ? 'text-emerald-600' : 'text-rose-600';
    const lastClosed = Store.getState()
      .shifts.filter((sh) => sh.branchId === s.branch.id && sh.status !== 'OPEN')
      .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt))[0];
    return `
      <div data-select-branch-card="${s.branch.id}" class="anim-card soft-card p-5 flex flex-col justify-between gap-4 cursor-pointer hover:ring-2 hover:ring-[#3E8E63]/35 transition">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-[#E8F6EE] text-[#256D49] font-extrabold text-xs flex items-center justify-center shrink-0">
              ${Utils.escapeHtml(s.branch.code)}
            </div>
            <div class="min-w-0">
              <h4 class="text-sm font-extrabold text-[#111315] truncate">${Utils.escapeHtml(s.branch.name)}</h4>
              <p class="text-[11px] text-[#7A828E] truncate">${Utils.escapeHtml(s.branch.address)}</p>
            </div>
          </div>
          <span class="shrink-0 text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
            s.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-[#7A828E]'
          }">
            ${s.isOpen ? 'BUKA' : 'TUTUP'}
          </span>
        </div>

        <div class="grid grid-cols-2 gap-2.5 text-xs">
          <div class="bg-[#F2F3F5] rounded-2xl p-3 flex items-center justify-between gap-1 col-span-2">
            <div>
              <span class="text-[#7A828E] block text-[11px]">Omzet Cabang</span>
              <span class="font-extrabold text-[#111315] text-sm">${Utils.formatRupiah(s.omzet)}</span>
            </div>
            ${this.renderMiniSparkline(s.branch.id)}
          </div>
          <div class="bg-[#F2F3F5] rounded-2xl p-3">
            <span class="text-[#7A828E] block text-[11px]">Tunai Laci</span>
            <span class="font-extrabold text-[#256D49] text-sm">${Utils.formatRupiah(s.cashInDrawer)}</span>
          </div>
          <div class="bg-[#F2F3F5] rounded-2xl p-3">
            <span class="text-[#7A828E] block text-[11px]">QRIS / Transfer</span>
            <span class="font-extrabold text-sky-600 text-sm">${Utils.formatRupiah(s.qrisTransfer)}</span>
          </div>
          <div ${
            lastClosed ? `data-longpress-branch-var="${s.branch.id}"` : ''
          } class="bg-[#F2F3F5] ${
            lastClosed ? 'hover:bg-[#E8F6EE]/70 cursor-pointer select-none' : ''
          } rounded-2xl p-3 col-span-2 flex items-center justify-between gap-2 transition">
            <span class="text-[#7A828E] text-[11px]">Selisih Kas</span>
            <span class="font-extrabold ${varColor} text-sm">${Utils.formatRupiah(s.totalVariance)}</span>
          </div>
        </div>
      </div>
    `;
  },

  renderPendingApprovals(list) {
    const { Store, Utils } = window.OptikCloud;
    return `
      <div class="anim-card soft-card p-5 bg-gradient-to-br from-amber-50/90 to-white border border-amber-100 space-y-3">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
            <i data-lucide="bell-ring" class="w-4 h-4"></i>
          </div>
          <h3 class="text-sm sm:text-base font-extrabold text-[#111315]">Persetujuan Pengeluaran Besar (${list.length})</h3>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${list
            .map((tx) => {
              const branch = Store.getBranchById(tx.branchId);
              return `
                <div class="bg-white rounded-2xl p-4 shadow-xs border border-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F6EE] text-[#256D49]">${Utils.escapeHtml(branch?.code)}</span>
                      <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(tx.category)}</span>
                      <span class="text-sm font-extrabold text-rose-600">${Utils.formatRupiah(tx.totalAmount)}</span>
                    </div>
                    <p class="text-xs text-[#7A828E] mt-1">${Utils.escapeHtml(tx.notes)}</p>
                    <div class="text-[11px] text-[#9CA3AF] mt-0.5">${Utils.escapeHtml(tx.createdBy)} • ${Utils.formatDateTime(tx.createdAt)}</div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button type="button" data-review-exp="${tx.id}" data-decision="REJECT" class="tactile-btn px-3.5 py-2 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold">
                      Tolak
                    </button>
                    <button type="button" data-review-exp="${tx.id}" data-decision="APPROVE" class="tactile-btn btn-indigo px-4 py-2 rounded-full text-xs font-bold">
                      Setujui
                    </button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  },

  renderAuditTab(filterId) {
    const { Store, Utils } = window.OptikCloud;
    const state = Store.getState();
    const shifts = state.shifts
      .filter((s) => filterId === 'ALL' || s.branchId === filterId)
      .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));
    const handoverMap = {};
    Store.getHandoverDiscrepancies(filterId, true).forEach((h) => {
      handoverMap[h.shiftId] = h;
    });

    return `
      <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 class="text-base font-extrabold text-[#111315]">Audit Riwayat Buka-Tutup Toko</h3>
          <p class="text-xs text-[#7A828E]">Seluruh riwayat shift lintas hari tersimpan permanen di sini untuk audit Owner & Mitra.</p>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr class="border-b border-slate-100 text-[11px] uppercase tracking-wider text-[#7A828E]">
                <th class="py-3 pr-3">Cabang & Petugas</th>
                <th class="py-3 px-3">Waktu Shift</th>
                <th class="py-3 px-3">Awal Laci</th>
                <th class="py-3 px-3">Kas Sistem</th>
                <th class="py-3 px-3">Fisik Laci</th>
                <th class="py-3 px-3">Selisih</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${shifts
                .map((sh) => {
                  const branch = Store.getBranchById(sh.branchId);
                  const isClosed = sh.status !== 'OPEN';
                  const metrics = !isClosed ? Store.getShiftMetrics(sh.id) : null;
                  const sysCash = isClosed ? sh.expectedCash : metrics.expectedCash;
                  const variance = isClosed ? Number(sh.variance) || 0 : 0;

                  return `
                    <tr class="hover:bg-[#F2F3F5]/70 transition">
                      <td class="py-3.5 pr-3">
                        <div class="font-extrabold text-[#111315]">${Utils.escapeHtml(branch?.name)}</div>
                        <div class="text-xs text-[#7A828E]">${Utils.escapeHtml(sh.staffName)}</div>
                        ${sh.closingReason ? `<div class="text-[11px] text-amber-600 mt-0.5">Alasan: ${Utils.escapeHtml(sh.closingReason)}</div>` : ''}
                        ${
                          handoverMap[sh.id]
                            ? `<div class="text-[11px] font-bold text-rose-600 mt-0.5">
                                ⚠ Selisih buka vs tutup ${Utils.escapeHtml(handoverMap[sh.id].prevStaffName)}: ${Utils.formatRupiah(handoverMap[sh.id].diff)}
                              </div>`
                            : ''
                        }
                      </td>
                      <td class="py-3.5 px-3 text-xs text-[#7A828E] whitespace-nowrap">
                        <div>Buka: ${Utils.formatDateTime(sh.openedAt)}</div>
                        <div>Tutup: ${sh.closedAt ? Utils.formatDateTime(sh.closedAt) : '<span class="text-emerald-600 font-bold">Sedang Buka</span>'}</div>
                      </td>
                      <td class="py-3.5 px-3 font-bold text-[#111315] whitespace-nowrap">${Utils.formatRupiah(sh.openingCash)}</td>
                      <td class="py-3.5 px-3 font-bold text-[#111315] whitespace-nowrap">${Utils.formatRupiah(sysCash)}</td>
                      <td class="py-3.5 px-3 font-bold text-[#111315] whitespace-nowrap">${isClosed ? Utils.formatRupiah(sh.actualCash) : '-'}</td>
                      <td class="py-3.5 px-3 font-extrabold whitespace-nowrap ${
                        !isClosed ? 'text-[#9CA3AF]' : variance === 0 ? 'text-emerald-600' : 'text-rose-600'
                      }">${isClosed ? Utils.formatRupiah(variance) : '-'}</td>
                      <td class="py-3.5 px-3 whitespace-nowrap">
                        <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          sh.status === 'OPEN'
                            ? 'bg-emerald-50 text-emerald-700'
                            : sh.status === 'AUDITED'
                            ? 'bg-[#E8F6EE] text-[#256D49]'
                            : 'bg-slate-100 text-[#7A828E]'
                        }">${sh.status}</span>
                      </td>
                      <td class="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div class="inline-flex items-center justify-end gap-1.5">
                          ${
                            isClosed
                              ? `<button type="button" data-audit-shift="${sh.id}" class="tactile-btn btn-indigo px-3.5 py-1.5 rounded-full text-xs font-bold">
                                  Audit
                                </button>`
                              : ''
                          }
                          <button type="button" data-delete-shift="${sh.id}" title="Hapus Riwayat Shift" aria-label="Hapus Riwayat Shift" class="tactile-btn w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center transition">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderDpTab(unpaidDpList) {
    const { Store, Utils } = window.OptikCloud;
    return `
      <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 class="text-base font-extrabold text-[#111315]">Daftar Pesanan DP Belum Dilunasi</h3>
          <p class="text-xs text-[#7A828E]">Memantau piutang pesanan yang masih berstatus DP / Uang Muka.</p>
        </div>

        ${
          unpaidDpList.length === 0
            ? `<div class="py-10 text-center text-sm text-[#7A828E]">Semua pesanan saat ini sudah lunas.</div>`
            : `<div class="space-y-3">
                ${unpaidDpList
                  .map((tx) => {
                    const branch = Store.getBranchById(tx.branchId);
                    const rem = Math.max(0, Number(tx.totalAmount) - Number(tx.paidAmount));
                    return `
                      <div class="anim-item bg-[#F2F3F5] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#256D49]">${Utils.escapeHtml(branch?.code)}</span>
                            <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(tx.customerName)}</span>
                            <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">Belum Lunas</span>
                          </div>
                          <div class="text-xs text-[#7A828E] mt-1">${Utils.escapeHtml(tx.orderCode)} • Total ${Utils.formatRupiah(tx.totalAmount)} • DP Masuk ${Utils.formatRupiah(tx.paidAmount)}</div>
                        </div>
                        <div class="text-left sm:text-right shrink-0">
                          <span class="text-[11px] text-[#7A828E] block">Sisa Tagihan</span>
                          <span class="text-base font-extrabold text-rose-600">${Utils.formatRupiah(rem)}</span>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  },

  renderOwnerCashTab(user) {
    const { Store, Utils, Constants } = window.OptikCloud;
    const state = Store.getState();
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const selectedMonth = this.ownerCashMonth || currentMonthKey;
    const summary = Store.getOwnerCashflowSummary(selectedMonth);
    const monthlyReports = Store.getOwnerMonthlyReports();
    const activeBranches = state.branches.filter((b) => b.isActive);
    const isExpense = this.ownerTxMode === 'EXPENSE';

    const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const formatMonthKey = (mk) => {
      if (!mk || mk === 'ALL') return 'Semua Bulan';
      const [yr, mo] = mk.split('-').map(Number);
      return `${monthNames[mo - 1] || mo} ${yr}`;
    };
    const isAllMonths = selectedMonth === 'ALL';
    const isCurrentMonth = selectedMonth === currentMonthKey;

    const incomeCats = Constants.OWNER_INCOME_CATEGORIES || ['Setoran Cabang', 'Modal Masuk', 'Custom'];
    const mergedExpCats = [];
    [...(Constants.OWNER_EXPENSE_CATEGORIES || []), ...(Store.getExpenseCategories() || [])].forEach((c) => {
      if (c && c !== 'Custom' && !mergedExpCats.includes(c)) mergedExpCats.push(c);
    });
    mergedExpCats.push('Custom');
    const categories = isExpense ? mergedExpCats : incomeCats;

    const allOwnerTxs = summary.transactions;
    const incomeTxs = allOwnerTxs.filter((t) => t.type === 'INCOME');
    const expenseTxs = allOwnerTxs.filter((t) => t.type === 'EXPENSE');
    const availableOwnerCash = Store.getAvailableCashForExpense('OWNER');
    const visibleTxs =
      this.ownerCashFilter === 'INCOME'
        ? incomeTxs
        : this.ownerCashFilter === 'EXPENSE'
        ? expenseTxs
        : allOwnerTxs;

    return `
      <!-- Hero Card: Saldo Kas Owner -->
      <div class="anim-hero hero-indigo rounded-[28px] p-5 sm:p-6 text-white relative overflow-hidden">
        <div class="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl"></div>
        <div class="relative z-10 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-white/20 text-white mb-1.5">
                <i data-lucide="wallet" class="w-3 h-3"></i>
                <span>Kas Owner • ${Utils.escapeHtml(formatMonthKey(selectedMonth))}</span>
              </div>
              <div class="text-xs text-white/75 font-medium">Saldo Bersih Kas Owner</div>
              <div class="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5" data-count-rupiah="${summary.netBalance}">
                ${Utils.formatRupiah(summary.netBalance)}
              </div>
            </div>
            <div class="flex flex-col items-end gap-1.5">
              <div class="flex items-center gap-1 bg-white/15 backdrop-blur-md p-1 rounded-full">
                ${
                  !isAllMonths
                    ? `<button type="button" data-owner-month-step="-1" title="Bulan Sebelumnya" class="tactile-btn w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition">
                        <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                      </button>`
                    : ''
                }
                <button type="button" data-owner-month-select="${isAllMonths ? currentMonthKey : 'ALL'}" class="tactile-btn px-2.5 h-7 rounded-full text-[11px] font-extrabold text-white hover:bg-white/20 transition">
                  ${isAllMonths ? 'Semua Bulan' : Utils.escapeHtml(formatMonthKey(selectedMonth))}
                </button>
                ${
                  !isAllMonths
                    ? `<button type="button" data-owner-month-step="1" title="Bulan Berikutnya" ${
                        isCurrentMonth ? 'disabled' : ''
                      } class="tactile-btn w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 disabled:opacity-35 disabled:pointer-events-none text-white flex items-center justify-center transition">
                        <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
                      </button>`
                    : ''
                }
              </div>
              <span class="text-[10px] text-white/80">
                Tunai: ${Utils.formatRupiah(summary.cashBalance)} • Non-Tunai: ${Utils.formatRupiah(summary.nonCashBalance)}
              </span>
            </div>
          </div>

          <div class="bg-white/15 backdrop-blur-md rounded-2xl px-4 py-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span class="text-white/70 block text-[11px]">Pengeluaran</span>
              <span class="font-extrabold text-sm sm:text-base text-rose-200">-${Utils.formatRupiah(summary.totalExpense)}</span>
            </div>
            <div class="border-l border-white/15 pl-3">
              <span class="text-white/70 block text-[11px]">Pemasukan</span>
              <span class="font-extrabold text-sm sm:text-base text-emerald-200">+${Utils.formatRupiah(summary.totalIncome)}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Form + Riwayat Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Form Catat Pemasukan & Pengeluaran Owner -->
        <div class="lg:col-span-5 soft-card p-5 sm:p-6 anim-card space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-extrabold text-[#111315]">Catat Kas Owner</h3>
              <p class="text-xs text-[#7A828E]">Pemasukan atau pengeluaran langsung oleh Owner.</p>
            </div>
            ${
              isExpense
                ? `<span id="owner-exp-max-badge" class="shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                    availableOwnerCash > 0 ? 'bg-[#E8F6EE] text-[#256D49]' : 'bg-rose-50 text-rose-600'
                  }">Maks: ${Utils.formatRupiah(availableOwnerCash)}</span>`
                : ''
            }
          </div>

          <!-- Segmented Toggle Pengeluaran / Pemasukan -->
          <div class="grid grid-cols-2 gap-2 bg-[#F2F3F5] p-1.5 rounded-full">
            <button
              type="button"
              data-owner-tx-mode="EXPENSE"
              class="tactile-btn py-2.5 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                isExpense ? 'bg-rose-600 text-white shadow-xs' : 'text-[#7A828E] hover:text-[#111315]'
              }"
            >
              <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              data-owner-tx-mode="INCOME"
              class="tactile-btn py-2.5 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                !isExpense ? 'bg-emerald-600 text-white shadow-xs' : 'text-[#7A828E] hover:text-[#111315]'
              }"
            >
              <i data-lucide="arrow-down-left" class="w-3.5 h-3.5"></i>
              <span>Pemasukan</span>
            </button>
          </div>

          <form id="owner-cash-form" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Alokasi Kas</label>
                <select id="owner-tx-branch" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition">
                  <option value="OWNER">Kas Owner (Pusat)</option>
                  ${activeBranches
                    .map(
                      (b) =>
                        `<option value="${b.id}">${Utils.escapeHtml(b.code)} - ${Utils.escapeHtml(b.name.split('-')[0].trim())}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Metode Bayar</label>
                <select id="owner-tx-method" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition">
                  ${(Constants.PAYMENT_METHODS || ['Tunai', 'QRIS', 'Transfer'])
                    .map((m) => `<option value="${m}">${m}</option>`)
                    .join('')}
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">
                ${isExpense ? 'Kategori Pengeluaran' : 'Kategori Pemasukan'}
              </label>
              <select id="owner-tx-category" class="w-full rounded-2xl bg-[#F2F3F5] px-3.5 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition">
                ${categories.map((c) => `<option value="${Utils.escapeHtml(c)}">${Utils.escapeHtml(c)}</option>`).join('')}
              </select>
            </div>

            <div id="owner-tx-custom-cat-wrap" class="hidden">
              <label class="block text-xs font-bold text-[#256D49] mb-1.5 ml-1">Nama Kategori Custom</label>
              <input id="owner-tx-custom-cat" type="text" placeholder="Contoh: Bonus / Refund Supplier / Lainnya" class="w-full rounded-2xl bg-[#E8F6EE]/60 px-4 py-3 text-sm font-semibold text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5 px-1">
                <label class="block text-xs font-bold text-[#7A828E]">Nominal ${isExpense ? 'Pengeluaran' : 'Pemasukan'}</label>
                <button type="button" id="btn-reset-owner-tx" class="text-[11px] font-bold text-[#7A828E] hover:text-rose-500 transition">Reset</button>
              </div>
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#7A828E]">Rp</span>
                <input id="owner-tx-amount" type="text" inputmode="numeric" required ${isExpense && availableOwnerCash <= 0 ? 'disabled' : ''} placeholder="${isExpense && availableOwnerCash <= 0 ? 'Kas kosong (Rp 0)' : '500.000'}" class="w-full rounded-2xl bg-[#F2F3F5] pl-11 pr-4 py-3 text-lg font-extrabold text-[#111315] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition" />
              </div>
              <div id="owner-exp-limit-warning" class="${isExpense && availableOwnerCash <= 0 ? '' : 'hidden'} text-[11px] font-bold text-rose-600 mt-1.5 ml-1">
                ${isExpense && availableOwnerCash <= 0 ? 'Kas tersedia Rp 0. Tidak dapat mencatat pengeluaran.' : ''}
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
                  <button type="button" data-add-owner-amt="${chip.val}" class="tactile-btn px-3 py-1.5 rounded-full ${
                      isExpense
                        ? 'bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600'
                        : 'bg-[#E8F6EE] hover:bg-[#3E8E63] hover:text-white text-[#256D49]'
                    } text-xs font-bold transition">
                    ${chip.label}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Keterangan <span class="font-medium text-[#9CA3AF]">(Opsional)</span></label>
              <textarea id="owner-tx-notes" rows="2" placeholder="${
                isExpense ? 'Contoh: Bayar supplier frame batch Maret' : 'Contoh: Setoran tunai mingguan Cabang Pusat'
              }" class="w-full rounded-2xl bg-[#F2F3F5] px-4 py-3 text-sm text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition"></textarea>
            </div>

            <button
              type="submit"
              id="btn-submit-owner-tx"
              ${isExpense && availableOwnerCash <= 0 ? 'disabled' : ''}
              class="tactile-btn disabled:opacity-45 disabled:pointer-events-none w-full py-3.5 rounded-full font-bold text-sm text-white flex items-center justify-center gap-2 transition ${
                isExpense ? 'bg-rose-600 hover:bg-rose-700' : 'btn-indigo'
              }"
            >
              <i data-lucide="check-circle" class="w-4 h-4"></i>
              <span>Simpan ${isExpense ? 'Pengeluaran' : 'Pemasukan'} Owner</span>
            </button>
          </form>
        </div>

        <!-- Riwayat Pemasukan & Pengeluaran Owner -->
        <div class="lg:col-span-7 soft-card p-5 sm:p-6 anim-card space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-extrabold text-[#111315]">Riwayat Kas Owner</h3>
              <p class="text-xs text-[#7A828E]">QRIS/Transfer & Setor Tunai cabang masuk otomatis. Tekan lama item untuk ubah/hapus.</p>
            </div>

            <div class="flex items-center gap-1.5 bg-[#F2F3F5] p-1 rounded-full self-start sm:self-auto">
              ${[
                { id: 'ALL', label: `Semua (${allOwnerTxs.length})` },
                { id: 'INCOME', label: `Masuk (${incomeTxs.length})` },
                { id: 'EXPENSE', label: `Keluar (${expenseTxs.length})` },
              ]
                .map((tab) => {
                  const active = this.ownerCashFilter === tab.id;
                  return `
                    <button
                      type="button"
                      data-owner-cash-filter="${tab.id}"
                      class="tactile-btn px-3 py-1.5 rounded-full text-xs font-bold transition ${
                        active ? 'bg-[#111315] text-white shadow-xs' : 'text-[#7A828E] hover:text-[#111315]'
                      }"
                    >
                      ${tab.label}
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          ${
            visibleTxs.length === 0
              ? `<div class="py-12 text-center space-y-2">
                  <div class="w-12 h-12 rounded-2xl bg-[#E8F6EE] text-[#256D49] mx-auto flex items-center justify-center">
                    <i data-lucide="wallet" class="w-6 h-6"></i>
                  </div>
                  <div class="text-sm font-extrabold text-[#111315]">Belum Ada Transaksi Owner</div>
                  <p class="text-xs text-[#7A828E]">Catat pemasukan atau pengeluaran Owner melalui formulir di samping.</p>
                </div>`
              : `<div class="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  ${visibleTxs
                    .map((entry) => {
                      const isInc = entry.type === 'INCOME';
                      const isOwnerScope = entry.branchId === 'OWNER';
                      const branch = isOwnerScope ? null : Store.getBranchById(entry.branchId);
                      const amt = Number(entry.amount) || 0;

                      let sourceBadge = '';
                      if (entry.source === 'AUTO_NONCASH') {
                        sourceBadge = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">Auto • ${Utils.escapeHtml(entry.paymentMethod)}</span>`;
                      } else if (entry.source === 'AUTO_SETOR') {
                        sourceBadge = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Auto • Setor Tunai</span>`;
                      } else {
                        sourceBadge = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isInc ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }">${isInc ? 'Pemasukan' : 'Pengeluaran'}</span>`;
                      }

                      return `
                        <div data-longpress-tx="${entry.txId}" class="anim-item bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 rounded-2xl p-3.5 flex items-start justify-between gap-3 select-none cursor-pointer transition">
                          <div class="flex items-start gap-3 min-w-0">
                            <div class="w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${
                              isInc ? 'bg-emerald-100/80 text-emerald-700' : 'bg-rose-100/80 text-rose-600'
                            }">
                              <i data-lucide="${isInc ? 'arrow-down-left' : 'arrow-up-right'}" class="w-4 h-4"></i>
                            </div>
                            <div class="min-w-0">
                              <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  isOwnerScope ? 'bg-[#111315] text-white' : 'bg-white text-[#256D49]'
                                }">${isOwnerScope ? 'OWNER' : Utils.escapeHtml(branch?.code || 'CBG')}</span>
                                <span class="text-sm font-extrabold text-[#111315] truncate">${Utils.escapeHtml(entry.category)}</span>
                                ${sourceBadge}
                              </div>
                              ${entry.notes ? `<p class="text-xs text-[#7A828E] mt-0.5">${Utils.escapeHtml(entry.notes)}</p>` : ''}
                              <div class="text-[11px] text-[#9CA3AF] mt-1">
                                ${Utils.escapeHtml(entry.paymentMethod)} • ${Utils.escapeHtml(entry.createdBy)} • ${Utils.formatDateTime(entry.createdAt)}
                              </div>
                            </div>
                          </div>
                          <div class="text-right shrink-0">
                            <div class="text-sm font-extrabold ${isInc ? 'text-emerald-700' : 'text-rose-600'}">
                              ${isInc ? '+' : '-'}${Utils.formatRupiah(amt)}
                            </div>
                          </div>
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

  renderMonthlyRecapCard() {
    const { Store, Utils } = window.OptikCloud;
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const selectedMonth = this.ownerCashMonth || currentMonthKey;
    const isAllMonths = selectedMonth === 'ALL';
    const monthlyReports = Store.getOwnerMonthlyReports();

    return `
      <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-[#E8F6EE] text-[#256D49] flex items-center justify-center shrink-0">
              <i data-lucide="calendar-range" class="w-5 h-5"></i>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-[#111315]">Rekap Bulanan Kas Owner</h3>
              <p class="text-xs text-[#7A828E]">Data pemasukan & pengeluaran otomatis tersimpan tiap bulan. Ketuk bulan untuk melihat rinciannya.</p>
            </div>
          </div>
          <button
            type="button"
            data-owner-month-pick="ALL"
            class="tactile-btn px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              isAllMonths ? 'bg-[#111315] text-white' : 'bg-[#F2F3F5] text-[#7A828E] hover:text-[#111315]'
            }"
          >
            Semua Bulan
          </button>
        </div>

        ${
          monthlyReports.length === 0
            ? `<div class="py-8 text-center text-xs text-[#7A828E]">Belum ada rekap bulanan yang tersimpan.</div>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                ${monthlyReports
                  .map((rep) => {
                    const isSelected = selectedMonth === rep.monthKey;
                    return `
                      <button
                        type="button"
                        data-owner-month-pick="${rep.monthKey}"
                        class="tactile-btn text-left rounded-2xl p-4 transition border ${
                          isSelected
                            ? 'bg-[#E8F6EE]/80 border-[#3E8E63]/50 ring-2 ring-[#3E8E63]/20'
                            : 'bg-[#F2F3F5] hover:bg-[#E8F6EE]/50 border-transparent'
                        }"
                      >
                        <div class="flex items-center justify-between gap-2 mb-2.5">
                          <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(rep.label)}</span>
                          <span class="text-[11px] font-extrabold ${rep.netBalance >= 0 ? 'text-[#256D49]' : 'text-rose-600'}">
                            ${Utils.formatRupiah(rep.netBalance)}
                          </span>
                        </div>
                        <div class="grid grid-cols-2 gap-2 text-xs">
                          <div class="bg-white/80 rounded-xl px-2.5 py-2">
                            <span class="text-[10px] font-bold text-[#7A828E] block">Pengeluaran</span>
                            <span class="font-extrabold text-rose-600">-${Utils.formatRupiah(rep.totalExpense)}</span>
                          </div>
                          <div class="bg-white/80 rounded-xl px-2.5 py-2">
                            <span class="text-[10px] font-bold text-[#7A828E] block">Pemasukan</span>
                            <span class="font-extrabold text-emerald-700">+${Utils.formatRupiah(rep.totalIncome)}</span>
                          </div>
                        </div>
                      </button>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  },

  renderManagementTab() {
    const { Store, Utils } = window.OptikCloud;
    const state = Store.getState();
    const currentUser = Store.getCurrentUser();
    const owners = state.users.filter((u) => u.role === 'owner_mitra');
    const staffs = state.users.filter((u) => u.role === 'staf_cabang');

    return `
      <div class="space-y-5">
        ${this.renderMonthlyRecapCard()}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 space-y-5">
          <!-- Manajemen Akun Owner (Owner 1, Owner 2, dst.) -->
          <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-[#111315]">Akun Owner (${owners.length})</h3>
                <p class="text-xs text-[#7A828E]">Ubah nama, PIN, atau tambah Owner 2, Owner 3, dan seterusnya.</p>
              </div>
              <button type="button" data-open-modal="add-owner" class="tactile-btn btn-indigo px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5">
                <i data-lucide="shield-plus" class="w-3.5 h-3.5"></i>
                Tambah Owner
              </button>
            </div>

            <div class="space-y-2.5">
              ${owners
                .map((u) => {
                  const isSelf = currentUser && currentUser.id === u.id;
                  return `
                    <div data-longpress-owner="${u.id}" class="anim-item bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 rounded-2xl p-4 flex items-center justify-between gap-3 select-none cursor-pointer transition">
                      <div>
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(u.name)}</span>
                          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#3E8E63] text-white">${Utils.escapeHtml(u.roleLabel)}</span>
                          ${isSelf ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Aktif Login</span>' : ''}
                        </div>
                        <div class="text-xs text-[#7A828E] mt-0.5">PIN: ${Utils.escapeHtml(u.pin)}</div>
                      </div>
                      <span class="text-[10px] font-bold text-[#7A828E] shrink-0">Seluruh Cabang</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <!-- Manajemen Staf -->
          <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-[#111315]">Manajemen Staf & Akses Cabang</h3>
                <p class="text-xs text-[#7A828E]">Tambah staf baru, atau tahan klik pada kartu untuk ubah/hapus.</p>
              </div>
              <button type="button" data-open-modal="add-staff" class="tactile-btn btn-indigo px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5">
                <i data-lucide="user-plus" class="w-3.5 h-3.5"></i>
                Tambah Staf
              </button>
            </div>

            <div class="space-y-2.5">
              ${staffs
                .map((u) => {
                  const br = Store.getBranchById(u.branchId);
                  return `
                    <div data-longpress-staff="${u.id}" class="anim-item bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 rounded-2xl p-4 flex items-center justify-between gap-3 select-none cursor-pointer transition ${!u.isActive ? 'opacity-55' : ''}">
                      <div>
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(u.name)}</span>
                          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#256D49]">${Utils.escapeHtml(u.roleLabel)}</span>
                          ${!u.isActive ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Nonaktif</span>' : ''}
                        </div>
                        <div class="text-xs text-[#7A828E] mt-0.5">PIN: ${Utils.escapeHtml(u.pin)}</div>
                      </div>
                      <span class="text-[11px] font-extrabold px-3 py-1 rounded-full bg-white text-[#256D49] shrink-0">
                        ${Utils.escapeHtml(br?.code || 'CBG')}
                      </span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>

        <!-- Kolom Kanan: Daftar Cabang & Kategori Biaya Terpisah -->
        <div class="lg:col-span-5 space-y-5">
          <!-- Kartu Daftar Cabang -->
          <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-[#111315]">Daftar Cabang (${state.branches.length})</h3>
                <p class="text-xs text-[#7A828E]">Tahan klik pada kartu cabang untuk ubah atau hapus.</p>
              </div>
              <button type="button" data-open-modal="add-branch" class="tactile-btn px-4 py-2 rounded-full bg-[#111315] hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                Cabang Baru
              </button>
            </div>

            <div class="space-y-2.5">
              ${state.branches
                .map(
                  (b) => `
                  <div data-longpress-branch="${b.id}" class="anim-item bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 rounded-2xl p-4 space-y-1.5 select-none cursor-pointer transition">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-sm font-extrabold text-[#111315]">${Utils.escapeHtml(b.name)}</span>
                      <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-white text-[#256D49] shrink-0">${Utils.escapeHtml(b.code)}</span>
                    </div>
                    <div class="text-xs text-[#7A828E]">${Utils.escapeHtml(b.address)}</div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>

          <!-- Kartu Kategori Biaya Tersendiri -->
          <div class="anim-card soft-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-[#111315]">Kategori Biaya (${(state.expenseCategories || []).length})</h3>
                <p class="text-xs text-[#7A828E]">Tahan klik kategori untuk ubah atau hapus.</p>
              </div>
              <button type="button" data-open-modal="add-expense-category" class="tactile-btn btn-indigo px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                Kategori
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              ${(state.expenseCategories || [])
                .map(
                  (c) => `
                <div data-longpress-cat="${c.id}" class="anim-item px-3.5 py-2 rounded-full bg-[#F2F3F5] hover:bg-[#E8F6EE]/70 text-xs font-bold text-[#111315] select-none cursor-pointer transition">
                  ${Utils.escapeHtml(c.name)}
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <!-- Tombol Hapus Data Keuangan -->
          <div class="anim-card soft-card p-4">
            <button type="button" id="btn-clear-all-financial" class="tactile-btn w-full py-3 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center justify-center gap-2 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
              <span>Hapus Semua Transaksi, Pengeluaran & Selisih</span>
            </button>
          </div>
        </div>
      </div>
      </div>
    `;
  },

  bindEvents() {
    const { Store, Utils, App } = window.OptikCloud;

    // 3D GSAP Flip Hero <-> Grafik Omzet
    const flipCard = document.getElementById('owner-flip-card');
    if (this.justFlipped && flipCard && typeof window.gsap !== 'undefined') {
      this.justFlipped = false;
      gsap.fromTo(
        flipCard,
        { rotateY: -90, scale: 0.96, opacity: 0.7 },
        { rotateY: 0, scale: 1, opacity: 1, duration: 0.38, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }

    const triggerFlip = () => {
      if (!flipCard || typeof window.gsap === 'undefined') {
        this.isHeroFlipped = !this.isHeroFlipped;
        App.render();
        return;
      }
      gsap.to(flipCard, {
        rotateY: 90,
        scale: 0.96,
        opacity: 0.7,
        duration: 0.24,
        ease: 'power2.in',
        onComplete: () => {
          this.isHeroFlipped = !this.isHeroFlipped;
          this.justFlipped = true;
          App.render();
        },
      });
    };

    const frontHero = document.getElementById('hero-omzet-front');
    if (frontHero) {
      frontHero.addEventListener('click', triggerFlip);
    }

    const backChartCard = document.getElementById('hero-chart-back');
    if (backChartCard) {
      backChartCard.addEventListener('click', triggerFlip);
    }

    // GSAP reveal animation for branch filter bar
    const filterBar = document.getElementById('owner-branch-filter-bar');
    if (this.justRevealedFilterBar && filterBar && typeof window.gsap !== 'undefined') {
      this.justRevealedFilterBar = false;
      gsap.fromTo(
        filterBar,
        { opacity: 0, y: -14 },
        { opacity: 1, y: 0, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
      const pills = filterBar.querySelectorAll('.owner-filter-pill');
      if (pills.length) {
        gsap.fromTo(
          pills,
          { opacity: 0, scale: 0.9, y: -8 },
          { opacity: 1, scale: 1, y: 0, duration: 0.34, stagger: 0.045, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }
        );
      }
    }

    document.querySelectorAll('[data-select-branch-card]').forEach((card) => {
      card.addEventListener('click', () => {
        const targetBranchId = card.dataset.selectBranchCard;
        this.selectedChartIdx = null;
        this.showBranchFilterBar = true;
        this.justRevealedFilterBar = true;
        Store.setOwnerBranchFilter(targetBranchId);
        App.render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.querySelectorAll('[data-owner-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.dataset.ownerFilter;
        this.selectedChartIdx = null;
        if (nextFilter === 'ALL') {
          if (filterBar && typeof window.gsap !== 'undefined') {
            gsap.to(filterBar, {
              opacity: 0,
              y: -12,
              duration: 0.22,
              ease: 'power2.in',
              onComplete: () => {
                this.showBranchFilterBar = false;
                Store.setOwnerBranchFilter('ALL');
                App.render();
              },
            });
            return;
          }
          this.showBranchFilterBar = false;
        }
        Store.setOwnerBranchFilter(nextFilter);
        App.render();
      });
    });

    document.querySelectorAll('[data-chart-range]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.chartRange = btn.dataset.chartRange;
        this.selectedChartIdx = null;
        App.render();
      });
    });

    document.querySelectorAll('[data-chart-year-step]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const step = Number(btn.dataset.chartYearStep);
        const currentYear = new Date().getFullYear();
        const nextYear = Math.min(currentYear, this.chartYear + step);
        if (nextYear !== this.chartYear) {
          this.chartYear = nextYear;
          this.selectedChartIdx = null;
          App.render();
        }
      });
    });

    document.querySelectorAll('[data-chart-idx]').forEach((rect) => {
      const selectPoint = (e) => {
        e.stopPropagation();
        const nextIdx = Number(rect.dataset.chartIdx);
        if (this.selectedChartIdx !== nextIdx) {
          this.selectedChartIdx = nextIdx;
          App.render({ fromSync: true });
        }
      };
      rect.addEventListener('click', selectPoint);
    });

    // GSAP smooth line draw animation on revenue chart (supports multi-branch lines)
    const chartLines = document.querySelectorAll('.omzet-chart-line');
    if (chartLines.length && typeof window.gsap !== 'undefined') {
      chartLines.forEach((line, idx) => {
        const len = line.getTotalLength ? line.getTotalLength() : 0;
        if (len > 0) {
          gsap.fromTo(
            line,
            { strokeDasharray: len, strokeDashoffset: len },
            { strokeDashoffset: 0, duration: 0.72, delay: idx * 0.06, ease: 'power2.out' }
          );
        }
      });
    }

    document.querySelectorAll('[data-owner-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.ownerTab;
        App.render();
      });
    });

    document.querySelectorAll('[data-ack-handover]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = Store.acknowledgeHandover(btn.dataset.ackHandover);
        if (res.ok) {
          Utils.showToast('Selisih serah terima kas ditandai sudah diperiksa.', 'info');
          App.render();
        }
      });
    });

    document.querySelectorAll('[data-owner-tx-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.txTypeFilter = btn.dataset.ownerTxFilter;
        App.render({ fromSync: true });
      });
    });

    // In-place search for Rincian Pemasukan & Pengeluaran
    const ownerTxSearchInput = document.getElementById('owner-tx-search-input');
    const clearOwnerTxSearch = document.getElementById('btn-clear-owner-tx-search');
    const applyOwnerTxSearch = (rawQuery) => {
      this.txSearchQuery = rawQuery;
      const q = rawQuery.trim().toLowerCase();
      if (clearOwnerTxSearch) clearOwnerTxSearch.classList.toggle('hidden', !rawQuery);
      const items = document.querySelectorAll('[data-owner-tx-search]');
      if (!items.length) return;
      let visibleCount = 0;
      items.forEach((el) => {
        const match = !q || (el.dataset.ownerTxSearch || '').includes(q);
        el.classList.toggle('hidden', !match);
        if (match) visibleCount += 1;
      });
      const emptyEl = document.getElementById('owner-tx-search-empty');
      if (emptyEl) emptyEl.classList.toggle('hidden', visibleCount > 0);
    };

    if (ownerTxSearchInput) {
      ownerTxSearchInput.addEventListener('input', (e) => {
        applyOwnerTxSearch(e.target.value);
      });
    }
    if (clearOwnerTxSearch) {
      clearOwnerTxSearch.addEventListener('click', () => {
        if (ownerTxSearchInput) {
          ownerTxSearchInput.value = '';
          ownerTxSearchInput.focus();
        }
        applyOwnerTxSearch('');
      });
    }

    // Owner Cashflow Tab Controls
    document.querySelectorAll('[data-owner-tx-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.ownerTxMode;
        if (this.ownerTxMode !== nextMode) {
          this.ownerTxMode = nextMode;
          App.render({ fromSync: true });
        }
      });
    });

    document.querySelectorAll('[data-owner-cash-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ownerCashFilter = btn.dataset.ownerCashFilter;
        App.render({ fromSync: true });
      });
    });

    document.querySelectorAll('[data-owner-month-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ownerCashMonth = btn.dataset.ownerMonthSelect;
        App.render({ fromSync: true });
      });
    });

    document.querySelectorAll('[data-owner-month-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ownerCashMonth = btn.dataset.ownerMonthPick;
        this.activeTab = 'owner_cash';
        App.render();
      });
    });

    document.querySelectorAll('[data-owner-month-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const step = Number(btn.dataset.ownerMonthStep);
        const now = new Date();
        const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const activeKey = this.ownerCashMonth && this.ownerCashMonth !== 'ALL' ? this.ownerCashMonth : curKey;
        const [yr, mo] = activeKey.split('-').map(Number);
        const nextDate = new Date(yr, mo - 1 + step, 1);
        const nextKey = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
        if (nextKey <= curKey) {
          this.ownerCashMonth = nextKey;
          App.render({ fromSync: true });
        }
      });
    });

    const ownerCashForm = document.getElementById('owner-cash-form');
    if (ownerCashForm) {
      const amtEl = document.getElementById('owner-tx-amount');
      const catEl = document.getElementById('owner-tx-category');
      const branchEl = document.getElementById('owner-tx-branch');
      const customWrap = document.getElementById('owner-tx-custom-cat-wrap');
      const customInput = document.getElementById('owner-tx-custom-cat');
      const maxBadgeEl = document.getElementById('owner-exp-max-badge');
      const warnEl = document.getElementById('owner-exp-limit-warning');
      const submitBtn = document.getElementById('btn-submit-owner-tx');
      const isExpenseMode = this.ownerTxMode === 'EXPENSE';

      const getOwnerMaxCash = () => {
        if (!isExpenseMode) return Infinity;
        const targetScope = branchEl ? branchEl.value : 'OWNER';
        return Store.getAvailableCashForExpense(targetScope);
      };

      const syncOwnerExpenseLimitUI = () => {
        if (!isExpenseMode) return;
        const maxCash = getOwnerMaxCash();
        if (maxBadgeEl) {
          maxBadgeEl.textContent = `Maks: ${Utils.formatRupiah(maxCash)}`;
          maxBadgeEl.className = `shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
            maxCash > 0 ? 'bg-[#E8F6EE] text-[#256D49]' : 'bg-rose-50 text-rose-600'
          }`;
        }
        if (amtEl) {
          amtEl.disabled = maxCash <= 0;
          amtEl.placeholder = maxCash > 0 ? '500.000' : 'Kas kosong (Rp 0)';
        }
        if (submitBtn) submitBtn.disabled = maxCash <= 0;
        if (warnEl) {
          if (maxCash <= 0) {
            warnEl.textContent = 'Kas tersedia Rp 0. Tidak dapat mencatat pengeluaran.';
            warnEl.classList.remove('hidden');
          } else {
            warnEl.classList.add('hidden');
          }
        }
      };

      const clampOwnerAmount = (rawVal) => {
        if (!amtEl) return 0;
        const parsed = Utils.parseMoney(rawVal);
        if (!isExpenseMode) {
          amtEl.value = Utils.formatMoneyInput(parsed);
          return parsed;
        }
        const maxCash = getOwnerMaxCash();
        if (parsed > maxCash) {
          amtEl.value = maxCash > 0 ? Utils.formatMoneyInput(maxCash) : '';
          if (warnEl) {
            warnEl.textContent = `Nominal tidak boleh melebihi kas tersedia (${Utils.formatRupiah(maxCash)}).`;
            warnEl.classList.remove('hidden');
          }
          window.OptikCloud.Motion?.shakeElement(amtEl);
          return maxCash;
        }
        amtEl.value = Utils.formatMoneyInput(parsed);
        if (warnEl && maxCash > 0) warnEl.classList.add('hidden');
        return parsed;
      };

      if (branchEl && isExpenseMode) {
        branchEl.addEventListener('change', () => {
          syncOwnerExpenseLimitUI();
          if (amtEl && amtEl.value) clampOwnerAmount(amtEl.value);
        });
      }

      if (amtEl) {
        amtEl.addEventListener('input', () => {
          clampOwnerAmount(amtEl.value);
        });
      }

      document.querySelectorAll('[data-add-owner-amt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!amtEl) return;
          if (isExpenseMode && getOwnerMaxCash() <= 0) return;
          const next = Utils.parseMoney(amtEl.value) + Number(btn.dataset.addOwnerAmt);
          clampOwnerAmount(next);
          window.OptikCloud.Motion?.pulseElement(amtEl);
        });
      });

      const resetAmtBtn = document.getElementById('btn-reset-owner-tx');
      if (resetAmtBtn && amtEl) {
        resetAmtBtn.addEventListener('click', () => {
          amtEl.value = '';
          if (warnEl && (!isExpenseMode || getOwnerMaxCash() > 0)) warnEl.classList.add('hidden');
          amtEl.focus();
        });
      }

      if (catEl && customWrap) {
        const syncCustom = () => {
          const isCustom = catEl.value === 'Custom';
          customWrap.classList.toggle('hidden', !isCustom);
          if (customInput) customInput.required = isCustom;
        };
        catEl.addEventListener('change', syncCustom);
        syncCustom();
      }

      ownerCashForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const selCat = catEl ? catEl.value : '';
        const customCat = (customInput?.value || '').trim();
        if (selCat === 'Custom' && !customCat) {
          Utils.showToast('Tulis nama kategori custom terlebih dahulu.', 'error');
          return;
        }
        const res = Store.addOwnerTransaction({
          type: this.ownerTxMode,
          targetBranchId: document.getElementById('owner-tx-branch')?.value || 'OWNER',
          paymentMethod: document.getElementById('owner-tx-method')?.value || 'Tunai',
          category: selCat === 'Custom' ? customCat : selCat,
          totalAmount: Utils.parseMoney(amtEl?.value),
          notes: document.getElementById('owner-tx-notes')?.value || '',
        });
        if (res.ok) {
          Utils.showToast(
            this.ownerTxMode === 'EXPENSE'
              ? 'Pengeluaran Owner berhasil dicatat.'
              : 'Pemasukan Owner berhasil dicatat.'
          );
          App.render();
        } else {
          Utils.showToast(res.error, 'error');
        }
      });
    }

    // Long-press (500ms) pada transaksi untuk membuka menu Ubah / Hapus
    document.querySelectorAll('[data-longpress-tx]').forEach((row) => {
      let pressTimer = null;
      let startX = 0;
      let startY = 0;

      const cancelPress = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
        if (typeof window.gsap !== 'undefined') {
          gsap.to(row, { scale: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform' });
        }
      };

      row.addEventListener('contextmenu', (e) => e.preventDefault());

      row.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        startX = e.clientX;
        startY = e.clientY;
        if (typeof window.gsap !== 'undefined') {
          gsap.to(row, { scale: 0.97, duration: 0.42, ease: 'power2.out' });
        }
        pressTimer = setTimeout(() => {
          pressTimer = null;
          if (navigator.vibrate) navigator.vibrate(18);
          if (typeof window.gsap !== 'undefined') {
            gsap.to(row, { scale: 1, duration: 0.18, clearProps: 'transform' });
          }
          App.openModal('tx-actions', { txId: row.dataset.longpressTx });
        }, 500);
      });

      row.addEventListener('pointermove', (e) => {
        if (!pressTimer) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) {
          cancelPress();
        }
      });

      row.addEventListener('pointerup', cancelPress);
      row.addEventListener('pointercancel', cancelPress);
      row.addEventListener('pointerleave', cancelPress);
    });

    document.querySelectorAll('[data-review-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = Store.reviewExpense(btn.dataset.reviewExp, btn.dataset.decision);
        if (res.ok) {
          Utils.showToast(
            btn.dataset.decision === 'APPROVE' ? 'Pengeluaran besar disetujui.' : 'Pengeluaran besar ditolak.',
            btn.dataset.decision === 'APPROVE' ? 'success' : 'info'
          );
          App.render();
        }
      });
    });

    // Long-press (500ms) pada kotak Selisih Kas untuk mengubah akumulasi selisih kas cabang
    document.querySelectorAll('[data-longpress-branch-var]').forEach((box) => {
      let pressTimer = null;
      let startX = 0;
      let startY = 0;
      let triggered = false;

      const cancelPress = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
        if (typeof window.gsap !== 'undefined') {
          gsap.to(box, { scale: 1, duration: 0.24, ease: 'power3.out', clearProps: 'transform' });
        }
      };

      box.addEventListener('contextmenu', (e) => e.preventDefault());

      box.addEventListener('click', (e) => {
        if (triggered) {
          e.stopPropagation();
          triggered = false;
        }
      });

      box.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        e.stopPropagation();
        triggered = false;
        startX = e.clientX;
        startY = e.clientY;
        if (typeof window.gsap !== 'undefined') {
          gsap.to(box, { scale: 0.96, duration: 0.42, ease: 'power2.out' });
        }
        pressTimer = setTimeout(() => {
          pressTimer = null;
          triggered = true;
          if (navigator.vibrate) navigator.vibrate(18);
          if (typeof window.gsap !== 'undefined') {
            gsap.to(box, { scale: 1, duration: 0.2, clearProps: 'transform' });
          }
          App.openModal('audit-shift', { branchId: box.dataset.longpressBranchVar });
        }, 500);
      });

      box.addEventListener('pointermove', (e) => {
        if (!pressTimer) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) {
          cancelPress();
        }
      });

      box.addEventListener('pointerup', cancelPress);
      box.addEventListener('pointercancel', cancelPress);
      box.addEventListener('pointerleave', cancelPress);
    });

    document.querySelectorAll('[data-audit-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.openModal('audit-shift', { shiftId: btn.dataset.auditShift });
      });
    });

    document.querySelectorAll('[data-delete-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sh = Store.getState().shifts.find((s) => s.id === btn.dataset.deleteShift);
        if (!sh) return;
        const branch = Store.getBranchById(sh.branchId);
        App.openModal('confirm-delete', {
          kind: 'shift',
          id: sh.id,
          label: `riwayat audit shift ${branch?.name || 'Cabang'} (${sh.staffName} • ${Utils.formatDateTime(sh.openedAt)})`,
        });
      });
    });

    const clearFinBtn = document.getElementById('btn-clear-all-financial');
    if (clearFinBtn) {
      clearFinBtn.addEventListener('click', () => {
        App.openModal('confirm-delete', {
          kind: 'clear-financial',
          label: 'seluruh data transaksi, pengeluaran, riwayat shift, dan selisih kas di semua cabang (akun & cabang tetap aman)',
        });
      });
    }

    // Helper long-press (500ms) seragam untuk Owner, Staf, dan Cabang
    const bindLongPress = (selector, attrKey, onTrigger) => {
      document.querySelectorAll(selector).forEach((el) => {
        let pressTimer = null;
        let startX = 0;
        let startY = 0;

        const cancelPress = () => {
          if (pressTimer) {
            clearTimeout(pressTimer);
            pressTimer = null;
          }
          if (typeof window.gsap !== 'undefined') {
            gsap.to(el, { scale: 1, duration: 0.22, ease: 'power3.out', clearProps: 'transform' });
          }
        };

        el.addEventListener('contextmenu', (e) => e.preventDefault());
        el.addEventListener('pointerdown', (e) => {
          if (e.button && e.button !== 0) return;
          startX = e.clientX;
          startY = e.clientY;
          if (typeof window.gsap !== 'undefined') {
            gsap.to(el, { scale: 0.97, duration: 0.42, ease: 'power2.out' });
          }
          pressTimer = setTimeout(() => {
            pressTimer = null;
            if (navigator.vibrate) navigator.vibrate(18);
            if (typeof window.gsap !== 'undefined') {
              gsap.to(el, { scale: 1, duration: 0.18, clearProps: 'transform' });
            }
            onTrigger(el.dataset[attrKey]);
          }, 500);
        });
        el.addEventListener('pointermove', (e) => {
          if (!pressTimer) return;
          if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) cancelPress();
        });
        el.addEventListener('pointerup', cancelPress);
        el.addEventListener('pointercancel', cancelPress);
        el.addEventListener('pointerleave', cancelPress);
      });
    };

    bindLongPress('[data-longpress-owner]', 'longpressOwner', (userId) => {
      App.openModal('owner-actions', { userId });
    });

    bindLongPress('[data-longpress-staff]', 'longpressStaff', (userId) => {
      App.openModal('staff-actions', { userId });
    });

    bindLongPress('[data-longpress-branch]', 'longpressBranch', (branchId) => {
      App.openModal('branch-actions', { branchId });
    });

    bindLongPress('[data-longpress-cat]', 'longpressCat', (catId) => {
      App.openModal('category-actions', { catId });
    });
  },
};
