(function () {
  const api = window.GigFinderAPI;
  const emptyMessage = 'No musicians available yet. Check back later as more performers join GigFinder.';

  function makeElement(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function getInitials(name) {
    return String(name || 'Musician')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0].toUpperCase())
      .join('');
  }

  function formatPerformerType(value) {
    return String(value || 'musician')
      .replace(/(^|[- ])\w/g, (letter) => letter.toUpperCase());
  }

  function formatLocation(musician) {
    const location = String(musician.location || '').trim();
    const province = String(musician.province || '').trim();
    if (!location) return province || 'Location not specified';
    if (!province || location.toLowerCase().includes(province.toLowerCase())) return location;
    return `${location}, ${province}`;
  }

  function renderMusician(musician, index) {
    const card = makeElement('article', 'top-musician-item');
    card.setAttribute('aria-label', `Rank ${index + 1}: ${musician.name}`);

    const rank = makeElement('div', 'musician-rank', String(index + 1));
    const profile = makeElement('div', 'trending-musician-profile');
    const avatar = makeElement('div', 'trending-musician-avatar', getInitials(musician.name));
    if (musician.profile_photo) {
      const image = makeElement('img', 'trending-musician-photo');
      image.src = musician.profile_photo;
      image.alt = `${musician.name} profile`;
      image.loading = 'lazy';
      image.addEventListener('error', () => image.remove(), { once: true });
      avatar.appendChild(image);
    }

    const details = makeElement('div', 'trending-musician-details');
    details.appendChild(makeElement('strong', '', musician.name));
    const meta = makeElement('div', 'musician-meta-line');
    meta.appendChild(makeElement('span', '', `${formatPerformerType(musician.performer_type)} • ${formatLocation(musician)}`));
    meta.appendChild(makeElement('small', 'genre-tag', musician.genre || 'Genre not specified'));
    details.appendChild(meta);
    profile.append(avatar, details);

    const actions = makeElement('div', 'musician-actions');
    const profileLink = makeElement('a', 'btn btn-secondary view-profile-btn', 'View profile');
    profileLink.href = `musician-profile.html?artist=${encodeURIComponent(musician.id)}&view=client`;
    actions.appendChild(profileLink);
    card.append(rank, profile, actions);
    return card;
  }

  async function loadTrendingMusicians() {
    const list = document.getElementById('trending-musician-list');
    if (!list) return;

    try {
      if (!api) throw new Error('GigFinder API client is unavailable.');
      const result = await api.request('/musicians?sort=trending', { cache: 'no-store' });
      if (!Array.isArray(result.musicians)) throw new Error('The musician response was invalid.');

      list.replaceChildren();
      const musicians = result.musicians.slice(0, 3);
      if (!musicians.length) {
        list.appendChild(makeElement('p', 'muted small', emptyMessage));
      } else {
        musicians.forEach((musician, index) => {
          list.appendChild(renderMusician(musician, index));
        });
      }
      list.setAttribute('aria-busy', 'false');
    } catch (error) {
      list.replaceChildren(makeElement('p', 'muted small error-text', `Musicians could not be loaded: ${error.message}`));
      list.setAttribute('aria-busy', 'false');
      console.error('Could not load trending musician profiles:', error);
    }
  }

  document.addEventListener('DOMContentLoaded', loadTrendingMusicians);
})();
