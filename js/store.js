window.OptikCloud = window.OptikCloud || {};

(function () {
  const STORAGE_KEY = 'optikcloud_state_v2';
  const { Utils, SeedData } = window.OptikCloud;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.branches) && Array.isArray(parsed.users)) {
          // Migrasi otomatis label lama ke Owner 1, Owner 2, dst.
          let ownerIdx = 0;
          parsed.users.forEach((u) => {
            if (u.role === 'owner_mitra') {
              ownerIdx += 1;
              if (u.roleLabel === 'Owner') u.roleLabel = 'Owner 1';
              else if (u.roleLabel === 'Mitra Usaha') u.roleLabel = 'Owner 2';
              else if (!u.roleLabel) u.roleLabel = `Owner ${ownerIdx}`;
            }
          });
          // Bersihkan seluruh transaksi, pengeluaran, shift, rekap bulanan & selisih (pertahankan cabang & akun pengguna)
          if (!parsed.clearedFinancialsV4) {
            parsed.transactions = [];
            parsed.shifts = [];
            parsed.auditLogs = [];
            parsed.ownerMonthlyReports = [];
            parsed.clearedFinancialsV4 = true;
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            } catch (e) {}
          }
          if (!Array.isArray(parsed.expenseCategories) || parsed.expenseCategories.length === 0) {
            parsed.expenseCategories = SeedData().expenseCategories;
          }
          if (!Array.isArray(parsed.ownerMonthlyReports)) {
            parsed.ownerMonthlyReports = [];
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal memuat state dari localStorage, menggunakan seed data.', e);
    }
    const seed = SeedData();
    return {
      ...seed,
      clearedFinancialsV4: true,
      sessionUserId: null,
      ownerBranchFilter: 'ALL',
    };
  }

  let state = loadState();
  const listeners = [];
  let cacheWriteTimer = null;

  function persistLocalCache() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Gagal menyimpan state:', e);
    }
  }

  function scheduleLocalCachePersist() {
    if (cacheWriteTimer) clearTimeout(cacheWriteTimer);
    cacheWriteTimer = setTimeout(() => {
      cacheWriteTimer = null;
      persistLocalCache();
    }, 120);
  }

  function getMonthKeyFromIso(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(monthKey) {
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const parts = String(monthKey || '').split('-');
    if (parts.length !== 2) return monthKey || '-';
    const yr = Number(parts[0]);
    const mo = Number(parts[1]);
    return `${months[mo - 1] || parts[1]} ${yr}`;
  }

  function buildOwnerCashflowEntries() {
    const isSetorTunai = (cat) => {
      const norm = String(cat || '').trim().toLowerCase();
      return norm.includes('setor tunai') || norm.includes('stor tunai');
    };

    const entries = [];
    (state.transactions || []).forEach((t) => {
      const isDirectOwner = t.branchId === 'OWNER' || Boolean(t.isOwnerTx);

      if (isDirectOwner) {
        const amt =
          t.type === 'INCOME'
            ? (Number(t.paidAmount) || 0) + (Number(t.settlementAmount) || 0)
            : Number(t.totalAmount) || 0;

        if (t.type === 'INCOME') {
          entries.push({
            txId: t.id,
            type: 'INCOME',
            amount: amt,
            paymentMethod: t.paymentMethod || 'Tunai',
            category: t.category || t.customerName || 'Pemasukan Owner',
            notes: t.notes || '',
            branchId: t.branchId,
            createdBy: t.createdBy,
            createdAt: t.createdAt,
            monthKey: getMonthKeyFromIso(t.createdAt),
            source: 'OWNER',
          });
        } else if (t.type === 'EXPENSE' && t.approvalStatus === 'COMPLETED') {
          entries.push({
            txId: t.id,
            type: 'EXPENSE',
            amount: amt,
            paymentMethod: t.paymentMethod || 'Tunai',
            category: t.category || 'Pengeluaran Owner',
            notes: t.notes || '',
            branchId: t.branchId,
            createdBy: t.createdBy,
            createdAt: t.createdAt,
            monthKey: getMonthKeyFromIso(t.createdAt),
            source: 'OWNER',
          });
        }
        return;
      }

      if (t.type === 'INCOME') {
        const settledAmt = Number(t.settlementAmount) || 0;
        const initialPaid =
          settledAmt > 0
            ? Math.max(0, (Number(t.paidAmount) || 0) - settledAmt)
            : Number(t.paidAmount) || 0;

        if (initialPaid > 0 && t.paymentMethod && t.paymentMethod !== 'Tunai') {
          entries.push({
            txId: t.id,
            type: 'INCOME',
            amount: initialPaid,
            paymentMethod: t.paymentMethod,
            category: `${t.paymentMethod} Cabang • Nota ${t.customerName || t.orderCode}`,
            notes: t.notes || '',
            branchId: t.branchId,
            createdBy: t.createdBy,
            createdAt: t.createdAt,
            monthKey: getMonthKeyFromIso(t.createdAt),
            source: 'AUTO_NONCASH',
          });
        }

        if (settledAmt > 0 && t.settlementMethod && t.settlementMethod !== 'Tunai') {
          const ts = t.settledAt || t.createdAt;
          entries.push({
            txId: t.id,
            type: 'INCOME',
            amount: settledAmt,
            paymentMethod: t.settlementMethod,
            category: `Pelunasan ${t.settlementMethod} • Nota ${t.customerName || t.orderCode}`,
            notes: t.notes || '',
            branchId: t.branchId,
            createdBy: t.settledBy || t.createdBy,
            createdAt: ts,
            monthKey: getMonthKeyFromIso(ts),
            source: 'AUTO_NONCASH',
          });
        }
        return;
      }

      if (t.type === 'EXPENSE' && t.approvalStatus === 'COMPLETED' && isSetorTunai(t.category)) {
        const amt = Number(t.totalAmount) || Number(t.paidAmount) || 0;
        if (amt > 0) {
          entries.push({
            txId: t.id,
            type: 'INCOME',
            amount: amt,
            paymentMethod: t.paymentMethod || 'Tunai',
            category: 'Setor Tunai Cabang',
            notes: t.notes || '',
            branchId: t.branchId,
            createdBy: t.createdBy,
            createdAt: t.createdAt,
            monthKey: getMonthKeyFromIso(t.createdAt),
            source: 'AUTO_SETOR',
          });
        }
      }
    });

    entries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return entries;
  }

  function rebuildOwnerMonthlyReports() {
    const entries = buildOwnerCashflowEntries();
    const map = {};

    entries.forEach((e) => {
      if (!e.monthKey) return;
      if (!map[e.monthKey]) {
        const [yr, mo] = e.monthKey.split('-').map(Number);
        map[e.monthKey] = {
          id: `omr-${e.monthKey}`,
          monthKey: e.monthKey,
          year: yr,
          month: mo,
          label: formatMonthLabel(e.monthKey),
          totalIncome: 0,
          totalExpense: 0,
          netBalance: 0,
          cashBalance: 0,
          nonCashBalance: 0,
        };
      }
      const rec = map[e.monthKey];
      const isCash = (e.paymentMethod || 'Tunai') === 'Tunai';
      if (e.type === 'INCOME') {
        rec.totalIncome += e.amount;
        if (isCash) rec.cashBalance += e.amount;
        else rec.nonCashBalance += e.amount;
      } else {
        rec.totalExpense += e.amount;
        if (isCash) rec.cashBalance -= e.amount;
        else rec.nonCashBalance -= e.amount;
      }
      rec.netBalance = rec.totalIncome - rec.totalExpense;
    });

    state.ownerMonthlyReports = Object.values(map).sort((a, b) =>
      String(b.monthKey).localeCompare(String(a.monthKey))
    );
  }

  function saveState(skipCloudSync = false, deferLocalCache = false) {
    if (!skipCloudSync) {
      rebuildOwnerMonthlyReports();
    }
    if (deferLocalCache) {
      scheduleLocalCachePersist();
    } else {
      if (cacheWriteTimer) {
        clearTimeout(cacheWriteTimer);
        cacheWriteTimer = null;
      }
      persistLocalCache();
    }
    if (!skipCloudSync && window.OptikCloud.FirebaseSync) {
      window.OptikCloud.FirebaseSync.pushDiff(state);
    }
    listeners.forEach((fn) => fn(state));
  }

  window.OptikCloud.Store = {
    subscribe(fn) {
      listeners.push(fn);
    },

    applyRemoteCollection(collectionName, items) {
      if (!Array.isArray(items)) return;
      state[collectionName] = items;
      if (collectionName === 'transactions') {
        rebuildOwnerMonthlyReports();
      }
      saveState(true, true);
    },

    getState() {
      return state;
    },

    clearAllFinancialData() {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat menghapus seluruh data keuangan.' };
      }
      state.transactions = [];
      state.shifts = [];
      state.auditLogs = [];
      state.ownerMonthlyReports = [];
      saveState();
      return { ok: true };
    },

    resetDemoData() {
      const seed = SeedData();
      state = {
        ...seed,
        sessionUserId: null,
        ownerBranchFilter: 'ALL',
      };
      saveState();
    },

    getCurrentUser() {
      if (!state.sessionUserId) return null;
      return state.users.find((u) => u.id === state.sessionUserId && u.isActive) || null;
    },

    login(identifier, pin) {
      const normalized = String(identifier || '').trim().toLowerCase();
      const user = state.users.find(
        (u) =>
          (u.name.trim().toLowerCase() === normalized ||
            (u.email && u.email.toLowerCase() === normalized)) &&
          u.pin === String(pin || '').trim()
      );
      if (!user) {
        return { ok: false, error: 'Nama atau PIN 6 digit tidak sesuai.' };
      }
      if (!user.isActive) {
        return { ok: false, error: 'Akun ini telah dinonaktifkan oleh Owner/Mitra.' };
      }
      if (user.role === 'staf_cabang') {
        const branch = state.branches.find((b) => b.id === user.branchId);
        if (!branch || !branch.isActive) {
          return { ok: false, error: 'Cabang yang ditugaskan sedang tidak aktif.' };
        }
      }
      state.sessionUserId = user.id;
      saveState(true);
      return { ok: true, user };
    },

    logout() {
      state.sessionUserId = null;
      saveState(true);
    },

    getBranchById(branchId) {
      return state.branches.find((b) => b.id === branchId) || null;
    },

    getActiveShift(branchId, staffId = null) {
      if (staffId) {
        return state.shifts.find((s) => s.branchId === branchId && s.staffId === staffId && s.status === 'OPEN') || null;
      }
      const openList = state.shifts
        .filter((s) => s.branchId === branchId && s.status === 'OPEN')
        .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));
      return openList[0] || null;
    },

    getLatestShift(branchId) {
      const list = state.shifts
        .filter((s) => s.branchId === branchId)
        .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));
      return list[0] || null;
    },

    // Hitung metrik keuangan untuk satu shift tertentu
    getShiftMetrics(shiftId) {
      const shift = state.shifts.find((s) => s.id === shiftId);
      if (!shift) return { cashIn: 0, nonCashIn: 0, cashOut: 0, expectedCash: 0, totalOmzet: 0 };

      const txs = state.transactions.filter((t) => t.shiftId === shiftId);
      let cashIn = 0;
      let nonCashIn = 0;
      let cashOut = 0;

      txs.forEach((t) => {
        if (t.type === 'INCOME') {
          const paid = Number(t.paidAmount) || 0;
          if (t.paymentMethod === 'Tunai') cashIn += paid;
          else nonCashIn += paid;

          // Jika ada pelunasan DP di shift ini
          if (t.settlementMethod && t.settlementShiftId === shiftId) {
            const settled = Number(t.settlementAmount) || 0;
            if (t.settlementMethod === 'Tunai') cashIn += settled;
            else nonCashIn += settled;
          }
        } else if (t.type === 'EXPENSE' && t.approvalStatus === 'COMPLETED') {
          if (t.paymentMethod === 'Tunai') cashOut += Number(t.paidAmount) || 0;
        }
      });

      const expectedCash = Number(shift.openingCash) + cashIn - cashOut;
      return {
        cashIn,
        nonCashIn,
        cashOut,
        expectedCash,
        totalOmzet: cashIn + nonCashIn,
      };
    },

    // Hitung metrik gabungan per cabang (untuk dashboard Owner & perbandingan)
    getBranchSummary(branchId) {
      const branch = this.getBranchById(branchId);
      const activeShift = this.getActiveShift(branchId);
      const latestShift = this.getLatestShift(branchId);
      const branchTxs = state.transactions.filter((t) => t.branchId === branchId);

      let omzet = 0;
      let qrisTransfer = 0;
      let totalExpenses = 0;
      let pendingApprovals = 0;
      let unpaidDpCount = 0;
      let unpaidDpRemaining = 0;

      branchTxs.forEach((t) => {
        if (t.type === 'INCOME') {
          const paid = Number(t.paidAmount) || 0;
          const settled = Number(t.settlementAmount) || 0;
          omzet += paid + settled;

          if (t.paymentMethod !== 'Tunai') qrisTransfer += paid;
          if (t.settlementMethod && t.settlementMethod !== 'Tunai') qrisTransfer += settled;

          if (t.paymentStatus === 'DP / Uang Muka') {
            const rem = Math.max(0, (Number(t.totalAmount) || 0) - paid - settled);
            if (rem > 0) {
              unpaidDpCount += 1;
              unpaidDpRemaining += rem;
            }
          }
        } else if (t.type === 'EXPENSE') {
          if (t.approvalStatus === 'COMPLETED') {
            totalExpenses += Number(t.paidAmount) || 0;
          } else if (t.approvalStatus === 'PENDING_APPROVAL') {
            pendingApprovals += 1;
          }
        }
      });

      let cashInDrawer = 0;
      if (activeShift) {
        cashInDrawer = this.getShiftMetrics(activeShift.id).expectedCash;
      } else if (latestShift) {
        cashInDrawer = Number(latestShift.actualCash ?? latestShift.expectedCash ?? 0);
      }

      const branchShifts = state.shifts.filter((s) => s.branchId === branchId && s.status !== 'OPEN');
      const totalVariance = branchShifts.reduce((acc, s) => acc + (Number(s.variance) || 0), 0);

      return {
        branch,
        isOpen: Boolean(activeShift),
        activeShift,
        latestShift,
        omzet,
        cashInDrawer,
        qrisTransfer,
        totalExpenses,
        totalVariance,
        pendingApprovals,
        unpaidDpCount,
        unpaidDpRemaining,
      };
    },

    // Hitung deret waktu omzet & pengeluaran untuk grafik (1W, 1M, 3M, 6M, 1Y)
    getRevenueSeries(branchFilter = 'ALL', range = '1W', selectedYear = new Date().getFullYear()) {
      const now = new Date();
      const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

      const buckets = [];
      if (range === '1W') {
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
          const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
          buckets.push({
            label: dayNames[d.getDay()],
            subLabel: `${d.getDate()} ${monthNames[d.getMonth()]}`,
            start: d.getTime(),
            end: next.getTime(),
            income: 0,
            expense: 0,
          });
        }
      } else if (range === '1M') {
        for (let i = 3; i >= 0; i--) {
          const endD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7 + 1);
          const startD = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate() - 7);
          buckets.push({
            label: `Mgg ${4 - i}`,
            subLabel: `${startD.getDate()} ${monthNames[startD.getMonth()]}`,
            start: startD.getTime(),
            end: endD.getTime(),
            income: 0,
            expense: 0,
          });
        }
      } else if (range === '1Y') {
        const yr = Number(selectedYear) || now.getFullYear();
        for (let m = 0; m < 12; m++) {
          const startD = new Date(yr, m, 1);
          const endD = new Date(yr, m + 1, 1);
          buckets.push({
            label: monthNames[m],
            subLabel: `${monthNames[m]} ${yr}`,
            start: startD.getTime(),
            end: endD.getTime(),
            income: 0,
            expense: 0,
          });
        }
      } else {
        const months = range === '3M' ? 3 : 6;
        for (let i = months - 1; i >= 0; i--) {
          const startD = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const endD = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
          buckets.push({
            label: monthNames[startD.getMonth()],
            subLabel: `${monthNames[startD.getMonth()]} ${startD.getFullYear()}`,
            start: startD.getTime(),
            end: endD.getTime(),
            income: 0,
            expense: 0,
          });
        }
      }

      const relevantTxs = state.transactions.filter(
        (t) =>
          (branchFilter === 'ALL' && t.branchId !== 'OWNER') ||
          t.branchId === branchFilter
      );

      relevantTxs.forEach((t) => {
        const ts = new Date(t.createdAt).getTime();
        const bucket = buckets.find((b) => ts >= b.start && ts < b.end);
        if (!bucket) return;

        if (t.type === 'INCOME') {
          bucket.income += (Number(t.paidAmount) || 0) + (Number(t.settlementAmount) || 0);
        } else if (t.type === 'EXPENSE' && t.approvalStatus === 'COMPLETED') {
          bucket.expense += Number(t.paidAmount) || 0;
        }
      });

      const totalIncome = buckets.reduce((acc, b) => acc + b.income, 0);
      const totalExpense = buckets.reduce((acc, b) => acc + b.expense, 0);
      const maxVal = Math.max(100000, ...buckets.map((b) => b.income));

      return { buckets, totalIncome, totalExpense, maxVal };
    },

    openShift({ openingCash, checklist = {} }) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'staf_cabang') {
        return { ok: false, error: 'Hanya staf cabang yang dapat membuka shift.' };
      }
      if (this.getActiveShift(user.branchId, user.id)) {
        return { ok: false, error: 'Shift Anda di cabang ini sudah dalam status BUKA.' };
      }
      const cash = Number(openingCash);
      if (isNaN(cash) || cash < 0) {
        return { ok: false, error: 'Awal laci kasir harus berupa angka valid (>= 0).' };
      }

      const lastClosed = state.shifts
        .filter((s) => s.branchId === user.branchId && s.status !== 'OPEN')
        .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt))[0];
      const prevClosingCash = lastClosed ? Number(lastClosed.actualCash ?? lastClosed.expectedCash ?? 0) : null;
      const openingVariance = prevClosingCash !== null ? cash - prevClosingCash : 0;

      const newShift = {
        id: Utils.generateId('shf'),
        branchId: user.branchId,
        staffId: user.id,
        staffName: user.name,
        openedAt: new Date().toISOString(),
        openingCash: cash,
        prevClosingCash,
        openingVariance,
        handoverAudited: false,
        checklist,
        closedAt: null,
        expectedCash: null,
        actualCash: null,
        variance: null,
        closingReason: '',
        status: 'OPEN',
      };
      state.shifts.unshift(newShift);
      saveState();
      return { ok: true, shift: newShift };
    },

    closeShift({ actualCash, closingReason }) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'staf_cabang') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const shift = this.getActiveShift(user.branchId, user.id);
      if (!shift) {
        return { ok: false, error: 'Tidak ada shift aktif untuk ditutup.' };
      }
      const actual = Number(actualCash);
      if (isNaN(actual) || actual < 0) {
        return { ok: false, error: 'Nominal fisik uang tunai tidak valid.' };
      }

      const metrics = this.getShiftMetrics(shift.id);
      const variance = actual - metrics.expectedCash;
      if (variance !== 0 && !String(closingReason || '').trim()) {
        return { ok: false, error: 'Alasan selisih kas wajib diisi karena terdapat selisih.' };
      }

      shift.closedAt = new Date().toISOString();
      shift.expectedCash = metrics.expectedCash;
      shift.actualCash = actual;
      shift.variance = variance;
      shift.closingReason = String(closingReason || '').trim();
      shift.status = 'CLOSED';

      // Shift Lock: Kunci seluruh transaksi pada shift ini
      state.transactions.forEach((tx) => {
        if (tx.shiftId === shift.id) {
          tx.isLocked = true;
        }
      });

      saveState();
      return { ok: true, shift };
    },

    addTransaction(payload) {
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: 'Sesi berakhir.' };

      const targetBranchId = user.role === 'staf_cabang' ? user.branchId : payload.branchId;
      const activeShift = this.getActiveShift(targetBranchId, user.role === 'staf_cabang' ? user.id : null);
      if (!activeShift) {
        return { ok: false, error: 'Toko berstatus TUTUP. Lakukan Absen Buka terlebih dahulu.' };
      }

      const branch = this.getBranchById(targetBranchId);
      const isExpense = payload.type === 'EXPENSE';
      const totalAmount = Number(payload.totalAmount);
      const paidAmount = isExpense
        ? totalAmount
        : payload.paymentStatus === 'Lunas'
        ? totalAmount
        : Number(payload.paidAmount);

      if (isNaN(totalAmount) || totalAmount <= 0) {
        return { ok: false, error: 'Nominal transaksi harus lebih dari 0.' };
      }
      if (isExpense) {
        const availableCash = this.getAvailableCashForExpense(targetBranchId, null, user.role === 'staf_cabang' ? user.id : null);
        if (totalAmount > availableCash) {
          return {
            ok: false,
            error: `Pengeluaran melebihi kas cabang yang tersedia (${Utils.formatRupiah(availableCash)}).`,
          };
        }
      }
      if (!isExpense && (isNaN(paidAmount) || paidAmount <= 0 || paidAmount > totalAmount)) {
        return { ok: false, error: 'Nominal DP harus antara Rp 1 dan total harga.' };
      }

      const approvalStatus = 'COMPLETED';

      const orderCount = state.transactions.filter((t) => t.branchId === targetBranchId).length + 1;
      const orderCode = `OPT-${branch?.code || 'CBG'}-${String(orderCount).padStart(3, '0')}`;

      const tx = {
        id: Utils.generateId('tx'),
        orderCode,
        shiftId: activeShift.id,
        branchId: targetBranchId,
        type: payload.type,
        category: payload.category || (isExpense ? 'Lainnya' : 'Penjualan Optik'),
        customerName: String(payload.customerName || '').trim() || (isExpense ? 'Operasional Cabang' : orderCode),
        customerPhone: String(payload.customerPhone || '').trim(),
        paymentMethod: payload.paymentMethod,
        paymentStatus: isExpense ? 'Lunas' : payload.paymentStatus,
        totalAmount,
        paidAmount,
        rx: payload.rx || null,
        lensStatus: isExpense ? null : payload.lensStatus || 'Menunggu Lab',
        approvalStatus,
        notes: String(payload.notes || '').trim(),
        createdBy: user.name,
        createdAt: new Date().toISOString(),
        isLocked: false,
      };

      state.transactions.unshift(tx);
      saveState();
      return { ok: true, tx };
    },

    getOwnerCashflowSummary(monthKey = 'ALL') {
      const allEntries = buildOwnerCashflowEntries();
      const entries =
        monthKey && monthKey !== 'ALL'
          ? allEntries.filter((e) => e.monthKey === monthKey)
          : allEntries;

      let totalIncome = 0;
      let totalExpense = 0;
      let autoNonCashIncome = 0;
      let autoSetorIncome = 0;
      let cashBalance = 0;
      let nonCashBalance = 0;

      entries.forEach((e) => {
        const isCash = (e.paymentMethod || 'Tunai') === 'Tunai';
        if (e.type === 'INCOME') {
          totalIncome += e.amount;
          if (e.source === 'AUTO_NONCASH') autoNonCashIncome += e.amount;
          if (e.source === 'AUTO_SETOR') autoSetorIncome += e.amount;
          if (isCash) cashBalance += e.amount;
          else nonCashBalance += e.amount;
        } else {
          totalExpense += e.amount;
          if (isCash) cashBalance -= e.amount;
          else nonCashBalance -= e.amount;
        }
      });

      return {
        transactions: entries,
        totalIncome,
        totalExpense,
        autoNonCashIncome,
        autoSetorIncome,
        netBalance: totalIncome - totalExpense,
        cashBalance,
        nonCashBalance,
      };
    },

    getOwnerMonthlyReports() {
      rebuildOwnerMonthlyReports();
      return state.ownerMonthlyReports || [];
    },

    getAvailableCashForExpense(targetBranchId = 'OWNER', excludeTxId = null, staffId = null) {
      const excludeTx = excludeTxId ? state.transactions.find((t) => t.id === excludeTxId) : null;
      const refundAmt =
        excludeTx && excludeTx.type === 'EXPENSE' && excludeTx.approvalStatus === 'COMPLETED'
          ? Number(excludeTx.totalAmount) || Number(excludeTx.paidAmount) || 0
          : 0;

      if (!targetBranchId || targetBranchId === 'OWNER') {
        const summary = this.getOwnerCashflowSummary('ALL');
        const addBack = excludeTx && (excludeTx.branchId === 'OWNER' || excludeTx.isOwnerTx) ? refundAmt : 0;
        return Math.max(0, summary.netBalance + addBack);
      }

      const activeShift = this.getActiveShift(targetBranchId, staffId);
      let branchCash = 0;
      if (activeShift) {
        branchCash = this.getShiftMetrics(activeShift.id).expectedCash;
      } else {
        branchCash = this.getBranchSummary(targetBranchId).cashInDrawer;
      }

      const addBack =
        excludeTx &&
        excludeTx.branchId === targetBranchId &&
        excludeTx.paymentMethod === 'Tunai' &&
        (!activeShift || excludeTx.shiftId === activeShift.id)
          ? refundAmt
          : 0;

      return Math.max(0, branchCash + addBack);
    },

    addOwnerTransaction(payload) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat mencatat pemasukan/pengeluaran Owner.' };
      }

      const type = payload.type === 'EXPENSE' ? 'EXPENSE' : 'INCOME';
      const isExpense = type === 'EXPENSE';
      const totalAmount = Number(payload.totalAmount);
      if (isNaN(totalAmount) || totalAmount <= 0) {
        return { ok: false, error: 'Nominal harus lebih dari Rp 0.' };
      }

      const targetScope = payload.targetBranchId && payload.targetBranchId !== 'OWNER' ? payload.targetBranchId : 'OWNER';
      const isOwnerScope = targetScope === 'OWNER';
      const branch = isOwnerScope ? null : this.getBranchById(targetScope);
      if (!isOwnerScope && !branch) {
        return { ok: false, error: 'Cabang tujuan tidak ditemukan.' };
      }

      if (isExpense) {
        const availableCash = this.getAvailableCashForExpense(targetScope);
        if (totalAmount > availableCash) {
          return {
            ok: false,
            error: `Pengeluaran melebihi ${isOwnerScope ? 'kas Owner' : `kas ${branch.name}`} yang tersedia (${Utils.formatRupiah(availableCash)}).`,
          };
        }
      }

      const activeShift = isOwnerScope ? null : this.getActiveShift(targetScope);
      const count = state.transactions.filter((t) => t.branchId === targetScope).length + 1;
      const prefix = isOwnerScope ? 'OWN' : branch.code || 'CBG';
      const orderCode = `OPT-${prefix}-${String(count).padStart(3, '0')}`;

      const cleanCategory =
        String(payload.category || '').trim() || (isExpense ? 'Operasional Pusat' : 'Pemasukan Owner');
      const cleanNotes = String(payload.notes || '').trim();

      const tx = {
        id: Utils.generateId('tx'),
        orderCode,
        shiftId: activeShift ? activeShift.id : null,
        branchId: targetScope,
        isOwnerTx: true,
        type,
        category: cleanCategory,
        customerName: cleanCategory,
        customerPhone: '',
        paymentMethod: payload.paymentMethod || 'Tunai',
        paymentStatus: 'Lunas',
        totalAmount,
        paidAmount: totalAmount,
        rx: null,
        lensStatus: null,
        approvalStatus: 'COMPLETED',
        notes: cleanNotes,
        createdBy: `${user.name} (${user.roleLabel || 'Owner'})`,
        createdAt: new Date().toISOString(),
        isLocked: false,
      };

      state.transactions.unshift(tx);
      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId: tx.shiftId,
        branchId: targetScope,
        action: isExpense ? 'OWNER_ADD_EXPENSE' : 'OWNER_ADD_INCOME',
        reason: `Catat ${isExpense ? 'pengeluaran' : 'pemasukan'} Owner (${cleanCategory}) sebesar ${Utils.formatRupiah(totalAmount)}.`,
        adjustmentAmount: isExpense ? -totalAmount : totalAmount,
        performedBy: `${user.name} (${user.roleLabel || 'Owner'})`,
        createdAt: new Date().toISOString(),
      });

      saveState();
      return { ok: true, tx };
    },

    settleDpTransaction(txId, paymentMethod) {
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: 'Sesi tidak valid.' };

      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, error: 'Transaksi tidak ditemukan.' };
      if (user.role === 'staf_cabang' && tx.branchId !== user.branchId) {
        return { ok: false, error: 'Akses cabang ditolak.' };
      }

      const activeShift = this.getActiveShift(tx.branchId, user.role === 'staf_cabang' ? user.id : null);
      if (!activeShift) {
        return { ok: false, error: 'Buka shift terlebih dahulu untuk mencatat pelunasan.' };
      }

      const remaining = Math.max(0, Number(tx.totalAmount) - Number(tx.paidAmount));
      if (remaining <= 0) {
        return { ok: false, error: 'Transaksi ini sudah lunas.' };
      }

      tx.settlementAmount = remaining;
      tx.settlementMethod = paymentMethod;
      tx.settlementShiftId = activeShift.id;
      tx.settledAt = new Date().toISOString();
      tx.settledBy = user.name;
      tx.paidAmount = tx.totalAmount;
      tx.paymentStatus = 'Lunas';

      saveState();
      return { ok: true, tx, remaining };
    },

    updateLensStatus(txId, nextStatus) {
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: 'Sesi tidak valid.' };
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, error: 'Pesanan tidak ditemukan.' };
      if (user.role === 'staf_cabang' && tx.branchId !== user.branchId) {
        return { ok: false, error: 'Akses ditolak.' };
      }
      tx.lensStatus = nextStatus;
      saveState();
      return { ok: true, tx };
    },

    // Deteksi selisih uang tunai antara tutup shift sebelumnya dan buka shift berikutnya
    getHandoverDiscrepancies(branchFilter = 'ALL', includeAudited = false) {
      const alerts = [];
      const branchIds = [...new Set(state.shifts.map((s) => s.branchId))].filter(
        (id) => branchFilter === 'ALL' || id === branchFilter
      );

      branchIds.forEach((bId) => {
        const branch = this.getBranchById(bId);
        const ordered = state.shifts
          .filter((s) => s.branchId === bId)
          .sort((a, b) => new Date(a.openedAt) - new Date(b.openedAt));

        for (let i = 0; i < ordered.length; i++) {
          const curr = ordered[i];
          const currOpenTime = new Date(curr.openedAt).getTime();

          // Cari shift terakhir di cabang ini yang sudah TUTUP sebelum shift `curr` dibuka
          const prevClosed = ordered
            .filter((s) => s.id !== curr.id && s.status !== 'OPEN' && s.closedAt && new Date(s.closedAt).getTime() <= currOpenTime)
            .sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt))[0];

          if (!prevClosed) continue;

          const prevCash = Number(prevClosed.actualCash ?? prevClosed.expectedCash ?? 0);
          const currCash = Number(curr.openingCash ?? 0);
          const diff = currCash - prevCash;

          if (diff !== 0 && (includeAudited || !curr.handoverAudited)) {
            alerts.push({
              shiftId: curr.id,
              branchId: bId,
              branchName: branch?.name || 'Cabang',
              branchCode: branch?.code || 'CBG',
              prevStaffName: prevClosed.staffName,
              prevClosingCash: prevCash,
              prevClosedAt: prevClosed.closedAt,
              currStaffName: curr.staffName,
              currOpeningCash: currCash,
              currOpenedAt: curr.openedAt,
              diff,
              audited: Boolean(curr.handoverAudited),
            });
          }
        }
      });

      return alerts.sort((a, b) => new Date(b.currOpenedAt) - new Date(a.currOpenedAt));
    },

    acknowledgeHandover(shiftId) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const shift = state.shifts.find((s) => s.id === shiftId);
      if (!shift) return { ok: false, error: 'Shift tidak ditemukan.' };
      shift.handoverAudited = true;
      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId: shift.id,
        branchId: shift.branchId,
        action: 'HANDOVER_VERIFIED',
        reason: 'Selisih serah terima kas antar shift telah diperiksa oleh Owner.',
        adjustmentAmount: 0,
        performedBy: `${user.name} (${user.roleLabel})`,
        createdAt: new Date().toISOString(),
      });
      saveState();
      return { ok: true };
    },

    // Khusus Owner & Mitra: Ubah & Hapus Transaksi Lintas Cabang
    recalculateClosedShift(shiftId) {
      if (!shiftId) return;
      const shift = state.shifts.find((s) => s.id === shiftId);
      if (!shift || shift.status === 'OPEN') return;
      const metrics = this.getShiftMetrics(shift.id);
      shift.expectedCash = metrics.expectedCash;
      if (shift.actualCash !== null && shift.actualCash !== undefined) {
        shift.variance = Number(shift.actualCash) - Number(shift.expectedCash);
      }
    },

    updateTransactionByOwner(txId, payload) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang berhak mengubah transaksi.' };
      }
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, error: 'Transaksi tidak ditemukan.' };

      const isExpense = tx.type === 'EXPENSE';
      const totalAmount = Number(payload.totalAmount);
      if (isNaN(totalAmount) || totalAmount <= 0) {
        return { ok: false, error: 'Nominal harus lebih dari Rp 0.' };
      }
      if (isExpense) {
        const targetScope = tx.branchId === 'OWNER' || tx.isOwnerTx ? 'OWNER' : tx.branchId;
        const availableCash = this.getAvailableCashForExpense(targetScope, tx.id);
        if (totalAmount > availableCash) {
          return {
            ok: false,
            error: `Nominal pengeluaran melebihi kas tersedia (${Utils.formatRupiah(availableCash)}).`,
          };
        }
      }

      const oldAmount = tx.totalAmount;
      tx.totalAmount = totalAmount;
      tx.paymentMethod = payload.paymentMethod || tx.paymentMethod;

      if (isExpense || tx.isOwnerTx || tx.branchId === 'OWNER') {
        tx.paidAmount = totalAmount;
        if (payload.category) {
          tx.category = String(payload.category).trim();
          if (tx.isOwnerTx || tx.branchId === 'OWNER') {
            tx.customerName = tx.category;
          }
        }
        if (payload.notes !== undefined) tx.notes = String(payload.notes).trim();
      } else {
        tx.customerName = String(payload.customerName || '').trim() || tx.customerName;
        tx.paymentStatus = payload.paymentStatus || tx.paymentStatus;
        if (tx.paymentStatus === 'Lunas') {
          tx.paidAmount = totalAmount;
          delete tx.settlementAmount;
          delete tx.settlementMethod;
          delete tx.settlementShiftId;
        } else {
          const dp = Number(payload.paidAmount);
          if (isNaN(dp) || dp <= 0 || dp > totalAmount) {
            return { ok: false, error: 'Nominal DP harus antara Rp 1 dan total harga.' };
          }
          tx.paidAmount = dp;
          delete tx.settlementAmount;
          delete tx.settlementMethod;
          delete tx.settlementShiftId;
        }
      }

      this.recalculateClosedShift(tx.shiftId);
      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId: tx.shiftId,
        branchId: tx.branchId,
        action: 'OWNER_EDIT_TX',
        reason: `Perubahan ${isExpense ? 'pengeluaran' : 'pemasukan'} ${tx.orderCode} dari ${Utils.formatRupiah(oldAmount)} menjadi ${Utils.formatRupiah(totalAmount)}.`,
        adjustmentAmount: totalAmount - oldAmount,
        performedBy: `${user.name} (${user.roleLabel})`,
        createdAt: new Date().toISOString(),
      });

      saveState();
      return { ok: true, tx };
    },

    deleteTransactionByOwner(txId) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang berhak menghapus transaksi.' };
      }
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, error: 'Transaksi tidak ditemukan.' };

      const shiftId = tx.shiftId;
      const settlementShiftId = tx.settlementShiftId;
      state.transactions = state.transactions.filter((t) => t.id !== txId);

      this.recalculateClosedShift(shiftId);
      if (settlementShiftId && settlementShiftId !== shiftId) {
        this.recalculateClosedShift(settlementShiftId);
      }

      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId,
        branchId: tx.branchId,
        action: 'OWNER_DELETE_TX',
        reason: `Penghapusan ${tx.type === 'EXPENSE' ? 'pengeluaran' : 'pemasukan'} ${tx.orderCode} (${Utils.formatRupiah(tx.totalAmount)}).`,
        adjustmentAmount: -Number(tx.totalAmount || 0),
        performedBy: `${user.name} (${user.roleLabel})`,
        createdAt: new Date().toISOString(),
      });

      saveState();
      return { ok: true };
    },

    // Khusus Owner & Mitra
    reviewExpense(txId, decision) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner/Mitra yang berhak menyetujui pengeluaran.' };
      }
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, error: 'Pengeluaran tidak ditemukan.' };
      tx.approvalStatus = decision === 'APPROVE' ? 'COMPLETED' : 'REJECTED';
      tx.reviewedBy = user.name;
      tx.reviewedAt = new Date().toISOString();
      saveState();
      return { ok: true, tx };
    },

    auditShift(shiftId, { reason = '', newVariance, adjustmentAmount }) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat mengubah selisih kas.' };
      }
      const shift = state.shifts.find((s) => s.id === shiftId);
      if (!shift) return { ok: false, error: 'Shift tidak ditemukan.' };

      const oldVariance = Number(shift.variance || 0);
      let nextVariance = oldVariance;

      if (newVariance !== undefined && newVariance !== null) {
        nextVariance = Number(newVariance) || 0;
        shift.variance = nextVariance;
        shift.actualCash = Number(shift.expectedCash || 0) + nextVariance;
      } else {
        const adj = Number(adjustmentAmount) || 0;
        if (adj !== 0) {
          shift.actualCash = Number(shift.actualCash || 0) + adj;
          shift.variance = Number(shift.actualCash) - Number(shift.expectedCash);
          nextVariance = shift.variance;
        }
      }

      shift.status = 'AUDITED';
      const cleanReason =
        String(reason || '').trim() ||
        `Selisih kas diubah dari ${Utils.formatRupiah(oldVariance)} menjadi ${Utils.formatRupiah(nextVariance)}.`;

      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId: shift.id,
        branchId: shift.branchId,
        action: nextVariance !== oldVariance ? 'AUDIT_CORRECTION' : 'AUDIT_VERIFIED',
        reason: cleanReason,
        adjustmentAmount: nextVariance - oldVariance,
        performedBy: `${user.name} (${user.roleLabel})`,
        createdAt: new Date().toISOString(),
      });

      saveState();
      return { ok: true, shift };
    },

    deleteShiftByOwner(shiftId) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat menghapus riwayat audit shift.' };
      }
      const target = state.shifts.find((s) => s.id === shiftId);
      if (!target) return { ok: false, error: 'Riwayat shift tidak ditemukan.' };

      state.shifts = state.shifts.filter((s) => s.id !== shiftId);
      state.auditLogs = state.auditLogs.filter((a) => a.shiftId !== shiftId);
      saveState();
      return { ok: true };
    },

    setBranchVariance(branchId, { newVariance = 0, reason = '' }) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat mengubah selisih kas cabang.' };
      }
      const closedShifts = state.shifts
        .filter((s) => s.branchId === branchId && s.status !== 'OPEN')
        .sort((a, b) => new Date(b.closedAt || b.openedAt) - new Date(a.closedAt || a.openedAt));

      if (closedShifts.length === 0) {
        return { ok: false, error: 'Belum ada shift tutup di cabang ini.' };
      }

      const oldTotal = closedShifts.reduce((acc, s) => acc + (Number(s.variance) || 0), 0);
      const targetVal = Number(newVariance) || 0;

      // Nolkan selisih seluruh shift lama, lalu terapkan target selisih baru pada shift tutup terakhir
      closedShifts.forEach((sh, idx) => {
        const v = idx === 0 ? targetVal : 0;
        sh.variance = v;
        sh.actualCash = Number(sh.expectedCash || 0) + v;
        sh.status = 'AUDITED';
      });

      const cleanReason =
        String(reason || '').trim() ||
        `Akumulasi selisih kas cabang disesuaikan dari ${Utils.formatRupiah(oldTotal)} menjadi ${Utils.formatRupiah(targetVal)}.`;

      state.auditLogs.unshift({
        id: Utils.generateId('aud'),
        shiftId: closedShifts[0].id,
        branchId,
        action: 'BRANCH_VARIANCE_CORRECTION',
        reason: cleanReason,
        adjustmentAmount: targetVal - oldTotal,
        performedBy: `${user.name} (${user.roleLabel})`,
        createdAt: new Date().toISOString(),
      });

      saveState();
      return { ok: true };
    },

    setOwnerBranchFilter(branchId) {
      state.ownerBranchFilter = branchId;
      saveState(true);
    },

    // Manajemen Akun Owner (Owner 1, Owner 2, dst.)
    addOwner({ name, email = '', pin }) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const cleanName = String(name || '').trim();
      if (!cleanName || !/^\d{6}$/.test(String(pin || ''))) {
        return { ok: false, error: 'Nama dan PIN 6 digit angka wajib diisi.' };
      }
      if (state.users.some((u) => u.name.trim().toLowerCase() === cleanName.toLowerCase())) {
        return { ok: false, error: 'Nama pengguna sudah terdaftar.' };
      }
      const ownerCount = state.users.filter((u) => u.role === 'owner_mitra').length;
      const newOwner = {
        id: Utils.generateId('usr-owner'),
        name: cleanName,
        email: String(email || '').trim().toLowerCase(),
        pin: String(pin),
        role: 'owner_mitra',
        roleLabel: `Owner ${ownerCount + 1}`,
        branchId: null,
        isActive: true,
      };
      state.users.push(newOwner);
      saveState();
      return { ok: true, user: newOwner };
    },

    updateOwnerAccount(userId, { name, email, pin, roleLabel }) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const target = state.users.find((u) => u.id === userId && u.role === 'owner_mitra');
      if (!target) return { ok: false, error: 'Akun Owner tidak ditemukan.' };

      const cleanName = String(name || '').trim();
      if (!cleanName || !/^\d{6}$/.test(String(pin || ''))) {
        return { ok: false, error: 'Nama dan PIN 6 digit angka wajib diisi.' };
      }
      if (state.users.some((u) => u.id !== userId && u.name.trim().toLowerCase() === cleanName.toLowerCase())) {
        return { ok: false, error: 'Nama sudah digunakan oleh akun lain.' };
      }

      target.name = cleanName;
      if (email !== undefined) target.email = String(email || '').trim().toLowerCase();
      target.pin = String(pin);
      if (roleLabel && String(roleLabel).trim()) {
        target.roleLabel = String(roleLabel).trim();
      }
      saveState();
      return { ok: true, user: target };
    },

    removeOwner(userId) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (current.id === userId) {
        return { ok: false, error: 'Tidak dapat menghapus akun Owner yang sedang login.' };
      }
      const owners = state.users.filter((u) => u.role === 'owner_mitra');
      if (owners.length <= 1) {
        return { ok: false, error: 'Minimal harus tersisa 1 akun Owner.' };
      }
      state.users = state.users.filter((u) => u.id !== userId);
      saveState();
      return { ok: true };
    },

    // Penambahan & Pengurangan Staf (Owner/Mitra)
    addStaff({ name, email = '', pin, branchId }) {
      const user = this.getCurrentUser();
      if (!user || user.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const cleanName = String(name || '').trim();
      if (!cleanName || !/^\d{6}$/.test(String(pin || ''))) {
        return { ok: false, error: 'Nama dan PIN 6 digit angka wajib diisi.' };
      }
      if (state.users.some((u) => u.name.trim().toLowerCase() === cleanName.toLowerCase())) {
        return { ok: false, error: 'Nama pengguna sudah terdaftar.' };
      }
      const newStaff = {
        id: Utils.generateId('usr'),
        name: cleanName,
        email: String(email || '').trim().toLowerCase(),
        pin: String(pin),
        role: 'staf_cabang',
        roleLabel: 'Staf Keuangan Cabang',
        branchId,
        isActive: true,
      };
      state.users.push(newStaff);
      saveState();
      return { ok: true, user: newStaff };
    },

    updateStaff(userId, { name, branchId, pin, isActive }) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };
      if (name && String(name).trim()) {
        const cleanName = String(name).trim();
        if (state.users.some((u) => u.id !== userId && u.name.trim().toLowerCase() === cleanName.toLowerCase())) {
          return { ok: false, error: 'Nama sudah digunakan oleh akun lain.' };
        }
        target.name = cleanName;
      }
      if (branchId !== undefined && target.role === 'staf_cabang') target.branchId = branchId;
      if (pin && /^\d{6}$/.test(String(pin))) target.pin = String(pin);
      if (typeof isActive === 'boolean') target.isActive = isActive;
      saveState();
      return { ok: true, user: target };
    },

    removeStaff(userId) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target || target.role === 'owner_mitra') {
        return { ok: false, error: 'Akun Owner/Mitra tidak dapat dihapus.' };
      }
      state.users = state.users.filter((u) => u.id !== userId);
      saveState();
      return { ok: true };
    },

    // Penambahan Cabang Baru (Owner/Mitra)
    addBranch({ name, code, address, expenseApprovalLimit }) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (!name || !code) {
        return { ok: false, error: 'Nama dan kode cabang wajib diisi.' };
      }
      const cleanCode = String(code).trim().toUpperCase().slice(0, 5);
      const newBranch = {
        id: Utils.generateId('cabang'),
        code: cleanCode,
        name: String(name).trim(),
        address: String(address || '').trim() || 'Alamat belum diatur',
        expenseApprovalLimit: Number(expenseApprovalLimit) || 500000,
        isActive: true,
      };
      state.branches.push(newBranch);
      saveState();
      return { ok: true, branch: newBranch };
    },

    updateBranch(branchId, { name, address, expenseApprovalLimit }) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const target = state.branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: 'Cabang tidak ditemukan.' };
      const limit = Number(expenseApprovalLimit);
      if (isNaN(limit) || limit < 0) {
        return { ok: false, error: 'Nilai batas approval harus angka valid (>= 0).' };
      }
      if (name && String(name).trim()) target.name = String(name).trim();
      if (address !== undefined) target.address = String(address).trim();
      target.expenseApprovalLimit = limit;
      saveState();
      return { ok: true, branch: target };
    },

    removeBranch(branchId) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (state.branches.length <= 1) {
        return { ok: false, error: 'Minimal harus tersisa 1 cabang aktif.' };
      }
      const target = state.branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: 'Cabang tidak ditemukan.' };

      state.branches = state.branches.filter((b) => b.id !== branchId);
      const fallbackBranchId = state.branches[0]?.id || null;

      // Pindahkan staf cabang yang terhapus ke cabang pertama yang tersisa agar tidak yatim
      state.users.forEach((u) => {
        if (u.role === 'staf_cabang' && u.branchId === branchId) {
          u.branchId = fallbackBranchId;
        }
      });

      if (state.ownerBranchFilter === branchId) {
        state.ownerBranchFilter = 'ALL';
      }

      saveState();
      return { ok: true };
    },

    // Manajemen Kategori Biaya (Dinamis oleh Owner)
    getExpenseCategories() {
      const list = (state.expenseCategories || []).map((c) => c.name).filter(Boolean);
      if (!list.includes('Custom')) list.push('Custom');
      return list;
    },

    addExpenseCategory(name) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Hanya Owner yang dapat menambah kategori biaya.' };
      }
      const clean = String(name || '').trim();
      if (!clean || clean.toLowerCase() === 'custom') {
        return { ok: false, error: 'Nama kategori biaya wajib diisi.' };
      }
      if (!Array.isArray(state.expenseCategories)) state.expenseCategories = [];
      if (state.expenseCategories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: 'Kategori biaya tersebut sudah ada.' };
      }
      const item = { id: Utils.generateId('cat'), name: clean };
      state.expenseCategories.push(item);
      saveState();
      return { ok: true, category: item };
    },

    updateExpenseCategory(catId, name) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const clean = String(name || '').trim();
      if (!clean || clean.toLowerCase() === 'custom') {
        return { ok: false, error: 'Nama kategori tidak valid.' };
      }
      const target = (state.expenseCategories || []).find((c) => c.id === catId);
      if (!target) return { ok: false, error: 'Kategori tidak ditemukan.' };
      if (state.expenseCategories.some((c) => c.id !== catId && c.name.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: 'Nama kategori sudah ada.' };
      }
      target.name = clean;
      saveState();
      return { ok: true, category: target };
    },

    removeExpenseCategory(catId) {
      const current = this.getCurrentUser();
      if (!current || current.role !== 'owner_mitra') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (!Array.isArray(state.expenseCategories) || state.expenseCategories.length <= 1) {
        return { ok: false, error: 'Minimal harus tersisa 1 kategori biaya.' };
      }
      state.expenseCategories = state.expenseCategories.filter((c) => c.id !== catId);
      saveState();
      return { ok: true };
    },
  };

  if (window.OptikCloud.FirebaseSync) {
    window.OptikCloud.FirebaseSync.init(window.OptikCloud.Store);
  }
})();
