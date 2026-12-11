window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.Utils = {
  getTheme() {
    try {
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'dark' || attr === 'light') return attr;
      const saved = localStorage.getItem('optikcloud_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  },

  toggleTheme() {
    const next = this.getTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('optikcloud_theme', next);
    } catch (e) {}
    return next;
  },

  renderThemeToggleBtn(mode = false) {
    const isDark = this.getTheme() === 'dark';
    const icon = isDark ? 'sun' : 'moon';
    const label = isDark ? 'Terang' : 'Gelap';
    if (mode === 'icon') {
      return `
        <button type="button" data-theme-toggle title="Ganti ke Mode ${label}" aria-label="Ganti ke Mode ${label}" class="tactile-btn w-9 h-9 rounded-full bg-[#F2F3F5] hover:bg-[#E8F6EE] text-[#111315] flex items-center justify-center transition">
          <i data-lucide="${icon}" class="w-4 h-4"></i>
        </button>
      `;
    }
    if (mode) {
      return `
        <button type="button" data-theme-toggle title="Ganti ke Mode ${label}" class="tactile-btn h-9 px-3 rounded-full bg-[#F2F3F5] hover:bg-[#E8F6EE] text-[#111315] text-xs font-bold flex items-center gap-1.5 transition">
          <i data-lucide="${icon}" class="w-4 h-4"></i>
          <span class="hidden sm:inline">${label}</span>
        </button>
      `;
    }
    return `
      <button type="button" data-theme-toggle title="Ganti ke Mode ${label}" class="tactile-btn soft-pill h-10 px-3.5 text-[#111315] text-xs font-bold flex items-center gap-1.5 transition">
        <i data-lucide="${icon}" class="w-4 h-4"></i>
        <span>${label}</span>
      </button>
    `;
  },

  _numFmt: typeof Intl !== 'undefined' ? new Intl.NumberFormat('id-ID') : null,
  _dateTimeFmt:
    typeof Intl !== 'undefined'
      ? new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null,
  _timeFmt:
    typeof Intl !== 'undefined'
      ? new Intl.DateTimeFormat('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : null,

  formatRupiah(amount) {
    const num = Number(amount) || 0;
    const prefix = num < 0 ? '-Rp ' : 'Rp ';
    const abs = Math.abs(num);
    return prefix + (this._numFmt ? this._numFmt.format(abs) : abs.toLocaleString('id-ID'));
  },

  formatCompactRupiah(amount) {
    const num = Number(amount) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 1000000000) return `${sign}${(abs / 1000000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (abs >= 1000000) return `${sign}${(abs / 1000000).toFixed(1).replace(/\.0$/, '')}jt`;
    if (abs >= 1000) return `${sign}${Math.round(abs / 1000)}rb`;
    return `${sign}${abs}`;
  },

  parseMoney(val) {
    const digits = String(val || '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  },

  formatMoneyInput(val) {
    const num = this.parseMoney(val);
    if (num <= 0) return '';
    return this._numFmt ? this._numFmt.format(num) : num.toLocaleString('id-ID');
  },

  formatDateTime(isoString) {
    if (!isoString) return '-';
    const d = new Date(isoString);
    return this._dateTimeFmt
      ? this._dateTimeFmt.format(d)
      : d.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  },

  formatTime(isoString) {
    if (!isoString) return '-';
    const d = new Date(isoString);
    return this._timeFmt
      ? this._timeFmt.format(d)
      : d.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
  },

  isToday(isoString) {
    if (!isoString) return false;
    const d = new Date(isoString);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  generateId(prefix = 'id') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  },

  buildWhatsAppMessage(tx, branchName) {
    const statusText =
      tx.lensStatus === 'Siap Diambil'
        ? 'sudah *SIAP DIAMBIL* di toko'
        : tx.lensStatus === 'Tiba di Cabang'
        ? 'sudah *TIBA DI CABANG* dan sedang tahap akhir pemeriksaan'
        : 'sedang dalam proses pengerjaan di laboratorium (*Menunggu Lab*)';

    const total = Number(tx.totalAmount) || Number(tx.amount) || 0;
    const paid = Number(tx.paidAmount) || 0;
    const remaining = Math.max(0, total - paid);
    const paymentInfo =
      tx.paymentStatus === 'Lunas' || remaining === 0
        ? 'Status pembayaran: *LUNAS*.'
        : `Status pembayaran: *DP / Uang Muka* (Sisa pelunasan: *${this.formatRupiah(remaining)}*).`;

    return [
      `Halo Kak *${tx.customerName || 'Pelanggan'}*,`,
      ``,
      `Kami dari *OptikCloud (${branchName})* menginformasikan bahwa pesanan kacamata Anda:`,
      `• Kategori: ${tx.category}`,
      `• No. Order: ${tx.orderCode || tx.id.toUpperCase()}`,
      `• Progres: Pesanan Anda saat ini ${statusText}.`,
      `• ${paymentInfo}`,
      ``,
      `Terima kasih telah mempercayakan kesehatan mata Anda kepada kami. Silakan balas pesan ini jika ada pertanyaan ya Kak!`,
    ].join('\n');
  },

  async copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch (err) {
      console.error('Clipboard error:', err);
      return false;
    }
  },

  showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
      success: 'bg-emerald-900 text-white border-emerald-700',
      error: 'bg-rose-900 text-white border-rose-700',
      info: 'bg-slate-900 text-white border-slate-700',
      warning: 'bg-amber-800 text-white border-amber-600',
    };

    const toast = document.createElement('div');
    toast.className = `toast-enter flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium max-w-sm ${colors[type] || colors.info}`;
    toast.innerHTML = `<span>${this.escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  },
};
