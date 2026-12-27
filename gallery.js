function syncGalleryTileAvailability(tile, img) {
  if (!tile || tile.getAttribute('role') !== 'button') return;
  const failed = tile.classList.contains('image-unavailable');
  tile.tabIndex = failed ? -1 : 0;
  tile.setAttribute('aria-label', (failed ? 'Image temporarily unavailable: ' : 'View ') + img.alt);
  if (failed) tile.setAttribute('aria-disabled', 'true');
  else tile.removeAttribute('aria-disabled');
}

function installGalleryImageReliability() {
  if (!document.getElementById('gallery-reliability-styles')) {
    const style = document.createElement('style');
    style.id = 'gallery-reliability-styles';
    style.textContent = `
      .gallery-item.image-unavailable {
        background:
          radial-gradient(circle at 50% 35%, rgba(99,102,241,.16), transparent 40%),
          linear-gradient(145deg, rgba(15,23,42,.96), rgba(9,12,24,.98));
      }
      .gallery-item.image-unavailable .gallery-img {
        opacity: 0;
      }
      .gallery-item.image-unavailable::after {
        content: 'Image temporarily unavailable';
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 24px;
        color: #94a3b8;
        font-size: .82rem;
        text-align: center;
        pointer-events: none;
      }
      .gallery-item.image-unavailable .gallery-caption {
        opacity: 1;
        transform: translateY(0);
        z-index: 2;
      }
      @media (hover: none), (pointer: coarse) {
        .gallery-caption {
          opacity: 1;
          transform: translateY(0);
          padding: 30px 14px 14px;
          font-size: 1rem;
        }
        .gallery-item:hover {
          transform: none;
        }
        .gallery-item:hover .gallery-img {
          transform: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  document.querySelectorAll('.gallery-item img').forEach((img) => {
    const item = img.closest('.gallery-item');
    const originalSrc = img.getAttribute('src') || '';

    // Several third-party image hosts reject requests carrying another site's
    // origin as the referrer. Ask the browser for the image without leaking the
    // portfolio URL, which also prevents the broken-image state seen on mobile.
    img.referrerPolicy = 'no-referrer';
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.decoding = 'async';

    const markLoaded = () => {
      item?.classList.remove('image-unavailable');
      syncGalleryTileAvailability(item, img);
      img.dataset.galleryRetry = 'done';
    };

    const fallbackSrc = img.dataset.fallbackSrc || '';

    const markFailed = () => {
      if (img.dataset.galleryRetry !== '1' && originalSrc) {
        img.dataset.galleryRetry = '1';
        // Re-request the same-origin proxy once in case the first request was transient.
        img.removeAttribute('src');
        requestAnimationFrame(() => {
          img.src = originalSrc;
        });
        return;
      }

      if (fallbackSrc && img.dataset.galleryFallback !== '1') {
        img.dataset.galleryFallback = '1';
        img.removeAttribute('src');
        requestAnimationFrame(() => {
          img.src = fallbackSrc;
        });
        return;
      }

      item?.classList.add('image-unavailable');
      syncGalleryTileAvailability(item, img);
    };

    img.addEventListener('load', markLoaded);
    img.addEventListener('error', markFailed);

    // If parsing started the request before this script applied no-referrer,
    // immediately retry an already-broken image with the corrected policy.
    if (img.complete && img.naturalWidth === 0 && originalSrc) {
      markFailed();
    }
  });
}

// Run immediately because Gallery.html loads this script after the gallery
// markup. This lets lazy images receive the corrected referrer policy before
// they enter the viewport, instead of waiting for DOMContentLoaded.
installGalleryImageReliability();

window.initGallery = function() {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // A tile can always be reached by keyboard, even before it intersects.
  if (!motion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('awaiting-view');
        observer.unobserve(entry.target);
      }
    }, {rootMargin:'100px'});
    document.querySelectorAll('.gallery-item').forEach(tile => {
      if (tile.getBoundingClientRect().top > innerHeight + 100) tile.classList.add('awaiting-view');
      observer.observe(tile);
    });
  }

  // Lightbox Logic
  const galleryItems = document.querySelectorAll('.gallery-item img');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = lightbox.querySelector('.lightbox-content');
  const lightboxCaption = lightbox.querySelector('.lightbox-caption');
  const closeBtn = lightbox.querySelector('.lightbox-close');
  const prevBtn = lightbox.querySelector('.lightbox-prev');
  const nextBtn = lightbox.querySelector('.lightbox-next');

  let currentIndex = 0;
  let opener;
  let previousOverflow = '';
  const totalItems = galleryItems.length;

  // If no gallery items, stop
  if (totalItems === 0) return;

  const openLightbox = (index, source) => {
    currentIndex = index;
    const img = galleryItems[currentIndex];
    if (!img.naturalWidth) return;
    lightboxImg.referrerPolicy = 'no-referrer';
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    if (lightboxCaption) {
      lightboxCaption.textContent = img.alt;
    }
    opener = source || img.closest('.gallery-item');
    previousOverflow = document.body.style.overflow;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
    closeBtn?.focus({ preventScroll: true });
  };

  const closeLightbox = () => {
    lightbox.classList.remove('active');
    document.body.style.overflow = previousOverflow;
    opener?.focus({ preventScroll: true });
  };

  const updateLightboxImage = () => {
    const show = () => {
      const img = galleryItems[currentIndex];
      // Lazy thumbnails farther down the page might not have loaded yet.
      // The non-lazy lightbox image can fetch the same original URL directly.
      lightboxImg.referrerPolicy = 'no-referrer';
      lightboxImg.src = img.currentSrc || img.src;
      lightboxImg.alt = img.alt;
      if (lightboxCaption) lightboxCaption.textContent = img.alt;
    };
    show();
    if (!motion.matches) lightboxImg.animate?.([{opacity:.5},{opacity:1}],{duration:180});
  };

  const stepImage = (direction) => {
    // Skip thumbnails that have already exhausted their retry/fallback
    // instead of presenting a known-broken photograph in the viewer.
    let next = currentIndex;
    for (let i = 1; i < totalItems; i++) {
      next = (next + direction + totalItems) % totalItems;
      if (!galleryItems[next].closest('.image-unavailable')) {
        currentIndex = next;
        updateLightboxImage();
        return;
      }
    }
  };
  const nextImage = () => stepImage(1);
  const prevImage = () => stepImage(-1);

  const index = document.querySelector('.gallery-index');
  if (index) {
    index.hidden = false;
    const random = document.getElementById('shuffle-memory');
    let last = -1;
    random.addEventListener('click', async () => {
      if (random.getAttribute('aria-busy') === 'true') return;
      const choices = Array.from(galleryItems.keys()).filter(i => i !== last &&
        !galleryItems[i].closest('.image-unavailable') &&
        new URL(galleryItems[i].src).origin === location.origin);
      random.setAttribute('aria-busy', 'true');
      try {
        while (choices.length) {
          const [i] = choices.splice(Math.floor(Math.random()*choices.length),1);
          const img = galleryItems[i];
          img.loading = 'eager';
          try { await img.decode(); } catch { continue; }
          if (lightbox.classList.contains('active') || !index.isConnected) return;
          last = i;
          openLightbox(i, random);
          return;
        }
        random.textContent = 'No local memories available';
      } finally { random.removeAttribute('aria-busy'); }
    });
  }

  // Event Listeners
  galleryItems.forEach((img, index) => {
    const tile = img.closest('.gallery-item');
    tile.setAttribute('role', 'button');
    syncGalleryTileAvailability(tile, img);
    tile.setAttribute('aria-haspopup', 'dialog');
    tile.addEventListener('click', () => openLightbox(index));
    tile.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) openLightbox(index);
    });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      prevImage();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      nextImage();
    });
  }

  // Close on background click
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.classList.contains('lightbox-content-wrapper')) {
        closeLightbox();
      }
    });

    // Swipe Support
    let touchStartX = 0;
    let touchEndX = 0;
    let touchStartY = 0;
    let touchEndY = 0;

    lightbox.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    lightbox.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      touchEndY = e.changedTouches[0].screenY;
      handleSwipe();
    }, { passive: true });

    const handleSwipe = () => {
      const diffX = touchStartX - touchEndX;
      const diffY = touchStartY - touchEndY;

      // Vertical swipe to close
      if (Math.abs(diffY) > 50) {
        closeLightbox();
        return;
      }

      // Horizontal swipe to navigate
      if (Math.abs(diffX) > 50) {
        if (diffX > 0) nextImage();
        else prevImage();
      }
    };
  }

  // Keyboard Navigation
  document.addEventListener('keydown', (e) => {
    if (!lightbox || !lightbox.classList.contains('active')) return;

    if (e.key === 'Tab') {
      if (e.shiftKey && document.activeElement === closeBtn) {
        e.preventDefault(); nextBtn.focus();
      } else if (!e.shiftKey && document.activeElement === nextBtn) {
        e.preventDefault(); closeBtn.focus();
      }
    }
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') nextImage();
    if (e.key === 'ArrowLeft') prevImage();
  });
};

document.addEventListener('DOMContentLoaded', () => {
  window.initGallery();
});
