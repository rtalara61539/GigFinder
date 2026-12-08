(function () {
  const api = window.GigFinderAPI;
  const placeholderImage = 'src/img/development-profile-placeholder.svg';

  function makeElement(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function formatRate(value) {
    return Number(value || 0).toLocaleString('en-PH', {
      style: 'currency',
      currency: 'PHP',
      maximumFractionDigits: 0
    });
  }

  function initials(name) {
    return String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0].toUpperCase())
      .join('');
  }

  function formatLocation(musician) {
    const location = String(musician.location || '').trim();
    const province = String(musician.province || '').trim();
    if (!location) return province || 'Davao del Sur';
    if (!province || location.toLowerCase().includes(province.toLowerCase())) return location;
    return `${location}, ${province}`;
  }

  function setStatus(node, message, isError) {
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('error-text', Boolean(isError));
  }

  function addImage(container, src, alt, className) {
    const image = makeElement('img', className);
    image.src = src || placeholderImage;
    image.alt = alt;
    image.loading = 'lazy';
    image.addEventListener('error', () => {
      image.src = placeholderImage;
    }, { once: true });
    container.appendChild(image);
  }

  function renderDirectoryCard(musician) {
    const card = makeElement('article', 'artist-card');
    const photo = makeElement('div', 'artist-photo');
    const placeholder = makeElement('span', 'artist-placeholder', initials(musician.name));
    photo.appendChild(placeholder);
    if (musician.profile_photo) {
      addImage(photo, musician.profile_photo, `${musician.name} profile image`, 'artist-image');
    }
    photo.appendChild(makeElement('span', 'availability-badge', musician.is_available ? 'Available' : 'Unavailable'));
    card.appendChild(photo);

    const body = makeElement('div', 'artist-body');
    body.appendChild(makeElement('h3', '', musician.name));
    const type = String(musician.performer_type || 'musician')
      .replace(/(^|[- ])\w/g, (letter) => letter.toUpperCase());
    body.appendChild(makeElement('p', 'artist-genre', [type, musician.genre].filter(Boolean).join(' • ')));
    body.appendChild(makeElement('div', 'artist-location', `Location: ${formatLocation(musician)}`));
    if (musician.performer_type === 'band') {
      body.appendChild(makeElement('div', 'artist-tags', `${Number(musician.band_members_count || 0)} registered band members`));
    } else if (musician.band_name) {
      body.appendChild(makeElement('div', 'artist-tags', `Member of ${musician.band_name}`));
    }

    const footer = makeElement('div', 'artist-footer');
    footer.appendChild(makeElement('strong', '', `${formatRate(musician.hourly_rate)}/hr`));
    const actions = makeElement('div', 'artist-actions');
    const profileLink = makeElement('a', 'btn btn-secondary', 'View profile');
    profileLink.href = `musician-profile.html?artist=${encodeURIComponent(musician.id)}&view=client`;
    const bookingLink = makeElement('a', 'btn btn-primary', 'Book');
    bookingLink.href = `booking.html?artist=${encodeURIComponent(musician.id)}&view=client`;
    actions.append(profileLink, bookingLink);
    footer.appendChild(actions);
    body.appendChild(footer);
    card.appendChild(body);
    return card;
  }

  function renderBookingSuggestion(musician, select) {
    const card = makeElement('div', 'card suggestion-card');
    const header = makeElement('div', 'musician-card');
    const meta = makeElement('div', 'musician-meta');
    const avatar = makeElement('div', 'musician-avatar', initials(musician.name));
    const details = makeElement('div');
    details.appendChild(makeElement('strong', '', musician.name));
    details.appendChild(makeElement('div', 'muted', `${musician.performer_type} • ${formatLocation(musician)}`));
    meta.append(avatar, details);
    header.appendChild(meta);
    header.appendChild(makeElement('span', 'badge', 'Available'));
    card.appendChild(header);
    card.appendChild(makeElement('p', 'muted', musician.genre || 'Genre not specified'));
    card.appendChild(makeElement('p', 'muted', `${formatRate(musician.hourly_rate)}/hr`));

    const actions = makeElement('div', 'inline-actions');
    actions.style.marginTop = '10px';
    const profileLink = makeElement('a', 'btn btn-secondary', 'View profile');
    profileLink.href = `musician-profile.html?artist=${encodeURIComponent(musician.id)}&view=client`;
    const selectButton = makeElement('button', 'btn btn-primary', 'Select');
    selectButton.type = 'button';
    selectButton.addEventListener('click', () => {
      let option = Array.from(select.options).find((item) => item.value === String(musician.id));
      if (!option) {
        option = document.createElement('option');
        option.value = musician.id;
        option.textContent = [musician.name, musician.genre].filter(Boolean).join(' · ');
        select.appendChild(option);
      }
      select.value = String(musician.id);
      select.dispatchEvent(new Event('change', { bubbles: true }));
      select.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    actions.append(profileLink, selectButton);
    card.appendChild(actions);
    return card;
  }

  function initDirectory() {
    const form = document.getElementById('musician-directory-filters');
    const grid = document.querySelector('[data-directory-grid]');
    const status = document.getElementById('directory-status');
    if (!form || !grid) return;

    let timer;
    async function loadDirectory() {
      const params = new URLSearchParams();
      ['search', 'genre', 'performer_type', 'location'].forEach((key) => {
        const field = form.elements[key];
        const value = field ? field.value.trim() : '';
        if (value) params.set(key, value);
      });
      setStatus(status, 'Loading registered performers...', false);
      try {
        const result = await api.request(`/musicians?${params.toString()}`);
        grid.textContent = '';
        result.musicians.forEach((musician) => grid.appendChild(renderDirectoryCard(musician)));
        setStatus(status, result.musicians.length
          ? `${result.musicians.length} registered performer profile(s) found.`
          : 'No registered performers match these filters.', false);
      } catch (error) {
        grid.textContent = '';
        setStatus(status, error.message, true);
      }
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      loadDirectory();
    });
    ['search', 'genre', 'location'].forEach((key) => {
      const field = form.elements[key];
      if (field) field.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(loadDirectory, 250);
      });
    });
    const performerType = form.elements.performer_type;
    if (performerType) performerType.addEventListener('change', loadDirectory);
    loadDirectory();
  }

  async function initBookingSuggestions() {
    const grid = document.querySelector('[data-booking-suggestions]');
    const select = document.getElementById('booking-musician');
    const status = document.getElementById('booking-suggestions-status');
    if (!grid || !select) return;
    try {
      const result = await api.request('/musicians?available_only=true');
      grid.textContent = '';
      result.musicians.slice(0, 3).forEach((musician) => {
        grid.appendChild(renderBookingSuggestion(musician, select));
      });
      setStatus(status, result.musicians.length
        ? 'Suggestions are registered, available profiles from the musician database.'
        : 'No registered performers are currently available.', false);
    } catch (error) {
      setStatus(status, error.message, true);
    }
  }

  function safeMediaUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch (error) {
      return '';
    }
  }

  function renderPortfolio(items) {
    const gallery = document.getElementById('profile-gallery');
    const videos = document.getElementById('profile-videos');
    if (!gallery || !videos) return;
    gallery.textContent = '';
    videos.textContent = '';

    const images = items.filter((item) => item.media_type === 'image');
    const otherMedia = items.filter((item) => item.media_type !== 'image');
    images.forEach((item) => {
      const tile = makeElement('div', 'gallery-tile');
      const url = safeMediaUrl(item.media_url);
      if (url) addImage(tile, url, item.title, 'portfolio-image');
      tile.appendChild(makeElement('span', 'portfolio-caption', item.title));
      gallery.appendChild(tile);
    });
    otherMedia.forEach((item) => {
      const tile = makeElement('div', 'video-card');
      const link = makeElement('a', 'muted', item.title);
      link.href = safeMediaUrl(item.media_url) || '#';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      tile.appendChild(link);
      videos.appendChild(tile);
    });
    if (!images.length) gallery.appendChild(makeElement('p', 'muted small', 'No portfolio images yet.'));
    if (!otherMedia.length) videos.appendChild(makeElement('p', 'muted small', 'No additional portfolio media yet.'));
  }

  function renderMember(member) {
    const article = makeElement('article', 'member-card');
    const avatar = makeElement('div', 'member-avatar');
    avatar.appendChild(makeElement('span', '', initials(member.name)));
    if (member.profile_photo) addImage(avatar, member.profile_photo, `${member.name} profile image`, 'member-image');
    article.appendChild(avatar);
    article.appendChild(makeElement('h4', '', member.name));
    article.appendChild(makeElement('p', 'member-role', member.role_in_band || 'Band member'));
    article.appendChild(makeElement('p', 'muted', `${Number(member.experience_years || 0)} years • ${member.bio || member.skills || 'Band member'}`));
    if (member.genre) article.appendChild(makeElement('p', 'muted small', member.genre));
    const link = makeElement('a', 'btn btn-secondary', 'View individual profile');
    link.href = `musician-profile.html?artist=${encodeURIComponent(member.id)}&view=client`;
    article.appendChild(link);
    return article;
  }

  function renderBandAffiliation(band, role) {
    const article = makeElement('article', 'member-card');
    article.appendChild(makeElement('h4', '', band.name));
    article.appendChild(makeElement('p', 'member-role', role || 'Band member'));
    article.appendChild(makeElement('p', 'muted', band.description || 'This musician is linked to this band profile.'));
    const link = makeElement('a', 'btn btn-secondary', 'View band profile');
    link.href = `musician-profile.html?artist=${encodeURIComponent(band.musician_id)}&view=client`;
    article.appendChild(link);
    return article;
  }

  function configureProfileView(isOwnerView) {
    if (isOwnerView) return;
    const editButton = document.querySelector('.edit-profile-btn');
    const uploadPhoto = document.querySelector('.upload-photo');
    const logoutButton = document.querySelector('.logout-btn');
    const bookingLink = document.querySelector('.topbar-actions > a.icon-pill');
    const profileLink = document.querySelector('.topbar-actions > a.avatar-pill');
    const brandLink = document.querySelector('.brand');
    if (editButton) editButton.remove();
    if (uploadPhoto) uploadPhoto.remove();
    const photoInput = document.getElementById('profilePhotoInput');
    if (photoInput) photoInput.remove();
    if (logoutButton) logoutButton.remove();
    if (bookingLink) {
      bookingLink.href = 'nearby-musicians.html';
      bookingLink.textContent = 'Discover';
    }
    if (profileLink) profileLink.href = 'client-profile.html';
    if (brandLink) brandLink.href = 'nearby-musicians.html';
    const snapshot = document.querySelector('.hero-card');
    if (snapshot) snapshot.remove();
    const bookLink = document.querySelector('.profile-book-chip');
    if (bookLink) bookLink.hidden = false;
  }

  async function resolveProfileId(params, isOwnerView) {
    if (isOwnerView) {
      const result = await api.request('/auth/me');
      if (!result.user || result.user.role !== 'musician' || !result.user.musician_id) {
        throw new Error('Sign in with a musician account to view its profile.');
      }
      return String(result.user.musician_id);
    }

    const key = params.get('artist') || params.get('id') || '';
    if (/^[1-9]\d*$/.test(key)) return key;
    if (!key) throw new Error('Select a musician from the discovery page first.');

    const slug = key.toLowerCase();
    const search = await api.request(`/musicians?search=${encodeURIComponent(key.replace(/-/g, ' '))}`);
    const match = search.musicians.find((musician) =>
      musician.name.toLowerCase().replace(/&/g, ' ')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug
    );
    if (!match) throw new Error('Musician profile not found.');
    return String(match.id);
  }

  async function initMusicianProfile() {
    const nameNode = document.getElementById('musician-profile-name');
    if (!nameNode) return;
    const status = document.getElementById('musician-profile-status');
    const params = new URLSearchParams(window.location.search);
    const isOwnerView = params.get('view') === 'owner';
    configureProfileView(isOwnerView);
    setStatus(status, 'Loading musician profile...', false);

    try {
      const musicianId = await resolveProfileId(params, isOwnerView);
      const result = await api.request(`/musicians/${encodeURIComponent(musicianId)}`);
      const musician = result.musician;
      nameNode.textContent = musician.name;
      document.title = `GigFinder - ${musician.name}`;
      const label = document.getElementById('profile-performer-label');
      const description = document.getElementById('profile-description');
      const aboutDescription = document.getElementById('profile-about-description');
      const aboutHeading = document.getElementById('profile-about-heading');
      const genres = document.getElementById('profile-genres');
      const location = document.getElementById('profile-location');
      const rate = document.getElementById('profile-rate');
      const experience = document.getElementById('profile-experience');
      const availability = document.getElementById('profile-availability');
      const photo = document.getElementById('profilePhotoPreview');
      if (label) label.textContent = `${String(musician.performer_type).toUpperCase()} • ${musician.is_available ? 'Available' : 'Unavailable'}`;
      if (description) description.textContent = musician.bio || 'No biography has been added yet.';
      if (aboutDescription) aboutDescription.textContent = musician.bio || 'No biography has been added yet.';
      if (aboutHeading) aboutHeading.textContent = musician.performer_type === 'band' ? 'About the band' : 'About the musician';
      if (genres) genres.textContent = musician.genre || 'Genre not specified';
      if (location) location.textContent = formatLocation(musician);
      if (rate) rate.textContent = `${formatRate(musician.hourly_rate)}/hr`;
      if (experience) experience.textContent = `${Number(musician.experience_years || 0)} years experience`;
      if (availability) availability.textContent = musician.is_available ? 'Available for booking' : 'Currently unavailable';
      if (photo) {
        photo.src = musician.profile_photo || placeholderImage;
        photo.alt = `${musician.name} profile image`;
      }

      const bandMembersSection = document.getElementById('band-members-section');
      const bandMembersTitle = document.getElementById('band-members-title');
      const bandMembers = document.getElementById('profile-members');
      if (bandMembersSection && bandMembersTitle && bandMembers) {
        bandMembers.textContent = '';
        if (musician.performer_type === 'band') {
          bandMembersTitle.textContent = 'Band Members';
          result.members.forEach((member) => bandMembers.appendChild(renderMember(member)));
          if (!result.members.length) bandMembers.appendChild(makeElement('p', 'muted', 'No registered members are linked to this band yet.'));
        } else if (result.band) {
          bandMembersTitle.textContent = 'Band Affiliation';
          bandMembers.appendChild(renderBandAffiliation(result.band, result.band_member_role));
        } else {
          bandMembersSection.hidden = true;
        }
      }

      const bookLink = document.querySelector('.profile-book-chip');
      if (bookLink) {
        if (isOwnerView) {
          bookLink.remove();
        } else {
          bookLink.href = `booking.html?artist=${encodeURIComponent(musician.id)}&view=client`;
        }
      }
      renderPortfolio(result.portfolio || []);
      setStatus(status, '', false);
    } catch (error) {
      setStatus(status, error.message, true);
    }
  }

  async function initDirectBookingSelection() {
    const artistKey = new URLSearchParams(window.location.search).get('artist');
    if (!artistKey || !document.querySelector('.summary-box')) return;
    try {
      let result;
      if (/^[1-9]\d*$/.test(artistKey)) {
        result = await api.request(`/musicians/${encodeURIComponent(artistKey)}`);
      } else {
        const search = await api.request(`/musicians?search=${encodeURIComponent(artistKey.replace(/-/g, ' '))}`);
        const slug = artistKey.toLowerCase();
        const musician = search.musicians.find((item) =>
          item.name.toLowerCase().replace(/&/g, ' ')
            .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug
        );
        if (!musician) throw new Error('Selected performer was not found.');
        result = { musician };
      }
      const rows = document.querySelectorAll('.summary-box > div');
      if (rows.length >= 3) {
        const performer = makeElement('div', 'muted', `${result.musician.name} • ${result.musician.performer_type}`);
        const rate = makeElement('div', 'muted', `${formatRate(result.musician.hourly_rate)}/hr`);
        rows[0].replaceChildren(makeElement('strong', '', 'Selected performer'), performer);
        rows[2].replaceChildren(makeElement('strong', '', 'Estimated cost'), rate);
      }
    } catch (error) {
      setStatus(document.getElementById('booking-api-status'), error.message, true);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!api) {
      console.error('GigFinder API client is not loaded.');
      return;
    }
    initDirectory();
    initMusicianProfile();
    initBookingSuggestions();
    initDirectBookingSelection();
  });
})();
