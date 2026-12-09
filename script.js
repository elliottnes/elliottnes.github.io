// Smooth horizontal scroll helper (supports inline calls and data-scroll attributes)
function scrollSection(rowId, distance) {
  const row = document.getElementById(rowId);
  if (row) {
    row.scrollBy({ left: distance, behavior: 'smooth' });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  /* -------------------------------------------------------------
     ABOUT SLIDE-OUT DRAWER
  ------------------------------------------------------------- */
  const openAboutBtns = document.querySelectorAll('.js-open-about, #openAboutBtn');
  const closeAboutBtn = document.getElementById('closeAboutBtn');
  const aboutDrawer = document.getElementById('aboutDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');

  function openDrawer() {
    if (aboutDrawer) aboutDrawer.classList.add('open');
    if (drawerBackdrop) drawerBackdrop.classList.add('open');
  }

  function closeDrawer() {
    if (aboutDrawer) aboutDrawer.classList.remove('open');
    if (drawerBackdrop) drawerBackdrop.classList.remove('open');
  }

  openAboutBtns.forEach((btn) => btn.addEventListener('click', openDrawer));
  if (closeAboutBtn) closeAboutBtn.addEventListener('click', closeDrawer);
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

  /* -------------------------------------------------------------
     CAROUSEL ARROWS & END-STATE DIMMING
  ------------------------------------------------------------- */
  const managedRows = new Set();

  function updateRowButtons(row) {
    if (!row) return;
    const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
    const atStart = row.scrollLeft <= 2;
    const atEnd = row.scrollLeft >= maxScroll - 2;

    const targetedButtons = row.id
      ? Array.from(document.querySelectorAll(`.scroll-arrow-btn[data-scroll-target="${row.id}"]`))
      : [];

    const section = row.closest('.design-section');
    const buttons = targetedButtons.length
      ? targetedButtons
      : section
        ? Array.from(section.querySelectorAll('.scroll-arrow-btn'))
        : [];

    buttons.forEach((btn, idx) => {
      const hasExplicitDir = btn.dataset.scrollDirection !== undefined;
      const dir = hasExplicitDir ? Number(btn.dataset.scrollDirection) : idx === 0 ? -1 : 1;
      btn.disabled = dir < 0 ? atStart : atEnd;
    });
  }

  document.querySelectorAll('.scroll-arrow-btn').forEach((btn) => {
    const targetId = btn.dataset.scrollTarget;
    const section = btn.closest('.design-section');
    const row = targetId
      ? document.getElementById(targetId)
      : section
        ? section.querySelector('.scroll-row')
        : null;

    if (!row) return;
    managedRows.add(row);

    if (targetId && btn.dataset.scrollDirection !== undefined) {
      const direction = Number(btn.dataset.scrollDirection) || 1;
      btn.addEventListener('click', () => {
        const step = Math.max(260, Math.round(row.clientWidth * 0.75)) * direction;
        row.scrollBy({ left: step, behavior: 'smooth' });
      });
    }
  });

  managedRows.forEach((row) => {
    updateRowButtons(row);
    row.addEventListener('scroll', () => updateRowButtons(row), { passive: true });
  });

  window.addEventListener('resize', () => {
    managedRows.forEach((row) => updateRowButtons(row));
  });

  /* -------------------------------------------------------------
     CLICK-AND-DRAG HORIZONTAL SCROLL WITH RAMPED RELEASE
  ------------------------------------------------------------- */
  document.querySelectorAll('.scroll-row').forEach((row) => {
    let isDown = false;
    let startX = 0;
    let startScrollLeft = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0; // px per ms
    let hasDragged = false;
    let coastFrame = null;

    row.addEventListener('dragstart', (e) => {
      e.preventDefault();
    });

    row.querySelectorAll('a, img').forEach((el) => {
      el.setAttribute('draggable', 'false');
    });

    function stopCoast() {
      if (coastFrame) {
        cancelAnimationFrame(coastFrame);
        coastFrame = null;
      }
      row.classList.remove('is-coasting');
    }

    function rampCoast() {
      stopCoast();
      if (Math.abs(velocity) < 0.05) return;

      row.classList.add('is-coasting');
      let prevTime = performance.now();

      function step(now) {
        const dt = Math.min(32, now - prevTime);
        prevTime = now;

        row.scrollLeft -= velocity * dt;
        velocity *= Math.pow(0.92, dt / 16);

        const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
        if (Math.abs(velocity) < 0.04 || row.scrollLeft <= 0 || row.scrollLeft >= maxScroll) {
          stopCoast();
          return;
        }
        coastFrame = requestAnimationFrame(step);
      }

      coastFrame = requestAnimationFrame(step);
    }

    row.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      stopCoast();
      isDown = true;
      hasDragged = false;
      startX = e.pageX - row.offsetLeft;
      lastX = e.pageX;
      lastTime = performance.now();
      velocity = 0;
      startScrollLeft = row.scrollLeft;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const dxFromLast = e.pageX - lastX;
      velocity = dxFromLast / dt;
      lastX = e.pageX;
      lastTime = now;

      const x = e.pageX - row.offsetLeft;
      const walk = x - startX;
      if (Math.abs(walk) > 5) {
        hasDragged = true;
        row.classList.add('is-dragging');
      }
      if (hasDragged) {
        e.preventDefault();
        row.scrollLeft = startScrollLeft - walk;
      }
    });

    window.addEventListener('mouseup', () => {
      if (!isDown) return;
      isDown = false;
      row.classList.remove('is-dragging');
      if (hasDragged) {
        rampCoast();
      }
    });

    row.addEventListener(
      'click',
      (e) => {
        if (hasDragged) {
          e.preventDefault();
          e.stopPropagation();
          hasDragged = false;
        }
      },
      true
    );
  });

  /* -------------------------------------------------------------
     ARTWORK INDOOR / OUTDOOR FILTERING
  ------------------------------------------------------------- */
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
  const artworkItems = Array.from(document.querySelectorAll('.artwork-item'));

  function applyArtworkFilter(filterValue) {
    artworkItems.forEach((item) => {
      const img = item.querySelector('img');
      const category = img ? img.dataset.category : '';
      const matches = filterValue === 'all' || category === filterValue;
      item.classList.toggle('is-hidden', !matches);
    });
  }

  if (filterButtons.length > 0 && artworkItems.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selectedFilter = btn.dataset.filter || 'all';
        filterButtons.forEach((b) => b.classList.toggle('active', b === btn));
        applyArtworkFilter(selectedFilter);
      });
    });
  }

  /* -------------------------------------------------------------
     SECTION- & FILTER-ISOLATED LIGHTBOX WITH KEYBOARD & BACKDROP CONTROLS
  ------------------------------------------------------------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  const triggers = Array.from(document.querySelectorAll('.lightbox-trigger'));

  let activeGroup = [];
  let currentIndex = 0;

  function isTriggerVisible(triggerEl) {
    const parentItem = triggerEl.closest('.artwork-item');
    if (parentItem && parentItem.classList.contains('is-hidden')) return false;
    return true;
  }

  function getGroupTriggers(triggerEl) {
    const groupName = triggerEl.dataset.lightboxGroup;
    const baseList = groupName
      ? triggers.filter((el) => el.dataset.lightboxGroup === groupName)
      : triggers;
    return baseList.filter(isTriggerVisible);
  }

  function showImage(index) {
    if (!activeGroup.length) return;
    if (index < 0) index = activeGroup.length - 1;
    if (index >= activeGroup.length) index = 0;
    currentIndex = index;

    const showArrows = activeGroup.length > 1;
    if (lightboxPrev) lightboxPrev.style.display = showArrows ? '' : 'none';
    if (lightboxNext) lightboxNext.style.display = showArrows ? '' : 'none';

    const target = activeGroup[currentIndex];
    if (lightboxImg) {
      lightboxImg.src = target.src;
      lightboxImg.alt = target.alt || '';
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = target.alt || '';
    }
  }

  function closeLightbox() {
    if (lightbox) lightbox.classList.remove('open');
  }

  if (lightbox && triggers.length > 0) {
    triggers.forEach((img) => {
      img.addEventListener('click', () => {
        activeGroup = getGroupTriggers(img);
        const idx = activeGroup.indexOf(img);
        showImage(idx >= 0 ? idx : 0);
        lightbox.classList.add('open');
      });
    });

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (lightboxPrev) lightboxPrev.addEventListener('click', () => showImage(currentIndex - 1));
    if (lightboxNext) lightboxNext.addEventListener('click', () => showImage(currentIndex + 1));

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeLightbox();
    }
    if (!lightbox || !lightbox.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') showImage(currentIndex - 1);
    if (e.key === 'ArrowRight') showImage(currentIndex + 1);
  });
});