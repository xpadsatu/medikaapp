window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.Motion = {
  prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  // Staggered entrance for cards and list items
  animatePage(options = {}) {
    if (options.fromSync || this.prefersReducedMotion() || typeof window.gsap === 'undefined') {
      this.bindTactileFeedback();
      this.enhanceSelects();
      return;
    }

    const hero = document.querySelectorAll('.anim-hero');
    const cards = document.querySelectorAll('.anim-card');
    const items = document.querySelectorAll('.anim-item');
    const activePill = document.querySelector('.anim-nav-pill');

    if (hero.length) {
      gsap.fromTo(
        hero,
        { opacity: 0, y: 18, scale: 0.975 },
        { opacity: 1, y: 0, scale: 1, duration: 0.56, ease: 'expo.out', clearProps: 'transform' }
      );
    }

    if (cards.length) {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 16, scale: 0.988 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.5,
          stagger: 0.05,
          ease: 'expo.out',
          clearProps: 'transform',
        }
      );
    }

    if (items.length) {
      gsap.fromTo(
        items,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.035,
          delay: 0.06,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }

    if (activePill) {
      gsap.fromTo(
        activePill,
        { scale: 0.92 },
        { scale: 1, duration: 0.38, ease: 'back.out(1.7)', clearProps: 'transform' }
      );
    }

    this.animateCounters();
    this.bindTactileFeedback();
    this.enhanceSelects();
  },

  animateCounters() {
    if (this.prefersReducedMotion() || typeof window.gsap === 'undefined') return;
    const { Utils } = window.OptikCloud;

    document.querySelectorAll('[data-count-rupiah]').forEach((el) => {
      const target = Number(el.dataset.countRupiah) || 0;
      if (target === 0) return;
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = Utils.formatRupiah(Math.round(obj.val));
        },
      });
    });
  },

  animateModalOpen(scopeRoot = document) {
    if (!this.prefersReducedMotion() && typeof window.gsap !== 'undefined') {
      const backdrop = scopeRoot.querySelector('.modal-backdrop');
      const sheet = scopeRoot.querySelector('.modal-sheet');
      if (backdrop) {
        gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });
      }
      if (sheet) {
        gsap.fromTo(
          sheet,
          { opacity: 0, y: 28, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.44, ease: 'expo.out', clearProps: 'transform' }
        );
      }
    }
    this.bindTactileFeedback(scopeRoot);
    this.enhanceSelects(scopeRoot);
  },

  cleanupOrphanedSelectMenus() {
    document.querySelectorAll('.custom-select-menu').forEach((menu) => {
      if (!menu._ownerTrigger || !document.body.contains(menu._ownerTrigger)) {
        menu.remove();
      }
    });
  },

  // Custom GSAP-animated transparent portaled dropdown popup (never clipped by modal cards)
  enhanceSelects(scopeRoot = document) {
    this.cleanupOrphanedSelectMenus();

    const closeAll = (exceptMenu = null) => {
      document.querySelectorAll('.custom-select-menu').forEach((menu) => {
        if (menu === exceptMenu || menu.classList.contains('hidden')) return;
        const chev = menu._ownerTrigger?.querySelector('.custom-select-chevron');
        if (chev && typeof window.gsap !== 'undefined') {
          gsap.to(chev, { rotate: 0, duration: 0.18, ease: 'power2.out' });
        }
        if (typeof window.gsap !== 'undefined') {
          gsap.to(menu, {
            opacity: 0,
            y: -6,
            scale: 0.97,
            duration: 0.14,
            ease: 'power2.in',
            onComplete: () => menu.classList.add('hidden'),
          });
        } else {
          menu.classList.add('hidden');
        }
      });
    };

    if (!window._optikSelectOutsideBound) {
      window._optikSelectOutsideBound = true;
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.custom-select-wrap') && !e.target.closest('.custom-select-menu')) {
          closeAll();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAll();
      });
      window.addEventListener('resize', () => closeAll());
    }

    scopeRoot.querySelectorAll('select').forEach((sel) => {
      if (sel.dataset.enhancedSelect) return;
      sel.dataset.enhancedSelect = '1';

      const wrap = document.createElement('div');
      wrap.className = 'custom-select-wrap relative';
      const isCompact = sel.className.includes('py-1.5');

      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      sel.classList.add('sr-only');

      const selectedOpt = sel.options[sel.selectedIndex] || sel.options[0];
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = isCompact
        ? 'tactile-btn w-full flex items-center justify-between gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111315] shadow-2xs hover:bg-[#E8F6EE]/70 transition'
        : 'tactile-btn w-full flex items-center justify-between gap-2 rounded-2xl bg-[#F2F3F5] hover:bg-[#E8F6EE]/60 px-4 py-3 text-sm font-semibold text-[#111315] transition text-left';

      trigger.innerHTML = `
        <span class="custom-select-label truncate">${selectedOpt ? selectedOpt.textContent : ''}</span>
        <svg class="custom-select-chevron w-4 h-4 text-[#7B8196] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
      `;

      const menu = document.createElement('div');
      menu._ownerTrigger = trigger;
      menu.className =
        'custom-select-menu hidden fixed z-[80] bg-white/65 backdrop-blur-xl rounded-2xl p-1.5 shadow-[0_18px_42px_rgba(26,29,46,0.16)] border border-white/80 max-h-60 overflow-y-auto min-w-[160px]';

      const positionMenu = () => {
        const rect = trigger.getBoundingClientRect();
        const menuHeight = Math.min(240, sel.options.length * 42 + 16);
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUpward = spaceBelow < menuHeight + 16 && rect.top > menuHeight + 16;

        menu.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 12))}px`;
        menu.style.width = `${Math.max(rect.width, 160)}px`;
        if (openUpward) {
          menu.style.top = `${Math.max(12, rect.top - menuHeight - 8)}px`;
        } else {
          menu.style.top = `${rect.bottom + 8}px`;
        }
      };

      const renderOptions = () => {
        menu.innerHTML = Array.from(sel.options)
          .map((opt) => {
            const active = opt.value === sel.value;
            return `
              <button
                type="button"
                data-opt-val="${opt.value.replace(/"/g, '&quot;')}"
                class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold transition ${
                  active
                    ? 'bg-[#E8F6EE] text-[#256D49] font-bold'
                    : 'text-[#111315] hover:bg-white/75'
                }"
              >
                <span class="truncate">${opt.textContent}</span>
                ${
                  active
                    ? '<svg class="w-4 h-4 text-[#256D49] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
                    : ''
                }
              </button>
            `;
          })
          .join('');

        menu.querySelectorAll('[data-opt-val]').forEach((optBtn) => {
          optBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sel.value = optBtn.dataset.optVal;
            const currentOpt = sel.options[sel.selectedIndex];
            const labelEl = trigger.querySelector('.custom-select-label');
            if (labelEl && currentOpt) labelEl.textContent = currentOpt.textContent;
            renderOptions();
            closeAll();
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          });
        });
      };

      renderOptions();

      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = menu.classList.contains('hidden');
        closeAll(menu);
        const chev = trigger.querySelector('.custom-select-chevron');
        if (isHidden) {
          positionMenu();
          menu.classList.remove('hidden');
          if (typeof window.gsap !== 'undefined') {
            gsap.fromTo(
              menu,
              { opacity: 0, y: -8, scale: 0.96 },
              { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: 'power3.out' }
            );
            if (chev) gsap.to(chev, { rotate: 180, duration: 0.22, ease: 'power2.out' });
          }
        } else {
          closeAll();
        }
      });

      wrap.appendChild(trigger);
      document.body.appendChild(menu);
    });
  },

  shakeElement(el) {
    if (!el || typeof window.gsap === 'undefined') return;
    gsap.fromTo(
      el,
      { x: 0 },
      {
        x: -8,
        duration: 0.06,
        repeat: 5,
        yoyo: true,
        ease: 'power1.inOut',
        onComplete: () => gsap.set(el, { x: 0 }),
      }
    );
  },

  pulseElement(el) {
    if (!el || typeof window.gsap === 'undefined') return;
    gsap.fromTo(
      el,
      { scale: 0.92 },
      { scale: 1, duration: 0.24, ease: 'back.out(2.2)', clearProps: 'transform' }
    );
  },

  bindTactileFeedback(scopeRoot = document) {
    if (this.prefersReducedMotion() || typeof window.gsap === 'undefined') return;
    scopeRoot.querySelectorAll('.tactile-btn').forEach((btn) => {
      if (btn.dataset.motionBound) return;
      btn.dataset.motionBound = '1';
      btn.addEventListener('pointerdown', () => {
        gsap.to(btn, { scale: 0.95, duration: 0.1, ease: 'power2.out' });
      });
      const release = () => {
        gsap.to(btn, { scale: 1, duration: 0.22, ease: 'back.out(1.7)', clearProps: 'transform' });
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
    });
  },
};
