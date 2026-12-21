document.documentElement.classList.add('js');

// Mobile navigation
const menuButton = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

if (menuButton && navLinks) {
  menuButton.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
    });
  });
}

// Footer year
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

// Small scroll reveal. If IntersectionObserver is unavailable, content stays visible.
const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

// Circular galleries: native touch scrolling, arrows, keyboard and slide dots.
// The original cards remain in the DOM; only boundary copies enable the seamless loop.
document.querySelectorAll('[data-carousel]').forEach((gallery) => {
  const viewport = gallery.querySelector('.carousel-viewport');
  const track = gallery.querySelector('.carousel-track');
  const controls = document.querySelector('[data-controls="' + gallery.dataset.carousel + '"]');
  const dotsBox = gallery.querySelector('[data-dots]');
  const count = controls.querySelector('.carousel-count');
  const originals = Array.from(track.children);
  const total = originals.length;
  if (total < 2) return;

  const copies = Math.min(3, total);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const titles = originals.map(card => card.querySelector('h3').textContent.trim());
  const makeCopy = card => {
    const clone = card.cloneNode(true);
    clone.dataset.clone = 'true';
    clone.setAttribute('aria-hidden', 'true');
    [clone, ...clone.querySelectorAll('a, button, input, textarea, select, [tabindex]')]
      .forEach(el => el.setAttribute('tabindex', '-1'));
    clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    return clone;
  };

  const headCopies = originals.slice(-copies).map(makeCopy);
  const tailCopies = originals.slice(0, copies).map(makeCopy);
  track.prepend(...headCopies);
  track.append(...tailCopies);
  const slides = Array.from(track.children);
  let target = copies, selected = 0, timer, resizeTimer;
  let jumping = false;

  originals.forEach((card, i) => {
    card.dataset.slideIndex = String(i);
  });
  gallery.classList.add('carousel-enhanced');
  controls.hidden = false;
  dotsBox.hidden = false;
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', viewport.getAttribute('aria-label') + ' — use left and right arrow keys to browse');

  const dots = titles.map((title, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-dot';
    button.setAttribute('aria-label', 'Show ' + title);
    button.addEventListener('click', () => {
      const options = slides.map((_, idx) => idx)
        .filter(idx => logical(idx) === i);
      const nearest = options.reduce((a, b) => Math.abs(a - target) <= Math.abs(b - target) ? a : b);
      move(nearest);
    });
    dotsBox.appendChild(button);
    return button;
  });

  function logical(index) { return ((index - copies) % total + total) % total; }
  function centerPosition(index) {
    const slide = slides[index];
    const box = slide.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    return viewport.scrollLeft + box.left + box.width / 2 - view.left - viewport.clientWidth / 2;
  }
  function closestSlide() {
    let best = copies, distance = Infinity;
    slides.forEach((_, i) => {
      const d = Math.abs(centerPosition(i) - viewport.scrollLeft);
      if (d < distance) { best = i; distance = d; }
    });
    return best;
  }
  function paint(index) {
    selected = logical(index);
    slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
    dots.forEach((dot, i) => i === selected ? dot.setAttribute('aria-current', 'true') : dot.removeAttribute('aria-current'));
    const label = (selected + 1) + ' / ' + total;
    if (count.textContent !== label) {
      count.textContent = label;
      count.setAttribute('aria-label', 'Showing ' + titles[selected] + ', ' + (selected + 1) + ' of ' + total);
    }
  }
  function jump(index) {
    jumping = true;
    target = index;
    viewport.scrollTo({ left: centerPosition(index), behavior: 'instant' });
    paint(index);
    requestAnimationFrame(() => { jumping = false; });
  }
  function settle() {
    if (jumping) return;
    const index = closestSlide();
    if (index < copies || index >= copies + total) jump(copies + logical(index));
    else { target = index; paint(index); }
  }
  function move(index) {
    // Normalize before moving if a rapid series of clicks reaches the clone buffer.
    if (index < 1 || index > slides.length - 2) {
      const step = index - target;
      jump(copies + logical(target));
      index = target + step;
    }
    target = Math.max(0, Math.min(slides.length - 1, index));
    viewport.scrollTo({ left: centerPosition(target), behavior: reduced.matches ? 'instant' : 'smooth' });
    if (reduced.matches) settle();
  }
  controls.querySelector('[data-prev]').addEventListener('click', () => move(target - 1));
  controls.querySelector('[data-next]').addEventListener('click', () => move(target + 1));
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(target + (event.key === 'ArrowRight' ? 1 : -1));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      move(copies + (event.key === 'Home' ? 0 : total - 1));
    }
  });
  viewport.addEventListener('scroll', () => {
    if (jumping) return;
    clearTimeout(timer);
    timer = setTimeout(settle, 140);
  }, { passive: true });
  viewport.addEventListener('scrollend', () => {
    clearTimeout(timer);
    settle();
  });
  // Keep the same logical card centered after rotating or resizing a device.
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => jump(copies + selected), 120);
  }, { passive: true });
  jump(copies);
  requestAnimationFrame(() => jump(copies));
});

// Escape dismisses the mobile navigation.
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && navLinks && navLinks.classList.contains('open')) {
    navLinks.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.focus();
  }
});
