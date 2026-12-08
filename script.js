document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('[data-nav-toggle]');
  const shell = document.querySelector('.app-shell');
  const yearNode = document.querySelector('[data-year]');

  if (yearNode) yearNode.textContent = new Date().getFullYear();

  const accountBadges = document.querySelectorAll('.avatar-pill');
  const profileParams = new URLSearchParams(window.location.search);
  const publicMusicianProfile = document.getElementById('musician-profile-name')
    && profileParams.get('view') !== 'owner';
  if (accountBadges.length) {
    const apiBase = `${window.location.protocol}//${window.location.hostname}:3000/api`;
    fetch(`${apiBase}/auth/me`, { credentials: 'include' })
      .then((response) => {
        if (response.status === 401) {
          if (publicMusicianProfile) return null;
          const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
          window.location.replace(`login.html?next=${encodeURIComponent(next)}`);
          return null;
        }
        if (!response.ok) throw new Error(`Account lookup failed (${response.status}).`);
        return response.json();
      })
      .then((result) => {
        if (!result || !result.user) {
          if (publicMusicianProfile) {
            accountBadges.forEach((badge) => {
              const avatar = badge.querySelector('.avatar');
              const name = Array.from(badge.children).find((child) => !child.classList.contains('avatar'));
              if (avatar) avatar.textContent = 'G';
              if (name) name.textContent = 'Sign in';
              badge.href = 'login.html';
              badge.title = 'Sign in';
            });
          }
          return;
        }

        const savedName = typeof result.user.name === 'string' ? result.user.name.trim() : '';
        const accountName = savedName || (result.user.role === 'musician' ? 'Musician' : 'Client');
        const initials = accountName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => Array.from(part)[0].toUpperCase())
          .join('');

        accountBadges.forEach((badge) => {
          const avatar = badge.querySelector('.avatar');
          const name = Array.from(badge.children).find((child) => !child.classList.contains('avatar'));
          if (avatar) avatar.textContent = initials;
          if (name) name.textContent = accountName;
          badge.title = accountName;
        });

        document.querySelectorAll('[data-account-name]').forEach((node) => {
          node.textContent = accountName;
        });
        document.querySelectorAll('[data-account-initials]').forEach((node) => {
          node.textContent = initials;
        });
        if (profileParams.get('view') === 'owner') {
          document.querySelectorAll('[data-owner-account-name]').forEach((node) => {
            node.textContent = accountName;
          });
        }
      })
      .catch((error) => console.error('Could not load the signed-in account name:', error));
  }

  if (toggle && shell) {
    toggle.addEventListener('click', () => {
      shell.classList.toggle('nav-open');
    });
  }

  document.querySelectorAll('[data-admin-nav]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      window.location.replace(link.href);
    });
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    if (link.href === window.location.href) {
      link.classList.add('active');
    }
  });

  const profilePhotoInput = document.getElementById('profilePhotoInput');
  const profilePhotoPreview = document.getElementById('profilePhotoPreview');

  if (profilePhotoInput && profilePhotoPreview) {
    profilePhotoInput.addEventListener('change', function() {
      const file = this.files && this.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(event) {
        profilePhotoPreview.src = event.target.result;
        showToast('success', 'Photo updated', 'Your profile photo has been uploaded');
      };
      reader.readAsDataURL(file);
    });
  }

  const userPhotoInput = document.getElementById('userPhotoInput');
  const userAvatarPreview = document.getElementById('user-avatar-preview');

  if (userPhotoInput && userAvatarPreview) {
    userPhotoInput.addEventListener('change', function() {
      const file = this.files && this.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function(event) {
        const result = event.target.result;
        userAvatarPreview.textContent = '';
        userAvatarPreview.style.backgroundImage = `url('${result}')`;
        userAvatarPreview.style.backgroundSize = 'cover';
        userAvatarPreview.style.backgroundPosition = 'center';
        userAvatarPreview.style.color = 'transparent';
        showToast('success', 'Photo added', 'Your profile photo has been updated.');
      };
      reader.readAsDataURL(file);
    });
  }

  // Toast notification system
  function showToast(type, title, message, duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || '✓'}</div>
      <div class="toast-content">
        <p class="toast-title">${title}</p>
        ${message ? `<p class="toast-message">${message}</p>` : ''}
      </div>
      <button class="toast-close" type="button" aria-label="Close notification">×</button>
    `;

    container.appendChild(toast);
    
    // Close toast on button click
    toast.querySelector('.toast-close').addEventListener('click', () => {
      toast.classList.add('closing');
      setTimeout(() => toast.remove(), 200);
    });

    // Auto-close toast after duration
    const timeout = setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.add('closing');
        setTimeout(() => toast.remove(), 200);
      }
    }, duration);

    // Clear timeout if user manually closes
    toast.querySelector('.toast-close').addEventListener('click', () => clearTimeout(timeout));
  }

  // Logout modal handlers (open/close/confirm)
  const logoutButtons = document.querySelectorAll('.logout-btn');
  const logoutModal = document.getElementById('logout-modal');
  if (logoutButtons && logoutModal) {
    logoutButtons.forEach(btn => btn.addEventListener('click', () => {
      logoutModal.classList.remove('closing');
      logoutModal.classList.add('open');
      logoutModal.setAttribute('aria-hidden', 'false');
    }));

    logoutModal.querySelector('.modal-cancel').addEventListener('click', () => {
      logoutModal.classList.add('closing');
      setTimeout(() => {
        logoutModal.classList.remove('open', 'closing');
        logoutModal.setAttribute('aria-hidden', 'true');
      }, 200);
    });

    logoutModal.querySelector('.modal-confirm').addEventListener('click', () => {
      const confirmButton = logoutModal.querySelector('.modal-confirm');
      confirmButton.disabled = true;
      showToast('info', 'Logging out', 'Ending your session...');
      fetch(`${window.location.protocol}//${window.location.hostname}:3000/api/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      }).then((response) => {
        if (!response.ok) throw new Error('Could not end your session. Please try again.');
        window.location.href = 'index.html';
      }).catch((error) => {
        confirmButton.disabled = false;
        showToast('error', 'Logout failed', error.message);
      });
    });

    // close modal when clicking outside the dialog
    logoutModal.addEventListener('click', (e) => {
      if (e.target === logoutModal) {
        logoutModal.classList.add('closing');
        setTimeout(() => {
          logoutModal.classList.remove('open', 'closing');
          logoutModal.setAttribute('aria-hidden', 'true');
        }, 200);
      }
    });

    // close modal with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && logoutModal.classList.contains('open')) {
        logoutModal.classList.add('closing');
        setTimeout(() => {
          logoutModal.classList.remove('open', 'closing');
          logoutModal.setAttribute('aria-hidden', 'true');
        }, 200);
      }
    });
  }

  // Quick-book panel: open with details when clicking a featured Book button
  const quickPanel = document.getElementById('quick-book-panel');
  const quickName = document.getElementById('quick-name');
  const quickMeta = document.getElementById('quick-meta');
  const quickAvatar = document.getElementById('quick-avatar');
  const quickDesc = document.getElementById('quick-desc');
  const quickBookLink = document.getElementById('quick-book');
  const quickProfileLink = document.getElementById('quick-profile');

  document.querySelectorAll('.book-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const item = btn.closest('.musician-item');
      if (!item) return;
      const nameNode = item.querySelector('strong');
      const metaNode = item.querySelector('.muted');
      const avatarNode = item.querySelector('.musician-avatar');
      // populate quick panel
      quickName.textContent = nameNode ? nameNode.textContent : 'Artist';
      quickMeta.textContent = metaNode ? metaNode.textContent : '';
      quickDesc.textContent = item.dataset.description || '';
      quickAvatar.textContent = avatarNode ? avatarNode.textContent : '';
      // set booking link (optionally add query param)
      const slug = (nameNode && nameNode.textContent) ? encodeURIComponent(nameNode.textContent.toLowerCase().replace(/\s+/g,'-')) : '';
      quickBookLink.href = `bookingrequest.html?artist=${slug}`;
      quickProfileLink.href = `musician-profile.html?view=client&artist=${slug}`;
      quickPanel.classList.add('open');
      quickPanel.setAttribute('aria-hidden', 'false');
      // Show toast notification
      const artistName = nameNode ? nameNode.textContent : 'Artist';
      showToast('info', 'Artist selected', `Quick view opened for ${artistName}`);
    });
  });

  // close quick panel
  const quickClose = quickPanel && quickPanel.querySelector('.quick-close');
  if (quickClose) quickClose.addEventListener('click', () => {
    quickPanel.classList.remove('open');
    quickPanel.setAttribute('aria-hidden', 'true');
  });

  // click outside to close
  document.addEventListener('click', (e) => {
    if (!quickPanel) return;
    if (!quickPanel.classList.contains('open')) return;
    const within = e.composedPath && e.composedPath().includes(quickPanel);
    const isBtn = e.target.closest && e.target.closest('.book-btn');
    if (!within && !isBtn) {
      quickPanel.classList.remove('open');
      quickPanel.setAttribute('aria-hidden', 'true');
    }
  });

  // close quick panel with Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && quickPanel && quickPanel.classList.contains('open')) {
      quickPanel.classList.remove('open');
      quickPanel.setAttribute('aria-hidden', 'true');
    }
  });

  // Search hero: autocomplete and filter chips
  const searchInput = document.getElementById('search-hero-input');
  const searchAutocomplete = document.getElementById('search-autocomplete');
  const filterChips = document.querySelectorAll('.filter-chip');

  if (searchInput && searchAutocomplete) {
    searchInput.addEventListener('focus', () => {
      searchAutocomplete.classList.add('show');
    });

    searchInput.addEventListener('blur', () => {
      setTimeout(() => searchAutocomplete.classList.remove('show'), 160);
    });

    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      const items = searchAutocomplete.querySelectorAll('.autocomplete-item');
      items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = query && !text.includes(query) ? 'none' : 'block';
      });
    });

    // Keyboard navigation for autocomplete items
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = Array.from(searchAutocomplete.querySelectorAll('.autocomplete-item:not([style*="display: none"])'));
        if (items.length === 0) return;
        const current = document.activeElement;
        if (current === searchInput) {
          items[0].focus();
        } else {
          const idx = items.indexOf(current);
          if (e.key === 'ArrowDown') {
            items[(idx + 1) % items.length].focus();
          } else {
            items[(idx - 1 + items.length) % items.length].focus();
          }
        }
      }
    });

    searchAutocomplete.querySelectorAll('.autocomplete-item').forEach(item => {
      item.addEventListener('click', () => {
        searchInput.value = item.dataset.query || item.textContent;
        searchAutocomplete.classList.remove('show');
      });

      // Keyboard support for selecting autocomplete items
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          searchInput.value = item.dataset.query || item.textContent;
          searchAutocomplete.classList.remove('show');
          searchInput.focus();
        }
      });
    });
  }

  // Filter chips: toggle active state and redirect to musician discovery with genre filter
  filterChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const filter = chip.dataset.filter;
      if (filter) {
        // Redirect to nearby-musicians.html with genre filter
        window.location.href = `nearby-musicians.html?genre=${encodeURIComponent(filter)}`;
      }
    });
  });

  // Mobile menu toggle
  const menuToggle = document.getElementById('menu-toggle');
  const overflowMenu = document.getElementById('overflow-menu');
  
  if (menuToggle && overflowMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', !isOpen);
      overflowMenu.classList.toggle('open');
    });

    // close menu when clicking a link
    overflowMenu.querySelectorAll('.overflow-item').forEach(item => {
      item.addEventListener('click', () => {
        menuToggle.setAttribute('aria-expanded', 'false');
        overflowMenu.classList.remove('open');
      });
    });

    // close menu when clicking outside
    document.addEventListener('click', (e) => {
      const isMenuClick = e.target.closest('.menu-toggle') || e.target.closest('.overflow-menu');
      if (!isMenuClick && overflowMenu.classList.contains('open')) {
        menuToggle.setAttribute('aria-expanded', 'false');
        overflowMenu.classList.remove('open');
      }
    });

    // close menu with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overflowMenu.classList.contains('open')) {
        menuToggle.setAttribute('aria-expanded', 'false');
        overflowMenu.classList.remove('open');
        menuToggle.focus();
      }
    });
  }

  // Performance: Image lazy-loading with Intersection Observer (fallback for older browsers)
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target;
          // Add loading class for fade-in effect
          img.classList.add('loaded');
          // Disconnect observer for this image
          imageObserver.unobserve(img);
        }
      });
    }, { rootMargin: '50px' }); // Start loading 50px before entering viewport

    // Observe all lazy-loaded images
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      imageObserver.observe(img);
    });
  }

  // Add fade-in effect to all images on load
  document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('load', () => {
      img.style.opacity = '1';
    });
    // If image is already cached/loaded, set opacity to 1
    if (img.complete) {
      img.style.opacity = '1';
    }
  });

  // Optimize CSS: Print media query
  const style = document.createElement('style');
  style.textContent = `
    @media print {
      img { max-width: 100%; }
      .map-surface { break-inside: avoid; }
    }
  `;
  document.head.appendChild(style);
});

