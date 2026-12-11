window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.LoginView = {
  pinValue: '',

  render() {
    const { Store, Utils } = window.OptikCloud;
    const activeUsers = Store.getState().users.filter((u) => u.isActive);

    return `
      <div class="min-h-screen bg-[#F2F3F5] flex flex-col justify-center py-8 px-4 sm:px-6 relative overflow-hidden">
        <div class="max-w-md w-full mx-auto space-y-6 relative z-10">
          <!-- Brand Logo Only (Glassmorphism) -->
          <div class="flex justify-center anim-hero">
            <div class="w-20 h-20 rounded-[24px] p-1 bg-[#0E8F8B]/45 backdrop-blur-xl border border-white/60 shadow-[0_14px_34px_rgba(14,143,139,0.22),inset_0_1px_1px_rgba(255,255,255,0.65)] relative overflow-hidden">
              <div class="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-black/10"></div>
              <svg viewBox="0 0 120 120" class="w-full h-full relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.12)]" xmlns="http://www.w3.org/2000/svg" aria-label="Logo OptikCloud">
                <circle cx="60" cy="60" r="42" fill="none" stroke="rgba(255,255,255,0.94)" stroke-width="10" />
                <path d="M 38 60 A 22 22 0 0 0 82 60" fill="none" stroke="rgba(255,255,255,0.94)" stroke-width="10" stroke-linecap="butt" />
              </svg>
            </div>
          </div>

          <!-- Login Card -->
          <div id="login-card" class="soft-card p-6 sm:p-7 anim-card">
            <form id="login-form" class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-[#7A828E] mb-1.5 ml-1">Nama Pengguna</label>
                <select
                  id="login-name"
                  required
                  class="w-full rounded-full bg-[#F2F3F5] px-4 py-3 text-sm font-semibold text-[#111315] focus:outline-none"
                >
                  <option value="">Pilih Nama Pengguna...</option>
                  ${activeUsers
                    .map((u) => {
                      const branch = u.branchId ? Store.getBranchById(u.branchId) : null;
                      const tag = u.role === 'owner_mitra' ? u.roleLabel : branch?.code || 'Cabang';
                      return `<option value="${Utils.escapeHtml(u.name)}">${Utils.escapeHtml(u.name)} (${Utils.escapeHtml(tag)})</option>`;
                    })
                    .join('')}
                </select>
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5 px-1">
                  <label class="block text-xs font-bold text-[#7A828E]">PIN Keamanan (6 Digit)</label>
                </div>

                <input
                  id="login-pin-input"
                  type="password"
                  inputmode="numeric"
                  maxlength="6"
                  pattern="[0-9]{6}"
                  required
                  placeholder="••••••"
                  value="${Utils.escapeHtml(this.pinValue)}"
                  class="w-full text-center tracking-[0.65em] font-extrabold text-lg py-3 rounded-full bg-[#F2F3F5] text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#3E8E63]/40 focus:bg-white transition"
                />

                <!-- Tactile PIN Pad -->
                <div class="grid grid-cols-3 gap-2.5 mt-3.5">
                  ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                    .map(
                      (n) => `
                    <button type="button" data-pin-key="${n}" class="tactile-btn py-3 rounded-2xl bg-[#F2F3F5] hover:bg-[#E8F6EE] hover:text-[#256D49] text-[#111315] font-bold text-base transition">
                      ${n}
                    </button>
                  `
                    )
                    .join('')}
                  <button type="button" data-pin-action="clear" class="tactile-btn py-3 rounded-2xl bg-[#F2F3F5] hover:bg-rose-50 hover:text-rose-600 text-[#7A828E] font-bold text-xs transition">
                    HAPUS
                  </button>
                  <button type="button" data-pin-key="0" class="tactile-btn py-3 rounded-2xl bg-[#F2F3F5] hover:bg-[#E8F6EE] hover:text-[#256D49] text-[#111315] font-bold text-base transition">
                    0
                  </button>
                  <button type="button" data-pin-action="back" class="tactile-btn py-3 rounded-2xl bg-[#F2F3F5] hover:bg-slate-200/70 text-[#7A828E] flex items-center justify-center transition">
                    <i data-lucide="delete" class="w-4 h-4"></i>
                  </button>
                </div>
              </div>

              <div id="login-error" class="hidden text-xs font-semibold text-rose-600 bg-rose-50 rounded-2xl px-4 py-2.5 text-center"></div>

              <button
                type="submit"
                class="tactile-btn btn-indigo w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2"
              >
                <span>Login</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  },

  bindEvents(onLoginSuccess) {
    const { Store, Utils, Motion } = window.OptikCloud;
    const nameEl = document.getElementById('login-name');
    const pinEl = document.getElementById('login-pin-input');
    const errorEl = document.getElementById('login-error');
    const form = document.getElementById('login-form');
    const cardEl = document.getElementById('login-card');

    this.pinValue = '';
    let isSubmitting = false;

    const attemptLogin = (autoClearOnFail = false) => {
      if (isSubmitting) return;
      if (!nameEl.value) {
        if (!autoClearOnFail) {
          if (errorEl) {
            errorEl.textContent = 'Pilih nama pengguna terlebih dahulu.';
            errorEl.classList.remove('hidden');
          }
          Motion.shakeElement(cardEl);
        }
        return;
      }
      if (this.pinValue.length !== 6) return;

      isSubmitting = true;
      const res = Store.login(nameEl.value, this.pinValue);
      if (res.ok) {
        Utils.showToast(`Halo, ${res.user.name}!`);
        onLoginSuccess(res.user);
      } else {
        isSubmitting = false;
        if (errorEl) {
          errorEl.textContent = res.error;
          errorEl.classList.remove('hidden');
        }
        Motion.shakeElement(cardEl);
        if (autoClearOnFail) {
          setTimeout(() => syncPin(''), 260);
        }
      }
    };

    const syncPin = (val) => {
      this.pinValue = val.replace(/\D/g, '').slice(0, 6);
      if (pinEl) pinEl.value = this.pinValue;
      if (errorEl && this.pinValue.length > 0) errorEl.classList.add('hidden');
      if (this.pinValue.length === 6 && nameEl && nameEl.value) {
        setTimeout(() => attemptLogin(true), 80);
      }
    };

    if (nameEl) {
      nameEl.addEventListener('change', () => {
        if (errorEl) errorEl.classList.add('hidden');
        if (nameEl.value && this.pinValue.length === 6) {
          setTimeout(() => attemptLogin(true), 80);
        }
      });
    }

    if (pinEl) {
      pinEl.addEventListener('input', (e) => {
        syncPin(e.target.value);
      });
    }

    document.querySelectorAll('[data-pin-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.pinValue.length < 6) {
          syncPin(this.pinValue + btn.dataset.pinKey);
          Motion.pulseElement(pinEl);
        }
      });
    });

    document.querySelectorAll('[data-pin-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.pinAction === 'clear') syncPin('');
        if (btn.dataset.pinAction === 'back') syncPin(this.pinValue.slice(0, -1));
      });
    });

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        attemptLogin(false);
      });
    }
  },
};
