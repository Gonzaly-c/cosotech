document.addEventListener('DOMContentLoaded', () => {
  // 1. Año dinámico en el footer
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 2. Menú Mobile (compartido entre index.html y nosotros.html)
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  const iconOpen = document.getElementById('menu-icon-open');
  const iconClose = document.getElementById('menu-icon-close');
  const mobileLinks = document.querySelectorAll('.mobile-link');

  if (mobileBtn && mobileMenu && iconOpen && iconClose) {
    function toggleMenu() {
      const isHidden = mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', !isHidden);
      iconOpen.classList.toggle('hidden', isHidden);
      iconClose.classList.toggle('hidden', !isHidden);
    }

    mobileBtn.addEventListener('click', toggleMenu);
    mobileLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (!mobileMenu.classList.contains('hidden')) toggleMenu();
      });
    });
  }

  // 3. Carrusel 3D de Servicios (solo presente en index.html)
  const servicesGrid = document.getElementById('services-grid');
  if (servicesGrid) {
    const serviceCards = Array.from(
      servicesGrid.querySelectorAll('.service-slide'),
    );
    const servicesSingleCardQuery = window.matchMedia('(max-width: 1023px)');
    const servicesDesktopQuery = window.matchMedia('(min-width: 1024px)');
    let activeServiceIndex = 0;

    function updateServicesCarousel() {
      const isSingleCardCarousel = servicesSingleCardQuery.matches;
      const isDesktopCarousel = servicesDesktopQuery.matches;

      if (!isSingleCardCarousel && !isDesktopCarousel) {
        servicesGrid.classList.remove('is-carousel', 'is-sized');
        servicesGrid.style.height = '';
        serviceCards.forEach((card) => {
          card.classList.remove(
            'is-active',
            'is-active-secondary',
            'is-next',
            'is-previous',
            'is-hidden',
          );
          card.removeAttribute('aria-hidden');
          card.querySelectorAll('a').forEach((link) => {
            link.removeAttribute('tabindex');
          });
        });
        return;
      }

      servicesGrid.classList.remove('is-sized');
      servicesGrid.classList.add('is-carousel');
      serviceCards.forEach((card, index) => {
        const position =
          (index - activeServiceIndex + serviceCards.length) %
          serviceCards.length;
        let state = 'is-hidden';
        if (position === 0) {
          state = 'is-active';
        } else if (!isSingleCardCarousel && position === 1) {
          state = 'is-active-secondary';
        } else if (position === (isSingleCardCarousel ? 1 : 2)) {
          state = 'is-next';
        } else if (position === serviceCards.length - 1) {
          state = 'is-previous';
        }
        const isVisibleCard =
          position === 0 || (!isSingleCardCarousel && position === 1);

        card.classList.remove(
          'is-active',
          'is-active-secondary',
          'is-next',
          'is-previous',
          'is-hidden',
        );
        card.classList.add(state);
        card.setAttribute('aria-hidden', String(!isVisibleCard));
        card.querySelectorAll('a').forEach((link) => {
          if (isVisibleCard) {
            link.removeAttribute('tabindex');
          } else {
            link.setAttribute('tabindex', '-1');
          }
        });
      });

      const tallestCard = Math.max(
        ...serviceCards.map((card) => card.offsetHeight),
      );
      servicesGrid.style.height = `${tallestCard}px`;
      servicesGrid.classList.add('is-sized');
    }

    function moveServicesCarousel(direction) {
      activeServiceIndex =
        (activeServiceIndex + direction + serviceCards.length) %
        serviceCards.length;
      updateServicesCarousel();
    }

    const prevBtn = document.getElementById('services-previous');
    const nextBtn = document.getElementById('services-next');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => moveServicesCarousel(-1));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => moveServicesCarousel(1));
    }

    servicesSingleCardQuery.addEventListener('change', updateServicesCarousel);
    servicesDesktopQuery.addEventListener('change', updateServicesCarousel);
    window.addEventListener('resize', updateServicesCarousel);
    document.addEventListener(
      'cosotech:languagechange',
      updateServicesCarousel,
    );
    updateServicesCarousel();
  }

  // 4. Perfiles de fundadores (solo presentes en nosotros.html)
  const foundersCarousel = document.getElementById('founders-carousel');
  if (foundersCarousel) {
    const founderCards = Array.from(
      foundersCarousel.querySelectorAll('.founder-card'),
    );
    const carouselInteractionArea = foundersCarousel.parentElement;
    const founderStatus = document.getElementById('founders-carousel-status');
    const previousFounderBtn = document.getElementById('founders-previous');
    const nextFounderBtn = document.getElementById('founders-next');
    const mobileFoundersQuery = window.matchMedia('(max-width: 767px)');
    let activeFounderIndex = 0;
    let autoRotationTimer;
    let resumeRotationTimer;
    let isPointerOverCarousel = false;
    let isTouchActive = false;
    let touchStartX = 0;
    let touchStartY = 0;
    let isCarouselFocused = false;

    function updateFoundersCarousel() {
      const isMobileCarousel = mobileFoundersQuery.matches;

      founderCards.forEach((card, index) => {
        const isActive = !isMobileCarousel || index === activeFounderIndex;
        const isPeek =
          isMobileCarousel &&
          index === (activeFounderIndex + 1) % founderCards.length;
        const isVisible = !isMobileCarousel || isActive || isPeek;
        card.classList.toggle(
          'is-active',
          isMobileCarousel ? isActive : true,
        );
        card.classList.toggle('is-peek', isPeek);
        card.classList.toggle('is-hidden', !isVisible);
        card.setAttribute('aria-hidden', String(isMobileCarousel && !isActive));
        card.querySelectorAll('a').forEach((link) => {
          if (!isMobileCarousel || isActive) {
            link.removeAttribute('tabindex');
          } else {
            link.setAttribute('tabindex', '-1');
          }
        });
      });

      if (founderStatus) {
        const current = String(activeFounderIndex + 1).padStart(2, '0');
        const total = String(founderCards.length).padStart(2, '0');
        founderStatus.textContent = `${current} / ${total}`;
      }

      foundersCarousel.classList.remove('is-sized');
      if (!isMobileCarousel) {
        foundersCarousel.style.height = '';
        return;
      }

      const tallestCardHeight = Math.max(
        ...founderCards.map((card) => card.offsetHeight),
      );
      foundersCarousel.style.height = `${tallestCardHeight}px`;
      foundersCarousel.classList.add('is-sized');
    }

    function stopAutoRotation() {
      window.clearInterval(autoRotationTimer);
      autoRotationTimer = undefined;
    }

    function startAutoRotation() {
      if (
        autoRotationTimer ||
        !mobileFoundersQuery.matches ||
        isPointerOverCarousel ||
        isTouchActive ||
        isCarouselFocused ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      autoRotationTimer = window.setInterval(() => {
        moveFounder(1, false);
      }, 5000);
    }

    function pauseAfterManualNavigation() {
      stopAutoRotation();
      window.clearTimeout(resumeRotationTimer);
      resumeRotationTimer = window.setTimeout(startAutoRotation, 5000);
    }

    function moveFounder(direction, shouldPause = true) {
      activeFounderIndex =
        (activeFounderIndex + direction + founderCards.length) %
        founderCards.length;
      const incomingCard = founderCards[activeFounderIndex];
      incomingCard.classList.remove('is-turning');
      updateFoundersCarousel();
      if (mobileFoundersQuery.matches) {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          function clearTurningState(event) {
            if (event.target === incomingCard) {
              incomingCard.classList.remove('is-turning');
              incomingCard.removeEventListener(
                'animationend',
                clearTurningState,
              );
            }
          }

          incomingCard.addEventListener('animationend', clearTurningState);
          window.requestAnimationFrame(() => {
            incomingCard.classList.add('is-turning');
          });
        }
        if (shouldPause) pauseAfterManualNavigation();
      }
    }

    if (previousFounderBtn) {
      previousFounderBtn.addEventListener('click', () => moveFounder(-1));
    }
    if (nextFounderBtn) {
      nextFounderBtn.addEventListener('click', () => moveFounder(1));
    }

    carouselInteractionArea.addEventListener('mouseenter', () => {
      isPointerOverCarousel = true;
      stopAutoRotation();
    });
    carouselInteractionArea.addEventListener('mouseleave', () => {
      isPointerOverCarousel = false;
      window.clearTimeout(resumeRotationTimer);
      startAutoRotation();
    });
    carouselInteractionArea.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' && mobileFoundersQuery.matches) {
        isTouchActive = true;
        touchStartX = event.clientX;
        touchStartY = event.clientY;
        stopAutoRotation();
      }
    });
    carouselInteractionArea.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'touch' && isTouchActive) {
        const deltaX = event.clientX - touchStartX;
        const deltaY = event.clientY - touchStartY;
        isTouchActive = false;
        if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY)) {
          moveFounder(deltaX < 0 ? 1 : -1);
        } else {
          startAutoRotation();
        }
      }
    });
    carouselInteractionArea.addEventListener('pointercancel', (event) => {
      if (event.pointerType === 'touch' && isTouchActive) {
        isTouchActive = false;
        startAutoRotation();
      }
    });
    carouselInteractionArea.addEventListener('focusin', () => {
      isCarouselFocused = true;
      stopAutoRotation();
    });
    carouselInteractionArea.addEventListener('focusout', (event) => {
      if (
        !event.relatedTarget ||
        !carouselInteractionArea.contains(event.relatedTarget)
      ) {
        isCarouselFocused = false;
        startAutoRotation();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAutoRotation();
      } else {
        startAutoRotation();
      }
    });
    window.addEventListener('resize', updateFoundersCarousel);
    mobileFoundersQuery.addEventListener('change', () => {
      updateFoundersCarousel();
      if (mobileFoundersQuery.matches) {
        startAutoRotation();
      } else {
        stopAutoRotation();
      }
    });
    document.addEventListener('cosotech:languagechange', updateFoundersCarousel);
    foundersCarousel.querySelectorAll('img').forEach((image) => {
      image.addEventListener('load', updateFoundersCarousel);
    });

    updateFoundersCarousel();
    startAutoRotation();
  }

  // 5. Formulario de Diagnóstico con Validación + Turnstile + API Serverless
  const form = document.getElementById('diagnostic-form');
  if (form) {
    const submitBtn = document.getElementById('submit-btn');
    const submitLabel = document.getElementById('submit-label');
    const submitIcon = document.getElementById('submit-icon');
    const submitSpinner = document.getElementById('submit-spinner');
    const feedbackBox = document.getElementById('form-feedback');
    const feedbackIconOk = document.getElementById('feedback-icon-ok');
    const feedbackIconErr = document.getElementById('feedback-icon-err');
    const feedbackTitle = document.getElementById('feedback-title');
    const feedbackText = document.getElementById('feedback-text');
    const captchaError = document.getElementById('err-captcha');

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const PHONE_REGEX = /^\+?[\d\s().-]{7,20}$/;

    function isValidContact(val) {
      const trimmed = val.trim();
      return EMAIL_REGEX.test(trimmed) || PHONE_REGEX.test(trimmed);
    }

    function getDict() {
      const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
      return window.COSOTECH_TRANSLATIONS[lang];
    }

    function setLoadingState(isLoading) {
      const dict = getDict();
      submitBtn.disabled = isLoading;
      if (isLoading) {
        submitLabel.textContent = dict.form_sending;
        submitIcon.classList.add('hidden');
        submitSpinner.classList.remove('hidden');
      } else {
        submitLabel.textContent = dict.form_submit;
        submitIcon.classList.remove('hidden');
        submitSpinner.classList.add('hidden');
      }
    }

    function showFeedback(type, title, message) {
      feedbackBox.classList.remove('hidden', 'is-error');
      if (type === 'error') {
        feedbackBox.classList.add('is-error');
        feedbackIconOk.classList.add('hidden');
        feedbackIconErr.classList.remove('hidden');
      } else {
        feedbackIconOk.classList.remove('hidden');
        feedbackIconErr.classList.add('hidden');
      }
      feedbackTitle.textContent = title;
      feedbackText.textContent = message;
    }

    // Limpiar errores al escribir
    ['nombre', 'empresa', 'contacto_dato', 'mensaje'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        input.classList.remove('invalid');
        const err = input.parentElement.querySelector('.error-msg');
        if (err) err.classList.add('hidden');
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const dict = getDict();
      feedbackBox.classList.add('hidden');
      if (captchaError) captchaError.classList.add('hidden');

      const fields = [
        {
          id: 'nombre',
          check: (val) => val.trim().length >= 2 && val.trim().length <= 80,
        },
        {
          id: 'empresa',
          check: (val) => val.trim().length >= 2 && val.trim().length <= 100,
        },
        {
          id: 'contacto_dato',
          check: (val) => isValidContact(val) && val.trim().length <= 120,
        },
        {
          id: 'mensaje',
          check: (val) => val.trim().length >= 10 && val.trim().length <= 2000,
        },
      ];

      let isValid = true;
      fields.forEach((field) => {
        const input = document.getElementById(field.id);
        const errorEl = input.parentElement.querySelector('.error-msg');
        if (!field.check(input.value)) {
          isValid = false;
          input.classList.add('invalid');
          if (errorEl) errorEl.classList.remove('hidden');
        } else {
          input.classList.remove('invalid');
          if (errorEl) errorEl.classList.add('hidden');
        }
      });

      // Obtener token de Cloudflare Turnstile
      const turnstileInput = form.querySelector(
        'input[name="cf-turnstile-response"]',
      );
      const turnstileToken = turnstileInput ? turnstileInput.value.trim() : '';

      if (!turnstileToken) {
        isValid = false;
        if (captchaError) captchaError.classList.remove('hidden');
      }

      if (!isValid) return;

      const honeypotInput = document.getElementById('website_url');
      const payload = {
        nombre: document.getElementById('nombre').value.trim(),
        empresa: document.getElementById('empresa').value.trim(),
        contacto_dato: document.getElementById('contacto_dato').value.trim(),
        mensaje: document.getElementById('mensaje').value.trim(),
        website_url: honeypotInput ? honeypotInput.value : '',
        turnstileToken,
        lang: document.documentElement.lang === 'en' ? 'en' : 'es',
      };

      setLoadingState(true);

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.ok) {
          throw new Error(data.error || dict.err_server_generic);
        }

        const okBody =
          document.documentElement.lang === 'en'
            ? `Thanks ${payload.nombre}! One of Cosotech's founders will reach out to ${payload.contacto_dato} today to schedule your free diagnosis.`
            : `¡Gracias ${payload.nombre}! Uno de los fundadores de Cosotech te va a escribir hoy mismo a ${payload.contacto_dato} para coordinar el diagnóstico gratuito.`;

        showFeedback('success', dict.ok_title, okBody);
        form.reset();

        if (window.turnstile) {
          window.turnstile.reset();
        }
      } catch (err) {
        showFeedback(
          'error',
          dict.err_server_title,
          err.message || dict.err_server_generic,
        );
        if (window.turnstile) {
          window.turnstile.reset();
        }
      } finally {
        setLoadingState(false);
      }
    });
  }
});
